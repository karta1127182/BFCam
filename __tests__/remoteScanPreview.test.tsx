import {RemoteRoll} from '../src/components/RemoteCamera/RemoteRoll';
import {CompositionScoreBadge} from '../src/components/CompositionScoreBadge/CompositionScoreBadge';
import {createRemoteGuidance} from '../src/components/RemoteCamera/remoteGuidance';
import {createRemoteGuidance as iosGuidance} from '../apps/BFCamExpo/src/components/RemoteCamera/remoteGuidance';
import {CompositionEdgeGuide} from "../src/components/CompositionEdgeGuide/CompositionEdgeGuide";
import {recommendationRevision} from '../src/components/RemoteCamera/remoteRecommendations';
import {bytesToBase64} from '../src/utils/base64';
import React, {useSyncExternalStore} from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Vibration, Image, Modal, PanResponder, StyleSheet, type GestureResponderEvent, type PanResponderCallbacks} from 'react-native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {RemoteCameraViewer} from '../src/components/RemoteCamera/RemoteCameraViewer';
import {RemoteOutlineGesture} from '../src/components/RemoteCamera/RemoteOutlineGesture';
import {Pressable, Text, View} from '../src/i18n/components';
import {CameraControls} from '../src/components/CameraControls/CameraControls';
import {compositionTemplates} from '../src/templates';
import {createRemoteCameraSession, RemotePreviewSlot, RemoteScannerButton, type RemoteCameraSession} from '../src/components/RemoteCamera/RemoteCameraSession';
import {remoteCameraControlProps} from '../src/components/RemoteCamera/remoteCameraControlProps';

jest.mock('@shopify/react-native-skia', () => ({}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: 'SafeAreaProvider',
  SafeAreaView: 'View',
}));
jest.mock('lucide-react-native', () => Object.fromEntries(['PersonStanding', 'ChevronRight', 'Camera', 'Focus', 'Grid3X3', 'ScanLine', 'SwitchCamera', 'Unplug'].map(name => [name, () => null])));
jest.mock('../src/components/GuideRenderer/GuideRenderer', () => ({GuideRenderer: () => null}));
jest.mock('../src/components/CameraControls/CameraControls', () => ({CameraControls: () => null}));
jest.mock('../src/components/Silhouette/Silhouette', () => ({LiveOutline: () => null, PoseDrawing: () => null}));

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
  const onScanningChange = jest.fn();
  const onScanFocus = jest.fn();
  const images = () => renderer!.root.findAllByType(Image);
  const visibleFrames = () => images().filter(image => StyleSheet.flatten(image.props.style).opacity !== 0)
    .map(image => image.props.source.uri.split(',')[1]);

  try {
    await act(async () => {renderer = create(<OriginalCameraHarness onScanFocus={onScanFocus} onScanningChange={onScanningChange} session={session} transport={transport} sample={sample} />);});
    await act(async () => {
      renderer!.root.findAllByType(Pressable).find(node => node.props.accessibilityLabel === '連接拍攝手機')!.props.onPress();
    });
    expect(onScanningChange).toHaveBeenLastCalledWith(true);
    const scannerProvider = renderer!.root.findByType(Modal).findByType(SafeAreaProvider);
    const screen = scannerProvider.findAll(node => node.props.edges?.includes('bottom'))[0];
    expect(screen.props.edges).toEqual(['top', 'bottom', 'left', 'right']);
    const focus = screen.findAllByType(Pressable).find(node => node.props.accessibilityLabel === '重新對焦');
    await act(async () => focus!.props.onPress());
    expect(onScanFocus).toHaveBeenCalledTimes(1);
    const monitor = screen.findAll(node => typeof node.props.onLayout === 'function')[0];
    await act(async () => monitor.props.onLayout({nativeEvent: {layout: {width: 600, height: 124}}}));
    const target = screen.findAll(node => StyleSheet.flatten(node.props.style)?.borderColor === '#ffce70')[0];
    expect(StyleSheet.flatten(target.props.style)).toMatchObject({width: 108, height: 108});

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
    const closeButton = screen.findAllByType(Pressable)
      .find(button => button.findAllByType(Text).some(label => label.props.children === '關閉'));
    await act(async () => {closeButton!.props.onPress();});
    expect(onScanningChange.mock.calls).toEqual([[true], [false]]);
    expect(renderer!.root.findByType(Modal).props.visible).toBe(false);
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
    const publishControls = jest.spyOn(session, 'publishControls');
    await act(async () => load(1));
    expect(visibleFrames()).toEqual(['remote-second']);
    expect(publishControls).not.toHaveBeenCalled();

    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(images()).toHaveLength(0);
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    jest.useRealTimers();
  }
});

