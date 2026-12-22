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

async function read(key: string): Promise<unknown> {
  try {
    const value = await AsyncStorage.getItem(key);
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

let loading: Promise<void> | undefined;
export function loadFilterLibrary() {
  loading ??= Promise.all([read(keys.favorites), read(keys.recent), read(keys.strengths)])
    .then(([favorites, recent, stored]) => {
      const strengths: Record<string, number> = {};
      if (stored && typeof stored === 'object') {
        for (const [name, value] of Object.entries(stored)) {
          if (known.has(name) && typeof value === 'number' && value >= 0 && value <= 1) strengths[name] = value;
        }
      }
      library = {favorites: names(favorites), recent: names(recent).slice(0, 12), strengths};
      listeners.forEach(listener => listener());
    });
  return loading;
}

export function useFilterLibrary() {
  useEffect(() => {void loadFilterLibrary();}, []);
  return useSyncExternalStore(subscribe, snapshot);
}

// Serialize changes behind the initial read so fast taps preserve existing favorites.
let pending = Promise.resolve();
function update<K extends keyof Library>(field: K, change: (previous: Library[K]) => Library[K]) {
  return loadFilterLibrary().then(() => {
    const value = change(library[field]);
    library = {...library, [field]: value};
    listeners.forEach(listener => listener());
    pending = pending.then(() => AsyncStorage.setItem(keys[field], JSON.stringify(value))).catch(() => undefined);
    return pending;
  });
}

export function toggleFilterFavorite(name: string) {
  return update('favorites', items => items.includes(name) ? items.filter(item => item !== name) : [name, ...items]);
}

export function rememberFilter(name: string) {
  return update('recent', items => [name, ...items.filter(item => item !== name)].slice(0, 12));
}

export function rememberStrength(index: number, value: number) {
  if (index > 0 && filters[index] && value >= 0 && value <= 1) {
    return update('strengths', values => ({...values, [filters[index].name]: value}));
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
