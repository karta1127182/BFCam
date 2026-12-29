import {poseCatalog} from '../../silhouettes/catalog';
import {isManualCaptureReference} from '../../silhouettes/referencePoses';
import {isGroupReferencePose} from '../../silhouettes/groupReferenceJoints';

const portraitIds = new Set<string>(poseCatalog.filter(item => item.category === '人物').map(item => item.id));

// These pet portraits also have a calibrated human subject in the iOS artwork.
portraitIds.add('ref-pet-dog-treat');
portraitIds.add('ref-pet-cat-face-to-face');

export function requiresManualShutter(id: string) {
  return !portraitIds.has(id) || isManualCaptureReference(id) || isGroupReferencePose(id);
}

export function shutterLabel(id: string) {
  return requiresManualShutter(id) ? '手動快門' : '支援構圖自動快門';
}
