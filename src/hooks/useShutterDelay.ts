import {useCallback, useEffect, useRef, useState} from 'react';

export function useShutterDelay(enabled: boolean, capture: (remote: boolean) => Promise<void>) {
  const [seconds, setSeconds] = useState<0 | 3 | 10>(0);
  const [remaining, setRemaining] = useState(0);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const fromRemote = useRef(false);
  const latestCapture = useRef(capture);
  latestCapture.current = capture;

  const cancel = useCallback(() => {
    if (timer.current === null) return;
    clearInterval(timer.current);
    timer.current = null;
    fromRemote.current = false;
    setRemaining(0);
  }, []);
  const cancelRemote = useCallback(() => {
    if (fromRemote.current) cancel();
  }, [cancel]);
  useEffect(() => {
    if (!enabled) cancel();
    return cancel;
  }, [enabled, cancel]);

  const cycle = useCallback(() => {
    cancel();
    setSeconds(value => value === 0 ? 3 : value === 3 ? 10 : 0);
  }, [cancel]);

  const request = useCallback(async (remote: boolean) => {
    if (timer.current !== null) return cancel();
    if (!enabled) return;
    if (!seconds) return latestCapture.current(remote);
    fromRemote.current = remote;
    const deadline = Date.now() + seconds * 1000;
    setRemaining(seconds);
    timer.current = setInterval(() => {
      const left = Math.ceil((deadline - Date.now()) / 1000);
      if (left > 0) {
        setRemaining(left);
        return;
      }
      cancel();
      return latestCapture.current(remote);
    }, 100);
  }, [cancel, enabled, seconds]);

  return {seconds, remaining, timer, cycle, request, cancelRemote};
}
