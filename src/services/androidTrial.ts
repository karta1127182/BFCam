import {NativeModules, Platform} from 'react-native';
import {TRIAL_LIMIT} from '../store/premiumTrial';

type TrialBridge = {
  androidTrialApiUrl?: string;
  trialDeviceId: () => Promise<string>;
  trialPhotoIds: (photoIds: string[]) => Promise<string[]>;
};
type TrialBalance = {remaining: number; unlimited: boolean};

const bridge = NativeModules.TrialReminderModule as TrialBridge | undefined;
const apiUrl = bridge?.androidTrialApiUrl?.replace(/\/$/, '');
export const androidTrialEnabled = Platform.OS === 'android' && Boolean(apiUrl);

async function requestTrial(route: string, body: object): Promise<TrialBalance> {
  if (!bridge || !apiUrl) throw new Error('體驗服務尚未設定');
  const deviceId = await bridge.trialDeviceId();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${apiUrl}/v1/${route}`, {
      method: 'POST',
      signal: controller.signal,
      headers: {'Content-Type': 'application/json', 'X-BFCam-Device': deviceId},
      body: JSON.stringify(body),
    });
    if (response.status === 403 && route === 'redeem') throw new Error('測試碼無效');
    if (!response.ok) throw new Error('暫時無法連線到體驗服務，請再試一次');
    const state: TrialBalance = await response.json();
    if (!Number.isInteger(state.remaining) || state.remaining < 0 || state.remaining > TRIAL_LIMIT ||
        typeof state.unlimited !== 'boolean') throw new Error('體驗服務回應異常');
    return state;
  } finally {
    clearTimeout(timeout);
  }
}

export async function syncAndroidTrial(photoIds: string[]) {
  if (!bridge) throw new Error('裝置識別暫不可用');
  return requestTrial('usage', {photoIds: photoIds.length ? await bridge.trialPhotoIds(photoIds) : []});
}

export function redeemAndroidTrial(code: string) {
  return requestTrial('redeem', {code});
}
