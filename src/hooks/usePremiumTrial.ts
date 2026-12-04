import {useCallback, useEffect, useRef, useState} from 'react';
import {canExportPremium, loadTrialUsage, recordTrialPhoto, remainingTrial, saveTrialUsage, TRIAL_LIMIT, type TrialUsage} from '../store/premiumTrial';
import {androidTrialEnabled, redeemAndroidTrial, syncAndroidTrial} from '../services/androidTrial';
import {closedTesting} from '../store/testingAccess';
import {useStoreBilling} from './useStoreBilling';

export function usePremiumTrial() {
  const billing = useStoreBilling();
  const usage = useRef<TrialUsage>({photoIds: []});
  const unsavedUsage = useRef<TrialUsage | null>(null);
  const remote = useRef<{remaining: number; unlimited: boolean} | null>(null);
  const [unlimited, setUnlimited] = useState(false);
  const [remaining, setRemaining] = useState(TRIAL_LIMIT);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [plansVisible, setPlansVisible] = useState(false);
  const sync = useCallback(async (local: TrialUsage) => {
    if (!androidTrialEnabled || closedTesting) {
      setRemaining(remainingTrial(local));
      return;
    }
    const state = await syncAndroidTrial(local.photoIds);
    const previous = remote.current;
    remote.current = {
      remaining: Math.min(previous?.remaining ?? TRIAL_LIMIT, state.remaining),
      unlimited: Boolean(previous?.unlimited || state.unlimited),
    };
    setRemaining(remote.current.remaining);
    setUnlimited(remote.current.unlimited);
  }, []);
  const reload = useCallback(async () => {
    setStatus('loading');
    try {
      if (unsavedUsage.current) {
        await saveTrialUsage(unsavedUsage.current);
        unsavedUsage.current = null;
      }
      const loadedUsage = await loadTrialUsage();
      usage.current = loadedUsage;
      await sync(loadedUsage);
      setStatus('ready');
    } catch { setStatus('error'); }
  }, [sync]);
  useEffect(() => {reload();}, [reload]);
  const requireAccess = useCallback((photoId?: string) => {
    if (closedTesting || billing.access.active || remote.current?.unlimited) return true;
    if (androidTrialEnabled) {
      if (status === 'ready' && remote.current &&
          (remote.current.remaining > 0 || (photoId && usage.current.photoIds.includes(photoId)))) return true;
      setPlansVisible(true);
      return false;
    }
    if (status === 'ready' && (photoId ? canExportPremium(usage.current, photoId) : remainingTrial(usage.current) > 0)) return true;
    setPlansVisible(true);
    return false;
  }, [status, billing.access.active]);
  // Call only after a successful album save or completed share. Export callers serialize operations.
  const recordExport = useCallback(async (photoId: string) => {
    if (closedTesting || billing.access.active || remote.current?.unlimited) return;
    const previous = usage.current;
    const next = recordTrialPhoto(previous, photoId);
    usage.current = next;
    if (androidTrialEnabled && remote.current && next !== previous) {
      remote.current.remaining = Math.max(0, remote.current.remaining - 1);
      setRemaining(remote.current.remaining);
    } else if (!androidTrialEnabled) {
      setRemaining(remainingTrial(next));
    }
    unsavedUsage.current = next;
    try {
      await saveTrialUsage(next);
      unsavedUsage.current = null;
      if (androidTrialEnabled) await sync(next);
    }
    catch { setStatus('error'); throw new Error('無法保存體驗紀錄'); }
  }, [billing.access.active, sync]);
  const redeemCode = useCallback(async (code: string) => {
    const state = await redeemAndroidTrial(code.trim());
    remote.current = state;
    setUnlimited(state.unlimited);
    setRemaining(state.remaining);
  }, []);
  return {remaining, status, unlimited, redeemCode: androidTrialEnabled && !closedTesting ? redeemCode : undefined, plansVisible, setPlansVisible, requireAccess, recordExport, reload, billing};
}
