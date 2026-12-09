import {darkCircleMatrix, identity} from '../src/filters';
import {darkCircleLayers} from '../src/filters/manualRetouch';
import {darkCircleMatrix as expoDarkCircleMatrix} from '../apps/BFCamExpo/src/filters';
import {darkCircleLayers as expoDarkCircleLayers} from '../apps/BFCamExpo/src/filters/manualRetouch';

test('leaves zero strength unchanged and preserves white highlights', () => {
  expect(darkCircleMatrix(identity, 0)).toEqual(identity);
  const m = darkCircleMatrix(identity, 1);
  for (const row of [0, 5, 10]) {
    expect(m[row] + m[row + 1] + m[row + 2] + m[row + 4]).toBeCloseTo(1);
    expect(m[row + 4]).toBeGreaterThan(0);
  }
  expect(darkCircleMatrix(identity, NaN)).toEqual(identity);
});
test('feather stays inside the under-eye region with a shared center', () => {
  const layers = darkCircleLayers({x: 100, y: 200, width: 80, height: 30});
  for (const {region, opacity} of layers) {
    expect(region.x + region.width / 2).toBeCloseTo(140);
    expect(region.y + region.height / 2).toBeCloseTo(215);
    expect(region.width).toBeGreaterThan(0);
    expect(region.width).toBeLessThanOrEqual(80);
    expect(opacity).toBeGreaterThanOrEqual(.1);
    expect(opacity).toBeLessThanOrEqual(.25);
  }
  const centerOpacity = 1 - layers.reduce((remaining, layer) => remaining * (1 - layer.opacity), 1);
  expect(centerOpacity).toBeCloseTo(.563, 2);
});

test('the Expo and native variants use the same under-eye color and feathering', () => {
  const region = {x: -4, y: 20, width: 32, height: 10};
  expect(expoDarkCircleLayers(region)).toEqual(darkCircleLayers(region));
  for (const amount of [0, 0.2, 1]) {
    expect(expoDarkCircleMatrix(identity, amount)).toEqual(darkCircleMatrix(identity, amount));
  }
});
