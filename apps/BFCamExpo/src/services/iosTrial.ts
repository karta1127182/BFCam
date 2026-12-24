import {requireNativeModule} from 'expo';
import {TRIAL_LIMIT, type TrialUsage} from '../store/premiumTrial';

const endpoint = 'https://bfcam-android-trial.android-trial.workers.dev/v1/usage';
const validDigest = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
export type TrialBalance = {remaining: number; unlimited: boolean};

// The Keychain ledger already contains digests. Hashing them again would charge
// an existing export a second time after a retry or reinstall.
export async function syncIosTrial({photoIds}: TrialUsage): Promise<TrialBalance> {
  const bridge = requireNativeModule<{trialDeviceId(): Promise<string>}>('BFCamPoseDetector');
  const device = await bridge.trialDeviceId();
  if (!validDigest(device) || photoIds.length > TRIAL_LIMIT || !photoIds.every(validDigest)) {
    throw new Error('Invalid trial identifier');
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-BFCam-Device': device},
      body: JSON.stringify({photoIds}),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error('Trial sync failed');
    const state: TrialBalance = await response.json();
    if (!Number.isInteger(state?.remaining) || state.remaining < 0 || state.remaining > TRIAL_LIMIT ||
        typeof state.unlimited !== 'boolean') throw new Error('Invalid trial balance');
    return state;
  } finally {
    clearTimeout(timeout);
  }
}
