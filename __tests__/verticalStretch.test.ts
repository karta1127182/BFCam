import {defaultVerticalStretch, hasVerticalStretch, previewStretchEdges, sourceStretchY, stretchEdges} from '../src/filters/verticalStretchModel';
import {previewStretchEdges as expoPreviewStretchEdges, stretchEdges as expoStretchEdges} from '../apps/BFCamExpo/src/filters/verticalStretchModel';

test('zero strength is neutral and keeps legacy edits unchanged', () => {
  expect(stretchEdges()).toEqual(stretchEdges(defaultVerticalStretch));
  expect(hasVerticalStretch(stretchEdges())).toBe(false);
  expect(sourceStretchY(.65, stretchEdges())).toBe(.65);
});

test('lengthens a selected section without changing the frame or reversing pixels', () => {
  const selection = {start: .42, end: .8, amount: 1};
  const edges = stretchEdges(selection);
  const [start, end, outStart, outEnd] = edges;
  expect(expoStretchEdges(selection)).toEqual(edges);
  expect(outEnd - outStart).toBeCloseTo((end - start) + .06);
  expect(sourceStretchY(outStart, edges)).toBeCloseTo(start);
  expect(sourceStretchY(outEnd, edges)).toBeCloseTo(end);
  expect(sourceStretchY(.2, edges) - sourceStretchY(.1, edges)).toBeCloseTo(.1);
  expect(sourceStretchY(.99, edges) - sourceStretchY(.94, edges)).toBeCloseTo(.05);
  expect(sourceStretchY(0, edges) + (1 - sourceStretchY(1, edges))).toBeCloseTo(.06);
  for (let index = 1; index <= 100; index++) {
    expect(sourceStretchY(index / 100, edges)).toBeGreaterThan(sourceStretchY((index - 1) / 100, edges));
  }
});

test('a selection covering the frame is neutral and edge selections stay finite', () => {
  expect(hasVerticalStretch(stretchEdges({start: 0, end: 1, amount: 1}))).toBe(false);
  for (const selection of [{start: 0, end: .5, amount: 1}, {start: .5, end: 1, amount: 1}]) {
    const edges = stretchEdges(selection);
    for (let index = 0; index <= 100; index++) expect(Number.isFinite(sourceStretchY(index / 100, edges))).toBe(true);
  }
});

test('uses whole-row offsets outside the stretched region at export size', () => {
  const selection = {start: .53, end: .9, amount: 1};
  const height = 4996;
  const edges = stretchEdges(selection, height);
  expect(expoStretchEdges(selection, height)).toEqual(edges);
  for (const y of [0, 100, height - 101, height - 1]) {
    const sourceRow = sourceStretchY((y + .5) / height, edges) * height - .5;
    expect(sourceRow).toBeCloseTo(Math.round(sourceRow), 8);
  }
  const trim = edges[0] - edges[2] + edges[3] - edges[1];
  expect(trim).toBeLessThanOrEqual(.06);
  expect(hasVerticalStretch(edges)).toBe(true);
});

test('a downscaled preview moves rows outside the guides by whole screen pixels', () => {
  const selection = {start: .53, end: .9, amount: .08};
  const outputHeight = 4996;
  const previewHeight = 420.5;
  const edges = previewStretchEdges(selection, outputHeight, previewHeight);
  expect(expoPreviewStretchEdges(selection, outputHeight, previewHeight)).toEqual(edges);
  expect(previewStretchEdges(selection, outputHeight, outputHeight)).toEqual(stretchEdges(selection, outputHeight));
  expect(hasVerticalStretch(edges)).toBe(true);
  for (const y of [0, 100, 399, 419]) {
    const sourceRow = sourceStretchY((y + .5) / previewHeight, edges) * previewHeight - .5;
    expect(sourceRow).toBeCloseTo(Math.round(sourceRow), 8);
  }
});
