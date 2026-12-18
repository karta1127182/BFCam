import {initialCameraZoom as iosInitialZoom} from '../apps/BFCamExpo/src/utils/zoom';
import {initialCameraZoom as androidInitialZoom, cameraMaximumZoom, cameraZoomDisplayMultiplier, cameraZoomOptions} from '../src/utils/zoom';

describe('native camera zoom', () => {
  it('derives a constant lens multiplier from current zoom, not the displayed ratio', () => {
    expect(cameraZoomDisplayMultiplier(1, 2)).toBe(.5);
    expect(cameraZoomDisplayMultiplier(2, 2)).toBe(1);
    expect(cameraZoomDisplayMultiplier(0, 0)).toBe(1);
  });
  it('shows a real sub-1x minimum and sorts presets', () => {
    expect(cameraZoomOptions(.6, 10, 1)).toEqual([.6, 1, 2, 3, 5, 10]);
    expect(cameraZoomOptions(1, 20, .5)).toEqual([1, 1.2, 2, 4, 6, 10, 20]);
  });
  it('does not invent 0.5x when the camera only supports 1x and above', () => {
    expect(cameraZoomOptions(1, 3, 1)).toEqual([1, 2, 3]);
  });
});

test('limits displayed zoom to 10x without truncating a multi-camera to 5x', () => {
  expect(cameraMaximumZoom(1, 40, .5)).toBe(20);
  expect(cameraMaximumZoom(1, 8, 1)).toBe(8);
  expect(cameraMaximumZoom(1, 40, 1)).toBe(10);
  expect(cameraZoomOptions(.5, 10, 1)[0]).toBe(.5);
});

describe.each([
  ['Android', androidInitialZoom],
  ['iOS', iosInitialZoom],
] as const)('%s camera startup', (_, initialZoom) => {
  it('starts at displayed 1× across physical and virtual cameras', () => {
    for (const factor of [1, .5, .6]) {
      expect(initialZoom(1, 10, factor, false) * factor).toBeCloseTo(1);
    }
    expect(initialZoom(.5, 10, 1, false)).toBe(1);
  });
  it('keeps manually selected lenses at their native minimum', () => {
    expect(initialZoom(1, 10, .5, true)).toBe(1);
    expect(initialZoom(1, 10, 3, true)).toBe(1);
  });
  it('respects the available zoom range', () => {
    expect(initialZoom(1, 1.5, .5, false)).toBe(1.5);
    expect(initialZoom(1.2, 10, 1, false)).toBe(1.2);
  });
});