test('recovers when a remote image never finishes decoding and ignores its late callback', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const pairing = 'bfcam-remote://192.168.1.10:30000/#' + 'a'.repeat(32);
  const transport = {
    scanFrame: jest.fn().mockResolvedValue(pairing),
    requestRemote: jest.fn()
      .mockResolvedValueOnce({status: 200, jpeg: 'remote-first'})
      .mockResolvedValueOnce({status: 200, jpeg: 'stalled'})
      .mockResolvedValue({status: 200, jpeg: 'fresh'}),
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
    const staleLoad = images()[1].props.onLoad;
    await act(async () => jest.advanceTimersByTimeAsync(850));
    expect(images()[1].props.source.uri).toContain(',stalled');
    await act(async () => jest.advanceTimersByTimeAsync(255));
    expect(visibleFrames()).toEqual(['remote-first']);
    expect(images()[1].props.source.uri).toContain(',fresh');
    await act(async () => staleLoad({nativeEvent: {source: {width: 640, height: 960}}}));
    expect(visibleFrames()).toEqual(['remote-first']);
    await act(async () => load(1));
    expect(visibleFrames()).toEqual(['fresh']);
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
    faceFill: {enabled: true, level: 2}, lamp: {enabled: false, level: 1}, lampAdjustable: true, lampTwoLevels: true,
    remoteVideo: 'available', remotePhoto: '',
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
    expect(controls().faceFill).toEqual(cameraState.faceFill);
    await act(async () => controls().onFaceFill(3));
    await act(async () => controls().onFaceFill(0));
    expect(controls().lampAdjustable).toBe(true);
    expect(controls().lampTwoLevels).toBe(true);
    await act(async () => controls().onLamp(2));
    await act(async () => controls().onLamp(0));
    await act(async () => {
      const monitor = renderer!.root.findAllByType(View).find(node => node.props.onMoveShouldSetResponder)!;
      monitor.props.onLayout({nativeEvent: {layout: {width: 320, height: 600}}});
    });
    const focusButton = () => renderer!.root.findAllByType(Pressable).find(node => node.props.accessible === false);
    await act(async () => {
      const focus = focusButton()!.props;
      focus.onTouchStart({nativeEvent: {touches: [{}, {}]}});
      focus.onPress({nativeEvent: {locationX: 80, locationY: 360}});
      focus.onTouchStart({nativeEvent: {touches: [{}]}});
      focus.onPress({nativeEvent: {locationX: Number.NaN, locationY: 360}});
      focus.onPress({nativeEvent: {locationX: 80, locationY: 360}});
    });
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
    cameraState.remotePhoto = 'saving';
    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(controls().isCapturing).toBe(true);
    await act(async () => controls().onCapture());
    expect(transport.requestRemote.mock.calls.filter(([, action]) => action === 'shutter')).toHaveLength(1);
    cameraState.remotePhoto = 'saved';
    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(controls().isCapturing).toBe(false);
    expect(renderer!.root.findAllByType(Text).some(node => node.props.children === '已儲存至拍攝端相簿')).toBe(true);
    await act(async () => controls().onCapture());
    cameraState.remotePhoto = '';
    expect(controls().onLongPressShutter).toBeUndefined();
    await act(async () => controls().onVideoMode());
    cameraState.remoteVideo = 'recording';
    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(controls().remoteRecording).toBe(true);
    await act(async () => controls().onCapture());
    expect(transport.requestRemote.mock.calls.filter(([, action]) => action !== 'frame')).toEqual([
      [pairing, 'fill/3'], [pairing, 'fill/0'], [pairing, 'lamp/2'], [pairing, 'lamp/0'],
      [pairing, 'focus/0.25/0.75'], [pairing, 'flip'], [pairing, 'ultrawide'], [pairing, 'telephoto'], [pairing, 'zoom/5'], [pairing, 'zoom/2'],
      [pairing, 'template/diagonal'], [pairing, 'rotate-left'], [pairing, 'shutter'], [pairing, 'shutter'],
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

test('syncs recommendations and auto shutter without a preview frame', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const session = createRemoteCameraSession();
  const pairing = 'bfcam-remote://192.168.1.10:30000/#' + 'a'.repeat(32);
  const recommendation = {
    step: 'composition', analyzing: false, personCount: 1, hint: '', revision: 'abcd',
    choices: [{templateIndex: 2, pose: 'full-body', title: '人物靠左', reason: '保留右側空間'}],
  };
  const cameraState = {template: 'centered', templateIds: ['centered'], zoom: 1, zoomOptions: [1], recommendation, autoShutter: false, autoShutterPriority: true, autoShutterCountdown: 0,
    autoShutterAcknowledgement: undefined as {id: string; cancelled: boolean} | undefined};
  const transport = {
    scanFrame: jest.fn().mockResolvedValue(pairing),
    requestRemote: jest.fn(async (_pairing: string, action: string) => action === 'frame'
      ? {status: 204, cameraState: JSON.stringify(cameraState)} : {status: 202}),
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

    await act(async () => session.getControls()!.send('shutter'));
    await act(async () => session.getControls()!.send('video-start'));
    expect(transport.requestRemote).not.toHaveBeenCalledWith(pairing, 'shutter');
    expect(transport.requestRemote).not.toHaveBeenCalledWith(pairing, 'video-start');
    await act(async () => session.getControls()!.send('recommend/abcd/0'));
    expect(transport.requestRemote).toHaveBeenCalledWith(pairing, 'recommend/abcd/0');

    const controls = () => renderer!.root.findByType(CameraControls).props;
    const showsCountdown = (value: number) => renderer!.root.findAllByType(Text)
      .some(node => node.props.accessibilityLiveRegion === 'polite' && node.props.children === value);
    expect(controls().autoCaptureEnabled).toBe(false);
    expect(controls().autoCaptureDisabled).toBe(false);
    await act(async () => controls().onToggleAutoCapture());
    expect(transport.requestRemote).toHaveBeenCalledWith(pairing, 'auto-shutter-on');
    expect(controls().autoCaptureEnabled).toBe(false);

    cameraState.autoShutter = true;
    cameraState.autoShutterCountdown = 3;
    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(controls().autoCaptureEnabled).toBe(true);
    expect(showsCountdown(3)).toBe(true);
    let finishOrdinaryCommand!: (value: {status: number}) => void;
    transport.requestRemote.mockImplementationOnce(() => new Promise(resolve => {finishOrdinaryCommand = resolve;}));
    await act(async () => { session.getControls()!.send('recommend/abcd/0'); });
    expect(controls().isCapturing).toBe(true);
    expect(controls().autoCaptureDisabled).toBe(false);
    expect(controls().remoteCancelsCountdown).toBe(true);
    expect(controls().remoteCancelDisabled).toBe(false);
    await act(async () => controls().onCapture());
    await act(async () => finishOrdinaryCommand({status: 202}));
    const cancelAction = transport.requestRemote.mock.calls.at(-1)?.[1] ?? '';
    expect(cancelAction).toMatch(/^auto-shutter-off\/[a-z0-9]{8,40}$/);
    const showsMessage = (value: string) => renderer!.root.findAllByType(Text)
      .some(node => node.props.accessibilityLiveRegion === 'polite' && node.props.children === value);
    expect(showsMessage('取消中…')).toBe(true);
    expect(showsMessage('已取消')).toBe(false);
    expect(showsCountdown(3)).toBe(false);
    cameraState.autoShutterCountdown = 2;
    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(showsCountdown(2)).toBe(false);
    expect(showsMessage('取消中…')).toBe(true);

    cameraState.autoShutter = false;
    cameraState.autoShutterCountdown = 0;
    cameraState.autoShutterAcknowledgement = {id: 'previous-request', cancelled: true};
    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(showsMessage('已取消')).toBe(false);
    cameraState.autoShutterAcknowledgement = {id: cancelAction.split('/')[1], cancelled: true};
    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(controls().autoCaptureEnabled).toBe(false);
    expect(showsCountdown(3)).toBe(false);
    expect(showsMessage('取消中…')).toBe(false);
    expect(showsMessage('已取消')).toBe(true);

    cameraState.autoShutter = true;
    cameraState.autoShutterCountdown = 1;
    await act(async () => jest.advanceTimersByTimeAsync(85));
    transport.requestRemote.mockRejectedValueOnce(new Error('frame timed out'));
    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(showsCountdown(1)).toBe(false);
    expect(controls().autoCaptureDisabled).toBe(false);
    await act(async () => controls().onToggleAutoCapture());
    const lateCancel = transport.requestRemote.mock.calls.at(-1)?.[1] ?? '';
    expect(lateCancel).toMatch(/^auto-shutter-off\/[a-z0-9]{8,40}$/);
    cameraState.autoShutter = false;
    cameraState.autoShutterCountdown = 0;
    cameraState.autoShutterAcknowledgement = {id: lateCancel.split('/')[1], cancelled: false};
    await act(async () => jest.advanceTimersByTimeAsync(85));
    expect(showsMessage('已關閉，未確認取消拍攝')).toBe(true);
    expect(showsMessage('已取消')).toBe(false);

    cameraState.autoShutter = true;
    cameraState.autoShutterCountdown = 1;
    await act(async () => jest.advanceTimersByTimeAsync(85));
    await act(async () => controls().onToggleAutoCapture());
    await act(async () => jest.advanceTimersByTimeAsync(2500));
    expect(showsMessage('未收到拍攝端取消確認')).toBe(true);
    expect(showsMessage('已取消')).toBe(false);
    expect(showsCountdown(1)).toBe(true);
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    jest.useRealTimers();
  }
});

test('ignores an in-flight QR result when the scanner is closed', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  let finishScan!: (value: string) => void;
  const firstScan = new Promise<string>(resolve => {finishScan = resolve;});
  const transport = {scanFrame: jest.fn().mockReturnValueOnce(firstScan).mockResolvedValue(null), requestRemote: jest.fn()};
  const session = createRemoteCameraSession();
  const sample = jest.fn().mockResolvedValue('scan');
  let renderer: ReactTestRenderer | undefined;
  try {
    await act(async () => {renderer = create(<OriginalCameraHarness session={session} transport={transport} sample={sample} />);});
    await act(async () => session.toggleScanner());
    expect(transport.scanFrame).toHaveBeenCalledTimes(1);

    await act(async () => {
      renderer!.root.findByType(Modal).props.onRequestClose();
      finishScan('bfcam-remote://192.168.1.10:30000/#' + 'a'.repeat(32));
    });
    await act(async () => jest.advanceTimersByTimeAsync(250));
    expect(transport.requestRemote).not.toHaveBeenCalled();
    expect(sample).toHaveBeenCalledTimes(1);
    expect(renderer!.root.findByType(Modal).props.visible).toBe(false);

    await act(async () => session.toggleScanner());
    expect(renderer!.root.findByType(Modal).props.visible).toBe(true);
    expect(transport.scanFrame).toHaveBeenCalledTimes(2);
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    jest.useRealTimers();
  }
});

test('ignores an earlier command response after reconnecting with the same code', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const pairing = 'bfcam-remote://192.168.1.10:30000/#' + 'a'.repeat(32);
  let reply!: (result: {status: number}) => void;
  const firstCommand = new Promise<{status: number}>(resolve => {reply = resolve;});
  const transport = {
    scanFrame: jest.fn().mockResolvedValue(pairing),
    requestRemote: jest.fn(async (_pairing, action) =>
      action === 'frame' ? {status: 200, jpeg: 'remote'} : firstCommand),
  };
  const session = createRemoteCameraSession();
  let renderer: ReactTestRenderer | undefined;
  const connect = async () => {
    await act(async () => session.toggleScanner());
    await act(async () => renderer!.root.findByType(Image).props.onLoad({nativeEvent: {source: {width: 640, height: 960}}}));
    expect(session.getControls()?.ready).toBe(true);
  };

  try {
    await act(async () => {
      renderer = create(<OriginalCameraHarness session={session} transport={transport} sample={async () => 'scan'} />);
    });
    await connect();
    await act(async () => {session.getControls()?.send('shutter');});
    expect(session.getControls()?.busy).toBe(true);
    await act(async () => session.toggleScanner());
    await connect();
    await act(async () => reply({status: 409}));
    expect(session.getControls()?.ready).toBe(true);
    expect(renderer!.root.findAllByType(Text).some(node => node.props.children === '拍攝端未接受操作')).toBe(false);
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    jest.useRealTimers();
  }
});

test('keeps rejected command feedback across frames without disabling controls and closes on forbidden', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const pairing = 'bfcam-remote://192.168.1.10:30000/#' + 'a'.repeat(32);
  let code = 409;
  const transport = {
    scanFrame: jest.fn().mockResolvedValue(pairing),
    requestRemote: jest.fn(async (_pairing, action) =>
      action === 'frame' ? {status: 200, jpeg: 'remote'} : {status: code}),
  };
  const session = createRemoteCameraSession();
  let renderer: ReactTestRenderer | undefined;
  const connect = async () => {
    await act(async () => session.toggleScanner());
    await act(async () => renderer!.root.findByType(Image).props.onLoad({nativeEvent: {source: {width: 640, height: 960}}}));
    expect(session.getControls()?.ready).toBe(true);
  };

  try {
    await act(async () => {
      renderer = create(<OriginalCameraHarness session={session} transport={transport} sample={async () => 'scan'} />);
    });
    await connect();
    await act(async () => {session.getControls()?.send('shutter');});
    const rejected = () => renderer!.root.findAllByType(Text).some(node => node.props.children === '拍攝端未接受操作');
    expect(session.getControls()?.ready).toBe(true);
    await act(async () => jest.advanceTimersByTimeAsync(510));
    expect(rejected()).toBe(true);
    await act(async () => jest.advanceTimersByTimeAsync(1800));
    expect(rejected()).toBe(false);
    code = 403;
    await act(async () => {session.getControls()?.send('shutter');});
    expect(session.getControls()).toBeNull();
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    jest.useRealTimers();
  }
});

