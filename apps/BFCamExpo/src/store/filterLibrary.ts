import AsyncStorage from '@react-native-async-storage/async-storage';
import {useEffect, useSyncExternalStore} from 'react';
import {filters} from '../filters';

const keys = {
  favorites: '@bfcam/favorite-filters/v1',
  recent: '@bfcam/recent-filters/v1',
  strengths: '@bfcam/filter-strengths/v1',
};
type Library = {favorites: string[]; recent: string[]; strengths: Record<string, number>};
let library: Library = {favorites: [], recent: [], strengths: {}};
const listeners = new Set<() => void>();
const snapshot = () => library;
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {listeners.delete(listener);};
}

const known = new Set<string>(filters.map(filter => filter.name));
function names(value: unknown) {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((item): item is string => typeof item === 'string' && known.has(item)))];
}

function parse(raw: string | null): unknown {
  try {
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function storedStrengths(value: unknown) {
  const result: Record<string, number> = {};
  if (value && typeof value === 'object') {
    for (const [name, strength] of Object.entries(value)) {
      if (known.has(name) && typeof strength === 'number' && strength >= 0 && strength <= 1) {
        result[name] = strength;
      }
    }
  }
  return result;
}

// Failed reads leave only that collection unsaved. Merge local edits on recovery.
function collection<K extends keyof Library>(field: K, decode: (raw: unknown) => Library[K],
  merge: (local: Library[K], stored: Library[K]) => Library[K]) {
  let loaded = false;
  let loading: Promise<void> | undefined;
  let dirty = false;
  let pending = Promise.resolve();
  const publish = (value: Library[K]) => {
    library = {...library, [field]: value};
    listeners.forEach(listener => listener());
  };
  const save = () => {
    const value = library[field];
    pending = pending.then(async () => {
      try {
        await AsyncStorage.setItem(keys[field], JSON.stringify(value));
        if (library[field] === value) dirty = false;
      } catch {
        // Keep dirty so the next mount can retry.
      }
    });
    return pending;
  };
  const load = () => {
    if (loaded) return dirty ? save() : pending;
    loading ??= AsyncStorage.getItem(keys[field]).then(raw => {
      loaded = true;
      const stored = decode(parse(raw));
      publish(dirty ? merge(library[field], stored) : stored);
      if (dirty) return save();
    }, () => {loading = undefined;});
    return loading;
  };
  const update = async (change: (previous: Library[K], ready: boolean) => Library[K]) => {
    if (!loaded) await load();
    dirty = true;
    publish(change(library[field], loaded));
    if (loaded) await save();
  };
  return {load, update};
}

const mergeNames = (local: string[], stored: string[]) => [...new Set([...local, ...stored])];
const removedBeforeLoad = new Set<string>();
const favorites = collection('favorites', names, (local, stored) => {
  const merged = mergeNames(local, stored.filter(name => !removedBeforeLoad.has(name)));
  removedBeforeLoad.clear();
  return merged;
});
const recent = collection('recent', raw => names(raw).slice(0, 12),
  (local, stored) => mergeNames(local, stored).slice(0, 12));
const strengths = collection('strengths', storedStrengths, (local, stored) => ({...stored, ...local}));

export async function loadFilterLibrary() {
  await Promise.all([favorites.load(), recent.load(), strengths.load()]);
}

export function useFilterLibrary() {
  useEffect(() => {void loadFilterLibrary();}, []);
  return useSyncExternalStore(subscribe, snapshot);
}

export function toggleFilterFavorite(name: string) {
  return favorites.update((items, ready) => {
    if (items.includes(name)) {
      if (!ready) removedBeforeLoad.add(name);
      return items.filter(item => item !== name);
    }
    return [name, ...items];
  });
}

export function rememberFilter(name: string) {
  return recent.update(items => [name, ...items.filter(item => item !== name)].slice(0, 12));
}

export function rememberStrength(index: number, value: number) {
  if (index > 0 && filters[index] && value >= 0 && value <= 1) {
    return strengths.update(values => ({...values, [filters[index].name]: value}));
  }
}

export function filterStrengthFor(index: number, current: number) {
  if (index === 0) return current;
  return library.strengths[filters[index].name] ?? (current || 1);
}

export function selectCameraFilter(index: number, current: {index: number; strength: number}) {
  rememberFilter(filters[index].name);
  const strength = current.index === index ? current.strength : filterStrengthFor(index, current.strength);
  return {index, strength};
}
