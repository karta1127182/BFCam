import {FocusFrame, validFocusPoint} from './FocusFrame';
import {torchStrength} from '../../utils/faceFill';
import {Text, View} from '../../i18n/components';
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
import {filterMatrix} from '../../filters';
import {FilterPreviewSurface} from './FilterPreviewSurface';
import {IOSFilteredCamera, type FilteredCameraRef} from './IOSFilteredCamera';
import {isCameraAccessError} from '../../utils/cameraErrors';
import {colors} from '../../theme';

export type ZoomCapabilities = {minimum: number; maximum: number; displayFactor: number};
type Props = {
  lampLevel?: 0 | 1 | 2 | 3;
  onLampError?: () => void;
  scanning?: boolean;
  scanFocus?: number;
 onManualExposure?: () => void; faceExposureSteps?: number; onMetering?: (x?: number, y?: number) => void; onConfigured: () => void; onStopped: () => void; onError: (error: Error) => void; onZoomCapabilities: (capabilities: ZoomCapabilities) => void; onLiveFacesDetected: (faces: TrackedFace[]) => void; onLiveFaceDetectionError: (error: Error) => void; liveFaceDetectionEnabled: boolean; device: CameraDevice; photoOutput: CameraPhotoOutput; videoOutput?: CameraVideoOutput; pinchGesture: GestureType; torchEnabled: boolean; zoom: SharedValue<number>; isActive: boolean; filterIndex?: number; filterStrength?: number; remoteFocusRef?: React.RefObject<((x: number, y: number) => void) | null>; previewRef?: React.RefObject<CameraRef | null>};

