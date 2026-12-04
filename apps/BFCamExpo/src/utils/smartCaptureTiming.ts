export const autoCaptureCompositionMinimum = 60;
export const iPhoneAutoCaptureCompositionMinimum = 80;

export function compositionMeetsAutoCapture(score: number | undefined, faceCount: number, multiplePeople: boolean,
  minimum = autoCaptureCompositionMinimum) {
  return score !== undefined && score >= minimum &&
    faceCount > 0 && (multiplePeople || faceCount === 1);
}

const compositionFreshnessMs = 3000;

export function hasFreshCompositionMatch(streak: number, lastMatchAt: number, now: number) {
  return streak >= 2 && lastMatchAt <= now && now - lastMatchAt < compositionFreshnessMs;
}

export function shutterAtDeadline(options: {
  automatic: boolean;
  cameraReady: boolean;
  cameraBusy: boolean;
  freshCompositionMatch: boolean;
  elapsedSinceDeadline: number;
}): 'capture' | 'wait' | 'cancel' {
  if (!options.cameraReady || (options.automatic && !options.freshCompositionMatch)) return 'cancel';
  if (!options.cameraBusy) return 'capture';
  return options.elapsedSinceDeadline < compositionFreshnessMs ? 'wait' : 'cancel';
}
