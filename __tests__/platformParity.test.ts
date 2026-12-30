import {poseCatalog} from '../src/silhouettes/catalog';
import {shutterLabel} from '../src/components/RecommendationPanel/shutterLabel';
import {isManualCaptureReference} from '../apps/BFCamExpo/src/silhouettes/referencePoses';
import {isGroupReferencePose} from '../apps/BFCamExpo/src/silhouettes/groupReferenceJoints';
import {autoCaptureReferenceArtwork} from '../apps/BFCamExpo/src/silhouettes/referenceJoints';
import * as android from '../src/filters/manualRetouch';
import * as ios from '../apps/BFCamExpo/src/filters/manualRetouch';

test('Android recommendation shutter labels match iOS eligibility across the pose catalog', () => {
  const mismatches = poseCatalog.filter(({id, category}) => {
    const supported = !isManualCaptureReference(id) && !isGroupReferencePose(id) &&
      (category === '人物' || Boolean(autoCaptureReferenceArtwork(id)));
    return supported !== (shutterLabel(id) === '支援構圖自動快門');
  });
  expect(mismatches.map(item => item.id)).toEqual([]);
});

test.each([0, .25, .5, .75, 1])('healing and brush layers match across platforms at feather %f', feather => {
  expect(android.healBlendLayers(feather, .85)).toEqual(ios.healBlendLayers(feather, .85));
  expect(android.BRUSH_FEATHER_LAYERS).toEqual(ios.BRUSH_FEATHER_LAYERS);
  android.BRUSH_FEATHER_LAYERS.forEach(({opacity}, index, layers) => {
    expect(android.featherLayerOpacity(opacity, index, layers.length, feather))
      .toBeCloseTo(ios.featherLayerOpacity(opacity, index, layers.length, feather));
  });
});
