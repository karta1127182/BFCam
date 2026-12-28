import {FilmRecommendation as IOSRow} from '../apps/BFCamExpo/src/components/RecommendationPanel/FilmRecommendation';
import {filters as androidFilters} from '../src/filters';
import {filters as iosFilters} from '../apps/BFCamExpo/src/filters';
jest.mock('../apps/BFCamExpo/node_modules/react-native', () => jest.requireActual('react-native'));
jest.mock('../apps/BFCamExpo/src/i18n/components', () => jest.requireActual('../src/i18n/components'));
import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import * as android from '../src/filters/filmRecommendation';
import * as ios from '../apps/BFCamExpo/src/filters/filmRecommendation';
import {filmStocks} from '../src/filters/film';
import {filmStocks as iosStocks} from '../apps/BFCamExpo/src/filters/film';
import {useFilmRecommendation as androidHook} from '../src/hooks/useFilmRecommendation';
import {useFilmRecommendation as iosHook} from '../apps/BFCamExpo/src/hooks/useFilmRecommendation';
import {FilmRecommendation} from '../src/components/RecommendationPanel/FilmRecommendation';
import {Pressable} from '../src/i18n/components';

jest.mock('../apps/BFCamExpo/node_modules/react', () => jest.requireActual('react'));

const day = {brightness: 170, warmth: 5, sky: 0};
const dark = {...day, brightness: 50};

for (const [platform, model, useFilms, stocks] of [
  ['Android', android, androidHook, filmStocks],
  ['iOS', ios, iosHook, iosStocks],
] as const) {
  describe(platform, () => {
    test.each([
      [day, 1, '', false, false, '奶油 160', .75],
      [day, 0, 'Street', false, false, '東京 400', .70],
      [day, 1, 'Room', true, false, '首爾 200', .65],
      [dark, 0, 'Night market', false, false, '香港 800', .80],
      [{...day, sky: .3}, 0, '', false, false, '夏日 100', .85],
      [{...day, warmth: 30}, 2, 'Sunset', false, false, '巴黎 400', .70],
      [dark, 3, 'Party', false, true, '千禧 CCD', .80],
      [dark, 0, 'Neon', false, false, '深夜 800T', .85],
      [day, 0, 'Forest', false, false, '京都 100', .8],
      [{...day, sky: .25}, 0, 'Beach', false, false, '沖繩 64', .75],
      [day, 1, 'Flower', false, false, '花漾 160', .7],
      [{...day, warmth: 19}, 0, 'Coffee', false, false, '琥珀 200', .7],
      [day, 0, 'Snow', false, false, '北歐 400', .8],
      [day, 0, 'Highway', false, false, '洛城 250D', .75],
      [{...dark, warmth: -15}, 0, 'Neon', false, false, '霓虹 500T', .8],
      [day, 0, 'Monochrome architecture', false, false, '銀鹽 400', 1],
      [day, 1, 'Bride', false, false, '白紗 100', .65],
      [{...day, brightness: 130}, 0, 'Umbrella', false, false, '雨巷 400', .75],
      [day, 0, 'Autumn foliage', false, false, '紅葉 200', .75],
      [day, 0, 'Waterfall', false, false, '翡翠 64', .8],
      [day, 0, 'Twilight', false, false, '暮紫 320', .7],
      [dark, 2, 'Concert', false, false, '舞台 1600', .75],
      [day, 1, 'Black and white', false, false, '柔銀 125', 1],
      [day, 0, 'Desert', false, false, '沙丘 50', .8],
    ] as const)('%s %s %s → %s %s %s', (light, people, text, front, flash, name, strength) => {
      const next = model.recommendStock(light, {people, labels: [{text, confidence: .9}]}, front, flash);
      const observe = model.createFilmTracker();
      expect(observe(next, 0)).toBeUndefined();
      const list = observe(next, 650)!;
      expect(list[0]).toEqual({name, strength});
      expect(new Set(list.map(item => item.name)).size).toBe(3);
      list.forEach(item => expect(stocks.some(stock => stock.name === item.name)).toBe(true));
    });

    it('holds through jitter, missing frames and late samples until sustained change', () => {
      const track = model.createFilmTracker();
      track('cream', 0);
      expect(track('cream', 400)?.[0].name).toBe('奶油 160');
      [500, 1300, 2200].forEach(t => expect(track('night', t)).toBeUndefined());
      for (let i = 0; i < 18; i++) expect(track(i % 2 ? 'night' : 'cream', 3000 + 500 * i)).toBeUndefined();
      expect(track('night', 20000)).toBeUndefined();
      expect(track('night', 20500)).toBeUndefined();
      expect(track('cream', 20400)).toBeUndefined();
      expect(track('night', 21500)?.[0].name).toBe('深夜 800T');
      expect(track('night', 40000)).toBeUndefined();
    });

    it('keeps the same list on loss and dismisses for one smart session only', () => {
      let api!: ReturnType<typeof useFilms>;
      function Camera({active}: {active: boolean}) {
        api = useFilms(active, false, false);
        return null;
      }
      let root!: ReactTestRenderer;
      act(() => { root = create(<Camera active={false} />); });
      act(() => api.hideFilms());
      act(() => root.update(<Camera active />));
      expect(api.showFilms).toBe(true);
      const frame = {width: 1, height: 1, pixels: [170], filmLight: day};
      act(() => { api.observeFilm(frame, 0, 1); api.observeFilm(frame, 650, 1); });
      const previous = api.films;
      expect(previous[0].name).toBe('奶油 160');
      act(() => { api.observeFilm(null, 30000); api.observeFilm(frame, 30500, 0); });
      expect(api.films).toBe(previous);
      act(() => api.hideFilms());
      expect(api.showFilms).toBe(false);
      act(() => root.update(<Camera active={false} />));
      act(() => root.update(<Camera active />));
      expect(api.showFilms).toBe(true);
      expect(api.films).toEqual([]);
      act(() => root.unmount());
    });
  });
}

