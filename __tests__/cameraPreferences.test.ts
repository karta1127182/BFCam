import AsyncStorage from '@react-native-async-storage/async-storage';
import {defaultCameraPreferences, flushCameraPreferencesSave, parseCameraPreferences, scheduleCameraPreferencesSave} from '../src/store/cameraPreferences';

jest.mock('../apps/BFCamExpo/node_modules/@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(), setItem: jest.fn(),
}));

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
}));

describe('camera preferences', () => {
  it('restores only recognized smart pose style preferences', () => {
    expect(parseCameraPreferences({}).poseRecommendationStyle).toBe('any');
    expect(parseCameraPreferences({poseRecommendationStyle: 'feminine'}).poseRecommendationStyle).toBe('feminine');
    expect(parseCameraPreferences({poseRecommendationStyle: 'other'}).poseRecommendationStyle).toBe('any');
  });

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

test('lighting is opt-in and preserves the introduction separately from the switch', () => {
  expect(parseCameraPreferences({})).toMatchObject({lightingEnabled: false, lightingIntroduced: false});
  expect(parseCameraPreferences({lightingEnabled: 'true'}).lightingEnabled).toBe(false);
  expect(parseCameraPreferences({lightingEnabled: true, lightingIntroduced: true})).toMatchObject({
    lightingEnabled: true, lightingIntroduced: true,
  });
  expect(parseCameraPreferences({lightingEnabled: false, lightingIntroduced: true})).toMatchObject({
    lightingEnabled: false, lightingIntroduced: true,
  });
});

test('exposure-only preference is opt-in and retained even while guidance is off', () => {
  expect(parseCameraPreferences({}).exposureWarningsOnly).toBe(false);
  expect(parseCameraPreferences({lightingEnabled: false, exposureWarningsOnly: true})).toMatchObject({
    lightingEnabled: false, exposureWarningsOnly: true,
  });
});

it('defaults face exposure to off and saves it independently of lighting tips', () => {
  for (const parse of [parseCameraPreferences, require('../apps/BFCamExpo/src/store/cameraPreferences').parseCameraPreferences]) {
    expect(parse({}).faceFill.enabled).toBe(false);
    expect(parse({autoFaceExposure: 'true'}).faceFill.enabled).toBe(false);
    expect(parse({autoFaceExposure: true})).toMatchObject({faceFill: {enabled: true, level: 3}, lightingEnabled: false});
  }
});

test('face lighting defaults off, remembers disabled intensity and rejects invalid settings', () => {
  expect(parseCameraPreferences({}).faceFill).toEqual({enabled: false, level: 2});
  expect(parseCameraPreferences({faceFill: {enabled: false, level: 3}}).faceFill).toEqual({enabled: false, level: 3});
  expect(parseCameraPreferences({faceFill: {enabled: true, level: 99}}).faceFill.enabled).toBe(false);
});

test.each([parseCameraPreferences, require('../apps/BFCamExpo/src/store/cameraPreferences').parseCameraPreferences])(
  'restores food layout and migrates retired pet poses on platform %#', parse => {
    const foodComposition = {plates: 3, cups: 2, arrangement: 'staggered', angle: 'angled'};
    expect(parse(JSON.parse(JSON.stringify({foodComposition}))).foodComposition).toEqual(foodComposition);
    expect(parse({foodComposition: {...foodComposition, cups: -1}}).foodComposition).toEqual({...foodComposition, arrangement: 'auto', cups: 0});
    expect(parse({pose: 'dog-front'}).pose).toBe('ref-pet-dog-pet-hands');
    expect(parse({pose: 'dog-sitting'}).pose).toBe('ref-pet-dog-sit-together');
    expect(parse({pose: 'cat-resting'}).pose).toBe('ref-pet-cat-face-to-face');
  });