test('keeps remote recommendation revisions compatible with iOS', () => {
  expect(recommendationRevision([])).toBe('741638a5');
  expect(recommendationRevision([
    {templateIndex: 2, pose: 'full-body', title: '人物靠左', reason: '保留右側空間'},
  ])).toBe('68837d8b');
});

test('encodes camera JPEG bytes with standard base64 padding', () => {
  expect(bytesToBase64(Uint8Array.of())).toBe('');
  expect(bytesToBase64(Uint8Array.of(255))).toBe('/w==');
  expect(bytesToBase64(Uint8Array.of(255, 216))).toBe('/9g=');
  expect(bytesToBase64(Uint8Array.of(255, 216, 255))).toBe('/9j/');
});

test('does not retry a pinch started on the previous camera facing', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const pairing = 'bfcam-remote://192.168.1.10:30000/#' + 'a'.repeat(32);
  let facing = 'back';
  let reply!: (result: {status: number}) => void;
  const zoomResponse = new Promise<{status: number}>(resolve => {reply = resolve;});
  const transport = {
    scanFrame: jest.fn().mockResolvedValue(pairing),
    requestRemote: jest.fn(async (_pairing, action) => action === 'frame' ? {
      status: 200, jpeg: 'remote',
      cameraState: JSON.stringify({template: 'centered', templateIds: ['centered'], zoom: 1, minZoom: 1, maxZoom: 4, zoomOptions: [1, 2], facing}),
    } : zoomResponse),
  };
  const makeResponder = PanResponder.create;
  let gesture!: PanResponderCallbacks;
  const responder = jest.spyOn(PanResponder, 'create').mockImplementation(options => {
    gesture = options;
    return makeResponder(options);
  });
  const touch = (distance: number) => ({
    nativeEvent: {touches: [{pageX: 0, pageY: 0}, {pageX: distance, pageY: 0}]},
  }) as unknown as GestureResponderEvent;
  type GestureState = Parameters<NonNullable<PanResponderCallbacks['onPanResponderGrant']>>[1];
  const state = {} as GestureState;
  const session = createRemoteCameraSession();
  let renderer: ReactTestRenderer | undefined;

  try {
    await act(async () => {
      renderer = create(<OriginalCameraHarness session={session} transport={transport} sample={async () => 'scan'} />);
    });
    await act(async () => session.toggleScanner());
    await act(async () => renderer!.root.findByType(Image).props.onLoad({nativeEvent: {source: {width: 640, height: 960}}}));
    await act(async () => {
      gesture.onPanResponderGrant!(touch(100), state);
      gesture.onPanResponderMove!(touch(200), state);
    });
    expect(transport.requestRemote).toHaveBeenCalledWith(pairing, 'zoom/2');

    facing = 'front';
    await act(async () => jest.advanceTimersByTimeAsync(85));
    await act(async () => {
      gesture.onPanResponderRelease!(touch(200), state);
      reply({status: 409});
      await jest.advanceTimersByTimeAsync(150);
    });
    expect(transport.requestRemote.mock.calls.filter(([, action]) => action.startsWith('zoom/'))).toEqual([[pairing, 'zoom/2']]);
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    responder.mockRestore();
    jest.useRealTimers();
  }
});