it('only applies the explicitly chosen film even if the scene changes while browsing', () => {
  const apply = jest.fn();
  const row = (name: string) => <FilmRecommendation films={[{name, strength: .7}, {name: name + '2', strength: .8}]}
    bottom={68} disabled={false} onHide={jest.fn()} onPreview={jest.fn()} onApply={apply} />;
  let root!: ReactTestRenderer;
  act(() => { root = create(row('A')); });
  const buttons = () => root.root.findAllByType(Pressable);
  act(() => buttons()[0].props.onPress());
  act(() => root.update(row('B')));
  expect(apply).not.toHaveBeenCalled();
  act(() => buttons()[1].props.onPress());
  expect(apply).toHaveBeenCalledWith({name: 'A2', strength: .8});
  act(() => root.unmount());
});

for (const [platform, Row, filters] of [
  ['Android', FilmRecommendation, androidFilters],
  ['iOS', IOSRow, iosFilters],
] as const) {
  it(platform + ' previews each tapped recommendation without committing and restores on close', () => {
    const preview = jest.fn();
    const apply = jest.fn();
    const films = [{name: '奶油 160', strength: .75}, {name: '東京 400', strength: .7}, {name: '香港 800', strength: .8}];
    let root!: ReactTestRenderer;
    const row = (choices: typeof films) => <Row films={choices} bottom={68} disabled={false}
      onPreview={preview} onHide={() => root.unmount()} onApply={apply} />;
    act(() => {root = create(row(films));});
    const tap = (index: number) => act(() => {root.root.findAllByType(Pressable)[index].props.onPress();});
    expect(preview).toHaveBeenCalledTimes(1);
    const latest = [{name: '夏日 100', strength: .85}, ...films.slice(1)];
    tap(0);
    act(() => root.update(row(latest)));
    tap(0);
    tap(0);
    expect(preview.mock.calls).toEqual([...films, latest[0]].map(choice => [
      {index: filters.findIndex(filter => filter.name === choice.name), strength: choice.strength},
    ]));
    act(() => root.update(row(films)));
    expect(preview).toHaveBeenLastCalledWith({index: filters.findIndex(filter => filter.name === films[0].name), strength: films[0].strength});
    expect(apply).not.toHaveBeenCalled();
    tap(2);
    expect(preview).toHaveBeenLastCalledWith(null);
    expect(apply).not.toHaveBeenCalled();
  });
}

test('each pose has three distinct, available stocks on both platforms', () => {
  const {selectablePoseCatalog} = require('../src/silhouettes/catalog') as typeof import('../src/silhouettes/catalog');
  for (const {id} of selectablePoseCatalog) {
    const result = android.poseStocks(id, []);
    expect(result).toEqual(ios.poseStocks(id, []));
    expect(new Set(result.map(f => f.name)).size).toBe(3);
    expect(result.every(f => androidFilters.some(a => a.name === f.name) && iosFilters.some(a => a.name === f.name))).toBe(true);
  }
  expect(android.poseStocks('ref-acc-watch', [], true)[0].name).toBe('深夜 800T');
});

test.each([FilmRecommendation, IOSRow])('pose stock remains a suggestion until applied', async Row => {
  const preview = jest.fn();
  const apply = jest.fn();
  const films = android.poseStocks('headshot', []);
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(<Row passive films={films} bottom={68} onHide={jest.fn()} disabled={false} onPreview={preview} onApply={apply} />);});
  await act(async () => tree.root.findAllByType(Pressable)[0].props.onPress());
  expect(preview.mock.calls.every(([value]) => value === null)).toBe(true);
  expect(apply).not.toHaveBeenCalled();
  await act(async () => tree.root.findAllByType(Pressable)[1].props.onPress());
  expect(apply).toHaveBeenCalledWith(films[1]);
  await act(async () => tree.unmount());
});
