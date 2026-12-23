import type {EdgeTones} from '../CompositionEdgeGuide/CompositionEdgeGuide';
import type {FramingAlignment} from '../../utils/compositionAlignment';

export type RemoteEdge = {
  alignment: FramingAlignment | null;
  brightness: EdgeTones;
  // Older hosts omit score. A null score means tracking is waiting for a person.
  score?: number | null;
};

// Display only. Never feed a retained sample back into shutter eligibility.
export function createRemoteGuidance() {
  let shown: RemoteEdge | undefined;
  let previousKey = '';
  let candidate: FramingAlignment['direction'] | null | undefined;
  let changedAt = 0;
  let lastMatch = -Infinity;
  return (edge: RemoteEdge | undefined, key: string, now: number) => {
    const direction = edge?.alignment?.direction ?? null;
    if (!edge || !shown || now - lastMatch >= 320 || previousKey !== key || direction === (shown.alignment?.direction ?? null)) {
      candidate = undefined;
      previousKey = key;
      shown = edge;
    } else {
      if (candidate !== direction) {
        candidate = direction;
        changedAt = now;
      }
      // Skip isolated misses and threshold crossings, but don't hold a cue indefinitely.
      if (now - changedAt >= (direction === null ? 220 : 80)) {
        shown = edge;
        candidate = undefined;
      }
    }
    if (shown === edge) lastMatch = now;
    return shown;
  };
}
