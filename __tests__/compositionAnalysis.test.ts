import * as android from '../src/utils/compositionAnalysis';
import * as ios from '../apps/BFCamExpo/src/utils/compositionAnalysis';

describe.each([['Android', android], ['iOS', ios]] as const)('%s composition analysis', (_, analysis) => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('holds exactly one request during a 500-frame burst', () => {
    const gate = analysis.createAnalysisGate();
    const timeout = jest.fn();
    const job = gate.start(800, timeout)!;
    expect(Array.from({length: 499}, () => gate.start(800, timeout)).filter(Boolean)).toHaveLength(0);
    expect(job.canPublish()).toBe(true);
    job.finish();
    expect(gate.start(800, timeout)).toBeDefined();
  });

  it('revokes publication at soft timeout and keeps ownership through hard timeout and session changes', () => {
    const gate = analysis.createAnalysisGate();
    const timeout = jest.fn();
    const job = gate.start(800, timeout)!;
    jest.advanceTimersByTime(799);
    expect(job.canPublish()).toBe(true);
    jest.advanceTimersByTime(1);
    expect(timeout).toHaveBeenCalledTimes(1);
    expect(job.canPublish()).toBe(false);
    jest.advanceTimersByTime(1500 + 30_000);
    expect(gate.start(800, jest.fn(), true)).toBeUndefined();
    job.revoke();
    expect(gate.start(800, jest.fn(), true)).toBeUndefined();
    job.finish();
    const next = gate.start(800, jest.fn(), true)!;
    job.finish();
    job.revoke();
    expect(next.canPublish()).toBe(true);
  });

  it('cleans up session timers immediately while holding the busy gate until completion', () => {
    const gate = analysis.createAnalysisGate();
    const timeout = jest.fn();
    const job = gate.start(800, timeout)!;
    job.revoke();
    expect(jest.getTimerCount()).toBe(0);
    jest.advanceTimersByTime(2500);
    expect(timeout).not.toHaveBeenCalled();
    expect(gate.start(800, timeout)).toBeUndefined();
    job.finish();
    expect(gate.start(800, timeout)).toBeDefined();
  });

  it('bounds automatic retries and permits a safe manual retry after settlement', () => {
    const gate = analysis.createAnalysisGate();
    const timeout = jest.fn();
    gate.start(800, timeout)!.finish(true);
    jest.advanceTimersByTime(499);
    expect(gate.start(800, timeout)).toBeUndefined();
    jest.advanceTimersByTime(1);
    gate.start(800, timeout)!.finish(true);
    jest.advanceTimersByTime(1499);
    expect(gate.start(800, timeout)).toBeUndefined();
    jest.advanceTimersByTime(1);
    gate.start(800, timeout)!.finish(true);
    expect(gate.start(800, timeout)).toBeUndefined();
    const manual = gate.start(800, timeout, true)!;
    expect(manual.canPublish()).toBe(true);
    manual.finish();
    jest.advanceTimersByTime(10_000);
    expect(gate.start(800, timeout)).toBeDefined();
  });

  it('does not count a normal no-person completion as a failure', () => {
    const gate = analysis.createAnalysisGate();
    const timeout = jest.fn();
    for (let i = 0; i < 3; i++) {
      const job = gate.start(800, timeout)!;
      expect(job.canPublish()).toBe(true);
      job.finish();
    }
    expect(timeout).not.toHaveBeenCalled();
  });

  it('expires guidance from capture time and rejects a stale or invalid capture immediately', () => {
    const expired = jest.fn();
    const guidance = analysis.createGuidanceExpiry(expired);
    expect(guidance.refresh(analysis.analysisNow() - 165)).toBe(true);
    jest.advanceTimersByTime(334);
    expect(guidance.isFresh()).toBe(true);
    jest.advanceTimersByTime(1);
    expect(expired).toHaveBeenCalledTimes(1);
    expect(guidance.isFresh()).toBe(false);
    expect(guidance.refresh(analysis.analysisNow() - 500)).toBe(false);
    expect(guidance.refresh(NaN)).toBe(false);
    expect(expired).toHaveBeenCalledTimes(3);
  });

  it('replaces the expiry when the next result is fresh and cancels it on session cleanup', () => {
    const expired = jest.fn();
    const guidance = analysis.createGuidanceExpiry(expired);
    guidance.refresh(analysis.analysisNow());
    jest.advanceTimersByTime(350);
    guidance.refresh(analysis.analysisNow());
    jest.advanceTimersByTime(150);
    expect(expired).not.toHaveBeenCalled();
    guidance.clear();
    jest.runAllTimers();
    expect(expired).not.toHaveBeenCalled();
  });
});
