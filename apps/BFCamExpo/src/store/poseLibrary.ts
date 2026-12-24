import AsyncStorage from '@react-native-async-storage/async-storage';
import {useEffect, useSyncExternalStore} from 'react';

const favoritesKey = '@bfcam/favorite-poses/v1';
const recentKey = '@bfcam/recent-poses/v1';
const recentLimit = 12;

function parseIds(raw: string | null): string[] {
  let value: unknown;
  try {
    value = raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
  return Array.isArray(value)
    ? Array.from(new Set(value.filter((id): id is string => typeof id === 'string' && id.length > 0)))
    : [];
}

// One writer per collection, including while the camera is remounting.
function collection(key: string, limit?: number) {
  let ids: string[] = [];
  const listeners = new Set<() => void>();
  const snapshot = () => ids;
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => {listeners.delete(listener);};
  };
  const publish = (next: string[]) => {
    ids = next;
    listeners.forEach(listener => listener());
  };
  let hydrated = false;
  let loading: Promise<void> | undefined;
  let writes = Promise.resolve();
  const persist = () => {
    const json = JSON.stringify(ids);
    writes = writes.then(() => AsyncStorage.setItem(key, json)).catch(() => undefined);
    return writes;
  };
  // Record the requested state, not a toggle against an as-yet unread list.
  const early = new Map<string, boolean>();
  const load = () => {
    if (hydrated) return Promise.resolve();
    loading ??= AsyncStorage.getItem(key).then(raw => {
      const stored = parseIds(raw).filter(id => !early.has(id));
      const changed = early.size > 0;
      early.clear();
      hydrated = true;
      publish([...ids, ...stored].slice(0, limit));
      if (changed) return persist();
    }).catch(() => {
      // A read failure must not replace existing favorites with a partial list.
      loading = undefined;
    });
    return loading;
  };
  const select = (id: string, add: boolean, index = 0) => {
    const rest = ids.filter(item => item !== id);
    if (!hydrated) early.set(id, add);
    if (add) rest.splice(Math.max(0, index), 0, id);
    publish(rest.slice(0, limit));
    return hydrated ? persist() : load();
  };
  return {subscribe, snapshot, load, select};
}

const favorites = collection(favoritesKey);
const recent = collection(recentKey, recentLimit);

export function toggleFavoritePose(id: string) {
  return favorites.select(id, !favorites.snapshot().includes(id));
}

export function restoreFavoritePose(id: string, index: number) {
  if (!favorites.snapshot().includes(id)) return favorites.select(id, true, index);
}

export function rememberPose(id: string) {
  return recent.snapshot()[0] === id ? recent.load() : recent.select(id, true);
}

export function usePoseLibrary() {
  useEffect(() => {
    favorites.load();
    recent.load();
  }, []);
  const favoritePoseIds = useSyncExternalStore(favorites.subscribe, favorites.snapshot);
  const recentPoseIds = useSyncExternalStore(recent.subscribe, recent.snapshot);
  return {favoritePoseIds, recentPoseIds};
}
