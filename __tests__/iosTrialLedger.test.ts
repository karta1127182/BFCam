import AsyncStorage from '../apps/BFCamExpo/node_modules/@react-native-async-storage/async-storage';
import {requireNativeModule} from '../apps/BFCamExpo/node_modules/expo';
import {canExportPremium, loadTrialUsage, recordTrialPhoto, remainingTrial, saveTrialUsage,
  trialPhotoDigest, TRIAL_KEY} from '../apps/BFCamExpo/src/store/premiumTrial';

jest.mock('../apps/BFCamExpo/node_modules/expo', () => ({requireNativeModule: jest.fn()}));
jest.mock('../apps/BFCamExpo/node_modules/@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(), setItem: jest.fn(), removeItem: jest.fn(),
}));

const local = new Map<string, string>();
let secure: string[] = [];
const mergeTrialLedger = jest.fn(async (ids: string[]) => {
  secure = [...new Set([...secure, ...ids])].slice(0, 20);
  return secure;
});
beforeEach(() => {
  local.clear();
  secure = [];
  jest.mocked(AsyncStorage.getItem).mockImplementation(async key => local.get(key) ?? null);
  jest.mocked(AsyncStorage.setItem).mockImplementation(async (key, value) => {local.set(key, value);});
  jest.mocked(AsyncStorage.removeItem).mockImplementation(async key => {local.delete(key);});
  jest.mocked(requireNativeModule).mockReturnValue({
    trialPhotoDigest: (id: string) => Number(id.split('-')[1]).toString(16).padStart(64, '0'),
    mergeTrialLedger,
  });
});

test('migrates legacy IDs once, recovers from a missing app container and recognizes repeat exports', async () => {
  local.set(TRIAL_KEY, JSON.stringify({photoIds: ['photo-1', 'photo-2', 'photo-1']}));
  const migrated = await loadTrialUsage();
  expect(remainingTrial(migrated)).toBe(18);
  expect(local.has(TRIAL_KEY)).toBe(false);
  expect([...local.values()].join('')).not.toContain('photo-');
  local.clear();
  const restored = await loadTrialUsage();
  expect(restored).toEqual(migrated);
  expect(recordTrialPhoto(restored, trialPhotoDigest('photo-1'))).toBe(restored);
  expect(await loadTrialUsage()).toEqual(migrated);
});

test('never replenishes an exhausted ledger from a stale local copy', async () => {
  secure = Array.from({length: 20}, (_, i) => trialPhotoDigest('photo-' + i));
  local.set(TRIAL_KEY, JSON.stringify({photoIds: ['photo-1']}));
  const usage = await loadTrialUsage();
  expect(remainingTrial(usage)).toBe(0);
  expect(canExportPremium(usage, trialPhotoDigest('photo-1'))).toBe(true);
  expect(canExportPremium(usage, trialPhotoDigest('photo-22'))).toBe(false);
  local.clear();
  expect(remainingTrial(await loadTrialUsage())).toBe(0);
});

test('keeps legacy data on Keychain failure and fails closed on invalid records', async () => {
  local.set(TRIAL_KEY, JSON.stringify({photoIds: ['photo-1']}));
  mergeTrialLedger.mockRejectedValueOnce(new Error('locked'));
  await expect(loadTrialUsage()).rejects.toThrow('locked');
  expect(local.has(TRIAL_KEY)).toBe(true);
  mergeTrialLedger.mockResolvedValueOnce([]);
  await expect(loadTrialUsage()).rejects.toThrow('Invalid trial ledger');
  expect(remainingTrial(await loadTrialUsage())).toBe(19);
});

test('recovers the last export when either storage write fails', async () => {
  const first = recordTrialPhoto(await loadTrialUsage(), trialPhotoDigest('photo-1'));
  mergeTrialLedger.mockRejectedValueOnce(new Error('busy'));
  await expect(saveTrialUsage(first)).rejects.toThrow('busy');
  expect(await loadTrialUsage()).toEqual(first);
  const second = recordTrialPhoto(first, trialPhotoDigest('photo-2'));
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('full'));
  await expect(saveTrialUsage(second)).rejects.toThrow('full');
  local.clear();
  expect(await loadTrialUsage()).toEqual(second);
});
