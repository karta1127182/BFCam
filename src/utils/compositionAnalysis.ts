export const compositionAnalysisUnavailable = '分析暫停，請重新分析或使用手動構圖。';
export const compositionResultTtl = 500;
export const sceneAnalysisTimeout = 3000;
export const liveAnalysisTimeout = 800;

const hardTimeoutDelay = 1500;
const retryWindow = 30_000;
const cooldown = 10_000;
const retryDelays = [500, 1500];

const clock = globalThis as typeof globalThis & {performance: {now: () => number}};
export const analysisNow = () => clock.performance.now();

export async function debugCompositionAnalysis() {
  if (!__DEV__) return;
  const target = globalThis as typeof globalThis & {
    __BFCAM_COMPOSITION_TEST__?: 'delay' | 'fail' | 'hang';
  };
  const fault = target.__BFCAM_COMPOSITION_TEST__;
  delete target.__BFCAM_COMPOSITION_TEST__;
  if (fault === 'fail') throw new Error('Forced composition analysis failure');
  if (fault === 'delay') await new Promise<void>(resolve => setTimeout(resolve, 1200));
  if (fault === 'hang') await new Promise<void>(() => {});
}

export function createAnalysisGate(debug = false) {
  let active: symbol | undefined;
  let activeSince = 0;
  let retryAt = 0;
  let failures: number[] = [];
  let seq = 0;
  const durations: number[] = [];
  let warmupMs: number | undefined;
  const counters = {offered: 0, droppedBusy: 0, droppedBackoff: 0, started: 0, completed: 0,
    failed: 0, timedOut: 0, hardTimeout: 0, revoked: 0};
  const record = (event: keyof typeof counters) => {
    if (debug) counters[event]++;
  };
  const trace = (event: string, startedAt: number, request: number) => {
    if (!debug) return;
    const sorted = [...durations].sort((a, b) => a - b);
    const percentile = (fraction: number) => sorted[Math.ceil(sorted.length * fraction) - 1];
    console.debug('[SmartComposition]', {event, request, durationMs: Math.round(analysisNow() - startedAt),
      physicalInFlight: Number(active !== undefined), pendingFrameCount: 0, warmupMs,
      sampleCount: sorted.length, p50: percentile(.5), p95: percentile(.95), p99: percentile(.99), ...counters});
  };
  const backoff = (now: number) => {
    failures = failures.filter(time => now - time < retryWindow);
    failures.push(now);
    retryAt = now + (retryDelays[failures.length - 1] ?? cooldown);
  };

  return {
    get unavailable() {
      return active !== undefined && analysisNow() - activeSince >= liveAnalysisTimeout;
    },
    start(timeout: number, onTimeout: () => void, manual = false, automaticRecovery = true) {
      record('offered');
      if (active !== undefined) {
        record('droppedBusy');
        return undefined;
      }
      const startedAt = analysisNow();
      if (!manual && startedAt < retryAt) {
        record('droppedBackoff');
        return undefined;
      }
      if (startedAt >= retryAt && failures.length > retryDelays.length) failures = [];
      const token = Symbol();
      const request = ++seq;
      active = token;
      activeSince = startedAt;
      record('started');
      let revoked = false;
      let softTimer: ReturnType<typeof setTimeout> | undefined;
      let hardTimer: ReturnType<typeof setTimeout> | undefined;
      const clearTimers = () => {
        clearTimeout(softTimer);
        clearTimeout(hardTimer);
      };
      const expire = () => {
        if (active !== token || revoked) return;
        revoked = true;
        record('timedOut');
        if (automaticRecovery) backoff(analysisNow());
        trace('SOFT_TIMEOUT', startedAt, request);
        hardTimer = setTimeout(() => {
          if (active !== token) return;
          record('hardTimeout');
          if (automaticRecovery) retryAt = Math.max(retryAt, analysisNow() + cooldown);
          trace('HARD_TIMEOUT', startedAt, request);
        }, hardTimeoutDelay);
        onTimeout();
      };
      softTimer = setTimeout(expire, timeout);

      const canPublish = () => {
        if (analysisNow() - startedAt >= timeout) expire();
        return active === token && !revoked;
      };

      return {
        canPublish,
        revoke() {
          if (active !== token) return;
          if (!revoked) record('revoked');
          revoked = true;
          clearTimers();
        },
        finish(failed = false) {
          if (active !== token) return;
          const publishable = canPublish();
          clearTimers();
          active = undefined;
          record('completed');
          if (debug && publishable && !failed) {
            const duration = Math.round(analysisNow() - startedAt);
            if (warmupMs === undefined) warmupMs = duration;
            else {
              durations.push(duration);
              if (durations.length > 60) durations.shift();
            }
          }
          if (failed) {
            record('failed');
            if (publishable && automaticRecovery) backoff(analysisNow());
          }
          if (failed || revoked || (debug && request % 30 === 0)) {
            trace(revoked ? 'LATE_COMPLETE' : failed ? 'FAILED' : 'COMPLETE', startedAt, request);
          }
        },
      };
    },
  };
}

export function createGuidanceExpiry(onExpire: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let expiresAt = 0;
  const clear = () => {
    clearTimeout(timer);
    expiresAt = 0;
  };
  return {
    clear,
    refresh(capturedAt: number) {
      clear();
      const remaining = compositionResultTtl - (analysisNow() - capturedAt);
      if (!Number.isFinite(remaining) || remaining <= 0 || remaining > compositionResultTtl) {
        onExpire();
        return false;
      }
      expiresAt = capturedAt + compositionResultTtl;
      timer = setTimeout(() => {
        clear();
        onExpire();
      }, Math.ceil(remaining));
      return true;
    },
    isFresh: () => analysisNow() < expiresAt,
  };
}
