import {buildFaceReshapeUniforms, mapOutputPointToReshapeSource, MAX_RESHAPE_FACES, reshapePreviewBounds} from '../src/filters/faceReshapeModel';
import {batchManualWarps, MAX_MANUAL_WARPS} from '../src/filters/manualRetouch';
import {initialRetouch, type FaceRetouchSettings, type ManualWarpStroke} from '../src/filters';

const face = (overrides: Partial<FaceRetouchSettings> = {}): FaceRetouchSettings => ({
  region: {x: 10, y: 20, width: 100, height: 140},
  eyes: [{x: 30, y: 55, width: 20, height: 12}, {x: 70, y: 55, width: 20, height: 12}],
  nose: {x: 48, y: 70, width: 24, height: 34},
  underEyes: [],
  ...initialRetouch,
  ...overrides,
});

test('keeps every face independent and maps feature centres for the shader', () => {
  const uniforms = buildFaceReshapeUniforms([face({slimFace: .3}), face({region: {x: 210, y: 40, width: 80, height: 120}, largeEyes: .45})], 3);
  expect(uniforms.faceCount).toBe(2);
  expect(uniforms.pixelScale).toBe(3);
  expect((uniforms.faceRects as number[][])[0]).toEqual([10, 20, 100, 140]);
  expect((uniforms.faceRects as number[][])[1]).toEqual([210, 40, 80, 120]);
  expect((uniforms.reshapeAmounts as number[][])[0]).toEqual([.3, 0, 0, 0]);
  expect((uniforms.reshapeAmounts as number[][])[1]).toEqual([0, 0, .45, 0]);
  expect((uniforms.leftEyes as number[][])[0].slice(0, 2)).toEqual([40, 61]);
});

test('clamps malformed input and limits the shader workload', () => {
  const faces = Array.from({length: MAX_RESHAPE_FACES + 3}, (_, index) => face({region: {x: index, y: NaN, width: -10, height: 120}, slimFace: index === 0 ? 4 : .2, chin: -1, smallNose: Number.NaN}));
  const uniforms = buildFaceReshapeUniforms(faces, Number.NaN);
  expect(uniforms.faceCount).toBe(MAX_RESHAPE_FACES);
  expect(uniforms.pixelScale).toBe(1);
  expect((uniforms.faceRects as number[][])[0]).toEqual([0, 0, 0, 120]);
  expect((uniforms.reshapeAmounts as number[][])[0]).toEqual([1, 0, 0, 0]);
  expect((uniforms.faceRects as number[][])).toHaveLength(MAX_RESHAPE_FACES);
});

test('excludes faces without reshape edits', () => {
  const uniforms = buildFaceReshapeUniforms([face({smoothing: .8}), face({whitening: .5})]);
  expect(uniforms.faceCount).toBe(0);
  expect((uniforms.faceRects as number[][]).every(values => values.every(value => value === 0))).toBe(true);
});

test('local reshape uses only the active stroke region and leaves the rest outside the clip', () => {
  const base = {...buildFaceReshapeUniforms([]), manualWarpCount: 0, manualWarpPoints: [], manualWarpVectors: []};
  expect(reshapePreviewBounds([base])).toBeUndefined();
  const bounds = reshapePreviewBounds([{...base, manualWarpCount: 1,
    manualWarpPoints: [[100, 130, 14, 3]], manualWarpVectors: [[0, 0, 1, 0]],
  }])!;
  expect(bounds.x).toBeGreaterThan(70);
  expect(bounds.x).toBeLessThan(86);
  expect(bounds.x + bounds.width).toBeGreaterThan(114);
  expect(bounds.x + bounds.width).toBeLessThan(130);
});


test('maps a brush tap back to the source pixel sampled by an existing push', () => {
  const stroke = {tool: 'slimFace' as const, x: 90, y: 110, dx: 40, dy: -20, radius: 100, strength: .8};
  const visibleCenter = {x: 106, y: 102};
  expect(mapOutputPointToReshapeSource(visibleCenter, [], [stroke])).toEqual({x: 74, y: 118});
  const background = {x: 260, y: 300};
  expect(mapOutputPointToReshapeSource(background, [], [stroke])).toEqual(background);
});

test('keeps a later warp batch in the preview touch mapping', () => {
  const point = {x: 202, y: 200};
  const early: ManualWarpStroke = {tool: 'largeEyes', x: 0, y: 0, dx: 0, dy: 0, radius: 12, strength: 1};
  const late = {...early, x: 200, y: 200};
  const strokes = [...Array.from({length: MAX_MANUAL_WARPS}, () => early), late];
  const batches = batchManualWarps(strokes);

  expect(batches.map(batch => batch.length)).toEqual([MAX_MANUAL_WARPS, 1]);
  expect(mapOutputPointToReshapeSource(point, [], batches[0])).toEqual(point);
  expect(mapOutputPointToReshapeSource(point, [], strokes)).toEqual(mapOutputPointToReshapeSource(point, [], [late]));
  expect(mapOutputPointToReshapeSource(point, [], strokes).x).toBeLessThan(point.x);
});
