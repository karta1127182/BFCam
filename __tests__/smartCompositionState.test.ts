import {createSmartCompositionResetState, resetSmartCompositionRuntime, type SmartCompositionRuntime} from '../src/utils/smartCompositionState';
import {createLiveComposition} from '../src/utils/liveComposition';

describe('smart composition state reset', () => {
  it('clears smart composition and returns the outline to its locked viewing state', () => {
    expect(createSmartCompositionResetState()).toEqual({
      smartCompositionActive: false,
      detectedFaces: [],
      smartGeometry: null,
      recommendations: [],
      smartHint: '',
      sceneDetectionNotice: '',
      silhouetteLocked: true,
    });
  });

  it('clears tracking history, throttling and the smoothed silhouette', () => {
    const runtime: SmartCompositionRuntime = {
      previousFramingHint: '人物往左一點。',
      lastLiveFaceUpdate: 1234,
      tracking: {...createLiveComposition(), hint: '往左一點', confidence: 1},
      faceTracking: true,
      liveSilhouette: {x: .5, y: .5, width: .3, height: .6},
    };
    resetSmartCompositionRuntime(runtime);
    expect(runtime).toEqual({previousFramingHint: '', lastLiveFaceUpdate: 0, tracking: createLiveComposition(), faceTracking: false, liveSilhouette: null});
  });
});
