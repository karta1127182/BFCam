import {FocusFrame, validFocusPoint} from './FocusFrame';
import {Text, View} from '../../i18n/components';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Platform, StyleSheet} from 'react-native';
import {CameraView, type CameraType, type VideoQuality} from 'expo-camera';
import {Gesture, GestureDetector, type GestureType} from 'react-native-gesture-handler';
import {runOnJS, useAnimatedReaction, type SharedValue} from 'react-native-reanimated';
import {fallbackCameraCapabilities, parseCameraCapabilities, type BFCamCamera, type CameraCapabilities} from '../../utils/cameraCapabilities';

export type ZoomCapabilities = CameraCapabilities;
type Props = {
  lampLevel?: 0 | 1 | 2 | 3;
  onLampError?: () => void;
  scanning?: boolean;
  scanFocus?: number;

  mode?: 'picture' | 'video';
  mute?: boolean;
  videoQuality?: VideoQuality;
  onRecordingProgress?: (event: {duration: number}) => void;
  remoteFocusRef?: React.RefObject<((x: number, y: number) => void) | null>;
  cameraRef: React.RefObject<CameraView | null>;
  faceExposureSteps?: number; onManualExposure?: () => void; onMetering?: (x?: number, y?: number) => void;
  onConfigured: () => void;
  onStopped: () => void;
  onError: (error: Error) => void;
  onZoomCapabilities: (capabilities: ZoomCapabilities) => void;
  position: CameraType;
  selectedLens?: string;
  pinchGesture: GestureType;
  torchEnabled: boolean;
  zoom: SharedValue<number>;
  isActive: boolean;
  previewFilterMatrix: number[];
};

