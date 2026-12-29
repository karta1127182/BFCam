import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {useShutterDelay} from '../src/hooks/useShutterDelay';
import {remoteCameraControlProps} from '../src/components/RemoteCamera/remoteCameraControlProps';

const capture = jest.fn(async () => {});
let shutter: ReturnType<typeof useShutterDelay>;
let renderer: ReactTestRenderer;
function Probe({active = true}: {active?: boolean}) {
  shutter = useShutterDelay(active, capture);
  return null;
}
beforeEach(async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  capture.mockClear();
  await act(async () => { renderer = create(<Probe />); });
});
afterEach(async () => {
  await act(async () => { renderer.unmount(); });
  jest.useRealTimers();
});
async function advance(ms: number) {
  await act(async () => { jest.advanceTimersByTime(ms); });
}

test('remote cycles off, 3s, 10s, off and fires exactly once per request', async () => {
  for (const seconds of [3, 10, 0]) {
    capture.mockClear();
    await act(async () => { shutter.cycle(); });
    expect(shutter.seconds).toBe(seconds);
    await act(() => shutter.request(true));
    if (seconds) {
      await advance(seconds * 1000 - 1);
      expect(capture).not.toHaveBeenCalled();
      expect(shutter.remaining).toBe(1);
      await advance(1);
    }
    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledWith(true);
    expect(shutter.remaining).toBe(0);
  }
});

test('second shutter, viewer disconnect or deactivation cancels pending remote shots', async () => {
  await act(async () => { shutter.cycle(); });
  await act(() => shutter.request(true));
  await act(() => shutter.request(false));
  await advance(3100);
  await act(() => shutter.request(true));
  await act(async () => { shutter.cancelRemote(); });
  await advance(3100);
  await act(() => shutter.request(true));
  await act(async () => { renderer.update(<Probe active={false} />); });
  await advance(3100);
  expect(capture).not.toHaveBeenCalled();
  expect(shutter.remaining).toBe(0);
});

test('viewer disconnect leaves the local countdown intact', async () => {
  await act(async () => { shutter.cycle(); });
  await act(() => shutter.request(false));
  await act(async () => { shutter.cancelRemote(); });
  await advance(3000);
  expect(capture).toHaveBeenCalledWith(false);
});

test('remote shots never change the next local shutter destination', async () => {
  await act(() => shutter.request(true));
  await act(() => shutter.request(true));
  await act(() => shutter.request(false));
  expect(capture.mock.calls).toEqual([[true], [true], [false]]);
});

test('controls distinguish an older host from a supported host with delay off', () => {
  const send = jest.fn();
  const props = (delay?: number) => remoteCameraControlProps({
    camera: {delay, zoomOptions: [1], maxZoom: 1}, send,
  } as unknown as Parameters<typeof remoteCameraControlProps>[0], jest.fn());
  expect(props().onCycleCaptureDelay).toBeUndefined();
  props(0).onCycleCaptureDelay?.();
  expect(send).toHaveBeenCalledWith('delay');
  expect(props(10).captureDelaySeconds).toBe(10);
});

test('remote presets skip extreme digital zoom limits while preserving small lens limits', () => {
  const options = (maxZoom: number) => remoteCameraControlProps({
    camera: {zoomOptions: [.5, 1, 2, 3], minZoom: .5, maxZoom}, send: jest.fn(),
  } as unknown as Parameters<typeof remoteCameraControlProps>[0], jest.fn()).zoomOptions;
  expect(options(189)).toEqual([.5, 1, 2, 3, 5, 10]);
  expect(options(6)).toEqual([.5, 1, 2, 3, 5, 6]);
});
