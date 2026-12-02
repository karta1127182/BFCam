import type {SilhouetteDefinition} from '../types/composition';
import {generatedReferenceJoints} from './generatedReferenceJoints';
import type {ReferenceJoint} from '../utils/referencePoseMatch';

// Coordinates are expressed in the original artwork's coordinate system.
const standing: readonly ReferenceJoint[] = [
  ['nose', 50, 23], ['leftShoulder', 68, 55], ['rightShoulder', 32, 55],
  ['leftElbow', 75, 80], ['rightElbow', 25, 80], ['leftWrist', 79, 112], ['rightWrist', 21, 112],
  ['leftHip', 61, 113], ['rightHip', 39, 113], ['leftKnee', 63, 163], ['rightKnee', 37, 163],
  ['leftAnkle', 65, 215], ['rightAnkle', 35, 215],
];

const crossedArms = standing.map(([name, x, y]): ReferenceJoint => {
  if (name === 'leftElbow') return [name, 69, 109];
  if (name === 'rightElbow') return [name, 31, 109];
  if (name === 'leftWrist') return [name, 42, 99];
  if (name === 'rightWrist') return [name, 58, 99];
  return [name, x, y];
});

const seated: readonly ReferenceJoint[] = [
  ['nose', 48, 24], ['leftShoulder', 40, 53], ['rightShoulder', 24, 58],
  ['leftElbow', 52, 76], ['rightElbow', 21, 101], ['leftWrist', 65, 99], ['rightWrist', 48, 128],
  ['leftHip', 40, 113], ['rightHip', 25, 118], ['leftKnee', 70, 134], ['rightKnee', 55, 136],
  ['leftAnkle', 73, 167], ['rightAnkle', 54, 171],
];

const byPose: Partial<Record<SilhouetteDefinition['variant'], readonly ReferenceJoint[]>> = {
  'full-body': standing,
  'arms-crossed': crossedArms,
  sitting: seated,
};

type ArtworkJoints = {width: number; height: number; joints: readonly ReferenceJoint[]};

