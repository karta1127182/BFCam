import {coupleHalf} from './coupleHalf';
import type {GroupPoseArtwork} from '../utils/referencePoseMatch';

const groupPoses = new Set([
  'ref-couple-guide-01',
  'ref-couple-guide-02',
  'ref-couple-guide-03',
  'ref-couple-guide-04',
  'ref-couple-guide-05',
  'ref-couple-guide-06',
  'ref-couple-guide-07',
  'ref-couple-guide-08',
  'ref-couple-guide-09',
  'ref-couple-guide-10',
  'ref-couple-guide-11',
  'ref-couple-guide-12',
  'ref-couple-guide-13',
  'ref-couple-guide-14',
  'ref-couple-guide-15',
  'ref-couple-guide-16',
  'ref-final-06',
  'ref-final-07',
  'ref-final-08',
  'ref-final-09',
  'ref-final-13',
  'ref-final-21',
  'ref-final-22',
  'ref-final-23',
  'ref-final-24',
  'ref-final-29',
  'ref-final-30',
  'ref-final-31',
  'ref-final-36',
  'ref-final-37',
  'ref-final-40',
  'ref-four-02',
  'ref-mixed-12',
  'ref-mixed-13',
  'ref-retry-02',
  'ref-retry-08',
]);

export function isGroupReferencePose(pose: string) {
  return !!coupleHalf(pose) || groupPoses.has(pose) || /^(couple|group|family)-/.test(pose);
}

// Only use measured coordinates when each visible subject was recognized.
export const groupReferenceJoints: Readonly<Partial<Record<string, GroupPoseArtwork>>> = {
  'ref-mixed-12': {width: 219, height: 362, people: [[['nose', 88, 43], ['leftShoulder', 99, 73], ['rightShoulder', 32, 74], ['leftElbow', 108, 119], ['rightElbow', 24, 119], ['leftWrist', 110, 162], ['rightWrist', 34, 159], ['leftHip', 84, 161], ['rightHip', 48, 164], ['leftKnee', 83, 228], ['rightKnee', 52, 235], ['leftAnkle', 74, 290], ['rightAnkle', 59, 313]], [['nose', 146, 65], ['leftShoulder', 182, 97], ['rightShoulder', 132, 93], ['leftElbow', 184, 140], ['leftKnee', 163, 242], ['rightKnee', 145, 241], ['leftAnkle', 160, 315], ['rightAnkle', 153, 306]]]},
};
