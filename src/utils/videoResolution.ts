type Dimensions = {width: number; height: number};

// CameraX may silently negotiate a different size when ImageAnalysis is bound.
export function videoResolutionAction(target: Dimensions, actual: Dimensions | undefined, tracking: boolean) {
  if (actual && (
    (actual.width === target.width && actual.height === target.height) ||
    (actual.width === target.height && actual.height === target.width)
  )) return 'ready';
  return tracking ? 'retryWithoutTracking' : 'unavailable';
}
