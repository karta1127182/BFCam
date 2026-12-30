import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Animated} from 'react-native';
import {BackgroundReferenceLayer, useBackgroundMatch} from '../src/components/BackgroundReferenceLayer';

test('background fades out, returns on drift, and expires when preview stops', () => {
  jest.useFakeTimers();
  const timing = jest.spyOn(Animated, 'timing').mockImplementation(() => ({
    start: jest.fn(), stop: jest.fn(), reset: jest.fn(),
  }));
  const ref = {width: 64, height: 64, pixels: Array.from({length: 4096}, (_, i) => i % 16 < 8 ? 20 : 230)};
  const drift = {...ref, pixels: ref.pixels.map(() => 100)};
  let observe!: ReturnType<typeof useBackgroundMatch>['observeBackground'];
  function Preview() {
    const match = useBackgroundMatch(ref);
    observe = match.observeBackground;
    return <BackgroundReferenceLayer uri="file:///ref.jpg" mirrored={false} targetOpacity={match.backgroundOpacity} />;
  }
  let tree: ReactTestRenderer | undefined;
  try {
    act(() => {tree = create(<Preview />);});
    for (const frame of [ref, drift, ref]) act(() => {observe(frame);});
    act(() => {jest.advanceTimersByTime(2700);});
    expect(timing.mock.calls.map(([, config]) => config.toValue)).toEqual([.3, 0, .3, 0, .3]);
  } finally {
    act(() => tree?.unmount());
    timing.mockRestore();
    jest.useRealTimers();
  }
});

test('an active countdown tolerates hand movement but cannot start in the hold band', () => {
  jest.useFakeTimers();
  const ref = {width: 80, height: 80, pixels: Array.from({length: 6400}, (_, i) =>
    Math.round(128 + 110 * Math.sin(i * i * .007)))};
  const shift = (dx: number) => ({...ref, pixels: ref.pixels.map((_, i) => i % 80 < dx ? 0 : ref.pixels[i - dx])});
  let match!: ReturnType<typeof useBackgroundMatch>;
  function Preview() {
    match = useBackgroundMatch(ref);
    return null;
  }
  let tree: ReactTestRenderer | undefined;
  const sample = (dx: number, running: boolean) => {
    let allowed = false;
    act(() => {allowed = match.observeBackground(shift(dx), running);});
    return allowed;
  };
  try {
    act(() => {tree = create(<Preview />);});
    expect(sample(4, false)).toBe(false);
    expect(sample(2, false)).toBe(true);
    expect(sample(4, true)).toBe(true);
    expect(match.backgroundOpacity).toBeCloseTo(.067);
    expect(sample(7, true)).toBe(true);
    jest.advanceTimersByTime(400);
    expect(sample(4, true)).toBe(true);
    expect(match.cancelBackgroundAt.current).toBeNull();
    expect(sample(7, true)).toBe(true);
    jest.advanceTimersByTime(500);
    expect(sample(7, true)).toBe(false);
    expect(sample(4, false)).toBe(false);
    expect(sample(0, false)).toBe(true);
    const covered = {...ref, excluded: new Uint8Array(6400).fill(1)};
    act(() => {expect(match.observeBackground(covered, true)).toBe(true);});
    expect(match.backgroundAligned).toBe(false);
    expect(match.cancelBackgroundAt.current).toBe(Date.now() + 1000);
    jest.advanceTimersByTime(750);
    expect(sample(0, true)).toBe(true);
    expect(match.cancelBackgroundAt.current).toBeNull();
    act(() => {match.observeBackground(covered, true);});
    jest.advanceTimersByTime(1000);
    act(() => {expect(match.observeBackground(covered, true)).toBe(false);});
    act(() => {expect(match.observeBackground(covered, false)).toBe(false);});
  } finally {
    act(() => tree?.unmount());
    jest.useRealTimers();
  }
});

test('only a new reference switches between plain and textured scenes', () => {
  const wall = {width: 64, height: 64, pixels: Array(4096).fill(245)};
  const texture = {...wall, pixels: wall.pixels.map((_, i) => i % 16 < 8 ? 20 : 230)};
  let match!: ReturnType<typeof useBackgroundMatch>;
  function Preview({refImage}: {refImage: typeof wall}) {
    match = useBackgroundMatch(refImage);
    return null;
  }
  let tree!: ReactTestRenderer;
  act(() => {tree = create(<Preview refImage={wall} />);});
  try {
    expect(match.personOnly).toBe(true);
    expect(match.backgroundOpacity).toBe(0);
    act(() => {expect(match.observeBackground(texture)).toBe(true);});
    expect(match.personOnly).toBe(true);
    act(() => tree.update(<Preview refImage={texture} />));
    expect(match.personOnly).toBe(false);
    act(() => {expect(match.observeBackground(wall)).toBe(false);});
    expect(match.backgroundAligned).toBe(false);
    expect(match.personOnly).toBe(false);
    act(() => tree.update(<Preview refImage={wall} />));
    act(() => {expect(match.observeBackground(null, true)).toBe(true);});
    expect(match.cancelBackgroundAt.current).toBeNull();
  } finally {
    act(() => tree.unmount());
  }
});
