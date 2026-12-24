import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {usePremiumTrial} from '../apps/BFCamExpo/src/hooks/usePremiumTrial';
import {syncIosTrial} from '../apps/BFCamExpo/src/services/iosTrial';
import {requireNativeModule} from '../apps/BFCamExpo/node_modules/expo';

jest.mock('../apps/BFCamExpo/node_modules/react', () => require('react'));
jest.mock('../apps/BFCamExpo/node_modules/react-native', () => require('react-native'));
jest.mock('../apps/BFCamExpo/node_modules/expo', () => ({requireNativeModule: jest.fn()}));
jest.mock('../apps/BFCamExpo/node_modules/@react-native-async-storage/async-storage', () => ({
  getItem: async () => null, setItem: async () => undefined,
}));
jest.mock('../apps/BFCamExpo/src/hooks/useStoreBilling', () => ({useStoreBilling: () => ({access: {active: mockPaid}})}));
jest.mock('../apps/BFCamExpo/src/store/testingAccess', () => ({closedTesting: false}));

const device = 'a'.repeat(64);
const first = 'b'.repeat(64);
const second = 'c'.repeat(64);
const original = global.fetch;
const request = jest.fn();
let ledger: string[];
let mockPaid = false;
let trial: ReturnType<typeof usePremiumTrial>;
let tree: ReactTestRenderer | undefined;
function Probe() {trial = usePremiumTrial(); return null;}
const mount = () => act(async () => {tree = create(<Probe />);});
const response = (remaining: number, unlimited = false) => ({ok: true, json: async () => ({remaining, unlimited})});

beforeEach(() => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  mockPaid = false;
  ledger = [first];
  global.fetch = request.mockReset();
  jest.mocked(requireNativeModule).mockReturnValue({
    trialDeviceId: async () => device,
    trialPhotoDigest: (id: string) => id === 'old' ? first : second,
    mergeTrialLedger: async (ids: string[]) => {
      ledger = [...new Set([...ledger, ...ids])];
      return ledger;
    },
  });
});
afterEach(async () => {
  if (tree) await act(async () => tree?.unmount());
  tree = undefined;
  global.fetch = original;
});

test('iOS sends existing digests, respects a lower server balance and never charges repeats', async () => {
  request.mockResolvedValueOnce(response(1)).mockResolvedValueOnce(response(0));
  await mount();
  expect(trial.remaining).toBe(1);
  expect(request).toHaveBeenCalledWith('https://bfcam-android-trial.android-trial.workers.dev/v1/usage',
    expect.objectContaining({method: 'POST', headers: {'X-BFCam-Device': device, 'Content-Type': 'application/json'},
      body: JSON.stringify({photoIds: [first]})}));
  await act(async () => trial.recordExport('old'));
  expect(request).toHaveBeenCalledTimes(1);
  await act(async () => trial.recordExport('new'));
  expect(trial.remaining).toBe(0);
  expect(trial.requireAccess('old')).toBe(true);
  await act(async () => {expect(trial.requireAccess()).toBe(false);});
});

test('iOS holds the local debit on timeout, resends on retry and cannot gain quota', async () => {
  request.mockResolvedValueOnce(response(4)).mockRejectedValueOnce(new Error('timeout')).mockResolvedValueOnce(response(20));
  await mount();
  await act(async () => {await trial.recordExport('new');});
  expect(ledger).toEqual([first, second]);
  expect(trial.status).toBe('error');
  await act(async () => trial.reload());
  expect(trial.status).toBe('ready');
  expect(trial.remaining).toBe(3);
  expect(request.mock.calls[2][1].body).toBe(request.mock.calls[1][1].body);
});

test('reinstall imports the Keychain ledger even if the server has no entries', async () => {
  request.mockResolvedValue(response(20));
  await mount();
  expect(trial.remaining).toBe(19);
});

test('a failed initial check cannot grant a new free trial', async () => {
  ledger = [];
  request.mockResolvedValueOnce({ok: false}).mockResolvedValueOnce(response(0));
  await mount();
  expect(trial.status).toBe('error');
  await act(async () => {expect(trial.requireAccess('new')).toBe(false);});
  await act(async () => trial.reload());
  expect(trial.remaining).toBe(0);
});

test('paid users can export when the trial service is down', async () => {
  mockPaid = true;
  request.mockRejectedValue(new Error('offline'));
  await mount();
  expect(trial.requireAccess('new')).toBe(true);
  await act(async () => trial.recordExport('new'));
  expect(ledger).toEqual([first]);
});

test('rejects raw identifiers before sending and invalid balances before granting access', async () => {
  await expect(syncIosTrial({photoIds: ['file:///private/photo.jpg']})).rejects.toThrow();
  expect(request).not.toHaveBeenCalled();
  request.mockResolvedValueOnce(response(21));
  await expect(syncIosTrial({photoIds: []})).rejects.toThrow();
});

test('iOS does not hold the export lock for network sync or let stale replies change the newer balance', async () => {
  ledger = [];
  let finish!: (reply: ReturnType<typeof response>) => void;
  request.mockResolvedValueOnce(response(9))
    .mockReturnValueOnce(new Promise(resolve => {finish = resolve;}))
    .mockResolvedValueOnce(response(7));
  await mount();
  await act(async () => trial.recordExport('old'));
  expect(ledger).toEqual([first]);
  expect(trial.remaining).toBe(8);
  await act(async () => trial.recordExport('new'));
  expect(ledger).toEqual([first, second]);
  await act(async () => {finish(response(8));});
  expect(trial.status).toBe('ready');
  expect(trial.remaining).toBe(7);
});
