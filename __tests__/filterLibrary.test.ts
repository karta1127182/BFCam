import AsyncStorage from '@react-native-async-storage/async-storage';
import {filters} from '../src/filters';
import {filterStrengthFor, rememberFilter, rememberStrength, toggleFilterFavorite} from '../src/store/filterLibrary';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => key.includes('favorite') ? '["暖色","暖色","已下架"]' : null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));

it('preserves existing favorites across rapid edits during startup', async () => {
  await Promise.all([toggleFilterFavorite('自然'), toggleFilterFavorite('冷色')]);
  expect(AsyncStorage.setItem).toHaveBeenCalledWith('@bfcam/favorite-filters/v1', '["冷色","自然","暖色"]');
});

it('restores zero strength without affecting other filters', async () => {
  await rememberStrength(2, 0);
  expect(filterStrengthFor(2, .7)).toBe(0);
  expect(filterStrengthFor(3, .7)).toBe(.7);
  expect(AsyncStorage.setItem).toHaveBeenCalledWith('@bfcam/filter-strengths/v1', '{"暖色":0}');
});

it('keeps the twelve most recent distinct selections', async () => {
  const names = filters.slice(1, 15).map(item => item.name);
  await Promise.all([...names, names[6]].map(rememberFilter));
  const expected = [names[6], ...[...names].reverse().filter(name => name !== names[6])].slice(0, 12);
  expect(AsyncStorage.setItem).toHaveBeenLastCalledWith('@bfcam/recent-filters/v1', JSON.stringify(expected));
});
