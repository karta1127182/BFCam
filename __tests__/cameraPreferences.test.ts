import AsyncStorage from '@react-native-async-storage/async-storage';
import {defaultCameraPreferences, flushCameraPreferencesSave, parseCameraPreferences, scheduleCameraPreferencesSave} from '../src/store/cameraPreferences';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

describe('camera preferences', () => {
  it('restores valid saved selections', () => {
    expect(parseCameraPreferences({
      templateId: 'diagonal',
      recordingResolution: '720p',
      pose: 'side',
      filterName: '電影',
      filterStrength: 0.65,
      guideVisible: false,
      silhouetteVisible: true,
      overlayOpacity: 0.8,
      followZoom: true,
      activeScenarioId: null,
    })).toMatchObject({templateId: 'diagonal', recordingResolution: '720p', pose: 'side', filterName: '電影', filterStrength: 0.65, guideVisible: false, overlayOpacity: 0.8, followZoom: true});
  });

  it('falls back safely and clamps numeric values', () => {
    expect(parseCameraPreferences({templateId: 'missing', pose: 'missing', filterName: 'missing', filterStrength: 4, overlayOpacity: -2, recordingResolution: '4k'})).toEqual({
      ...defaultCameraPreferences,
      filterStrength: 1,
      overlayOpacity: 0,
    });
  });

  it('uses defaults for non-object data', () => {
    expect(parseCameraPreferences(null)).toBe(defaultCameraPreferences);
  });
});

test('coalesces slider updates and saves the latest preference on an immediate flush', async () => {
  jest.useFakeTimers();
  const write = jest.mocked(AsyncStorage.setItem);
  write.mockClear();
  try {
    scheduleCameraPreferencesSave({...defaultCameraPreferences, filterStrength: 0.25});
    await jest.advanceTimersByTimeAsync(100);
    scheduleCameraPreferencesSave({...defaultCameraPreferences, filterStrength: 0.5});
    await jest.advanceTimersByTimeAsync(100);
    expect(write).not.toHaveBeenCalled();

    await jest.advanceTimersByTimeAsync(100);
    expect(write).toHaveBeenCalledTimes(1);
    expect(JSON.parse(write.mock.calls[0][1]).filterStrength).toBe(0.5);

    scheduleCameraPreferencesSave({...defaultCameraPreferences, filterStrength: 0.75});
    await flushCameraPreferencesSave();
    await jest.advanceTimersByTimeAsync(200);
    expect(write).toHaveBeenCalledTimes(2);
    expect(JSON.parse(write.mock.calls[1][1]).filterStrength).toBe(0.75);
  } finally {
    await flushCameraPreferencesSave();
    jest.useRealTimers();
  }
});
