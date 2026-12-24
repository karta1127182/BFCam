import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {usePremiumTrial} from '../src/hooks/usePremiumTrial';
import {redeemAndroidTrial, syncAndroidTrial} from '../src/services/androidTrial';
import {loadTrialUsage, saveTrialUsage} from '../src/store/premiumTrial';

jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(), setItem: jest.fn()}));
jest.mock('../src/hooks/useStoreBilling', () => ({useStoreBilling: () => ({access: {active: false}})}));
jest.mock('../src/services/androidTrial', () => ({androidTrialEnabled: false, redeemAndroidTrial: jest.fn(), syncAndroidTrial: jest.fn()}));
jest.mock('../src/store/testingAccess', () => ({closedTesting: false}));
jest.mock('../src/store/premiumTrial', () => ({...jest.requireActual('../src/store/premiumTrial'), loadTrialUsage: jest.fn(), saveTrialUsage: jest.fn()}));

let current: ReturnType<typeof usePremiumTrial>;
let renderer: ReactTestRenderer;
function Probe() { current = usePremiumTrial(); return null; }
beforeEach(() => {
  jest.resetAllMocks();
  jest.requireMock('../src/services/androidTrial').androidTrialEnabled = false;
  jest.requireMock('../src/store/testingAccess').closedTesting = false;
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  (loadTrialUsage as jest.Mock).mockResolvedValue({photoIds: Array.from({length: 20}, (_, i) => `photo-${i}`)});
});
afterEach(async () => { if (renderer) await act(async () => renderer.unmount()); });

test('ordinary build blocks premium exports after 20 photos', async () => {
  await act(async () => { renderer = create(<Probe />); });
  expect(current.remaining).toBe(0);
  await act(async () => { expect(current.requireAccess('new')).toBe(false); });
  expect(current.plansVisible).toBe(true);
});

test('closed testing exports more than 20 photos without consuming quota', async () => {
  jest.requireMock('../src/store/testingAccess').closedTesting = true;
  await act(async () => { renderer = create(<Probe />); });
  expect(current.requireAccess('new')).toBe(true);
  for (let i = 0; i < 25; i++) await current.recordExport(`test-${i}`);
  expect(saveTrialUsage).not.toHaveBeenCalled();
  expect(current.billing.access.active).toBe(false);
});

test('closed testing stays usable when quota storage cannot be read', async () => {
  jest.requireMock('../src/store/testingAccess').closedTesting = true;
  (loadTrialUsage as jest.Mock).mockRejectedValue(new Error('unreadable'));
  await act(async () => { renderer = create(<Probe />); });
  expect(current.status).toBe('error');
  expect(current.requireAccess('new')).toBe(true);
  await current.recordExport('test');
  expect(saveTrialUsage).not.toHaveBeenCalled();
});

test('switching from closed testing to an ordinary build restores the saved quota', async () => {
  jest.requireMock('../src/store/testingAccess').closedTesting = true;
  await act(async () => { renderer = create(<Probe />); });
  await current.recordExport('test');
  await act(async () => { renderer.unmount(); });
  jest.requireMock('../src/store/testingAccess').closedTesting = false;
  await act(async () => { renderer = create(<Probe />); });
  expect(current.remaining).toBe(0);
  await act(async () => { expect(current.requireAccess('new')).toBe(false); });
  expect(saveTrialUsage).not.toHaveBeenCalled();
});

test('Android keeps the server balance on reinstall and honors a server test unlock', async () => {
  jest.requireMock('../src/services/androidTrial').androidTrialEnabled = true;
  (loadTrialUsage as jest.Mock).mockResolvedValue({photoIds: []});
  (syncAndroidTrial as jest.Mock).mockResolvedValue({remaining: 13, unlimited: false});
  (redeemAndroidTrial as jest.Mock).mockResolvedValue({remaining: 13, unlimited: true});
  await act(async () => { renderer = create(<Probe />); });
  expect(syncAndroidTrial).toHaveBeenCalledWith([]);
  expect(current.remaining).toBe(13);

  await act(async () => { await current.redeemCode?.('  fixture  '); });
  expect(redeemAndroidTrial).toHaveBeenCalledWith('fixture');
  expect(current.unlimited).toBe(true);
  expect(current.requireAccess('new')).toBe(true);
  await current.recordExport('new');
  expect(saveTrialUsage).not.toHaveBeenCalled();
});

test('Android retries a failed sync using already saved usage', async () => {
  jest.requireMock('../src/services/androidTrial').androidTrialEnabled = true;
  (loadTrialUsage as jest.Mock).mockResolvedValueOnce({photoIds: []}).mockResolvedValueOnce({photoIds: ['saved']});
  (syncAndroidTrial as jest.Mock)
    .mockResolvedValueOnce({remaining: 20, unlimited: false})
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({remaining: 19, unlimited: false});
  await act(async () => { renderer = create(<Probe />); });
  await act(async () => { await current.recordExport('saved'); });
  expect(saveTrialUsage).toHaveBeenCalledWith({photoIds: ['saved']});
  expect(current.status).toBe('error');
  await act(async () => { await current.reload(); });
  expect(syncAndroidTrial).toHaveBeenLastCalledWith(['saved']);
  expect(current.remaining).toBe(19);
  expect(current.status).toBe('ready');
});

test('Android finishes the local export before the network and ignores a late failed sync', async () => {
  jest.requireMock('../src/services/androidTrial').androidTrialEnabled = true;
  jest.mocked(loadTrialUsage).mockResolvedValue({photoIds: []});
  let fail!: (error: Error) => void;
  const delayed = new Promise<never>((_, reject) => {fail = reject;});
  jest.mocked(syncAndroidTrial)
    .mockResolvedValueOnce({remaining: 12, unlimited: false})
    .mockReturnValueOnce(delayed)
    .mockResolvedValueOnce({remaining: 10, unlimited: false});
  await act(async () => {renderer = create(<Probe />);});
  await act(async () => {await current.recordExport('first');});
  expect(current.remaining).toBe(11);
  expect(saveTrialUsage).toHaveBeenCalledWith({photoIds: ['first']});
  await act(async () => {await current.recordExport('second');});
  expect(syncAndroidTrial).toHaveBeenLastCalledWith(['first', 'second']);
  await act(async () => {fail(new Error('delayed timeout'));});
  expect(current.remaining).toBe(10);
  expect(current.status).toBe('ready');
});

test('Android still reports local write failures and retries the unsaved debit', async () => {
  jest.mocked(loadTrialUsage).mockResolvedValueOnce({photoIds: []}).mockResolvedValueOnce({photoIds: ['one']});
  jest.mocked(saveTrialUsage).mockRejectedValueOnce(new Error('storage full'));
  await act(async () => {renderer = create(<Probe />);});
  await act(async () => {await expect(current.recordExport('one')).rejects.toThrow();});
  expect(current.status).toBe('error');
  await act(async () => {await current.reload();});
  expect(saveTrialUsage).toHaveBeenCalledTimes(2);
  expect(current.remaining).toBe(19);
});