test('remote edge guidance follows decoded frames, clears stale cues and gives one alignment haptic', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const session = createRemoteCameraSession();
  const onAligned = jest.fn();
  const brightness = {left: 'warm', right: 'bright', up: 'dark', down: 'dark'};
  const state = {template: 'centered', templateIds: ['centered'], zoom: 1, zoomOptions: [1],
    facing: 'back', smart: true, distance: 'closer' as string | undefined, edge: {brightness, score: 67, alignment: {direction: 'farther', strength: .8}} as unknown};
  let status = 200;
  const transport = {
    scanFrame: jest.fn().mockResolvedValue('bfcam-remote://192.168.1.10:30000/#' + 'b'.repeat(32)),
    requestRemote: jest.fn(async () => ({status, jpeg: 'remote', cameraState: JSON.stringify(state)})),
  };
  let tree!: ReactTestRenderer;
  const tick = () => act(async () => {await jest.advanceTimersByTimeAsync(85);});
  const decode = () => act(async () => {
    const images = tree.root.findAllByType(Image);
    images[images.length - 1].props.onLoad({nativeEvent: {source: {width: 640, height: 960}}});
  });
  const guide = () => tree.root.findByType(CompositionEdgeGuide);
  const layout = {nativeEvent: {layout: {width: 320, height: 480}}};
  try {
    await act(async () => {
      tree = create(<OriginalCameraHarness session={session} transport={transport} sample={async () => 'scan'} onAligned={onAligned} />);
    });
    await act(async () => {
      tree.root.findAllByType(Pressable).find(n => n.props.accessibilityLabel === '連接拍攝手機')!.props.onPress();
    });
    await decode();
    await act(async () => tree.root.findAllByType(View).find(n => n.props.onMoveShouldSetResponder)!.props.onLayout(layout));
    await act(async () => guide().find(n => n.props.pointerEvents === 'none' && !!n.props.onLayout).props.onLayout(layout));
    expect(guide().props).toMatchObject({visible: true, brightness, alignment: {direction: 'farther'}});
    const badge = () => tree.root.findByType(CompositionScoreBadge).props;
    expect(badge().score.total).toBe(67);
    state.edge = {brightness, score: 96, alignment: {direction: 'aligned', strength: 0}};
    await tick();
    expect(guide().props.visible).toBe(true);
    expect(guide().props.alignment.direction).toBe('farther');
    expect(badge().score.total).toBe(67);
    expect(onAligned).not.toHaveBeenCalled();
    await decode();
    await tick();
    await decode();
    expect(onAligned).toHaveBeenCalledTimes(1);
    expect(badge().score.total).toBe(96);
    for (const score of [0, null, 101, -1, '82', undefined]) {
      state.edge = {brightness, score, alignment: {direction: 'aligned', strength: 0}};
      await tick();
      await decode();
      if (score === 0) expect(badge().score.total).toBe(0);
      else if (score === null) expect(badge().score).toBeNull();
      else expect(tree.root.findAllByType(CompositionScoreBadge)).toHaveLength(0);
      expect(guide().props.visible).toBe(true);
    }
    expect(onAligned).toHaveBeenCalledTimes(1);
    status = 204;
    await tick();
    expect(guide().props.visible).toBe(false);
    status = 200;
    for (const edge of [undefined, {brightness, alignment: {direction: 'invalid', strength: .5}},
      {brightness: {...brightness, up: 'bad'}, alignment: null}]) {
      state.edge = edge;
      await tick();
      await decode();
      expect(guide().props.visible).toBe(false);
      expect(session.getControls()?.ready).toBe(true);
    }
    state.edge = {brightness, alignment: {direction: 'closer', strength: .8}};
    await tick();
    await decode();
    expect(guide().props.alignment.direction).toBe('closer');
    state.smart = false;
    state.facing = 'front';
    await tick();
    expect(guide().props.visible).toBe(false);
    await decode();
    expect(guide().props.alignment.direction).toBe('closer');
    expect(tree.root.findAllByType(CompositionScoreBadge)).toHaveLength(0);
    state.distance = 'back';
    await tick();
    await decode();
    await tick();
    await decode();
    expect(guide().props.alignment.direction).toBe('farther');
    state.distance = undefined;
    await tick();
    await decode();
    expect(guide().props.visible).toBe(false);
    state.distance = 'invalid';
    await tick();
    await decode();
    expect(guide().props.visible).toBe(false);
    status = 403;
    await tick();
    expect(tree.root.findAllByType(CompositionEdgeGuide)).toHaveLength(0);
  } finally {
    await act(async () => tree?.unmount());
    jest.useRealTimers();
  }
});

