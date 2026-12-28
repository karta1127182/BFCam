import {useCallback, useEffect, useRef, useState} from 'react';
import {Vibration} from 'react-native';

export type Health = {battery: number; free: number};
type Module = {
  cacheShot?(session: string, key: string, path: string): Promise<boolean>;
  cameraHealth?(): Promise<Health>;
  hasRecentFrameRequest?(): Promise<boolean>;
};

export function useShotSession(native?: Module | null) {
  const [session, setSession] = useState<string>();
  const [health, setHealth] = useState<Health>();
  const [recent, setRecent] = useState<string[]>([]);
  const [receipt, setReceipt] = useState<string>();
  const current = useRef(session);
  const changeSession = useCallback((id?: string) => {
    current.current = id;
    setSession(id);
    setRecent([]);
    setHealth(undefined);
    setReceipt(undefined);
  }, []);
  useEffect(() => {
    if (!session || !native?.cameraHealth) return;
    const refresh = () => native.cameraHealth?.().then(info => {
      if (current.current === session) setHealth(info);
    }).catch(() => {});
    refresh();
    const timer = setInterval(refresh, 15000);
    return () => clearInterval(timer);
  }, [native, session]);
  const preview = useCallback(async (path: string) => {
    if (!session || current.current !== session) return;
    const key = String(Date.now());
    setReceipt(key);
    if (await native?.cacheShot?.(session, key, path) && current.current === session) {
      setRecent(list => [key, ...list].slice(0, 10));
    }
  }, [native, session]);
  const connected = async () => !!session && !!await native?.hasRecentFrameRequest?.();
  return {changeSession, preview, receipt, recent, health, connected};
}

export function useShotFeedback(receipt?: string) {
  const last = useRef(receipt);
  useEffect(() => {
    if (receipt && last.current !== receipt) Vibration.vibrate(18);
    last.current = receipt;
  }, [receipt]);
}
