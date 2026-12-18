import {filters, filterCategories, filterMatrix, selectPhotoFilter} from '../src/filters';
import {filters as iosFilters, filterCategories as iosCategories, selectPhotoFilter as selectIOSPhotoFilter} from '../apps/BFCamExpo/src/filters';

test('EDT-002 appends film without moving saved filter indexes', () => {
  expect(filterCategories[0]).toBe('底片');
  expect(iosCategories).toEqual(filterCategories);
  expect(filters[77].name).toBe('櫻花');
  expect(filters.slice(78).map(f => f.name)).toEqual([
    '奶油 160', '東京 400', '首爾 200', '香港 800', '夏日 100', '巴黎 400', '千禧 CCD', '深夜 800T',
    '京都 100', '沖繩 64', '花漾 160', '琥珀 200', '北歐 400', '洛城 250D', '霓虹 500T', '銀鹽 400',
    '白紗 100', '雨巷 400', '紅葉 200', '翡翠 64', '暮紫 320', '舞台 1600', '柔銀 125', '沙丘 50',
  ]);
  expect(iosFilters).toEqual(filters);
});

test('all 101 looks use the photo grade on both platforms and bypass zero strength', () => {
  expect(filters).toHaveLength(102);
  for (const index of [-1, 0, filters.length]) {
    expect(selectPhotoFilter(index, 1)).toBeUndefined();
  }
  for (let index = 1; index < filters.length; index++) {
    for (const value of [0, -1, NaN, Infinity]) expect(selectPhotoFilter(index, value)).toBeUndefined();
    expect(selectPhotoFilter(index, 2)?.strength).toBe(1);
    const liveMatrix = filterMatrix(index, 1);
    selectPhotoFilter(index, 1)!.stock.matrix.forEach((value, i) => expect(value).toBeCloseTo(liveMatrix[i], 12));
    expect(selectPhotoFilter(index, .5)).toEqual({stock: filters[index], strength: .5});
    expect(selectIOSPhotoFilter(index, .5)).toEqual(selectPhotoFilter(index, .5));
  }
});