test('blocks stale-image captures while preserving the pairing and re-enables them on decode', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const session = createRemoteCameraSession();
  const pairing = 'bfcam-remote://192.168.1.10:30000/#' + 'a'.repeat(32);
  let frame = 0;
  const cameraState = {remoteVideo: 'available', template: 'centered', templateIds: ['centered'], facing: 'back', zoom: 1, zoomOptions: [1]};
  const transport = {
    scanFrame: jest.fn().mockResolvedValue(pairing),
    requestRemote: jest.fn(async (_pairing, action) => action === 'frame'
      ? {status: 200, jpeg: String(++frame), cameraState: JSON.stringify(cameraState)} : {status: 202}),
  };
  let tree!: ReactTestRenderer;
  const decode = () => {
    const images = tree.root.findAllByType(Image);
    images[images.length - 1].props.onLoad({nativeEvent: {source: {width: 640, height: 960}}});
  };
  try {
    await act(async () => {
      tree = create(<OriginalCameraHarness session={session} transport={transport} sample={async () => 'scan'} />);
    });
    await act(async () => session.toggleScanner());
    await act(async () => decode());
    expect(session.getControls()?.ready).toBe(true);
    await act(async () => jest.advanceTimersByTimeAsync(2600));
    expect(session.getControls()?.ready).toBe(false);
    expect(tree.root.findAllByType(Text).some(item => item.props.children === '等候拍攝端取景')).toBe(true);
    await act(async () => session.getControls()!.send('shutter'));
    expect(transport.requestRemote).not.toHaveBeenCalledWith(pairing, 'shutter');
    await act(async () => session.getControls()!.send('video-start'));
    expect(transport.requestRemote).not.toHaveBeenCalledWith(pairing, 'video-start');
    cameraState.remoteVideo = 'recording';
    await act(async () => jest.advanceTimersByTimeAsync(200));
    await act(async () => session.getControls()!.send('video-stop'));
    expect(transport.requestRemote).toHaveBeenCalledWith(pairing, 'video-stop');
    cameraState.remoteVideo = 'available';
    await act(async () => jest.advanceTimersByTimeAsync(200));
    await act(async () => decode());
    expect(session.getControls()?.ready).toBe(true);
    await act(async () => session.getControls()!.send('shutter'));
    expect(transport.requestRemote).toHaveBeenCalledWith(pairing, 'shutter');
  } finally {
    await act(async () => tree?.unmount());
    jest.useRealTimers();
  }
});

