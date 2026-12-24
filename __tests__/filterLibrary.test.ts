import * as androidLibrary from '../src/store/filterLibrary';
import * as iosLibrary from '../apps/BFCamExpo/src/store/filterLibrary';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {filters} from '../src/filters';
import {filterStrengthFor, rememberFilter, rememberStrength, toggleFilterFavorite} from '../src/store/filterLibrary';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (key: string) => key.includes('favorite') ? '["暖色","暖色","已下架"]' : null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));

jest.mock('../apps/BFCamExpo/node_modules/@react-native-async-storage/async-storage', () =>
  jest.requireMock('@react-native-async-storage/async-storage'));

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

for (const [platform, library] of [['Android', androidLibrary], ['iOS', iosLibrary]] as const) {
  it(`${platform} restores the host filter setting and records remote selections`, async () => {
    await library.loadFilterLibrary();
    await library.rememberStrength(2, .3);
    const warm = library.selectCameraFilter(2, {index: 1, strength: .8});
    expect(warm).toEqual({index: 2, strength: .3});
    expect(library.selectCameraFilter(2, {index: 2, strength: .45}).strength).toBe(.45);
    await library.rememberStrength(3, 0);
    expect(library.selectCameraFilter(3, warm).strength).toBe(0);
    await library.rememberStrength(2, .65);
    expect(library.selectCameraFilter(2, {index: 1, strength: 1}).strength).toBe(.65);
    await library.rememberStrength(1, .8);
    const writes = jest.mocked(AsyncStorage.setItem).mock.calls.filter(([key]) => key.includes('recent'));
    expect(JSON.parse(writes[writes.length - 1][1]).slice(0, 2)).toEqual(['暖色', '冷色']);
  });
}

for (const path of ['../src/store/filterLibrary', '../apps/BFCamExpo/src/store/filterLibrary']) {
  it(path + ' recovers failed reads independently and retries an unsaved strength', async () => {
    await jest.isolateModulesAsync(async () => {
      const storage = require('@react-native-async-storage/async-storage');
      const lib: typeof androidLibrary = require(path);
      storage.getItem.mockImplementation(async (key: string) => {
        if (key.includes('favorite')) throw new Error('unavailable');
        return key.includes('strengths') ? '{"自然":0.4}' : null;
      });
      storage.setItem.mockClear();
      await lib.loadFilterLibrary();
      await lib.toggleFilterFavorite('冷色');
      await lib.toggleFilterFavorite('暖色');
      await lib.toggleFilterFavorite('暖色');
      expect(storage.setItem).not.toHaveBeenCalled();
      storage.setItem.mockRejectedValueOnce(new Error('write failed'));
      await lib.rememberStrength(2, 0);
      storage.setItem.mockClear();
      storage.getItem.mockResolvedValue('["自然","暖色"]');
      await lib.loadFilterLibrary();
      expect(storage.setItem).toHaveBeenCalledWith('@bfcam/filter-strengths/v1', '{"自然":0.4,"暖色":0}');
      expect(storage.setItem).toHaveBeenCalledWith('@bfcam/favorite-filters/v1', '["冷色","自然"]');
    });
  });
}
