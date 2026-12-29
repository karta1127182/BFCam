import {normalizeFoodComposition, type FoodComposition} from '../utils/foodComposition';
import {defaultFill, validFill, type FaceFill} from '../utils/faceFill';
import type {PoseStyle} from '../utils/smartPoseRecommendation';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {filters} from '../filters';
import {scenarioPresets} from '../scenarios';
import {guidedScenes} from '../scenarios/guidedCapture';
import {poseCatalog} from '../silhouettes/catalog';
import {compositionTemplates} from '../templates';
import type {SilhouetteDefinition} from '../types/composition';

export const CAMERA_PREFERENCES_KEY = '@bfcam/camera-preferences/v1';

export type RecordingResolution = '1080p' | '720p';

export type CameraPreferences = {
  foodComposition?: FoodComposition | null;
  version: 1;
  poseRecommendationStyle: PoseStyle;
  exposureWarningsOnly: boolean;
  faceFill: FaceFill;
  lightingEnabled: boolean;
  lightingIntroduced: boolean;
  recordingResolution: RecordingResolution;
  templateId: string;
  pose: SilhouetteDefinition['variant'];
  filterName: string;
  filterStrength: number;
  guideVisible: boolean;
  silhouetteVisible: boolean;
  overlayOpacity: number;
  followZoom: boolean;
  activeScenarioId: string | null;
};

export const defaultCameraPreferences: CameraPreferences = {
  version: 1,
  poseRecommendationStyle: 'any',
  exposureWarningsOnly: false,
  faceFill: defaultFill,
  lightingEnabled: false,
  lightingIntroduced: false,
  recordingResolution: '1080p',
  templateId: compositionTemplates[0].id,
  foodComposition: null,
  pose: compositionTemplates[0].silhouette.variant,
  filterName: filters[0].name,
  filterStrength: 1,
  guideVisible: true,
  silhouetteVisible: true,
  overlayOpacity: 0.4,
  followZoom: false,
  activeScenarioId: null,
};

const clamp = (value: unknown, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.max(0, Math.min(1, value))
    : fallback;

const retiredPoseReplacements = new Map<string, CameraPreferences['pose']>([
  ['male-stair-step', 'ref-photo-stairs-rail'],
  ['female-stair-step', 'ref-photo-stairs-side'],
  ['dog-front', 'ref-pet-dog-pet-hands'],
  ['dog-sitting', 'ref-pet-dog-sit-together'],
  ['cat-resting', 'ref-pet-cat-face-to-face'],
]);

export function parseCameraPreferences(value: unknown): CameraPreferences {
  if (!value || typeof value !== 'object') return defaultCameraPreferences;
  const input = value as Partial<CameraPreferences> & {autoFaceExposure?: boolean};
  const template = compositionTemplates.find(item => item.id === input.templateId);
  const poseId = typeof input.pose === 'string' ? retiredPoseReplacements.get(input.pose) ?? input.pose : undefined;
  const selectedPose = poseCatalog.find(item => item.id === poseId);
  const filter = filters.find(item => item.name === input.filterName);
  const scenario = scenarioPresets.find(item => item.id === input.activeScenarioId);
  const guidedScene = guidedScenes.find(item => item.id === input.activeScenarioId
    && item.templateId === template?.id && item.poseIds.some(id => id === selectedPose?.id));
  return {
    version: 1,
    poseRecommendationStyle: input.poseRecommendationStyle === 'masculine' || input.poseRecommendationStyle === 'feminine'
      ? input.poseRecommendationStyle : defaultCameraPreferences.poseRecommendationStyle,
    exposureWarningsOnly: input.exposureWarningsOnly === true,
    faceFill: validFill(input.faceFill) ? input.faceFill :
      input.faceFill === undefined && input.autoFaceExposure === true ? {enabled: true, level: 3} : defaultFill,
    lightingEnabled: input.lightingEnabled === true,
    lightingIntroduced: input.lightingIntroduced === true,
    recordingResolution: input.recordingResolution === '720p' ? '720p' : defaultCameraPreferences.recordingResolution,
    templateId: template?.id ?? defaultCameraPreferences.templateId,
    pose: selectedPose?.id ?? template?.silhouette.variant ?? defaultCameraPreferences.pose,
    filterName: filter?.name ?? defaultCameraPreferences.filterName,
    filterStrength: clamp(input.filterStrength, defaultCameraPreferences.filterStrength),
    guideVisible: typeof input.guideVisible === 'boolean' ? input.guideVisible : defaultCameraPreferences.guideVisible,
    silhouetteVisible: typeof input.silhouetteVisible === 'boolean' ? input.silhouetteVisible : defaultCameraPreferences.silhouetteVisible,
    overlayOpacity: clamp(input.overlayOpacity, defaultCameraPreferences.overlayOpacity),
    followZoom: typeof input.followZoom === 'boolean' ? input.followZoom : defaultCameraPreferences.followZoom,
    foodComposition: input.foodComposition && typeof input.foodComposition === 'object'
      ? normalizeFoodComposition(input.foodComposition) : null,
    activeScenarioId: scenario?.id ?? guidedScene?.id ?? null,
  };
}

let pendingPreferences: CameraPreferences | undefined;
let preferencesTimer: ReturnType<typeof setTimeout> | undefined;
let preferencesWrite = Promise.resolve();

export async function loadCameraPreferences() {
  await preferencesWrite;
  const stored = await AsyncStorage.getItem(CAMERA_PREFERENCES_KEY);
  if (!stored) return defaultCameraPreferences;
  try {
    return parseCameraPreferences(JSON.parse(stored));
  } catch {
    return defaultCameraPreferences;
  }
}

export function scheduleCameraPreferencesSave(preferences: CameraPreferences) {
  pendingPreferences = preferences;
  clearTimeout(preferencesTimer);
  preferencesTimer = setTimeout(flushCameraPreferencesSave, 180);
}

export function flushCameraPreferencesSave() {
  clearTimeout(preferencesTimer);
  preferencesTimer = undefined;
  const preferences = pendingPreferences;
  pendingPreferences = undefined;
  if (preferences) {
    preferencesWrite = preferencesWrite.then(async () => {
      await AsyncStorage.setItem(CAMERA_PREFERENCES_KEY, JSON.stringify(parseCameraPreferences(preferences)));
    }).catch(() => undefined);
  }
  return preferencesWrite;
}