const artwork: Partial<Record<SilhouetteDefinition['variant'], ArtworkJoints>> = {
  'ref-final-04': {width: 169, height: 378, joints: [
    ['nose', 84, 81], ['leftShoulder', 108, 110], ['rightShoulder', 57, 112],
    ['leftElbow', 118, 159], ['rightElbow', 56, 156],
    ['leftWrist', 80, 173], ['rightWrist', 81, 112],
    ['leftHip', 101, 197], ['rightHip', 65, 193],
    ['leftKnee', 94, 262], ['rightKnee', 71, 254],
    ['leftAnkle', 49, 320], ['rightAnkle', 77, 331],
  ]},
  // Outline landmarks are drawn on the visible side; occluded points are omitted.
  'ref-final-01': {width: 170, height: 378, joints: [
    ['nose', 90, 80], ['leftShoulder', 122, 114], ['rightShoulder', 59, 114],
    ['leftElbow', 130, 165], ['rightElbow', 55, 162],
    ['leftWrist', 91, 177], ['rightWrist', 99, 179],
    ['leftHip', 109, 197], ['rightHip', 75, 197],
    ['leftKnee', 114, 257], ['rightKnee', 73, 259],
    ['leftAnkle', 114, 322], ['rightAnkle', 73, 322],
  ]},
  'ref-final-02': {width: 159, height: 378, joints: [
    ['nose', 98, 81], ['leftShoulder', 105, 110], ['rightShoulder', 63, 109],
    ['leftElbow', 116, 142], ['rightElbow', 49, 155],
    ['leftWrist', 106, 109], ['rightWrist', 67, 177],
    ['leftHip', 99, 188], ['rightHip', 77, 193],
    ['leftKnee', 84, 251], ['rightKnee', 67, 254],
    ['leftAnkle', 81, 324], ['rightAnkle', 59, 328],
  ]},
  'ref-final-03': {width: 159, height: 378, joints: [
    ['nose', 86, 79], ['leftShoulder', 111, 113], ['rightShoulder', 56, 112],
    ['leftElbow', 117, 155], ['rightElbow', 56, 154], ['leftWrist', 104, 139],
    ['leftHip', 101, 190], ['rightHip', 66, 191],
    ['leftKnee', 95, 247], ['rightKnee', 74, 254],
    ['leftAnkle', 74, 326], ['rightAnkle', 104, 319],
  ]},
  'ref-final-05': {width: 162, height: 303, joints: [
    ['nose', 80, 68], ['leftShoulder', 113, 109], ['rightShoulder', 48, 109],
    ['leftElbow', 114, 151], ['rightElbow', 46, 151],
    ['leftWrist', 95, 176], ['rightWrist', 65, 177],
    ['leftHip', 101, 207], ['rightHip', 61, 207],
    ['leftKnee', 104, 265], ['rightKnee', 60, 264],
  ]},
  'ref-final-11': {width: 151, height: 301, joints: [
    ['nose', 58, 73], ['leftShoulder', 72, 106], ['rightShoulder', 89, 107],
    ['leftElbow', 58, 154], ['rightElbow', 115, 155],
    ['leftWrist', 36, 214], ['rightWrist', 93, 173],
    ['leftHip', 60, 205], ['rightHip', 82, 208],
  ]},
  'ref-final-25': {width: 170, height: 333, joints: [
    ['nose', 83, 93], ['leftShoulder', 120, 147], ['rightShoulder', 52, 150],
    ['leftElbow', 124, 219], ['rightElbow', 43, 217],
    ['leftWrist', 67, 216], ['rightWrist', 116, 203],
    ['leftHip', 112, 257], ['rightHip', 62, 259],
  ]},
  'ref-single-guide-10': {width: 244, height: 321, joints: [
    ['nose', 140, 47], ['leftShoulder', 169, 80], ['rightShoulder', 122, 79],
    ['leftElbow', 207, 45], ['rightElbow', 90, 40],
    ['leftWrist', 164, 35], ['rightWrist', 124, 41],
    ['leftHip', 171, 161], ['rightHip', 135, 168],
    ['leftKnee', 195, 234], ['rightKnee', 115, 236],
    ['leftAnkle', 212, 291], ['rightAnkle', 92, 293],
  ]},
  'ref-single-guide-17': {width: 251, height: 327, joints: [
    ['nose', 115, 39], ['leftShoulder', 139, 68], ['rightShoulder', 83, 72],
    ['leftElbow', 152, 90], ['rightElbow', 89, 98],
    ['leftWrist', 109, 86], ['rightWrist', 132, 86],
    ['leftHip', 137, 127], ['rightHip', 102, 127],
    ['leftKnee', 158, 193], ['rightKnee', 86, 192],
    ['leftAnkle', 178, 275], ['rightAnkle', 59, 275],
  ]},
};

export function referenceJointArtwork(variant: SilhouetteDefinition['variant']): ArtworkJoints | undefined {
  return artwork[variant] ?? generatedReferenceJoints[variant];
}

export function referenceJoints(variant: SilhouetteDefinition['variant']): readonly ReferenceJoint[] | undefined {
  return byPose[variant] ?? referenceJointArtwork(variant)?.joints;
}

// Outline artwork helps position the face target and supports optional pose guidance.
export function autoCaptureReferenceArtwork(variant: SilhouetteDefinition['variant']): ArtworkJoints | undefined {
  const joints = byPose[variant];
  if (joints) return {width: 100, height: variant === 'sitting' ? 185 : 240, joints};
  const estimated = generatedReferenceJoints[variant];
  return estimated ? artwork[variant] ?? estimated : variant === 'ref-final-04' ? artwork[variant] : undefined;
}

export function autoCaptureReferenceJoints(variant: SilhouetteDefinition['variant']): readonly ReferenceJoint[] | undefined {
  return autoCaptureReferenceArtwork(variant)?.joints;
}
