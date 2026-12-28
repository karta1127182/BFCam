import {useCallback, useEffect, useRef, useState} from 'react';

export type Progress = {done: number; total: number};
export type BurstCommand = 'burst-stop' | `burst/${number}/${number}`;
export const counts = [1, 3, 5, 10];
export const gaps = [1, 2, 3, 5];

export function parseBurst(action: string) {
  const match = /^burst\/(3|5|10)\/([1235])$/.exec(action);
  return match ? {total: Number(match[1]), gap: Number(match[2])} : null;
}

type Run = {remote: boolean; timer?: ReturnType<typeof setTimeout>};

type Options = {
  enabled: boolean;
  delay: number;
  prepare: () => void;
  capture: (direct: boolean, burst: boolean, remote: boolean) => Promise<void>;
  saved: React.MutableRefObject<boolean>;
  connected: () => Promise<boolean>;
};

// The host owns the timer. Never queue a second write behind a busy camera.
export function useBurst(options: Options) {
  const latest = useRef(options);
  latest.current = options;
  const [progress, setProgress] = useState<Progress>();
  const active = useRef<Run | null>(null);
  const stop = useCallback(() => {
    if (!active.current) return;
    clearTimeout(active.current.timer);
    active.current = null;
    setProgress(undefined);
  }, []);
  const stopRemote = useCallback(() => {if (active.current?.remote) stop();}, [stop]);
  useEffect(() => {
    if (!options.enabled) stop();
    return stop;
  }, [options.enabled, stop]);

  const start = useCallback((total: number, gap: number, remote: boolean) => {
    if (!latest.current.enabled || active.current || !parseBurst(`burst/${total}/${gap}`)) return;
    latest.current.prepare();
    const run: Run = {remote};
    active.current = run;
    let done = 0;
    setProgress({done, total});
    const tick = async () => {
      try {
        const connected = !remote || await latest.current.connected();
        if (active.current !== run) return;
        if (!connected || !latest.current.enabled) return stop();
        const started = Date.now();
        latest.current.saved.current = false;
        await latest.current.capture(true, true, remote);
        if (active.current !== run) return;
        if (!latest.current.saved.current || ++done >= total) return stop();
        setProgress({done, total});
        run.timer = setTimeout(tick, Math.max(0, gap * 1000 - (Date.now() - started)));
      } catch {
        if (active.current === run) stop();
      }
    };
    run.timer = setTimeout(tick, latest.current.delay * 1000);
  }, [stop]);
  return {progress, active, start, stop, stopRemote};
}
