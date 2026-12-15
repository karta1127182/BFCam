import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Alert, Modal, NativeModules, View} from 'react-native';

jest.mock('lucide-react-native', () => ({Radio: () => null}));
jest.mock('react-native-svg', () => ({__esModule: true, default: 'Svg', Path: 'Path'}));

test('keeps the host pairing through rotation, a paused preview and a temporary update failure', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const transport = {
    hasRecentFrameRequest: jest.fn().mockResolvedValue(true),
    start: jest.fn().mockResolvedValue({id: 'session', qrPath: 'M0 0', qrSize: 1}),
    stop: jest.fn(),
    updateFrame: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce('shutter')
      .mockRejectedValueOnce(new Error('temporary')).mockResolvedValue(null),
  };
  NativeModules.BFCamRemoteCamera = transport;
  const {RemoteCamera} = jest.requireActual<typeof import('../src/components/RemoteCamera/RemoteCamera')>(
    '../src/components/RemoteCamera/RemoteCamera',
  );
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const capture = jest.fn().mockResolvedValue(undefined);
  const stringify = jest.spyOn(JSON, 'stringify');
  const back = {template: 'centered', templateIds: ['centered'], zoom: 1, minZoom: 1, maxZoom: 1,
    zoomOptions: [1], facing: 'back' as const, ultraWide: false};
  const front = {...back, facing: 'front' as const};
  let renderer: ReactTestRenderer | undefined;
  const press = (label: string) =>
    renderer!.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function')[0].props.onPress();
  const screen = (landscape: boolean, active = true, editing = false) => <RemoteCamera
    active={active} viewing={false} scannerAction={null} guides={[]} readOutline={() => null}
    cameraState={editing ? front : back}
    onAdjustment={() => undefined} sample={async () => editing ? null : {jpeg: 'frame', zoom: 1}} capture={capture}>
    {action => editing ? <View accessibilityLabel="Editor" /> :
      <View key={landscape ? 'landscape' : 'portrait'}>{action}</View>}
  </RemoteCamera>;

  try {
    await act(async () => {renderer = create(screen(false));});
    await act(async () => {
      press('遠端拍攝');
      press('遠端拍攝');
    });
    expect(alert).toHaveBeenCalledTimes(1);
    await act(async () => {
      const confirm = alert.mock.calls[0][2]![1].onPress!;
      await Promise.all([confirm(), confirm()]);
    });
    expect(renderer!.root.findByType(Modal).props.visible).toBe(true);

    await act(async () => renderer!.update(screen(true)));
    expect(renderer!.root.findByType(Modal).props.visible).toBe(true);
    expect(transport.start).toHaveBeenCalledTimes(1);
    expect(transport.stop).not.toHaveBeenCalled();

    await act(async () => jest.advanceTimersByTimeAsync(60));
    expect(capture).toHaveBeenCalledTimes(1);
    expect(stringify.mock.calls.filter(([value]) => value === back)).toHaveLength(1);
    await act(async () => renderer!.update(screen(true, true, true)));
    await act(async () => jest.advanceTimersByTimeAsync(60));
    expect(transport.updateFrame.mock.lastCall?.[0]).toBeNull();
    expect(JSON.parse(transport.updateFrame.mock.lastCall?.[4]).facing).toBe('front');
    expect(transport.stop).not.toHaveBeenCalled();

    await act(async () => renderer!.update(screen(false)));
    await act(async () => jest.advanceTimersByTimeAsync(500));
    expect(transport.updateFrame.mock.lastCall?.[0]).toBe('frame');
    expect(transport.stop).not.toHaveBeenCalled();

    transport.hasRecentFrameRequest.mockResolvedValue(false);
    await act(async () => jest.advanceTimersByTimeAsync(60));
    expect(transport.updateFrame.mock.lastCall?.[0]).toBeNull();
    expect(JSON.parse(transport.updateFrame.mock.lastCall?.[4]).facing).toBe('back');
    transport.hasRecentFrameRequest.mockResolvedValue(true);
    await act(async () => jest.advanceTimersByTimeAsync(60));
    expect(transport.updateFrame.mock.lastCall?.[0]).toBe('frame');

    await act(async () => renderer!.update(screen(false, false)));
    expect(transport.stop).toHaveBeenCalledTimes(1);
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    alert.mockRestore();
    stringify.mockRestore();
    delete NativeModules.BFCamRemoteCamera;
    jest.useRealTimers();
  }
});