test('keeps a paused host, recovers from a brief outage and exits a stalled remote session', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const session = createRemoteCameraSession();
  const transport = {
    scanFrame: jest.fn().mockResolvedValue('bfcam-remote://192.168.1.10:30000/#' + 'a'.repeat(32)),
    requestRemote: jest.fn().mockResolvedValue({status: 204}),
  };
  let tree: ReactTestRenderer | undefined;
  const advance = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));
  try {
    await act(async () => {
      tree = create(<OriginalCameraHarness session={session} transport={transport} sample={async () => 'scan'} />);
    });
    await act(async () => session.toggleScanner());
    await advance(9000);
    expect(session.getControls()).not.toBeNull();
    transport.requestRemote.mockRejectedValue(new Error('offline'));
    await advance(5000);
    expect(session.getControls()).not.toBeNull();
    transport.requestRemote.mockResolvedValue({status: 200, jpeg: 'recovered'});
    await advance(200);
    let finish!: (response: {status: number; jpeg: string}) => void;
    transport.requestRemote.mockReturnValue(new Promise(resolve => {finish = resolve;}));
    await advance(4000);
    expect(session.getControls()).not.toBeNull();
    await advance(4100);
    expect(session.getControls()).toBeNull();
    expect(session.getPreview()).toBeNull();
    await act(async () => finish({status: 200, jpeg: 'stale'}));
    expect(session.getPreview()).toBeNull();
  } finally {
    await act(async () => tree?.unmount());
    jest.useRealTimers();
  }
});


