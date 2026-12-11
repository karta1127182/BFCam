import React, {useSyncExternalStore} from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Image, Modal, PanResponder, StyleSheet, type GestureResponderEvent, type PanResponderCallbacks} from 'react-native';
import {RemoteCameraViewer} from '../src/components/RemoteCamera/RemoteCameraViewer';
import {RemoteOutlineGesture} from '../src/components/RemoteCamera/RemoteOutlineGesture';
import {Pressable, View} from '../src/i18n/components';
import {CameraControls} from '../src/components/CameraControls/CameraControls';
import {compositionTemplates} from '../src/templates';
import {createRemoteCameraSession, RemotePreviewSlot, RemoteScannerButton, type RemoteCameraSession} from '../src/components/RemoteCamera/RemoteCameraSession';
import {remoteCameraControlProps} from '../src/components/RemoteCamera/remoteCameraControlProps';

jest.mock('react-native-safe-area-context', () => ({SafeAreaView: 'View'}));
jest.mock('lucide-react-native', () => Object.fromEntries(['Camera', 'Focus', 'Grid3X3', 'ScanLine', 'SwitchCamera', 'Unplug'].map(name => [name, () => null])));
jest.mock('../src/components/GuideRenderer/GuideRenderer', () => ({GuideRenderer: () => null}));
jest.mock('../src/components/CameraControls/CameraControls', () => ({CameraControls: () => null}));
jest.mock('../src/components/Silhouette/Silhouette', () => ({PoseDrawing: () => null}));

function OriginalCameraHarness({session, ...props}: React.ComponentProps<typeof RemoteCameraViewer> & {session: RemoteCameraSession}) {
  const remote = useSyncExternalStore(session.subscribeControls, session.getControls);
  return <>
    <RemoteScannerButton session={session} viewing={!!remote} />
    <RemoteCameraViewer session={session} {...props} />
    <RemotePreviewSlot session={session} />
    <CameraControls {...remoteCameraControlProps(remote ?? {
      ready: false, busy: false, adjusting: false, send: () => undefined, toggleAdjustment: () => undefined,
    }, () => undefined) as React.ComponentProps<typeof CameraControls>} />
  </>;
}

test('keeps the last decoded scan image visible until its replacement loads', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const sample = jest.fn()
    .mockResolvedValueOnce('first')
    .mockResolvedValueOnce('second')
    .mockResolvedValueOnce('third');
  const transport = {scanFrame: jest.fn().mockResolvedValue(null), requestRemote: jest.fn()};
  let renderer: ReactTestRenderer | undefined;
  const session = createRemoteCameraSession();
  const images = () => renderer!.root.findAllByType(Image);
  const visibleFrames = () => images().filter(image => StyleSheet.flatten(image.props.style).opacity !== 0)
    .map(image => image.props.source.uri.split(',')[1]);

  try {
    await act(async () => {renderer = create(<OriginalCameraHarness session={session} transport={transport} sample={sample} />);});
    await act(async () => {
      renderer!.root.findAllByType(Pressable).find(node => node.props.accessibilityLabel === '連接拍攝手機')!.props.onPress();
    });
    expect(visibleFrames()).toEqual([]);
    expect(images()[0].props.fadeDuration).toBe(0);
    await act(async () => images()[0].props.onLoad({nativeEvent: {source: {width: 640, height: 960}}}));
    expect(visibleFrames()).toEqual(['first']);

    await act(async () => jest.advanceTimersByTimeAsync(180));
    expect(images()).toHaveLength(2);
    expect(visibleFrames()).toEqual(['first']);
    await act(async () => images()[1].props.onError());
    expect(visibleFrames()).toEqual(['first']);

    await act(async () => jest.advanceTimersByTimeAsync(180));
    await act(async () => images()[1].props.onLoad({nativeEvent: {source: {width: 640, height: 960}}}));
    expect(visibleFrames()).toEqual(['third']);
    expect(transport.scanFrame.mock.calls).toEqual([['first'], ['second'], ['third']]);
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    jest.useRealTimers();
  }
});