export function CameraPreview({lampLevel = 0, onLampError, scanning = false, scanFocus = 0, faceExposureSteps = 0, onManualExposure, onMetering, cameraRef, remoteFocusRef, onConfigured, onStopped, onError, onZoomCapabilities, position, selectedLens, pinchGesture, torchEnabled, zoom, isActive, mode = 'picture', mute = false, videoQuality, onRecordingProgress, previewFilterMatrix}: Props) {
  const [cameraStarted, setCameraStarted] = useState(false);
  const [capabilities, setCapabilities] = useState(fallbackCameraCapabilities);
  const [expoZoom, setExpoZoom] = useState(0);
  const [focusPoint, setFocusPoint] = useState<{x: number; y: number} | null>(null);
  const [focusMessage, setFocusMessage] = useState('');
  const [controlError, setControlError] = useState('');
  useEffect(() => {
    if (!controlError) return;
    const timer = setTimeout(() => setControlError(''), 2000);
    return () => clearTimeout(timer);
  }, [controlError]);
  const [meteringLocked, setMeteringLocked] = useState(false);
  const [exposure, setExposure] = useState(0);
  const exposureStart = useRef(0);
  const exposureTarget = useRef<number | null>(null);
  const exposureBusy = useRef(false);
  const applyExposure = useCallback((value: number) => {
    exposureTarget.current=value;
    if (exposureBusy.current) return;
    exposureBusy.current=true;
    (async () => {
      try {while (mounted.current && exposureTarget.current !== null) {
        const next=exposureTarget.current; exposureTarget.current=null;
        if (!await cameraRef.current?.exposureBFCamAsync(next)) throw new Error('unsupported');
      }} catch {if(mounted.current)setControlError('目前無法調整曝光。');}
      finally {exposureBusy.current=false;}
    })();
  }, [cameraRef]);
  const appliedSteps = useRef(0);
  useEffect(() => {
    if (!cameraStarted || !isActive || meteringLocked || faceExposureSteps === appliedSteps.current) return;
    const low = capabilities.minimumExposure ?? 0;
    const high = capabilities.maximumExposure ?? 0;
    if (high <= low) return;
    appliedSteps.current = faceExposureSteps;
    applyExposure(Math.max(low, Math.min(high, exposure + faceExposureSteps / 3)));
  }, [cameraStarted, isActive, meteringLocked, capabilities, applyExposure, exposure, faceExposureSteps]);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusRequest = useRef(0);
  const [previewSize, setPreviewSize] = useState({width: 0, height: 0});
  const mounted = useRef(true);
  const zoomTarget = useRef<number | null>(null);
  const zoomBusy = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      focusRequest.current += 1;
      if (focusTimer.current) clearTimeout(focusTimer.current);
    };
  }, []);

  const [previewFilterUnavailable, setPreviewFilterUnavailable] = useState(false);
  useEffect(() => {
    if (Platform.OS !== 'ios' || !cameraStarted || !isActive) return;
    let current = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const filtered = !scanning && previewFilterMatrix.length > 0;
    const camera = cameraRef.current;
    if (!camera) return;

    setPreviewFilterUnavailable(false);
    const apply = async (attempt: number) => {
      let applied = false;
      try {
        applied = await camera.setBFCamPreviewFilterAsync(scanning ? [] : previewFilterMatrix);
      } catch {
        // The native session can temporarily reject updates while starting.
      }
      if (!current || cameraRef.current !== camera) return;
      if (filtered && !applied && attempt < 2) {
        retry = setTimeout(() => {apply(attempt + 1);}, 250);
        return;
      }
      setPreviewFilterUnavailable(filtered && !applied);
    };
    apply(0);
    return () => {
      current = false;
      if (retry !== undefined) clearTimeout(retry);
    };
  }, [cameraRef, cameraStarted, isActive, position, previewFilterMatrix, scanning, selectedLens]);

  const syncZoom = useCallback((value: number) => {
    if (!cameraStarted) return;
    if (!capabilities.nativeControls) {
      setExpoZoom(Math.max(0, Math.min(1, (value - 1) / 4)));
      return;
    }
    zoomTarget.current = Math.max(capabilities.minimum, Math.min(capabilities.maximum, value));
    if (zoomBusy.current) return;
    zoomBusy.current = true;
    (async () => {
      try {
        while (mounted.current && zoomTarget.current !== null) {
          const next = zoomTarget.current;
          zoomTarget.current = null;
          await (cameraRef.current as BFCamCamera | null)?.setBFCamZoomAsync?.(next);
        }
      } catch {
        if (mounted.current) setControlError('倍率調整失敗，請再試一次。');
      } finally {zoomBusy.current = false;}
    })();
  }, [cameraStarted, capabilities, cameraRef]);
  useAnimatedReaction(() => zoom.value, (current, previous) => {
    if (current !== previous) runOnJS(syncZoom)(current);
  }, [syncZoom]);
  useEffect(() => {syncZoom(zoom.get());}, [syncZoom, zoom]);

  const handleStarted = useCallback(async () => {
    try {
      const raw = await (cameraRef.current as BFCamCamera | null)?.getBFCamCapabilitiesAsync?.();
      if (!mounted.current) return;
      const next = parseCameraCapabilities(raw ?? null);
      if (selectedLens && !next.nativeControls) {
        onError(new Error('無法讀取所選鏡頭的能力。'));
        return;
      }
      if (__DEV__) console.info('[BFCam camera capabilities]', next);
      setCapabilities(next);
      if (!scanning) onZoomCapabilities(next);
      setCameraStarted(true);
      onConfigured();
    } catch {
      if (!mounted.current) return;
      if (selectedLens) {onError(new Error('無法讀取所選鏡頭的能力。')); return;}
      setCapabilities(fallbackCameraCapabilities);
      if (!scanning) onZoomCapabilities(fallbackCameraCapabilities);
      setCameraStarted(true);
      onConfigured();
    }
  }, [cameraRef, onConfigured, onZoomCapabilities, onError, scanning, selectedLens]);

  useEffect(() => {
    if (!isActive) {
      setCameraStarted(false);
      zoomTarget.current = null;
      onStopped();
    }
  }, [isActive, onStopped]);

  useEffect(() => {
    focusRequest.current += 1;
    if (focusTimer.current) clearTimeout(focusTimer.current);
    setFocusPoint(null);
    setFocusMessage('');
    setControlError('');
    setMeteringLocked(false);
  }, [isActive, position, scanning, selectedLens]);

  const usingAutoLamp = cameraStarted && isActive && !torchEnabled && !!lampLevel && !scanning;
  useEffect(() => {
    const camera = cameraRef.current;
    if (!camera || !usingAutoLamp) return;
    return () => { camera.torchBFCamAsync(0).catch(() => undefined); };
  }, [cameraRef, usingAutoLamp]);
  useEffect(() => {
    const camera = cameraRef.current;
    if (!camera || !cameraStarted || !isActive || torchEnabled || !lampLevel || scanning) return;
    let current = true;
    const failed = () => {if (current) onLampError?.();};
    camera.torchBFCamAsync([0, .15, .35, .65][lampLevel]).then(ok => {
      if (!ok) failed();
    }).catch(failed);
    return () => {
      current = false;
    };
  }, [cameraRef, cameraStarted, isActive, lampLevel, onLampError, scanning, torchEnabled]);
  // Run a single focus sweep on entry or tap, then track continuously.
  // Dispose both timers before the regular camera can receive a scan request.
  useEffect(() => {
    if (!scanning || !cameraStarted || !isActive || !capabilities.focusSupported) return;
    const focus = (continuous: boolean) => {
      const camera = cameraRef.current;
      if (!camera) return;
      const request = continuous ? camera.focusBFCamAsync?.(.5, .5) : camera.lockBFCamAsync(.5, .5, true);
      request?.catch(() => undefined);
    };
    const first = setTimeout(() => focus(false), 150);
    const retry = setTimeout(() => focus(true), 1050);
    return () => {clearTimeout(first); clearTimeout(retry);};
  }, [scanFocus, scanning, cameraStarted, isActive, cameraRef, capabilities.focusSupported]);
  const focusAt = useCallback((x: number, y: number, lock = false) => {
    if (!cameraStarted || !isActive || !validFocusPoint(x, y)) return;
    const request = ++focusRequest.current;
    if (focusTimer.current) clearTimeout(focusTimer.current);
    if (!capabilities.focusSupported || !previewSize.width || !previewSize.height) {
      setFocusPoint(null);
      setFocusMessage('目前無法使用點按對焦。');
      focusTimer.current = setTimeout(() => setFocusMessage(''), 1800);
      return;
    }

    onMetering?.(x, y);
    setFocusPoint({x, y});
    setFocusMessage('對焦中…');
    const current = () => mounted.current && request === focusRequest.current;
    const dismiss = () => {
      if (!current()) return;
      setFocusPoint(null);
      setFocusMessage('');
    };
    // A slow native response should not leave the progress label over the subject.
    focusTimer.current = setTimeout(dismiss, 2500);
    (async () => {
      try {
        const accepted = lock || meteringLocked
          ? await cameraRef.current?.lockBFCamAsync(x, y, lock)
          : await (cameraRef.current as BFCamCamera | null)?.focusBFCamAsync?.(x, y);
        if (!current()) return;
        if (accepted) setMeteringLocked(lock);
        setFocusMessage(accepted ? '' : lock ? '無法鎖定對焦與曝光。' : '未能完成對焦，請再點一次。');
      } catch {
        if (current()) setFocusMessage(lock ? '無法鎖定對焦與曝光。' : '對焦中斷，請再點一次。');
      } finally {
        if (current()) {
          if (focusTimer.current) clearTimeout(focusTimer.current);
          focusTimer.current = setTimeout(dismiss, 1500);
        }
      }
    })();
  }, [cameraRef, cameraStarted, capabilities.focusSupported, isActive, meteringLocked, onMetering, previewSize]);
  useEffect(() => {
    if (!remoteFocusRef) return;
    remoteFocusRef.current = focusAt;
    return () => {remoteFocusRef.current = null;};
  }, [focusAt, remoteFocusRef]);
  const tapGesture = useMemo(() => Gesture.Tap().runOnJS(true).onEnd((event, success) => {
    if (success) focusAt(event.x / previewSize.width, event.y / previewSize.height);
  }), [focusAt, previewSize]);
  const lockGesture = useMemo(() => Gesture.LongPress().minDuration(550).runOnJS(true).onStart(event => {
    if (capabilities.focusSupported) focusAt(event.x / previewSize.width, event.y / previewSize.height, true);
  }), [capabilities.focusSupported, focusAt, previewSize]);
  const exposureGesture = useMemo(() => Gesture.Pan().minPointers(1).maxPointers(1).minDistance(12).runOnJS(true)
    .onStart(() => {
      exposureStart.current = exposure + appliedSteps.current / 3;
      appliedSteps.current = 0;
      onManualExposure?.();
      onMetering?.();
    })
    .onUpdate(event => {
      if(!cameraStarted || !isActive) return;
      const low=capabilities.minimumExposure??0, high=capabilities.maximumExposure??0;
      if(high<=low)return;
      const next=Math.max(low,Math.min(high,exposureStart.current-event.translationY/120));
      setExposure(next); applyExposure(next);
    }), [applyExposure,cameraStarted,isActive,capabilities,exposure,onMetering,onManualExposure]);
  const focusGesture=useMemo(()=>Gesture.Exclusive(lockGesture,tapGesture),[lockGesture,tapGesture]);
  const cameraGesture=useMemo(()=>Gesture.Simultaneous(pinchGesture,focusGesture,exposureGesture),[pinchGesture,focusGesture,exposureGesture]);

  return <GestureDetector gesture={cameraGesture}>
    <View style={styles.fill} onLayout={event => {const {width, height} = event.nativeEvent.layout; setPreviewSize({width, height});}}>
      {isActive && <CameraView ref={cameraRef} style={styles.fill} facing={position} selectedLens={selectedLens}
        mode={mode} mute={mute} videoQuality={videoQuality} animateShutter={false} autofocus="on" mirror={position === 'front'}
        zoom={capabilities.nativeControls ? undefined : expoZoom}
        enableTorch={cameraStarted && position === 'back' && capabilities.hasFlash && torchEnabled}
        flash={mode === 'picture' && torchEnabled ? position === 'front' ? 'screen' : capabilities.hasFlash ? 'on' : 'off' : 'off'}
        onRecordingProgress={mode === 'video' ? onRecordingProgress : undefined}
        onCameraReady={handleStarted}
        onMountError={event => {setCameraStarted(false); onError(new Error(event.message));}} />}
      {previewFilterMatrix.length > 0 && previewFilterUnavailable && <Text pointerEvents="none" style={styles.previewFilterMessage}>
        即時濾鏡暫不可用，拍照後會套用。
      </Text>}
      {focusPoint && <FocusFrame {...focusPoint} {...previewSize} />}
      {meteringLocked && !controlError && !focusMessage && <Text pointerEvents="none" style={styles.focusMessage}>AE/AF 鎖定 · 點一下解除</Text>}
      {exposure !== 0 && <Text pointerEvents="none" style={[styles.focusMessage,styles.exposureMessage]}>EV {exposure > 0 ? '+' : ''}{exposure.toFixed(1)}</Text>}
      {!!(focusMessage || controlError) && <Text pointerEvents="none" style={styles.focusMessage}>{focusMessage || controlError}</Text>}
    </View>
  </GestureDetector>;
}
const styles = StyleSheet.create({
  exposureMessage: {top: '55%'},
  previewFilterMessage: {position: 'absolute', bottom: 12, alignSelf: 'center', color: '#fff0cf', backgroundColor: 'rgba(0,0,0,.7)', padding: 8, borderRadius: 8},
  fill: {flex: 1},
  focusMessage: {position: 'absolute', top: '45%', alignSelf: 'center', color: '#fff0cf', backgroundColor: 'rgba(0,0,0,.65)', padding: 8, borderRadius: 8},
});
