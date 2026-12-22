import {analysisNow, compositionResultTtl} from './compositionAnalysis';
import type {CompositionScore} from './compositionScore';

// A no-face sample and an expired sample must show the same pending label.
export const waitingForPerson = '等待人物入鏡';

// Only the local photo overlay may use this history. Capture eligibility
// and pose matching always use the original frame and their own expiry.
export const trackingDisplayMs = 1500;

export function createTrackingDisplay(publish: (score: CompositionScore | null) => void) {
  return createOverlayHistory<CompositionScore>(publish, true);
}

export function createOverlayHistory<T>(publish: (value: T | null) => void, clearOnRepeatedMiss = false) {
  let lastMiss = -Infinity;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let latest = -Infinity;
  function clear() {
    clearTimeout(timer);
    timer = undefined;
    latest = -Infinity;
    lastMiss = -Infinity;
    publish(null);
  }
  function observe(value: T | null, capturedAt: number) {
    const age = analysisNow() - capturedAt;
    // A miss must not renew the last good result.
    if (!Number.isFinite(age) || age < 0 || age >= compositionResultTtl || capturedAt <= latest || capturedAt < lastMiss) return;
    if (value === null) {
      if (!clearOnRepeatedMiss || timer === undefined || capturedAt <= lastMiss) return;
      if (lastMiss > latest) {
        clear();
        latest = capturedAt;
      } else {
        lastMiss = capturedAt;
      }
      return;
    }
    lastMiss = -Infinity;
    clearTimeout(timer);
    latest = capturedAt;
    timer = setTimeout(clear, Math.ceil(trackingDisplayMs - age));
    publish(value);
  }
  return {observe, clear};
}
