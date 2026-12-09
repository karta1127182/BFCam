import type {SilhouetteDefinition} from '../types/composition';
import {redrawnReferenceJoints} from './redrawnReferenceJoints';

type Variant = SilhouetteDefinition['variant'];

export function referenceJointArtwork(variant: Variant) {
  return redrawnReferenceJoints[variant];
}

export function referenceJoints(variant: Variant) {
  return referenceJointArtwork(variant)?.joints;
}

export const autoCaptureReferenceArtwork = referenceJointArtwork;
export const autoCaptureReferenceJoints = referenceJoints;
