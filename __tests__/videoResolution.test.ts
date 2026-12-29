import {videoResolutionAction} from '../src/utils/videoResolution';

const fhd = {width: 1080, height: 1920};
const hd = {width: 720, height: 1280};

it('allows exact portrait and landscape video dimensions', () => {
  expect(videoResolutionAction(fhd, {width: 1920, height: 1080}, true)).toBe('ready');
  expect(videoResolutionAction(hd, hd, false)).toBe('ready');
});

it('retries a downgraded output once and allows a recovered stream', () => {
  expect(videoResolutionAction(fhd, hd, true)).toBe('retryWithoutTracking');
  expect(videoResolutionAction(fhd, hd, false)).toBe('unavailable');
  expect(videoResolutionAction(fhd, fhd, false)).toBe('ready');
});

it('blocks unknown sizes, a different aspect ratio and unwanted upgrades', () => {
  expect(videoResolutionAction(fhd, undefined, false)).toBe('unavailable');
  expect(videoResolutionAction(fhd, {width: 1440, height: 1080}, false)).toBe('unavailable');
  expect(videoResolutionAction(hd, fhd, false)).toBe('unavailable');
});