test('retains remote preview through an empty response and until a new image decodes', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const pairing = 'bfcam-remote://192.168.1.10:30000/#' + 'a'.repeat(32);
  const transport = {
    scanFrame: jest.fn().mockResolvedValue(pairing),
    requestRemote: jest.fn()
      .mockResolvedValueOnce({status: 200, jpeg: 'remote-first'})
      .mockResolvedValueOnce({status: 204})
      .mockResolvedValueOnce({status: 200, jpeg: 'remote-second'})
      .mockResolvedValueOnce({status: 403}),
  };
  let renderer: ReactTestRenderer | undefined;
  const session = createRemoteCameraSession();
  const images = () => renderer!.root.findAllByType(Image);
  const visibleFrames = () => images().filter(image => StyleSheet.flatten(image.props.style).opacity !== 0)
    .map(image => image.props.source.uri.split(',')[1]);
  const load = (index: number) => images()[index].props.onLoad({nativeEvent: {source: {width: 640, height: 960}}});

  try {
    await act(async () => {
      renderer = create(<OriginalCameraHarness session={session} transport={transport} sample={async () => 'scan'} />);
    });
    await act(async () => {
      renderer!.root.findAllByType(Pressable).find(node => node.props.accessibilityLabel === '連接拍攝手機')!.props.onPress();
    });
    await act(async () => load(0));
    expect(visibleFrames()).toEqual(['remote-first']);

    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(visibleFrames()).toEqual(['remote-first']);

    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(images()).toHaveLength(2);
    expect(visibleFrames()).toEqual(['remote-first']);
    await act(async () => load(1));
    expect(visibleFrames()).toEqual(['remote-second']);

    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(images()).toHaveLength(0);
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    jest.useRealTimers();
  }
});

test('sends focus, composition, lens, zoom, shutter and recording commands to the paired device', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const pairing = 'bfcam-remote://192.168.1.10:30000/#' + 'a'.repeat(32);
  const cameraState = {
    remoteVideo: 'available',
    template: 'centered', templateIds: ['centered', 'diagonal'], facing: 'back',
    zoom: 1, minZoom: 1, maxZoom: 6, zoomOptions: [1, 2, 3], ultraWide: true, telephoto: true, focusSupported: true,
  };
  const transport = {
    scanFrame: jest.fn().mockResolvedValue(pairing),
    requestRemote: jest.fn(async (_pairing: string, action: string) => action === 'frame'
      ? cameraState.remoteVideo === 'recording'
        ? {status: 204, cameraState: JSON.stringify(cameraState)}
        : {status: 200, jpeg: 'remote', cameraState: JSON.stringify(cameraState)}
      : {status: 202}),
  };
  let renderer: ReactTestRenderer | undefined;
  const session = createRemoteCameraSession();
  const press = async (label: string) => act(async () => {
    renderer!.root.findAllByType(Pressable).find(node => node.props.accessibilityLabel === label)!.props.onPress();
  });

  try {
    await act(async () => {
      renderer = create(<OriginalCameraHarness session={session} transport={transport} sample={async () => 'scan'} />);
    });
    const originalToolbar = renderer!.root.findByType(CameraControls);
    await press('連接拍攝手機');
    await act(async () => {
      renderer!.root.findByType(Image).props.onLoad({nativeEvent: {source: {width: 640, height: 960}}});
    });
    expect(renderer!.root.findByType(Modal).props.visible).toBe(false);
    expect(renderer!.root.findByType(CameraControls)).toBe(originalToolbar);
    expect(renderer!.root.findAllByType(Pressable).some(node => node.props.accessibilityLabel === '中斷遠端拍攝')).toBe(true);
    const controls = () => renderer!.root.findByType(CameraControls).props;
    expect(controls().remoteControl).toBe(true);
    await act(async () => {
      const monitor = renderer!.root.findAllByType(View).find(node => node.props.onMoveShouldSetResponder)!;
      monitor.props.onLayout({nativeEvent: {layout: {width: 320, height: 600}}});
    });
    const focusButton = () => renderer!.root.findAllByType(Pressable).find(node => node.props.accessible === false);
    await act(async () => focusButton()!.props.onPress({nativeEvent: {locationX: 80, locationY: 360}}));
    await act(async () => controls().onFlip());
    await act(async () => controls().onToggleUltraWide());
    await act(async () => controls().onToggleTelephoto());
    expect(controls().zoomOptions).toEqual([1, 2, 3, 5, 6]);
    await act(async () => controls().onZoom(5));
    await act(async () => controls().onZoom(2));
    await act(async () => controls().onSelectTemplate(compositionTemplates.findIndex(template => template.id === 'diagonal')));
    await act(async () => controls().onToggleSilhouetteLock());
    expect(controls().silhouetteLocked).toBe(false);
    expect(focusButton()).toBeUndefined();
    await act(async () => controls().onRotateSilhouette(-15));
    await act(async () => controls().onCapture());
    expect(controls().onLongPressShutter).toBeUndefined();
    await act(async () => controls().onVideoMode());
    cameraState.remoteVideo = 'recording';
    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(controls().remoteRecording).toBe(true);
    await act(async () => controls().onCapture());
    expect(transport.requestRemote.mock.calls.filter(([, action]) => action !== 'frame')).toEqual([
      [pairing, 'focus/0.25/0.75'], [pairing, 'flip'], [pairing, 'ultrawide'], [pairing, 'telephoto'], [pairing, 'zoom/5'], [pairing, 'zoom/2'],
      [pairing, 'template/diagonal'], [pairing, 'rotate-left'], [pairing, 'shutter'],
      [pairing, 'video-start'], [pairing, 'video-stop'],
    ]);
    await press('中斷遠端拍攝');
    expect(session.getControls()).toBeNull();
    expect(session.getPreview()).toBeNull();
    expect(renderer!.root.findByType(CameraControls)).toBe(originalToolbar);
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    jest.useRealTimers();
  }
});

