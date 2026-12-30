import React from 'react';
import {Platform} from 'react-native';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Camera} from 'react-native-vision-camera';
import {createFaceDetectorOutput} from 'react-native-vision-camera-face-detector';
import {FocusFrame} from '../src/components/Camera/FocusFrame';
import {CameraPreview} from '../src/components/Camera/CameraPreview';
import {FilterPreviewSurface} from '../src/components/Camera/FilterPreviewSurface';
import {IOSFilteredCamera} from '../src/components/Camera/IOSFilteredCamera';
import {filterMatrix} from '../src/filters';

jest.mock('react-native-vision-camera', () => ({Camera: () => null}));
jest.mock('../src/components/Camera/IOSFilteredCamera', () => ({IOSFilteredCamera: () => null}));
jest.mock('react-native-vision-camera-face-detector', () => ({createFaceDetectorOutput: jest.fn(() => ({}))}));
jest.mock('react-native-gesture-handler', () => ({
  Gesture: {
    LongPress: () => ({minDuration() {return this;}, runOnJS() {return this;}, onStart: jest.fn()}),
    Pan: () => ({maxPointers() {return this;}, activeOffsetY() {return this;}, runOnJS() {return this;},
      enabled() {return this;}, onStart() {return this;}, onUpdate: jest.fn()}),
    Exclusive: jest.fn(), Tap: () => ({runOnJS: () => ({onEnd: jest.fn()})}), Simultaneous: jest.fn()},
  GestureDetector: ({children}: {children: React.ReactNode}) => children,
}));

test('Android keeps the running camera outputs when the pose dock resizes the preview', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  const restorePlatform = jest.replaceProperty(Platform, 'OS', 'android');
  const onStopped = jest.fn();
  const onLiveFacesDetected = jest.fn();
  type Props = React.ComponentProps<typeof CameraPreview>;
  const props = {
    device: {position: 'front'}, zoom: {get: () => 1}, photoOutput: {}, pinchGesture: {},
    onConfigured: jest.fn(), onStopped, onError: jest.fn(), onZoomCapabilities: jest.fn(),
    onLiveFacesDetected, onLiveFaceDetectionError: jest.fn(), liveFaceDetectionEnabled: true,
    isActive: true, torchEnabled: false,
  } as unknown as Props;
  let renderer: ReactTestRenderer | undefined;
  const camera = () => renderer!.root.findByType(Camera);
  const resize = (height: number) => act(async () => {
    const preview = renderer!.root.findAll(node => typeof node.props.onLayout === 'function')[0];
    preview.props.onLayout({nativeEvent: {layout: {width: 360, height}}});
  });
  try {
    await act(async () => {renderer = create(<CameraPreview {...props} />);});
    await resize(520);
    await act(async () => {
      camera().props.onConfigured();
      camera().props.onStarted();
    });
    const outputs = camera().props.outputs;
    onStopped.mockClear();
    await resize(0);
    expect(camera().props.outputs).toBe(outputs);
    await resize(456);
    expect(camera().props.outputs).toBe(outputs);
    expect(onStopped).not.toHaveBeenCalled();
    expect(createFaceDetectorOutput).toHaveBeenCalledTimes(1);
    const [options] = jest.mocked(createFaceDetectorOutput).mock.calls[0];
    expect(options).toMatchObject({windowWidth: 1, windowHeight: 1});
    options.onFacesDetected([{bounds: {x: .5, y: .2, width: .25, height: .3}, trackingId: 2}] as Parameters<typeof options.onFacesDetected>[0]);
    expect(onLiveFacesDetected).toHaveBeenCalledWith([{x: .25, y: .2, width: .25, height: .3, trackingId: 2}]);
    await act(async () => {renderer!.update(<CameraPreview {...props} filterIndex={4} filterStrength={.5} />);});
    expect(renderer!.root.findByType(FilterPreviewSurface).props.colorMatrix).toEqual(filterMatrix(4, .5));
    expect(camera().props.outputs).toBe(outputs);
    expect(onStopped).not.toHaveBeenCalled();
    await act(async () => {renderer!.update(<CameraPreview {...props} filterIndex={0} />);});
    expect(renderer!.root.findByType(FilterPreviewSurface).props.colorMatrix).toBeUndefined();
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    restorePlatform.restore();
  }
});

test('iOS keeps photo output while changing filters and restores native preview on failure', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  const restorePlatform = jest.replaceProperty(Platform, 'OS', 'ios');
  const onError = jest.fn();
  const photoOutput = {};
  const props = {
    device: {position: 'back'}, zoom: {get: () => 1}, photoOutput, pinchGesture: {},
    onConfigured: jest.fn(), onStopped: jest.fn(), onError, onZoomCapabilities: jest.fn(),
    onLiveFacesDetected: jest.fn(), onLiveFaceDetectionError: jest.fn(), liveFaceDetectionEnabled: false,
    isActive: true, torchEnabled: false,
  } as unknown as React.ComponentProps<typeof CameraPreview>;
  let renderer: ReactTestRenderer | undefined;
  try {
    await act(async () => {renderer = create(<CameraPreview {...props} filterIndex={4} />);});
    const filteredCamera = () => renderer!.root.findByType(IOSFilteredCamera);
    const outputs = filteredCamera().props.outputs;
    expect(outputs).toEqual([photoOutput]);
    await act(async () => {renderer!.update(<CameraPreview {...props} filterIndex={2} filterStrength={.5} />);});
    expect(filteredCamera().props.colorMatrix).toEqual(filterMatrix(2, .5));
    expect(filteredCamera().props.outputs).toBe(outputs);
    await act(async () => {renderer!.update(<CameraPreview {...props} filterIndex={0} />);});
    expect(filteredCamera().props.colorMatrix).toBeUndefined();
    await act(async () => {filteredCamera().props.onError(new Error('Filtered preview unavailable'));});
    expect(renderer!.root.findByType(Camera).props.outputs).toBe(outputs);
    expect(onError).not.toHaveBeenCalled();
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    restorePlatform.restore();
  }
});

