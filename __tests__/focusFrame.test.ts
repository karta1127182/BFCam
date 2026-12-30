import {focusBounds, validFocusPoint} from '../src/components/Camera/FocusFrame';

it('centers a hollow frame and keeps every corner inside portrait and landscape previews', () => {
  expect(focusBounds({x: .5, y: .5, width: 320, height: 480})).toEqual({left: 136, top: 216, width: 48, height: 48});
  for (const [width, height] of [[320, 640], [640, 320], [36, 43]]) {
    for (const x of [0, .01, .5, .99, 1]) {
      for (const y of [0, .01, .5, .99, 1]) {
        const bounds = focusBounds({x, y, width, height})!;
        expect(bounds.left).toBeGreaterThanOrEqual(2);
        expect(bounds.top).toBeGreaterThanOrEqual(2);
        expect(bounds.left + bounds.width).toBeLessThanOrEqual(width - 2);
        expect(bounds.top + bounds.height).toBeLessThanOrEqual(height - 2);
      }
    }
  }
});

it('ignores malformed metering positions and unmeasured previews', () => {
  for (const n of [NaN, -1, Infinity, 1.1]) {
    expect(validFocusPoint(n, .5)).toBe(false);
    expect(validFocusPoint(.5, n)).toBe(false);
  }
  expect(focusBounds({x: 0, y: 0, width: 0, height: 400})).toBeNull();
});
