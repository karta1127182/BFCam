import {View} from '../../i18n/components';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Platform, StyleSheet, type LayoutChangeEvent} from 'react-native';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import type {GestureType} from 'react-native-gesture-handler';
import type {SharedValue} from 'react-native-reanimated';
import {Camera, type CameraDevice, type CameraPhotoOutput, type CameraRef, type CameraVideoOutput} from 'react-native-vision-camera';
import {createFaceDetectorOutput} from 'react-native-vision-camera-face-detector';
import {cameraZoomDisplayMultiplier} from '../../utils/zoom';
import type {TrackedFace} from '../../utils/liveComposition';
import {useCameraRecovery} from '../../hooks/useCameraRecovery';

export type ZoomCapabilities = {minimum: number; maximum: number; displayFactor: number};
type Props = {onConfigured: () => void; onStopped: () => void; onError: (error: Error) => void; onZoomCapabilities: (capabilities: ZoomCapabilities) => void; onLiveFacesDetected: (faces: TrackedFace[]) => void; onLiveFaceDetectionError: (error: Error) => void; liveFaceDetectionEnabled: boolean; device: CameraDevice; photoOutput: CameraPhotoOutput; videoOutput?: CameraVideoOutput; pinchGesture: GestureType; torchEnabled: boolean; zoom: SharedValue<number>; isActive: boolean};

