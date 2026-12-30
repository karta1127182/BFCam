import {useCallback, useEffect, useRef, useState} from 'react';
import {AppState} from 'react-native';
import {loadTrialUsage, recordTrialPhoto, remainingTrial, saveTrialUsage, trialPhotoDigest, TRIAL_LIMIT, type TrialUsage} from '../store/premiumTrial';
import {syncIosTrial} from '../services/iosTrial';
import {closedTesting} from '../store/testingAccess';
import {useStoreBilling} from './useStoreBilling';

export function usePremiumTrial() {
  const billing = useStoreBilling();
  const usage = useRef<TrialUsage>({photoIds: []});
  const unsavedUsage = useRef<TrialUsage | null>(null);
  const balance = useRef(TRIAL_LIMIT);
  const syncRevision = useRef(0);
  const loading = useRef(false);
  const [unlimited, setUnlimited] = useState(false);
  const [remaining, setRemaining] = useState(TRIAL_LIMIT);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [plansVisible, setPlansVisible] = useState(false);
  const sync = useCallback(async (local: TrialUsage, revision: number) => {
    const state = await syncIosTrial(local);
    if (revision !== syncRevision.current) return;
    balance.current = Math.min(balance.current, remainingTrial(local), state.remaining);
    setRemaining(balance.current);
    setUnlimited(state.unlimited);
  }, []);
  // Each request contains the full ledger. A late response must not undo a newer sync.
  const syncSavedUsage = useCallback((local: TrialUsage) => {
    const revision = ++syncRevision.current;
    sync(local, revision).catch(() => {
      if (revision === syncRevision.current) setStatus('error');
    });
  }, [sync]);
  const reload = useCallback(async () => {
    if (loading.current || closedTesting) return;
    loading.current = true;
    const revision = ++syncRevision.current;
    setStatus('loading');
    try {
      if (unsavedUsage.current) {
        await saveTrialUsage(unsavedUsage.current);
        unsavedUsage.current = null;
      }
      usage.current = await loadTrialUsage();
      await sync(usage.current, revision);
      setStatus('ready');
    } catch {
      setStatus('error');
    } finally {
      loading.current = false;
    }
  }, [sync]);
  useEffect(() => {reload();}, [reload]);
  useEffect(() => {
    if (status !== 'error') return;
    const subscription = AppState.addEventListener('change', next => {
      if (next === 'active') reload();
    });
    return () => subscription.remove();
  }, [reload, status]);
  const requireAccess = useCallback((photoId?: string) => {
    if (closedTesting || billing.access.active || unlimited) return true;
    if (status === 'ready' && (balance.current > 0 ||
        (photoId && usage.current.photoIds.includes(trialPhotoDigest(photoId))))) return true;
    setPlansVisible(true);
    return false;
  }, [status, billing.access.active, unlimited]);
  // Call only after a successful album save or completed share. Export callers serialize operations.
  const recordExport = useCallback(async (photoId: string) => {
    if (closedTesting || billing.access.active || unlimited) return;
    const next = recordTrialPhoto(usage.current, trialPhotoDigest(photoId));
    if (next === usage.current) return;
    usage.current = next;
    balance.current = Math.max(0, balance.current - 1);
    setRemaining(balance.current);
    // Retire an older callback before starting the asynchronous disk write.
    syncRevision.current++;
    unsavedUsage.current = next;
    try {
      usage.current = await saveTrialUsage(next);
      unsavedUsage.current = null;
      syncSavedUsage(usage.current);
    } catch {
      setStatus('error');
      throw new Error('無法保存體驗紀錄');
    }
  }, [billing.access.active, unlimited, syncSavedUsage]);
  return {remaining, status, unlimited, plansVisible, setPlansVisible, requireAccess, recordExport, reload, billing};
}
