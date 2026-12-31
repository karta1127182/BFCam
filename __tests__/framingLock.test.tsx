import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {useFramingLock as android} from '../src/components/FramingLock';
import {useFramingLock as ios} from '../apps/BFCamExpo/src/components/FramingLock';

jest.mock('../apps/BFCamExpo/node_modules/react', () => jest.requireActual('react'));
jest.mock('../apps/BFCamExpo/node_modules/react-native', () => jest.requireActual('react-native'));
jest.mock('../apps/BFCamExpo/src/i18n/components', () => jest.requireActual('react-native'));

describe.each([android, ios])('confirm framing platform %#', useLock => {
  let state: ReturnType<typeof android>;
  let tree: ReactTestRenderer;
  const reference = {uri: 'preview', image: {width: 1, height: 1, pixels: [1]}, fits: []};
  function Screen({pose, zoom, ready}: {pose: string | null; zoom: string; ready: boolean}) {
    state = useLock(pose, zoom, ready);
    return null;
  }
  function change(zoom: string, pose: string | null = 'portrait', ready = true) {
    act(() => tree.update(<Screen pose={pose} zoom={zoom} ready={ready} />));
  }
  beforeEach(() => {
    jest.useFakeTimers();
    act(() => {tree = create(<Screen pose="portrait" zoom="1" ready />);});
  });
  afterEach(() => {
    act(() => tree.unmount());
    jest.useRealTimers();
  });
  test('free zoom before confirmation, automatic refresh after, no stale frames', () => {
    change('2');
    expect(state.pending).toBe(false);
    expect(state.accepts(5000)).toBe(false);
    act(() => state.confirm());
    expect(state.pending).toBe(true);
    expect(state.accepts(399)).toBe(false);
    const first = state;
    act(() => first.save(401, reference));
    expect(state.background).toBe(reference);
    change('2', 'portrait', false);
    expect(state.background).toBeNull();
    change('3');
    expect(state.pending).toBe(true);
    act(() => first.save(500, reference));
    expect(state.background).toBeNull();
    act(() => state.save(600, {...reference, uri: '3x'}));
    expect(state.background?.uri).toBe('3x');
    change('3', 'other');
    expect(state.background).toBeNull();
    expect(state.pending).toBe(false);
  });
  test('timeout permits retry and clearing cancels the in-flight capture', () => {
    act(() => state.confirm());
    act(() => {jest.advanceTimersByTime(5100);});
    expect(state.failed).toBe(true);
    act(() => state.confirm());
    expect(state.accepts(1)).toBe(false);
    const retry = state;
    change('1', null);
    act(() => retry.save(6000, reference));
    expect(state.background).toBeNull();
    expect(state.pending).toBe(false);
  });
});