export function CameraPreview({onConfigured, onStopped, onError, onZoomCapabilities, onLiveFacesDetected, onLiveFaceDetectionError, liveFaceDetectionEnabled, device, photoOutput, videoOutput, pinchGesture, torchEnabled, zoom, isActive, restartRequest = 0, lockConfiguration = false}: Props & {restartRequest?: number; lockConfiguration?: boolean}) {
  const cameraRef = useRef<CameraRef>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [focusPoint, setFocusPoint] = useState<{x: number; y: number} | null>(null);
  const [previewSize, setPreviewSize] = useState({width: 0, height: 0});
  const detectorSize = useRef(previewSize);
  if (!lockConfiguration) detectorSize.current = previewSize;
  const {width: layoutWidth, height: layoutHeight} = detectorSize.current;
  const hasPreviewLayout = layoutWidth > 0 && layoutHeight > 0;
  // Android scales bounds by the configured width and height. A unit window
  // returns the same normalized bounds without rebuilding ImageAnalysis when
  // the pose dock changes the preview height.
  const detectorWidth = Platform.OS === 'android' ? 1 : layoutWidth;
  const detectorHeight = Platform.OS === 'android' ? 1 : layoutHeight;
  const liveFaceDetectionEnabledRef = useRef(liveFaceDetectionEnabled);
  const onLiveFacesDetectedRef = useRef(onLiveFacesDetected);
  const onLiveFaceDetectionErrorRef = useRef(onLiveFaceDetectionError);
  const liveFaceErrorReportedRef = useRef(false);
  liveFaceDetectionEnabledRef.current = liveFaceDetectionEnabled;
  onLiveFacesDetectedRef.current = onLiveFacesDetected;
  onLiveFaceDetectionErrorRef.current = onLiveFaceDetectionError;
  useEffect(() => {
    if (liveFaceDetectionEnabled) liveFaceErrorReportedRef.current = false;
  }, [liveFaceDetectionEnabled]);
  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const {width, height} = event.nativeEvent.layout;
    if (Platform.OS === 'android' && (width <= 0 || height <= 0)) return;
    setPreviewSize(current => current.width === width && current.height === height ? current : {width, height});
  }, []);
  const faceDetectorOutput = useMemo(() => createFaceDetectorOutput({
      onFacesDetected: faces => {
        if (!liveFaceDetectionEnabledRef.current || detectorWidth <= 0 || detectorHeight <= 0) return;
        const normalized = faces.map(face => {
          // Android autoMode already mirrors front-camera coordinates. Convert
          // them back to source coordinates so the shared overlay mirrors once.
          const displayX = face.bounds.x / detectorWidth;
          const width = face.bounds.width / detectorWidth;
          const x = device.position === 'front' && Platform.OS === 'android'
            ? 1 - displayX - width
            : displayX;
          return {
            trackingId: face.trackingId,
            x: Math.max(0, Math.min(1, x)),
            y: Math.max(0, Math.min(1, face.bounds.y / detectorHeight)),
            width: Math.max(0, Math.min(1, width)),
            height: Math.max(0, Math.min(1, face.bounds.height / detectorHeight)),
          };
        });
        onLiveFacesDetectedRef.current(normalized);
      },
      onError: error => {
        if (!liveFaceDetectionEnabledRef.current || liveFaceErrorReportedRef.current) return;
        liveFaceErrorReportedRef.current = true;
        onLiveFaceDetectionErrorRef.current(error);
      },
      outputResolution: 'preview',
      cameraFacing: device.position,
      autoMode: true,
      windowWidth: Math.max(1, detectorWidth),
      windowHeight: Math.max(1, detectorHeight),
      performanceMode: 'fast',
      runLandmarks: false,
      runContours: false,
      runClassifications: false,
      trackingEnabled: true,
    }), [device.position, detectorHeight, detectorWidth]);
  const captureOutput = videoOutput ?? photoOutput;
  const captureOutputs = useMemo(() => [captureOutput], [captureOutput]);
  const detectionOutputs = useMemo(() => [captureOutput, faceDetectorOutput], [captureOutput, faceDetectorOutput]);
  const outputs = liveFaceDetectionEnabled && hasPreviewLayout
    ? detectionOutputs : captureOutputs;
  const getInitialZoom = useCallback(() => zoom.get(), [zoom]);
  const reportStarted = useCallback(() => {
    const controller = cameraRef.current?.controller;
    if (controller) {
      onZoomCapabilities({minimum: controller.minZoom, maximum: controller.maxZoom, displayFactor: cameraZoomDisplayMultiplier(controller.displayableZoomFactor, controller.zoom)});
    }
    onConfigured();
  }, [onConfigured, onZoomCapabilities]);
  const {started: cameraStarted, restartCount, handleConfigured, handleStarted, handleStopped, handleError} = useCameraRecovery({
    isActive, configuration: outputs, restartRequest,
    onStarted: reportStarted, onStopped, onError,
  });
  useEffect(() => () => {if (focusTimer.current) clearTimeout(focusTimer.current);}, []);
  const tapGesture = useMemo(() => Gesture.Tap().runOnJS(true).onEnd((event, success) => {
    if (!success || !cameraStarted || !isActive || !device.supportsFocusMetering) return;
    const point = {x: event.x, y: event.y};
    setFocusPoint(point);
    if (focusTimer.current) clearTimeout(focusTimer.current);
    focusTimer.current = setTimeout(() => setFocusPoint(null), 900);
    cameraRef.current?.focusTo(point, {responsiveness: 'snappy', adaptiveness: 'continuous', autoResetAfter: 3}).catch(() => setFocusPoint(null));
  }), [cameraStarted, device.supportsFocusMetering, isActive]);
  const cameraGesture = useMemo(() => Gesture.Simultaneous(pinchGesture, tapGesture), [pinchGesture, tapGesture]);
  return (
    <GestureDetector gesture={cameraGesture}>
      <View style={styles.fill} onLayout={handleLayout}>
        <Camera
          key={`${restartRequest}:${restartCount}`}
          ref={cameraRef}
          getInitialZoom={getInitialZoom}
          onConfigured={handleConfigured}
          onStarted={handleStarted}
          onStopped={handleStopped}
          onInterruptionStarted={handleStopped}
          onInterruptionEnded={handleStarted}
          onError={handleError}
          device={device}
          isActive={isActive}
          outputs={outputs}
          orientationSource={videoOutput ? 'interface' : 'device'}
          implementationMode="compatible"
          resizeMode="cover"
          style={styles.fill}
          torchMode={cameraStarted && device.hasTorch ? (torchEnabled ? 'on' : 'off') : undefined}
          // VisionCamera applies SharedValue updates before CameraX has started
          // the session. Attach the live updater only after onStarted; the same
          // value is already supplied through getInitialZoom during configure.
          zoom={cameraStarted ? zoom : undefined}
        />
        {focusPoint && <View pointerEvents="none" style={[styles.focusRing, {left: focusPoint.x - 24, top: focusPoint.y - 24}]} />}
      </View>
    </GestureDetector>
  );
}
const styles = StyleSheet.create({fill: {flex: 1}, focusRing: {position: 'absolute', width: 48, height: 48, borderRadius: 8, borderWidth: 2, borderColor: '#ffe49a', backgroundColor: 'rgba(255,228,154,.05)'}});
