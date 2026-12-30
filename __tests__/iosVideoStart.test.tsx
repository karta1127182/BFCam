import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {useVideoRecording} from '../apps/BFCamExpo/src/hooks/useVideoRecording';

jest.mock('../apps/BFCamExpo/node_modules/react', () => jest.requireActual('react'));
jest.mock('../apps/BFCamExpo/node_modules/expo', () => ({requireOptionalNativeModule: () => null}));
jest.mock('../apps/BFCamExpo/node_modules/expo-file-system', () => ({File: jest.fn()}));
jest.mock('../apps/BFCamExpo/node_modules/expo-media-library', () => ({}));
jest.mock('../apps/BFCamExpo/node_modules/expo-media-library/build/legacy/index.js', () => ({saveToLibraryAsync: jest.fn()}));

test.each(['nativeStart', 'progress', 'timeout', 'background'])('iOS waits for native recording and handles startup %s', async path => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  let finish!: () => void;
  const view = {
    recordAsync: jest.fn(() => new Promise(resolve => {finish = () => resolve({uri: 'file:///qa.mov'});})),
    stopRecording: jest.fn(),
  };
  const camera = {current: view} as unknown as Parameters<typeof useVideoRecording>[0];
  const lock = {current: false};
  const saved = jest.fn();
  let video!: ReturnType<typeof useVideoRecording>;
  function Harness({active}: {active: boolean}) {
    video = useVideoRecording(camera, lock, active, saved);
    return null;
  }
  let root!: ReactTestRenderer;
  try {
    act(() => {root = create(<Harness active />);});
    let done!: Promise<void>;
    act(() => {done = video.start();});
    act(() => video.onProgress({duration: -1}));
    act(() => video.onProgress({duration: NaN}));
    expect(video.state).toBe('starting');
    expect(lock.current).toBe(true);
    if (path === 'progress' || path === 'nativeStart') {
      act(() => video.onProgress({duration: path === 'nativeStart' ? 0 : .2}));
      expect(video.state).toBe('recording');
      act(() => jest.advanceTimersByTime(9000));
      expect(view.stopRecording).not.toHaveBeenCalled();
      act(() => video.stop());
    } else if (path === 'timeout') {
      act(() => jest.advanceTimersByTime(8000));
    } else {
      act(() => root.update(<Harness active={false} />));
    }
    act(() => video.onProgress({duration: 1}));
    expect(video.state).toBe('stopping');
    expect(view.stopRecording).toHaveBeenCalledTimes(1);
    await act(async () => {finish(); await done;});
    expect(video.state).toBe('idle');
    expect(lock.current).toBe(false);
    expect(saved).toHaveBeenCalledTimes(1);
  } finally {
    act(() => root?.unmount());
    jest.useRealTimers();
  }
});
