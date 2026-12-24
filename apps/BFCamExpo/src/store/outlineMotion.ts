import AsyncStorage from '@react-native-async-storage/async-storage';
import {useEffect, useState, useSyncExternalStore} from 'react';
import {AccessibilityInfo} from 'react-native';

const key = '@bfcam/outline-motion/v1';
let enabled: boolean | undefined;
let loading: Promise<void> | undefined;
let pending = Promise.resolve();
const listeners = new Set<() => void>();
const snapshot = () => enabled;
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {listeners.delete(listener);};
}
function publish(value: boolean) {
  enabled = value;
  listeners.forEach(listener => listener());
}
function load() {
  if (enabled !== undefined) return;
  loading ??= AsyncStorage.getItem(key).then(value => {
    if (enabled === undefined) publish(value !== 'off');
  }).catch(() => {
    loading = undefined;
    if (enabled === undefined) publish(true);
  });
}

export function toggleOutlineMotion() {
  const next = !(enabled ?? true);
  publish(next);
  pending = pending.then(() => AsyncStorage.setItem(key, next ? 'on' : 'off')).catch(() => undefined);
  return pending;
}

export function useOutlineMotion() {
  const setting = useSyncExternalStore(subscribe, snapshot);
  const [reduced, setReduced] = useState<boolean>();
  useEffect(() => {
    load();
    let awaiting = true;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      awaiting = false;
      setReduced(value);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (awaiting) setReduced(value);
    }).catch(() => {if (awaiting) setReduced(true);});
    return () => {awaiting = false; subscription.remove();};
  }, []);
  return {active: reduced === false && setting === true, reduced: reduced === true};
}
