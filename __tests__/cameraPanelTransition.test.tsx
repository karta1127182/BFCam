import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {AccessibilityInfo, Animated, View} from 'react-native';
import {CameraPanelTransition} from '../src/components/CameraControls/CameraPanelTransition';

test.each([false, true])('only animates a camera panel when reduced motion is %s', async reduceMotion => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  const preference = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(reduceMotion);
  const start = jest.fn();
  const stop = jest.fn();
  const timing = jest.spyOn(Animated, 'timing').mockReturnValue({start, stop, reset: jest.fn()});
  let renderer: ReactTestRenderer | undefined;
  try {
    await act(async () => {renderer = create(<CameraPanelTransition><View /></CameraPanelTransition>);});
    expect(start).toHaveBeenCalledTimes(reduceMotion ? 0 : 1);
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    preference.mockRestore();
    timing.mockRestore();
  }
  expect(stop).toHaveBeenCalledTimes(reduceMotion ? 0 : 1);
});