describe.each([createRemoteGuidance, iosGuidance])('remote composition stability', createGuide => {
  it('holds a single direction glitch and short misses, then switches or clears', () => {
    const stabilize = createGuide();
    const brightness = {left: 'warm', right: 'bright', up: 'dark', down: 'dark'} as const;
    const aligned = {brightness, alignment: {direction: 'aligned', strength: 0}, score: 92} as const;
    const left = {brightness, alignment: {direction: 'left', strength: .5}, score: 64} as const;
    const lost = {brightness, alignment: null, score: null};
    expect(stabilize(aligned, 'a', 0)).toBe(aligned);
    expect(stabilize(left, 'a', 85)).toBe(aligned);
    expect(stabilize(aligned, 'a', 170)).toBe(aligned);
    expect(stabilize(lost, 'a', 255)).toBe(aligned);
    expect(stabilize(lost, 'a', 340)).toBe(aligned);
    expect(stabilize(lost, 'a', 480)).toBe(lost);
    expect(stabilize(left, 'b', 490)).toBe(left);
    expect(stabilize(aligned, 'b', 575)).toBe(left);
    expect(stabilize(aligned, 'b', 660)).toBe(aligned);
    expect(stabilize(undefined, 'b', 700)).toBeUndefined();
    expect(stabilize(left, 'b', 710)).toBe(left);
  });
});