test('Android passes distinct LED levels to the controller without cycling the lamp', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  const platform = jest.replaceProperty(Platform, 'OS', 'android');
  const controller = {
    setTorchMode: jest.fn().mockResolvedValue(undefined),
    enableTorchWithStrength: jest.fn().mockResolvedValue(undefined),
  };
  const props = {
    device: {position: 'back', hasTorch: true, supportsTorchStrength: true, maxTorchStrength: 3},
    previewRef: {current: {controller}}, zoom: {get: () => 1}, photoOutput: {}, pinchGesture: {},
    onConfigured: jest.fn(), onStopped: jest.fn(), onError: jest.fn(), onZoomCapabilities: jest.fn(),
    onLiveFacesDetected: jest.fn(), onLiveFaceDetectionError: jest.fn(), liveFaceDetectionEnabled: false,
    isActive: true, torchEnabled: false,
  } as unknown as React.ComponentProps<typeof CameraPreview>;
  let renderer: ReactTestRenderer | undefined;
  try {
    await act(async () => {renderer = create(<CameraPreview {...props} lampLevel={1} />);});
    await act(async () => {
      const camera = renderer!.root.findByType(Camera);
      camera.props.onConfigured();
      camera.props.onStarted();
    });
    for (const level of [2, 3, 1] as const) {
      await act(async () => {renderer!.update(<CameraPreview {...props} lampLevel={level} />);});
    }
    expect(controller.enableTorchWithStrength.mock.calls.flat()).toEqual([1, 2, 3, 1]);
    expect(controller.setTorchMode).not.toHaveBeenCalled();
    await act(async () => {renderer!.update(<CameraPreview {...props} lampLevel={0} />);});
    expect(controller.setTorchMode).toHaveBeenCalledWith('off');
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    platform.restore();
  }
});

test('a late Android focus failure leaves the newest tap visible and uses exact metering coordinates', async () => {
  const platform = jest.replaceProperty(Platform, 'OS', 'android');
  let rejectFirst!: (reason: Error) => void;
  const focusTo = jest.fn().mockImplementationOnce(() => new Promise((_, reject) => {
    rejectFirst = reject;
  })).mockResolvedValue(undefined);
  const remoteFocusRef = {current: null as null | ((x: number, y: number, lock?: boolean) => void)};
  const props = {
    device: {id: 'rear', position: 'back', supportsFocusMetering: true},
    previewRef: {current: {focusTo}}, remoteFocusRef, zoom: {get: () => 1}, photoOutput: {}, pinchGesture: {},
    onConfigured: jest.fn(), onStopped: jest.fn(), onError: jest.fn(), onZoomCapabilities: jest.fn(),
    onLiveFacesDetected: jest.fn(), onLiveFaceDetectionError: jest.fn(), liveFaceDetectionEnabled: false,
    isActive: true, torchEnabled: false,
  } as unknown as React.ComponentProps<typeof CameraPreview>;
  let renderer: ReactTestRenderer | undefined;
  try {
    await act(async () => {renderer = create(<CameraPreview {...props} />);});
    await act(async () => {
      renderer!.root.findAll(node => !!node.props.onLayout)[0].props.onLayout({nativeEvent: {layout: {width: 360, height: 500}}});
      const camera = renderer!.root.findByType(Camera);
      camera.props.onConfigured();
      camera.props.onStarted();
    });
    await act(async () => {
      remoteFocusRef.current!(NaN, 1);
      remoteFocusRef.current!(.5, .5);
      remoteFocusRef.current!(1, .01);
    });
    expect(focusTo.mock.calls.map(call => call[0])).toEqual([{x: 180, y: 250}, {x: 360, y: 5}]);
    await act(async () => rejectFirst(new Error('focus superseded')));
    expect(renderer!.root.findByType(FocusFrame).props).toMatchObject({x: 1, y: .01});
    await act(async () => remoteFocusRef.current!(.25, .5, true));
    expect(focusTo).toHaveBeenLastCalledWith({x: 90, y: 250}, expect.objectContaining({adaptiveness: 'locked', autoResetAfter: null}));
    await act(async () => remoteFocusRef.current!(.25, .5));
    expect(focusTo).toHaveBeenLastCalledWith({x: 90, y: 250}, expect.objectContaining({adaptiveness: 'continuous', autoResetAfter: 3}));
    await act(async () => renderer!.update(<CameraPreview {...props} isActive={false} />));
    expect(renderer!.root.findAllByType(FocusFrame)).toHaveLength(0);
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    platform.restore();
  }
});