export function CameraPreview({lampLevel = 0, onLampError, scanning = false, scanFocus = 0, faceExposureSteps = 0, onManualExposure, onMetering, onConfigured, onStopped, onError, onZoomCapabilities, onLiveFacesDetected, onLiveFaceDetectionError, liveFaceDetectionEnabled, device, photoOutput, videoOutput, pinchGesture, torchEnabled, zoom, isActive, filterIndex = 0, filterStrength = 1, restartRequest = 0, lockConfiguration = false, remoteFocusRef, previewRef}: Props & {restartRequest?: number; lockConfiguration?: boolean}) {
  const localCameraRef = useRef<CameraRef>(null);
  const cameraRef = previewRef ?? localCameraRef;
  const filteredCameraRef = useRef<FilteredCameraRef>(null);
  const [startedIOSFilter, setStartedIOSFilter] = useState(false);
  const [iosFilterFailed, setIOSFilterFailed] = useState(false);
  const colorMatrix = useMemo(() => !videoOutput && filterIndex !== 0 && filterStrength > 0
    ? filterMatrix(filterIndex, filterStrength) : undefined, [filterIndex, filterStrength, videoOutput]);
  const wantsIOSFilter = Platform.OS === 'ios' && colorMatrix !== undefined;
  const useIOSFilter = Platform.OS === 'ios' && !videoOutput && !iosFilterFailed && (wantsIOSFilter || startedIOSFilter);
  const activeCameraRef = useIOSFilter ? filteredCameraRef : cameraRef;
  useEffect(() => {
    if (wantsIOSFilter) setStartedIOSFilter(true);
  }, [wantsIOSFilter]);
  useEffect(() => {setIOSFilterFailed(false);}, [restartRequest]);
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
    const controller = activeCameraRef.current?.controller;
    if (controller && !scanning) {
      onZoomCapabilities({minimum: controller.minZoom, maximum: controller.maxZoom, displayFactor: cameraZoomDisplayMultiplier(controller.displayableZoomFactor, controller.zoom)});
    }
    onConfigured();
  }, [activeCameraRef, onConfigured, onZoomCapabilities, scanning]);
  const configuration = useMemo(() => ({outputs, useIOSFilter}), [outputs, useIOSFilter]);
  const reportError = useCallback((error: Error) => {
    if (useIOSFilter && !isCameraAccessError(error)) {
      setIOSFilterFailed(true);
      return;
    }
    onError(error);
  }, [onError, useIOSFilter]);
  const {started: cameraStarted, restartCount, handleConfigured, handleStarted, handleStopped, handleError} = useCameraRecovery({
    isActive, configuration, restartRequest,
    onStarted: reportStarted, onStopped, onError: reportError,
  });
  const [lockedBias, setLockedBias] = useState<number | null>(null);
  const [manualBias, setManualBias] = useState<number | null>(null);
  const startBias = useRef(0);
  const exposureBias = lockedBias ?? manualBias ?? faceExposureSteps;
  useEffect(() => {
    setLockedBias(null);
    setManualBias(null);
  }, [device.id, isActive, restartCount, scanning]);
  const focusRequest = useRef(0);
  useEffect(() => {
    setFocusPoint(null);
    return () => {
      focusRequest.current += 1;
      if (focusTimer.current) clearTimeout(focusTimer.current);
    };
  }, [cameraStarted, device.id, isActive, scanning]);
  // Serialize torch writes. CameraX may still be setting the strength when
  // the user turns the lamp off or changes lenses.
  const lampQueue = useRef(Promise.resolve());
  // Keep the LED on between adjacent strength changes.
  useEffect(() => {
    const controller = cameraRef.current?.controller;
    if (!controller || !cameraStarted || !isActive || scanning || !device.hasTorch) return;
    return () => {
      lampQueue.current = lampQueue.current.then(() => controller.setTorchMode('off')).catch(() => undefined);
    };
  }, [cameraRef, cameraStarted, device, isActive, scanning]);
  useEffect(() => {
    const controller = cameraRef.current?.controller;
    if (!controller || !cameraStarted || !isActive || scanning || !device.hasTorch) return;
    let current = true;
    lampQueue.current = lampQueue.current.then(async () => {
      if (!current) return;
      if (lampLevel && !torchEnabled && device.supportsTorchStrength && device.maxTorchStrength >= 2) {
        await controller.enableTorchWithStrength(torchStrength(lampLevel, device.maxTorchStrength));
      } else {
        await controller.setTorchMode(torchEnabled || lampLevel ? 'on' : 'off');
      }
    }).catch(() => {if (current && lampLevel) onLampError?.();});
    return () => {
      current = false;
    };
  }, [cameraRef, cameraStarted, device, isActive, lampLevel, onLampError, scanning, torchEnabled]);
  // Run a single focus sweep on entry or tap, then track continuously.
  // Dispose both timers before the regular camera can receive a scan request.
  useEffect(() => {
    if (!scanning || !cameraStarted || !isActive || !device.supportsFocusMetering ||
        !previewSize.width || !previewSize.height) return;
    const focus = (continuous: boolean) => {
      const center = {x: previewSize.width / 2, y: previewSize.height / 2};
      activeCameraRef.current?.focusTo(center, {responsiveness: 'snappy', adaptiveness: continuous ? 'continuous' : 'locked', autoResetAfter: 1})
        .catch(() => undefined);
    };
    const first = setTimeout(() => focus(false), 150);
    const retry = setTimeout(() => focus(true), 1050);
    return () => {clearTimeout(first); clearTimeout(retry);};
  }, [scanFocus, scanning, cameraStarted, isActive, activeCameraRef, device.supportsFocusMetering, previewSize]);
  const focusAt = useCallback((x: number, y: number, lock = false) => {
    if (!cameraStarted || !isActive) return;
    if (!validFocusPoint(x, y) || !device.supportsFocusMetering || previewSize.width <= 0 || previewSize.height <= 0) return;
    const point = {x: x * previewSize.width, y: y * previewSize.height};
    onMetering?.(x, y);
    const request = ++focusRequest.current;
    setFocusPoint({x, y});
    if (focusTimer.current) clearTimeout(focusTimer.current);
    setLockedBias(lock ? exposureBias : null);
    if (!lock) {
      setManualBias(null);
      focusTimer.current = setTimeout(() => setFocusPoint(null), 900);
    }
    activeCameraRef.current?.focusTo(point, {responsiveness: 'snappy', adaptiveness: lock ? 'locked' : 'continuous', autoResetAfter: lock ? null : 3}).catch(() => {
      if (request === focusRequest.current) {setFocusPoint(null); setLockedBias(null);}
    });
  }, [exposureBias, onMetering, activeCameraRef, cameraStarted, device.supportsFocusMetering, isActive, previewSize]);
  useEffect(() => {
    if (!remoteFocusRef) return;
    remoteFocusRef.current = focusAt;
    return () => {remoteFocusRef.current = null;};
  }, [focusAt, remoteFocusRef]);
  const tapGesture = useMemo(() => Gesture.Tap().runOnJS(true).onEnd((event, success) => {
    if (success) focusAt(event.x / previewSize.width, event.y / previewSize.height);
  }), [focusAt, previewSize]);
  const lockGesture = useMemo(() => Gesture.LongPress().minDuration(550).runOnJS(true)
    .onStart(event => focusAt(event.x / previewSize.width, event.y / previewSize.height, true)), [focusAt, previewSize]);
  const exposureGesture = useMemo(() => Gesture.Pan().maxPointers(1).activeOffsetY([-12, 12]).runOnJS(true)
    .enabled(!scanning && cameraStarted && isActive && device.maxExposureBias > device.minExposureBias)
    .onStart(() => {
      startBias.current = exposureBias;
      onManualExposure?.();
      onMetering?.();
    }).onUpdate(event => {
      const next = Math.max(device.minExposureBias, Math.min(device.maxExposureBias,
        Math.round(startBias.current - event.translationY / 40)));
      setManualBias(next);
      setLockedBias(previous => previous === null ? null : next);
    }), [scanning, cameraStarted, isActive, device.maxExposureBias, device.minExposureBias, exposureBias, onManualExposure, onMetering]);
  const cameraGesture = useMemo(() => Gesture.Simultaneous(pinchGesture,
    Gesture.Exclusive(lockGesture, tapGesture), exposureGesture), [pinchGesture, lockGesture, tapGesture, exposureGesture]);
  const sessionKey = `${restartRequest}:${restartCount}`;
  const previewProps = {
    onConfigured: handleConfigured,
    onStarted: handleStarted,
    onStopped: handleStopped,
    onInterruptionStarted: handleStopped,
    onInterruptionEnded: handleStarted,
    onError: handleError,
    device,
    isActive,
    outputs,
    orientationSource: videoOutput ? 'interface' as const : 'device' as const,
    style: styles.fill,
    torchMode: Platform.OS !== 'android' && cameraStarted && device.hasTorch ? (torchEnabled ? 'on' as const : 'off' as const) : undefined,
  };
  return (
    <GestureDetector gesture={cameraGesture}>
      <View style={styles.fill} onLayout={handleLayout}>
        {useIOSFilter ? (
          <IOSFilteredCamera {...previewProps} key={sessionKey} ref={filteredCameraRef}
            colorMatrix={colorMatrix} zoom={cameraStarted ? zoom : getInitialZoom()} />
        ) : (
          <FilterPreviewSurface style={styles.fill} colorMatrix={Platform.OS === 'android' ? colorMatrix : undefined}>
            <Camera {...previewProps} key={sessionKey} ref={cameraRef} implementationMode="compatible"
              exposure={cameraStarted && device.maxExposureBias > device.minExposureBias
                ? Math.max(device.minExposureBias, Math.min(device.maxExposureBias, exposureBias)) : undefined}
              resizeMode="cover" getInitialZoom={getInitialZoom}
              // Attach the live updater after CameraX has started.
              zoom={cameraStarted ? zoom : undefined} />
          </FilterPreviewSurface>
        )}
        {wantsIOSFilter && iosFilterFailed && <View pointerEvents="none" style={styles.filterNotice}>
          <Text accessibilityLiveRegion="polite" style={styles.filterNoticeText}>濾鏡將於拍照後套用</Text>
        </View>}
        {lockedBias !== null && <View pointerEvents="none" style={styles.filterNotice}>
          <Text style={styles.filterNoticeText}>AE/AF 鎖定 · 點一下解除</Text>
        </View>}
        {focusPoint && <FocusFrame {...focusPoint} {...previewSize} />}
      </View>
    </GestureDetector>
  );
}
const styles = StyleSheet.create({
  fill: {flex: 1},
  filterNotice: {position: 'absolute', top: 8, left: 8, right: 8, alignItems: 'center'},
  filterNoticeText: {paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.overlay, color: colors.text, borderRadius: 8},
});