test('recent shots use the paired transport, deduplicate receipts and leave the session open', async () => {
  const vibrate = jest.spyOn(Vibration, 'vibrate').mockImplementation(() => {});
  const transport = {requestRemote: jest.fn(async () => ({status: 200, jpeg: 'AAAA'})), scanFrame: jest.fn()};
  const send = jest.fn();
  const render = (receipt?: string) => <RemoteRoll pairing="paired" latency={25} transport={transport} send={send} disabled={false}
    camera={{template: 'centered', templateIds: [], zoom: 1, zoomOptions: [1], minZoom: 1, maxZoom: 1,
      facing: 'back', ultraWide: false, receipt, recent: receipt ? [receipt, '1234567890012', 'invalid'] : []}} />;
  let tree!: ReactTestRenderer;
  const button = (label: string) => tree.root.findAllByType(Pressable).find(node => node.props.accessibilityLabel === label)!;
  try {
    await act(async () => {tree = create(render());});
    await act(async () => tree.update(render('1234567890013')));
    await act(async () => tree.update(render('1234567890013')));
    expect(vibrate).toHaveBeenCalledTimes(1);
    expect(transport.requestRemote).toHaveBeenCalledTimes(2);
    expect(transport.requestRemote).toHaveBeenCalledWith('paired', 'recent/1234567890013');
    await act(async () => button('最近拍攝').props.onPress());
    expect(tree.root.findAllByType(Modal)).toHaveLength(1);
    await act(async () => tree.update(render('1234567890014')));
    const gallery = tree.root.findByType(Modal).findByType(SafeAreaProvider);
    expect(gallery.findAllByType(Image)).toHaveLength(3);
    const footer = gallery.find(node => node.props.edges?.includes('bottom'));
    expect(footer.findByType(Pressable)).toBe(button('關閉'));
    expect(StyleSheet.flatten(button('關閉').props.style).minHeight).toBeGreaterThanOrEqual(48);
    await act(async () => button('關閉').props.onPress());
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
    expect(send).not.toHaveBeenCalled();
    await act(async () => button('下一個推薦姿勢').props.onPress());
    expect(send).toHaveBeenCalledWith(expect.stringMatching(/^pose\//));
  } finally {
    await act(async () => tree.unmount());
    vibrate.mockRestore();
  }
});

test('backs off failed frames, resumes normal cadence and reuses unchanged guides', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
  const guides = '[{"type":"line","startX":0,"startY":0,"endX":1,"endY":1}]';
  const parse = jest.spyOn(JSON, 'parse');
  const requestRemote = jest.fn()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({status: 503})
    .mockResolvedValueOnce({status: 200, jpeg: 'one', guides})
    .mockResolvedValueOnce({status: 200, jpeg: 'two', guides})
    .mockResolvedValueOnce({status: 200, jpeg: 'three', guides: '[]'});
  const transport = {
    scanFrame: jest.fn().mockResolvedValue('bfcam-remote://192.168.1.10:30000/#' + 'a'.repeat(32)),
    requestRemote,
  };
  let renderer: ReactTestRenderer | undefined;
  const tick = (ms: number) => act(async () => {await jest.advanceTimersByTimeAsync(ms);});
  try {
    await act(async () => {
      renderer = create(<OriginalCameraHarness session={createRemoteCameraSession()} transport={transport} sample={async () => 'scan'} />);
    });
    await act(async () => {
      renderer!.root.findAllByType(Pressable).find(node => node.props.accessibilityLabel === '連接拍攝手機')!.props.onPress();
    });
    await tick(84);
    expect(requestRemote).toHaveBeenCalledTimes(1);
    await tick(160);
    expect(requestRemote).toHaveBeenCalledTimes(2);
    await tick(1);
    expect(requestRemote).toHaveBeenCalledTimes(3);
    await tick(85);
    expect(requestRemote).toHaveBeenCalledTimes(4);
    expect(parse.mock.calls.filter(([raw]) => raw === guides)).toHaveLength(1);
    parse.mockClear();
    await tick(85);
    expect(parse).toHaveBeenCalledWith('[]');
  } finally {
    parse.mockRestore();
    if (renderer) await act(async () => renderer!.unmount());
    jest.useRealTimers();
  }
});
