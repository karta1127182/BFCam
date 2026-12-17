import {loupeLayout, appendEditorHistory, centerEditorPoint, clampEditorPan, clampEditorZoom, zoomFromPinch} from '../src/utils/editorViewport';
import {loupeLayout as iosLoupeLayout, appendEditorHistory as appendIOSHistory} from '../apps/BFCamExpo/src/utils/editorViewport';

test('pinch zoom supports a second finger added after the gesture starts', () => {
  expect(zoomFromPinch(1, 100, 200)).toBe(2);
  expect(zoomFromPinch(2, 100, 50)).toBe(1);
  expect(zoomFromPinch(4, 100, 200)).toBe(5);
  expect(zoomFromPinch(2, 0, 200)).toBe(2);
});

test('editor zoom rejects invalid values and stays between one and five times', () => {
  expect(clampEditorZoom(Number.NaN)).toBe(1);
  expect(clampEditorZoom(.2)).toBe(1);
  expect(clampEditorZoom(8)).toBe(5);
});

test('panning keeps the zoomed photo covering the editor viewport', () => {
  expect(clampEditorPan(500, -500, 2, 300, 400)).toEqual({x: 150, y: -200});
  expect(clampEditorPan(80, -90, 3, 300, 400)).toEqual({x: 80, y: -90});
  expect(clampEditorPan(50, 50, 1, 300, 400)).toEqual({x: 0, y: 0});
  expect(clampEditorPan(Number.NaN, Number.NaN, 2, 300, 400)).toEqual({x: 0, y: 0});
});

test('pixel inspection can pan at source scale beyond the default zoom limit', () => {
  const sourceZoom = 8;
  expect(zoomFromPinch(4, 100, 200, sourceZoom)).toBe(sourceZoom);
  expect(clampEditorPan(2000, -2000, sourceZoom, 300, 400, sourceZoom)).toEqual({x: 1050, y: -1400});
});

test('centers the selected face with rotation and mirroring while keeping the crop covered', () => {
  const viewport = {width: 300, height: 400};
  expect(centerEditorPoint({x: 20, y: -40}, viewport, 2, 0, false)).toEqual({x: -40, y: 80});
  const rotated = centerEditorPoint({x: 20, y: -40}, viewport, 2, 90, true);
  expect(rotated.x).toBeCloseTo(80);
  expect(rotated.y).toBeCloseTo(-40);
  expect(centerEditorPoint({x: 20, y: -40}, viewport, 2, 0, false, 1, -40)).toEqual({x: -40, y: 40});
  expect(centerEditorPoint({x: 500, y: -500}, viewport, 2, 0, false)).toEqual({x: -150, y: 200});
});

test('both editors keep only their 30 most recent history entries, in order', () => {
  const edits = Array.from({length: 36}, (_, index) => index + 1);
  expect(edits.reduce((history, edit) => appendEditorHistory(history, edit), [] as number[])).toEqual(edits.slice(-30));
  expect(edits.reduce((history, edit) => appendIOSHistory(history, edit), [] as number[])).toEqual(edits.slice(-30));
});

test.each([loupeLayout, iosLoupeLayout])('loupe avoids the finger and stays put across the photo centre', layout => {
  const viewport = {width: 320, height: 212};
  const photo = {width: 140, height: 210};
  const first = layout(viewport, photo, {x: 120, y: 12});
  expect(first.left).toBe(8);
  expect(first.top + first.size).toBeLessThan(viewport.height);
  expect(layout(viewport, photo, {x: 68, y: 100}, first)).toBe(first);
  const moved = layout(viewport, photo, {x: 2, y: 158}, first);
  expect(moved.left).toBeGreaterThan(160);
  expect(moved.left + moved.size).toBeLessThan(viewport.width);
  expect(moved.top).toBe(8);
});
