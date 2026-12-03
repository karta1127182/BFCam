import React from 'react';
import {Platform} from 'react-native';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Camera} from 'react-native-vision-camera';
import {createFaceDetectorOutput} from 'react-native-vision-camera-face-detector';
import {CameraPreview} from '../src/components/Camera/CameraPreview';

jest.mock('react-native-vision-camera', () => ({Camera: () => null}));
jest.mock('react-native-vision-camera-face-detector', () => ({createFaceDetectorOutput: jest.fn(() => ({}))}));
jest.mock('react-native-gesture-handler', () => ({
  Gesture: {Tap: () => ({runOnJS: () => ({onEnd: jest.fn()})}), Simultaneous: jest.fn()},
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
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    restorePlatform.restore();
  }
});
