import {scoreFaceComposition} from '../src/utils/compositionScore';
import {getCompositionTemplate} from '../src/templates';

test('returns no score before the one-shot face detection has a result', () => {
  expect(scoreFaceComposition([], getCompositionTemplate('centered'))).toBeNull();
});

test('scores a centered safely framed face higher than an edge-cut face', () => {
  const template = getCompositionTemplate('centered');
  const centered = scoreFaceComposition([{x: .43, y: .23, width: .14, height: .17}], template)!;
  const cutOff = scoreFaceComposition([{x: -.02, y: .01, width: .22, height: .25}], template)!;
  expect(centered.total).toBeGreaterThan(cutOff.total);
  expect(centered.total).toBeGreaterThanOrEqual(80);
  expect(cutOff.safety).toBe(0);
  expect(cutOff.hint).toContain('安全空間');
});

test('composition score always stays within its declared range', () => {
  const result = scoreFaceComposition([{x: 10, y: 10, width: 5, height: 5}], getCompositionTemplate('rule-of-thirds'))!;
  expect(result.total).toBeGreaterThanOrEqual(0);
  expect(result.total).toBeLessThanOrEqual(100);
  expect(result.position).toBeLessThanOrEqual(50);
  expect(result.size).toBeLessThanOrEqual(25);
  expect(result.safety).toBeLessThanOrEqual(25);
});

// Use a central target to exercise each direction without edge warnings.
test.each([
  [-.2, 0, '右'],
  [.2, 0, '左'],
  [0, -.2, '下'],
  [0, .2, '上'],
  [.1, -.2, '下'],
  [-.2, .1, '右'],
  [.16, .16, '左'],
])('guides the subject toward the target for offset (%s, %s)', (dx, dy, direction) => {
  const base = getCompositionTemplate('centered');
  const template = {...base, silhouette: {...base.silhouette, y: .704, height: .68}};
  const result = scoreFaceComposition([{x: .4 + dx, y: .4 + dy, width: .2, height: .2}], template)!;
  expect(result.position).toBeLessThan(32);
  expect(result.hint).toBe('人物往' + direction + '一點。');
});

test('edge safety guidance takes priority over positional correction', () => {
  const result = scoreFaceComposition([{x: -.02, y: .5, width: .2, height: .2}], getCompositionTemplate('centered'))!;
  expect(result.hint).toBe(scoreFaceComposition([{x: -.02, y: .01, width: .22, height: .25}], getCompositionTemplate('centered'))!.hint);
});

test('edge guidance moves inward and backs up for opposite edges', () => {
  const template = getCompositionTemplate('centered');
  const face = (x: number, y: number, width = .2) => ({x, y, width, height: .2});
  const hint = (bounds: ReturnType<typeof face>) => scoreFaceComposition([bounds], template)!.hint;
  expect(hint(face(.01, .3))).toBe('左側安全空間不足，人物往右一點。');
  expect(hint(face(.79, .3))).toBe('右側安全空間不足，人物往左一點。');
  expect(hint(face(.4, .01))).toBe('頭頂安全空間不足，人物往下一點。');
  expect(hint(face(.4, .79))).toBe('下方安全空間不足，人物往上一點。');
  expect(hint(face(.01, .3, .98))).toBe('稍微拉遠一點。');
});

test('small diagonal jitter retains the direction until the dominant axis changes', () => {
  const base = getCompositionTemplate('centered');
  const template = {...base, silhouette: {...base.silhouette, y: .704, height: .68}};
  const score = (y: number, previous = '') => scoreFaceComposition([{x: .6, y, width: .2, height: .2}], template, previous)!;
  expect(score(.61, '人物往左一點。').hint).toBe('人物往左一點。');
  expect(score(.65, '人物往左一點。').hint).toBe('人物往上一點。');
  expect(score(.61).hint).toBe('人物往上一點。');
  expect(score(.61).total).toBe(score(.61, '人物往左一點。').total);
});
