import {filters, filterCategories, filterMatrix} from '../src/filters';
import {filmStocks, selectFilm} from '../src/filters/film';
import {filters as iosFilters, filterCategories as iosCategories} from '../apps/BFCamExpo/src/filters';

test('EDT-002 appends film without moving saved filter indexes', () => {
  expect(filterCategories[0]).toBe('底片');
  expect(iosCategories).toEqual(filterCategories);
  expect(filters[77].name).toBe('櫻花');
  expect(filters.slice(78).map(f => f.name)).toEqual([
    '奶油 160', '東京 400', '首爾 200', '香港 800', '夏日 100', '巴黎 400', '千禧 CCD', '深夜 800T',
    '京都 100', '沖繩 64', '花漾 160', '琥珀 200', '北歐 400', '洛城 250D', '霓虹 500T', '銀鹽 400',
  ]);
  expect(iosFilters.slice(78)).toEqual(filters.slice(78));
  filters.slice(0, 78).forEach(f => expect(selectFilm(f.name, 1)).toBeUndefined());
});

test('film bypasses zero and invalid strengths and targets the same mid-grey in live preview', () => {
  for (const stock of filmStocks) {
    for (const value of [0, -1, NaN, Infinity]) expect(selectFilm(stock.name, value)).toBeUndefined();
    expect(selectFilm(stock.name, 2)?.strength).toBe(1);
    expect(selectFilm(stock.name, .5)?.strength).toBe(.5);
    const m = filterMatrix(filters.indexOf(stock), 1);
    expect(stock.cube).toHaveLength(108);
    expect(stock.cube.every(Number.isFinite)).toBe(true);
    [0, 5, 10].forEach((row, i) => {
      expect(.5 * (m[row] + m[row+1] + m[row+2]) + m[row+4]).toBeCloseTo(stock.cube[13*4+i], 6);
    });
  }
});
