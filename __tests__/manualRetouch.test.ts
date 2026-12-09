import {clipRetouchRegion, addBrushDabs, appendBrushPoint, BRUSH_FEATHER_LAYERS, makeWarpStroke, manualWarpUniforms, MAX_MANUAL_WARPS, smoothingBlurRadius, warpEndFromDrag} from '../src/filters/manualRetouch';
import {skinSmoothingUniforms} from '../src/filters/skinSmoothingModel';

import {eraseManualRetouch as eraseAndroidRetouch, healBlendLayers as androidHealLayers} from '../src/filters/manualRetouch';
import {eraseManualRetouch as eraseIosRetouch, healBlendLayers as iosHealLayers} from '../apps/BFCamExpo/src/filters/manualRetouch';

describe('manual retouch gestures', () => {
  it('maps accumulated drag to source pixels without relying on release coordinates', () => {
    expect(warpEndFromDrag({x: 100, y: 200}, 20, -10, .1, 2, 0, false)).toEqual({x: 200, y: 150});
    expect(warpEndFromDrag({x: 100, y: 200}, 20, -10, .1, 2, 0, true)).toEqual({x: 0, y: 150});
    const rotated = warpEndFromDrag({x: 100, y: 200}, 20, 0, .1, 2, 90, false);
    expect(rotated.x).toBeCloseTo(100); expect(rotated.y).toBeCloseTo(100);
    const mirrored = warpEndFromDrag({x: 100, y: 200}, 20, 0, .1, 2, 90, true);
    expect(mirrored.x).toBeCloseTo(100); expect(mirrored.y).toBeCloseTo(300);
  });
  it('skips brush samples that are too close together', () => {
    const stroke = {tool: 'smoothing' as const, points: [{x: 10, y: 10}], radius: 20, strength: .5};
    expect(appendBrushPoint(stroke, {x: 11, y: 11})).toBe(stroke);
    expect(appendBrushPoint(stroke, {x: 20, y: 10}).points).toHaveLength(2);
  });

  it('fills the gap between fast brush samples at every feather radius', () => {
    for (const layer of BRUSH_FEATHER_LAYERS) {
      const dabs: Array<[number, number, number]> = [];
      addBrushDabs({addCircle: (x, y, radius) => dabs.push([x, y, radius])}, [{x: 0, y: 0}, {x: 100, y: 0}], 10 * layer.radius);
      expect(dabs.length).toBeGreaterThan(2);
      for (let index = 1; index < dabs.length; index++) expect(dabs[index][0] - dabs[index - 1][0]).toBeLessThanOrEqual(dabs[index][2] * .65);
    }
  });

  it('uses bounded edge-aware smoothing parameters at source resolution', () => {
    expect(smoothingBlurRadius(4000, .12)).toBe(6);
    expect(smoothingBlurRadius(4000, .5)).toBe(8);
    expect(skinSmoothingUniforms(8, 2)).toEqual({radius: 8, amount: 1, toneEvening: 0});
    expect(skinSmoothingUniforms(Number.NaN, -1)).toEqual({radius: .5, amount: 0, toneEvening: 0});
    expect(skinSmoothingUniforms(8, .24, 2)).toEqual({radius: 8, amount: .24, toneEvening: 1});
  });

  it('clamps push gestures to a safe local distance', () => {
    const stroke = makeWarpStroke('slimFace', {x: 10, y: 20}, {x: 500, y: -500}, 100, 2);
    expect(stroke.dx).toBe(65);
    expect(stroke.dy).toBe(-65);
    expect(stroke.strength).toBe(1);
  });

  it('uses a stationary local stamp for eyes and nose', () => {
    expect(makeWarpStroke('largeEyes', {x: 12, y: 18}, {x: 40, y: 60}, 20, .5)).toMatchObject({x: 12, y: 18, dx: 0, dy: 0});
  });

  it('keeps earlier pixels deformed when an old edit exceeds the shader limit', () => {
    const strokes = Array.from({length: MAX_MANUAL_WARPS + 3}, (_, index) => makeWarpStroke('chin', {x: index, y: 0}, {x: index + 1, y: 2}, 20, .5));
    const uniforms = manualWarpUniforms(strokes);
    expect(uniforms.manualWarpCount).toBe(MAX_MANUAL_WARPS);
    expect(uniforms.manualWarpPoints[0][0]).toBe(0);
    expect(uniforms.manualWarpPoints[MAX_MANUAL_WARPS - 1][0]).toBe(MAX_MANUAL_WARPS - 1);
  });
});

test('cropped face masks intersect the original face instead of extending into the background', () => {
  expect(clipRetouchRegion({x: -30, y: -20, width: 100, height: 80}, 200, 200))
    .toEqual({x: 0, y: 0, width: 70, height: 60});
  expect(clipRetouchRegion({x: -100, y: 10, width: 50, height: 30}, 200, 200).width).toBe(0);
  expect(clipRetouchRegion({x: 180, y: 190, width: 50, height: 30}, 200, 200))
    .toEqual({x: 180, y: 190, width: 20, height: 10});
});

it.each([eraseAndroidRetouch, eraseIosRetouch])('erases a crossing between sparse samples and preserves untouched layers and history', eraseManualRetouch => {
  const stroke = {tool: 'smoothing' as const, points: [{x: 0, y: 100}, {x: 200, y: 100}], radius: 12, strength: .8};
  const input = {brushStrokes: [stroke], healSpots: [], warpStrokes: []};
  const erased = eraseManualRetouch(input, [{x: 100, y: 0}, {x: 100, y: 200}], 20);
  expect(erased.brushStrokes).toHaveLength(2);
  const [left, right] = erased.brushStrokes;
  expect(left.points.every(point => point.x < 80)).toBe(true);
  expect(right.points.every(point => point.x > 120)).toBe(true);
  expect(left.points[0]).toEqual(stroke.points[0]);
  expect(right.points[right.points.length - 1]).toEqual(stroke.points[1]);
  expect(input.brushStrokes).toEqual([stroke]);
  expect(eraseManualRetouch(input, [{x: 20, y: 20}], 10)).toBe(input);
});

test('Android uses the iOS default healing curve and reaches the selected center strength', () => {
  for (const strength of [0, .35, .8, 1]) {
    const layers = androidHealLayers(1, strength);
    expect(layers).toEqual(iosHealLayers(1, strength));
    const centerAlpha = 1 - layers.reduce((remaining, layer) => remaining * (1 - layer.opacity), 1);
    expect(centerAlpha).toBeCloseTo(strength);
  }
});