test('converts remote drag and pinch into bounded placement on release', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  let gestures: PanResponderCallbacks | undefined;
  const makeResponder = PanResponder.create;
  const createResponder = jest.spyOn(PanResponder, 'create').mockImplementation(callbacks => {
    gestures = callbacks;
    return makeResponder(callbacks);
  });
  const onPlacement = jest.fn();
  const event = (...points: [number, number][]) => ({
    nativeEvent: {touches: points.map(([pageX, pageY]) => ({pageX, pageY}))},
  }) as unknown as GestureResponderEvent;
  type GestureState = Parameters<NonNullable<PanResponderCallbacks['onPanResponderGrant']>>[1];
  const state = {} as GestureState;
  let renderer: ReactTestRenderer | undefined;

  try {
    await act(async () => {
      renderer = create(<RemoteOutlineGesture
        outline={{variant: 'full-body', x: 0.5, y: 0.5, scale: 1, width: 0.3, height: 0.5, opacity: 0.7, rotation: 0, mirrored: false}}
        width={200} height={400} enabled onPlacement={onPlacement} />);
    });
    await act(async () => {
      gestures!.onPanResponderGrant!(event([100, 200]), state);
      gestures!.onPanResponderMove!(event([120, 240]), state);
      gestures!.onPanResponderMove!(event([100, 240], [140, 240]), state);
      gestures!.onPanResponderMove!(event([90, 240], [150, 240]), state);
      expect(onPlacement).not.toHaveBeenCalled();
      gestures!.onPanResponderRelease!(event(), state);
    });
    expect(onPlacement).toHaveBeenCalledWith({x: 0.6, y: 0.6, scale: 1.5});
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    createResponder.mockRestore();
    jest.useRealTimers();
  }
});

test('publishes and applies the host recommendation while no preview frame is available', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const session = createRemoteCameraSession();
  const pairing = 'bfcam-remote://192.168.1.10:30000/#' + 'a'.repeat(32);
  const recommendation = {
    step: 'composition', analyzing: false, personCount: 1, hint: '', revision: 'abcd',
    choices: [{templateIndex: 2, pose: 'full-body', title: '人物靠左', reason: '保留右側空間'}],
  };
  const cameraState = JSON.stringify({template: 'centered', templateIds: ['centered'], zoom: 1, zoomOptions: [1], recommendation});
  const transport = {
    scanFrame: jest.fn().mockResolvedValue(pairing),
    requestRemote: jest.fn(async (_pairing: string, action: string) => action === 'frame'
      ? {status: 204, cameraState} : {status: 202}),
  };
  let renderer: ReactTestRenderer | undefined;
  try {
    await act(async () => {
      renderer = create(<OriginalCameraHarness session={session} transport={transport} sample={async () => 'scan'} />);
    });
    await act(async () => {session.toggleScanner();});
    expect(renderer!.root.findByType(Modal).props.visible).toBe(false);
    expect(session.getControls()?.camera?.recommendation).toEqual(recommendation);
    expect(session.getControls()?.ready).toBe(false);

    await act(async () => session.getControls()!.send('recommend/abcd/0'));
    expect(transport.requestRemote).toHaveBeenCalledWith(pairing, 'recommend/abcd/0');
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    jest.useRealTimers();
  }
});
