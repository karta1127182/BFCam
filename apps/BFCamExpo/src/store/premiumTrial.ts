import {requireNativeModule} from 'expo';
import AsyncStorage from '@react-native-async-storage/async-storage';

export const TRIAL_LIMIT = 20;
export const TRIAL_KEY = '@bfcam/premium-trial/v1';
export type TrialUsage = {photoIds: string[]};

export function parseTrialUsage(raw: string | null): TrialUsage {
  if (raw === null) return {photoIds: []};
  const value = JSON.parse(raw);
  if (!Array.isArray(value?.photoIds) || !value.photoIds.every((id: unknown) => typeof id === 'string')) {
    throw new Error('Invalid trial usage');
  }
  return {photoIds: [...new Set<string>(value.photoIds)].slice(0, TRIAL_LIMIT)};
}

export function remainingTrial(usage: TrialUsage) {
  return Math.max(0, TRIAL_LIMIT - usage.photoIds.length);
}

export function canExportPremium(usage: TrialUsage, photoId: string) {
  return usage.photoIds.includes(photoId) || remainingTrial(usage) > 0;
}

export function recordTrialPhoto(usage: TrialUsage, photoId: string): TrialUsage {
  if (usage.photoIds.includes(photoId)) return usage;
  if (!remainingTrial(usage)) throw new Error('Trial exhausted');
  return {photoIds: [...usage.photoIds, photoId]};
}

const digestKey = '@bfcam/premium-trial/digests/v2';
type Ledger = {
  trialPhotoDigest: (id: string) => string;
  mergeTrialLedger: (ids: string[]) => Promise<string[]>;
};

function ledger() {
  return requireNativeModule<Ledger>('BFCamPoseDetector');
}

export function trialPhotoDigest(id: string) {
  return ledger().trialPhotoDigest(id);
}

// Reconcile both copies on startup and retry. The native merge never decreases
// usage, even if a delayed save arrives after a more recent export.
async function reconcile(ids: string[]): Promise<TrialUsage> {
  const photoIds = await ledger().mergeTrialLedger(ids);
  if (!Array.isArray(photoIds) || photoIds.length > TRIAL_LIMIT ||
      !photoIds.every(id => typeof id === 'string' && /^[0-9a-f]{64}$/.test(id)) ||
      new Set(photoIds).size !== photoIds.length || photoIds.length < Math.min(TRIAL_LIMIT, new Set(ids).size)) {
    throw new Error('Invalid trial ledger');
  }
  return {photoIds};
}

export async function loadTrialUsage() {
  const [raw, cached] = await Promise.all([AsyncStorage.getItem(TRIAL_KEY), AsyncStorage.getItem(digestKey)]);
  const legacy = parseTrialUsage(raw).photoIds.map(trialPhotoDigest);
  const local = parseTrialUsage(cached).photoIds;
  const usage = await reconcile([...local, ...legacy]);
  const json = JSON.stringify(usage);
  if (cached !== json && usage.photoIds.length) await AsyncStorage.setItem(digestKey, json);
  if (raw !== null) await AsyncStorage.removeItem(TRIAL_KEY);
  return usage;
}

export async function saveTrialUsage(usage: TrialUsage) {
  // Preserve a local recovery copy even if Keychain is temporarily unavailable.
  const [secure, local] = await Promise.allSettled([
    reconcile(usage.photoIds),
    AsyncStorage.setItem(digestKey, JSON.stringify(usage)),
  ]);
  if (secure.status === 'rejected') throw secure.reason;
  if (local.status === 'rejected') throw local.reason;
  return secure.value;
}
