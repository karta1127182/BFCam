import {RemoteFilm, appliedRemoteMatrix} from './RemoteFilm';
import {RemoteRoll} from './RemoteRoll';
import {FocusFrame, validFocusPoint} from '../Camera/FocusFrame';
import {validFill, type FaceFill} from '../../utils/faceFill';
import React, {useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {AppState, BackHandler, Image, Modal, ScrollView, StyleSheet} from 'react-native';
import {Gesture, GestureDetector} from 'react-native-gesture-handler';
import Animated, {useAnimatedStyle, useSharedValue, type SharedValue} from 'react-native-reanimated';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {Pressable, Text, View} from '../../i18n/components';
import type {Guide, SilhouetteDefinition} from '../../types/composition';
import {CompositionEdgeGuide} from '../CompositionEdgeGuide/CompositionEdgeGuide';
import {CompositionScoreBadge} from '../CompositionScoreBadge/CompositionScoreBadge';
import {poseDistanceAlignment} from '../../utils/compositionAlignment';
import {createRemoteGuidance, type RemoteEdge} from './remoteGuidance';
import {GuideRenderer} from '../GuideRenderer/GuideRenderer';
import {RemoteOutlineGesture} from './RemoteOutlineGesture';
import type {RemoteRecommendations} from './remoteRecommendations';
import type {RemoteCameraSession} from './RemoteCameraSession';

export type RemoteAction = import('../../hooks/useBurst').BurstCommand | 'auto-shutter-on' | 'auto-shutter-off' | `auto-shutter-off/${string}` | 'video-start' | 'video-stop' | 'shutter' | 'guides' | 'outline' | 'next-guide' | 'mirror-outline' | 'flip' | 'ultrawide' | 'telephoto'
  | 'smart-dismiss' | 'smart-back' | 'smart-retry' | `recommend/${string}/${number}`
  | 'flash' | 'smart' | 'opacity' | 'follow' | 'mirror-guide' | 'reset-outline' | 'rotate-left' | 'rotate-right' | 'delay'
  | `template/${string}` | `pose/${string}` | `scenario/${string}` | `filter/${number}` | `film/${number}` | `strength/${number}` | `fill/${number}` | `lamp/${number}`
  | `zoom/${number}` | `focus/${number}/${number}` | `placement/${string}`;

const guidanceKey = (state?: RemoteCameraState) =>
  [state?.smart, state?.facing, state?.template, state?.pose, state?.scenario, state?.zoom].join('/');
const ignoreLayout = () => {};
const directions = ['left', 'right', 'up', 'down', 'rotate-left', 'rotate-right', 'closer', 'farther', 'aligned'];
function validEdge(edge?: RemoteEdge) {
  if (!edge || !(['left', 'right', 'up', 'down'] as const).every(side =>
    ['bright', 'dark', 'warm'].includes(edge.brightness?.[side]))) return false;
  const a = edge.alignment;
  return a === null || (a && directions.includes(a.direction) && Number.isFinite(a.strength) && a.strength >= 0);
}

export type RemoteCameraState = {
  distance?: import('../../hooks/usePoseDistance').Distance;
  edge?: RemoteEdge;
  remoteVideo?: 'available' | 'recording' | 'paused';
  template: string;
  templateIds: string[];
  zoom: number;
  fastZoom?: boolean;
  burst?: import('../../hooks/useBurst').Progress | null;
  health?: import('../../hooks/useShotSession').Health;
  recent?: string[];
  receipt?: string;
  remotePhoto?: import('../../hooks/useRemotePhoto').RemotePhotoStatus;
  autoShutter?: boolean;
  autoShutterPriority?: boolean;
  autoShutterAcknowledgement?: {id: string; cancelled: boolean};
  autoShutterCountdown?: number;
  focusSupported?: boolean;
  minZoom: number;
  maxZoom: number;
  zoomOptions: number[];
  facing: 'front' | 'back';
  ultraWide: boolean;
  ultraWideActive?: boolean;
  telephoto?: boolean;
  telephotoActive?: boolean;
  flash?: boolean;
  canUseFlash?: boolean;
  guideVisible?: boolean;
  silhouetteVisible?: boolean;
  mirrorGuide?: boolean;
  followZoom?: boolean;
  opacity?: number;
  smart?: boolean;
  recommendation?: RemoteRecommendations;
  filmNames?: string[];
  filmSource?: 'scene' | 'pose';
  filterIndex?: number;
  faceFill?: FaceFill;
  lamp?: FaceFill;
  lampAdjustable?: boolean;
  lampTwoLevels?: boolean;
  lampActive?: boolean;
  filterStrength?: number;
  scenario?: string | null;
  pose?: SilhouetteDefinition['variant'];
  delay?: 0 | 3 | 10;
};

export type RemoteOutline = {
  variant: SilhouetteDefinition['variant'];
  x: number;
  y: number;
  width: number;
  height: number;
  scale: number;
  rotation: number;
  mirrored: boolean;
  opacity: number;
};

export type RemoteViewerTransport = {
  scanFrame(jpeg: string): Promise<string | null>;
  requestRemote(pairing: string, action: RemoteAction | 'frame' | `recent/${string}`): Promise<{
    status: number;
    jpeg?: string;
    frameZoom?: number;
    guides?: string;
    outline?: string;
    cameraState?: string;
  }>;
};

type Frame = {guidanceKey?: string; edge?: RemoteEdge; jpeg: string; guides: Guide[]; outline?: RemoteOutline; zoom?: number};
type PendingFrame = Frame & {id: number; receivedAt: number; lens?: string};
type VisibleFrame = PendingFrame & {source: {width: number; height: number}};
const decodeTimeoutMs = 1000;
const stalePreviewMs = 2500;
type Preview = {visible?: VisibleFrame; pending?: PendingFrame; wider?: VisibleFrame};
const widerFrameLifetime = 700;

function promoteFrame(preview: Preview, visible: VisibleFrame): Preview {
  const wider = [preview.visible, preview.wider].reduce<VisibleFrame | undefined>((best, candidate) => {
    if (!candidate?.zoom || !visible.zoom || !visible.lens || candidate.lens !== visible.lens ||
        candidate.source.width !== visible.source.width || candidate.source.height !== visible.source.height ||
        visible.receivedAt - candidate.receivedAt >= widerFrameLifetime || candidate.zoom >= visible.zoom - 0.01) {
      return best;
    }
    return !best?.zoom || candidate.zoom < best.zoom ? candidate : best;
  }, undefined);
  return {visible, wider};
}

function PreviewLayer({frame, visible, wider, target, children}: {
  frame: PendingFrame;
  visible?: VisibleFrame;
  wider?: VisibleFrame;
  target: SharedValue<number>;
  children: React.ReactNode;
}) {
  const isLive = frame.id === visible?.id;
  const isWider = frame.id === wider?.id;
  const zoom = frame.zoom ?? 0;
  const liveZoom = visible?.zoom ?? 0;
  const widerZoom = wider?.zoom ?? 0;
  const style = useAnimatedStyle(() => {
    const desired = target.value;
    const useWider = widerZoom > 0 && desired > 0 && desired < liveZoom - 0.01;
    return {
      opacity: (useWider ? isWider : isLive) ? 1 : 0,
      transform: [{scale: zoom > 0 ? Math.max(1, desired / zoom) : 1}],
    };
  });
  return <Animated.View style={[StyleSheet.absoluteFill, style]}>
    {children}
  </Animated.View>;
}
const emptySize = {width: 0, height: 0};
const pairingPattern = /^bfcam-remote:\/\/(?:\d{1,3}\.){3}\d{1,3}:\d{1,5}\/#[-_a-zA-Z0-9]{32}$/;

function parseOverlay(guides?: string, outline?: string): Pick<Frame, 'guides' | 'outline'> {
  try {
    const guideData = JSON.parse(guides ?? '[]') as Guide[];
    const validGuides = Array.isArray(guideData) ? guideData.filter(guide => {
      if (!guide || typeof guide !== 'object') return false;
      if (guide.type === 'line') return [guide.startX, guide.startY, guide.endX, guide.endY].every(Number.isFinite);
      if (guide.type === 'rect') return [guide.x, guide.y, guide.width, guide.height].every(Number.isFinite);
      return guide.type === 'path' && Number.isFinite(guide.startX) && Number.isFinite(guide.startY) &&
        Array.isArray(guide.curves) && guide.curves.every(curve => curve &&
          [curve.control1X, curve.control1Y, curve.control2X, curve.control2Y, curve.endX, curve.endY].every(Number.isFinite));
    }) : [];
    const pose = JSON.parse(outline ?? 'null') as RemoteOutline | null;
    const usable = pose && typeof pose.variant === 'string' &&
      [pose.x, pose.y, pose.width, pose.height, pose.rotation, pose.opacity].every(Number.isFinite) &&
      pose.width > 0 && pose.width <= 4 && pose.height > 0 && pose.height <= 4;
    return {guides: validGuides,
      outline: usable ? {...pose, scale: pose.scale > 0 ? pose.scale : 1} : undefined,
    };
  } catch {
    return {guides: []};
  }
}

function readCameraState(value?: string): RemoteCameraState | undefined {
  try {
    const camera = JSON.parse(value ?? 'null') as RemoteCameraState | null;
    if (!camera || typeof camera.template !== 'string' || !Number.isFinite(camera.zoom) ||
        !Array.isArray(camera.zoomOptions) || !Array.isArray(camera.templateIds)) return;
    if (!Array.isArray(camera.filmNames) || camera.filmNames.length > 3 ||
      !camera.filmNames.every(name => typeof name === 'string')) delete camera.filmNames;
    if (camera.burst && (!Number.isInteger(camera.burst.done) || ![3, 5, 10].includes(camera.burst.total) ||
      camera.burst.done < 0 || camera.burst.done >= camera.burst.total)) delete camera.burst;
    if (!validFill(camera.lamp)) delete camera.lamp;
    if (!validFill(camera.faceFill)) delete camera.faceFill;
    if (camera.recommendation && (!Array.isArray(camera.recommendation.choices) ||
        !['scene', 'composition', 'pose'].includes(camera.recommendation.step))) {
      delete camera.recommendation;
    }
    if (camera.smart !== true || camera.remoteVideo === 'recording' || camera.remoteVideo === 'paused' ||
        !validEdge(camera.edge)) delete camera.edge;
    // Older hosts send pose distance separately. Bind the cue to the decoded frame.
    if (camera.remoteVideo !== 'recording' && camera.remoteVideo !== 'paused') {
      const cue = poseDistanceAlignment(camera.distance, camera.smart);
      if (cue && !camera.smart) {
        camera.edge = {alignment: cue, brightness: {left: 'dark', right: 'dark', up: 'dark', down: 'dark'}};
      } else if (cue && camera.edge && !camera.edge.alignment) {
        camera.edge.alignment = cue;
      }
    }
    const score = camera.edge?.score;
    if (camera.edge && score != null && (!Number.isInteger(score) || score < 0 || score > 100)) {
      delete camera.edge.score;
    }
    return camera;
  } catch {
    return undefined;
  }
}

export function RemoteCameraViewer({onScanFocus, onScanningChange, transport, session, onAligned, safeTop = 0, sample, stopSampling}: {
  onAligned?: () => void;
  safeTop?: number;
  transport: RemoteViewerTransport;
  onScanFocus?: () => void;
  onScanningChange?: (active: boolean) => void;
  session: RemoteCameraSession;
  sample: () => Promise<string | null>;
  stopSampling: () => void;
}) {
  const [adjusting, setAdjusting] = useState(false);
  const [visible, setVisible] = useState(false);
  const stopUpdates = useRef<(() => void) | undefined>(undefined);
  const [pairing, setPairing] = useState<string>();
  useLayoutEffect(() => {
    if (!visible || pairing) return;
    onScanningChange?.(true);
    return () => onScanningChange?.(false);
  }, [visible, pairing, onScanningChange]);
  const [preview, setPreview] = useState<Preview>({});
  const frameId = useRef(0);
  const [status, setStatus] = useState('');
  const latency = useRef(0);
  const [camera, setCamera] = useState<RemoteCameraState>();
  const fastZoom = useRef(false);
  const pinching = useRef(false);
  const currentCamera = useRef<RemoteCameraState | undefined>(undefined);
  const cameraStateRaw = useRef<string | undefined>(undefined);
  const [sending, setSending] = useState(false);
  const [size, setSize] = useState(emptySize);
  const current = useRef({sample, pairing, stopSampling});
  current.current = {sample, pairing, stopSampling};

  const [pendingCancel, setPendingCancel] = useState<{id: string; duringCountdown: boolean}>();
  const [commandError, setCommandError] = useState('');
  useEffect(() => {
    if (!commandError) return;
    const timer = setTimeout(() => setCommandError(''), 2200);
    return () => clearTimeout(timer);
  }, [commandError]);
  const [cancelMessage, setCancelMessage] = useState('');
  const cancelId = useRef<string | undefined>(undefined);
  const connectionEpoch = useRef(0);
  const invalidateCommands = useCallback(() => {
    connectionEpoch.current++;
    setCommandError('');
    cancelId.current = undefined;
    setPendingCancel(undefined);
    setCancelMessage('');
    setSending(false);
  }, []);

  const close = useCallback(() => {
    stopUpdates.current?.();
    current.current.pairing = undefined;
    setVisible(false);
    setPairing(undefined);
    setCamera(undefined);
    currentCamera.current = undefined;
    cameraStateRaw.current = undefined;
    fastZoom.current = false;
    setPreview({});
    setStatus('');
    invalidateCommands();
    setAdjusting(false);
  }, [invalidateCommands]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background') close();
    });
    return () => subscription.remove();
  }, [close]);

  useEffect(() => {
    if (!visible) return;
    let stopped = false;
    let next: ReturnType<typeof setTimeout>;
    // A paused camera still answers 204. Only a lost transport should expire.
    let deadline: ReturnType<typeof setTimeout> | undefined;
    // Keep a single dropped frame responsive to shutter cancellation.
    let failures = 0;
    const renew = () => {
      failures = 0;
      clearTimeout(deadline);
      deadline = setTimeout(() => {
        if (!stopped) close();
      }, 8000);
    };
    if (pairing) renew();
    const stop = () => {
      stopped = true;
      clearTimeout(next);
      clearTimeout(deadline);
    };
    stopUpdates.current = stop;
    let lens: string | undefined;
    // Cache only the overlay, never the photo, frame zoom or camera state.
    let overlay: ReturnType<typeof parseOverlay> | undefined;
    let lastGuides: string | undefined;
    let lastOutline: string | undefined;
    const stabilize = createRemoteGuidance();
    const queueFrame = (frame: Frame) => {
      const host = pairing ? currentCamera.current : undefined;
      const key = guidanceKey(host);
      const edge = stabilize(host?.edge, key, Date.now());
      const pending = {...frame, edge, guidanceKey: key, id: ++frameId.current, receivedAt: Date.now(), lens};
      // A cancelled native image load may never report success or failure.
      setPreview(previous => previous.pending && pending.receivedAt - previous.pending.receivedAt < decodeTimeoutMs
        ? previous : {...previous, pending});
    };
    const update = async () => {
      if (stopped) return;
      const start = Date.now();
      try {
        if (!pairing) {
          const jpeg = await current.current.sample();
          if (!jpeg || stopped) return;
          queueFrame({jpeg, guides: []});
          const payload = await transport.scanFrame(jpeg);
          if (!payload || stopped) return;
          if (pairingPattern.test(payload)) {
            setPreview({});
            setStatus('連線中…');
            setPairing(payload);
          } else {
            setStatus('請掃描 BFCam 拍攝端的配對 QR code');
          }
        } else {
          const response = await transport.requestRemote(pairing, 'frame');
          if (stopped) return;
          latency.current = Math.max(0, Date.now() - start);
          if ((response.status === 200 || response.status === 204) && response.cameraState !== cameraStateRaw.current) {
            cameraStateRaw.current = response.cameraState;
            const state = readCameraState(response.cameraState);
            lens = state && [state.facing, !!state.ultraWideActive, !!state.telephotoActive].join('/');
            fastZoom.current = state?.fastZoom === true;
            currentCamera.current = state;
            setCamera(state);
          }
          if (response.status === 200 && response.jpeg) {
            renew();
            if (!overlay || lastGuides !== response.guides || lastOutline !== response.outline) {
              lastGuides = response.guides;
              lastOutline = response.outline;
              overlay = parseOverlay(lastGuides, lastOutline);
            }
            queueFrame({...overlay, jpeg: response.jpeg, zoom: response.frameZoom});
            setStatus('已連線');
          } else if (response.status === 403) {
            close();
          } else if (response.status === 204) {
            stabilize(undefined, '', Date.now());
            renew();
            setStatus('等候拍攝端取景');
          } else {
            failures++;
            setStatus('拍攝端暫時無法提供取景');
          }
        }
      } catch {
        if (pairing && !stopped) {
          failures++;
          setStatus('連線中斷，正在重試…');
        }
      } finally {
        const remoteInterval = fastZoom.current ? (pinching.current ? 33 : 60) : 85;
        const retryMs = failures < 2 ? 0 : failures === 2 ? 160 : 200;
        if (!stopped) next = setTimeout(update, retryMs || Math.max(20, (pairing ? remoteInterval : 180) - (Date.now() - start)));
      }
    };
    update();
    return () => {
      stop();
      if (stopUpdates.current === stop) stopUpdates.current = undefined;
      if (!pairing) current.current.stopSampling();
    };
  }, [visible, pairing, transport, close]);

  // A successful frame request does not guarantee a new image was decoded.
  const visibleId = preview.visible?.id;
  const [staleId, setStaleId] = useState<number>();
  useEffect(() => {
    if (!pairing || visibleId === undefined) return;
    const timer = setTimeout(() => setStaleId(visibleId), stalePreviewMs);
    return () => clearTimeout(timer);
  }, [pairing, visibleId]);
  const previewReady = status === '已連線' && visibleId !== undefined && visibleId !== staleId;
  const displayStatus = status === '已連線' && !previewReady ? '等候拍攝端取景' : status;
  const savingPhoto = camera?.remotePhoto === 'saving';
  const photoFeedback = savingPhoto ? '儲存中…'
    : camera?.remotePhoto === 'failed' ? '未儲存，請查看拍攝端'
    : camera?.remotePhoto === 'saved' || camera?.remotePhoto === 'library' ? '已儲存至拍攝端相簿' : undefined;
  const idle = !savingPhoto && !sending && camera?.remoteVideo !== 'paused' && camera?.remoteVideo !== 'recording';
  const canSend = idle && previewReady;
  const canRecommend = idle && !!camera?.recommendation && displayStatus === '等候拍攝端取景';
  const canStopVideo = !sending && camera?.remoteVideo === 'recording' &&
    (status === '已連線' || status === '等候拍攝端取景');
  const connected = status === '已連線' || status === '等候拍攝端取景';
  const canCancel = !!pairing && camera?.autoShutter === true && camera.autoShutterPriority === true && !pendingCancel;
  const canSetAutoShutter = canCancel || (!sending && !pendingCancel && connected && typeof camera?.autoShutter === 'boolean');
  const remaining = camera?.autoShutterCountdown;
  const knownCountdown = camera?.autoShutter === true && typeof remaining === 'number' &&
    Number.isInteger(remaining) && remaining > 0 && remaining <= 3 ? remaining : null;
  const autoShutterCountdown = connected && !pendingCancel ? knownCountdown : null;
  const cancelAck = camera?.autoShutterAcknowledgement;
  useEffect(() => {
    if (!pendingCancel || cancelAck?.id !== pendingCancel.id || typeof cancelAck.cancelled !== 'boolean') return;
    cancelId.current = undefined;
    setPendingCancel(undefined);
    setCancelMessage(cancelAck.cancelled ? '已取消' : pendingCancel.duringCountdown ? '已關閉，未確認取消拍攝' : '自動快門已關閉');
  }, [cancelAck, pendingCancel]);
  useEffect(() => {
    if (!pendingCancel) return;
    const timer = setTimeout(() => {
      if (cancelId.current !== pendingCancel.id) return;
      cancelId.current = undefined;
      setPendingCancel(undefined);
      setCancelMessage('未收到拍攝端取消確認');
    }, 2500);
    return () => clearTimeout(timer);
  }, [pendingCancel]);
  useEffect(() => {
    if (!cancelMessage) return;
    const timer = setTimeout(() => setCancelMessage(''), 2200);
    return () => clearTimeout(timer);
  }, [cancelMessage]);
  const cancelRequest = useRef({allowed: canCancel, duringCountdown: knownCountdown !== null});
  cancelRequest.current = {allowed: canCancel, duringCountdown: knownCountdown !== null};
  const sendAllowed = useRef({controls: canSend, recommendation: canRecommend, stopVideo: canStopVideo, autoShutter: canSetAutoShutter});
  sendAllowed.current = {controls: canSend, recommendation: canRecommend, stopVideo: canStopVideo, autoShutter: canSetAutoShutter};
  const send = useCallback(async (action: RemoteAction) => {
    const activePairing = current.current.pairing;
    const epoch = connectionEpoch.current;
    if (activePairing && action === 'auto-shutter-off' && cancelRequest.current.allowed && !cancelId.current) {
      const id = Date.now().toString(36) + Math.random().toString(36).slice(2);
      cancelId.current = id;
      setPendingCancel({id, duringCountdown: cancelRequest.current.duringCountdown});
      setCancelMessage('');
      try {
        const result = await transport.requestRemote(activePairing, `auto-shutter-off/${id}`);
        if (connectionEpoch.current !== epoch || cancelId.current !== id) return;
        if (result.status === 403) close();
        else if (result.status !== 202) {
          cancelId.current = undefined;
          setPendingCancel(undefined);
          setCancelMessage('拍攝端未接受取消');
        }
      } catch {
        // A response can be lost after delivery. Wait for the host acknowledgement.
      }
      return;
    }
    if (action === 'auto-shutter-off' && cancelId.current) return;
    const control = action === 'video-stop' ? 'stopVideo'
      : action === 'auto-shutter-on' || action === 'auto-shutter-off' ? 'autoShutter' : 'controls';
    const menuAction = action.startsWith('recommend/') || action.startsWith('pose/') ||
      action === 'smart-back' || action === 'smart-dismiss' || action === 'smart-retry';
    if (!activePairing || !(action === 'burst-stop' || sendAllowed.current[control] || (menuAction && sendAllowed.current.recommendation))) return;
    sendAllowed.current = {controls: false, recommendation: false, stopVideo: false, autoShutter: false};
    setCommandError('');
    setSending(true);
    try {
      const result = await transport.requestRemote(activePairing, action);
      if (connectionEpoch.current !== epoch) return;
      if (result.status === 403) close();
      else if (result.status !== 202) setCommandError('拍攝端未接受操作');
    } catch {
      if (connectionEpoch.current === epoch) setCommandError('操作未送達');
    } finally {
      if (connectionEpoch.current === epoch) setSending(false);
    }
  }, [close, transport]);

  const frame = preview.visible;

  const source = frame?.source ?? emptySize;
  const scale = source.width && source.height ? Math.min(size.width / source.width, size.height / source.height) : 0;
  const width = source.width * scale;
  const height = source.height * scale;
  const outline = frame?.outline;
  // Change guidance with the decoded image, never blank it between network and decode.
  const edge = previewReady && camera?.edge && frame?.guidanceKey === guidanceKey(camera)
    ? frame.edge : undefined;
  const previewBounds = {width, height, left: (size.width - width) / 2, top: (size.height - height) / 2};
  const previewTarget = useSharedValue(0);
  const previewReset = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    const wider = preview.wider;
    if (!wider) return;
    const expire = setTimeout(() => setPreview(currentPreview => currentPreview.wider?.id === wider.id
      ? {...currentPreview, wider: undefined} : currentPreview), Math.max(0, wider.receivedAt + widerFrameLifetime - Date.now()));
    return () => clearTimeout(expire);
  }, [preview.wider]);
  useLayoutEffect(() => {
    return () => {
      clearTimeout(previewReset.current);
      pinching.current = false;
      previewTarget.set(0);
    };
  }, [pairing, adjusting, camera?.facing, camera?.telephotoActive, camera?.ultraWideActive, previewTarget]);

  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const adjustingRef = useRef(adjusting);
  adjustingRef.current = adjusting;
  const toggleAdjustment = useCallback(() => {
    if (!adjustingRef.current && cameraRef.current?.silhouetteVisible === false) send('outline');
    setAdjusting(value => !value);
  }, [send]);

  const zoomGesture = useRef({camera, enabled: false});
  zoomGesture.current = {camera, enabled: !!pairing && !adjusting && previewReady};
  const zoomStart = useRef<{
    pairing: string; epoch: number; zoomEpoch: number; factor: number; minimum: number; maximum: number; latest: number;
  } | null>(null);
  const queuedZoom = useRef<{pairing: string; epoch: number; zoomEpoch: number; factor: number; attempts: number} | null>(null);
  const zoomSending = useRef(false);
  const zoomEpoch = useRef(0);
  useLayoutEffect(() => {
    zoomEpoch.current++;
    zoomStart.current = null;
    queuedZoom.current = null;
  }, [camera?.facing]);
  const lastZoomDispatchAt = useRef(0);
  const sendPinchZoom = useCallback(async (pinchScale: number, final: boolean) => {
    const start = zoomStart.current;
    if (!start || connectionEpoch.current !== start.epoch || zoomEpoch.current !== start.zoomEpoch || !Number.isFinite(pinchScale) || pinchScale <= 0) return;
    const factor = Math.min(start.maximum, Math.max(start.minimum, start.factor * pinchScale));
    previewTarget.set(factor);
    if (!final && Math.abs(factor - start.latest) < 0.01) return;
    if (final && start.latest === start.factor && factor === start.factor) return;
    start.latest = factor;
    queuedZoom.current = {pairing: start.pairing, epoch: start.epoch, zoomEpoch: start.zoomEpoch, factor, attempts: 0};
    if (zoomSending.current) return;

    zoomSending.current = true;
    try {
      while (queuedZoom.current) {
        const delay = (fastZoom.current ? 40 : 95) - (Date.now() - lastZoomDispatchAt.current);
        if (delay > 0) await new Promise<void>(resolve => setTimeout(resolve, delay));
        const target: typeof queuedZoom.current = queuedZoom.current;
        queuedZoom.current = null;
        if (!target || connectionEpoch.current !== target.epoch || zoomEpoch.current !== target.zoomEpoch) continue;
        lastZoomDispatchAt.current = Date.now();
        const action = `zoom/${Number(target.factor.toFixed(4))}` as const;
        let retry = false;
        try {
          const {status: responseCode} = await transport.requestRemote(target.pairing, action);
          if (responseCode === 403 && connectionEpoch.current === target.epoch) {
            close();
            return;
          }
          retry = responseCode === 409;
        } catch {
          retry = true;
        }
        if (retry && !queuedZoom.current && target.attempts < 2 && connectionEpoch.current === target.epoch &&
            zoomEpoch.current === target.zoomEpoch) {
          queuedZoom.current = {...target, attempts: target.attempts + 1};
        }
      }
    } finally {
      zoomSending.current = false;
    }
  }, [close, previewTarget, transport]);

  const zoomEnabled = !!pairing && !adjusting && !!camera;
  const pinch = useMemo(() => Gesture.Pinch().enabled(zoomEnabled).runOnJS(true)
    .onStart(() => {
      clearTimeout(previewReset.current);
      const state = zoomGesture.current.camera;
      const activePairing = current.current.pairing;
      zoomStart.current = activePairing && zoomGesture.current.enabled && state &&
        [state.zoom, state.minZoom, state.maxZoom].every(Number.isFinite) &&
        state.minZoom > 0 && state.maxZoom >= state.minZoom
        ? {pairing: activePairing, epoch: connectionEpoch.current, zoomEpoch: zoomEpoch.current, factor: state.zoom, minimum: state.minZoom, maximum: state.maxZoom, latest: state.zoom}
        : null;
      pinching.current = !!zoomStart.current;
    })
    .onUpdate(event => {sendPinchZoom(event.scale, false);})
    .onEnd((event, success) => {if (success) sendPinchZoom(event.scale, true);})
    .onFinalize(() => {
      zoomStart.current = null;
      pinching.current = false;
      previewReset.current = setTimeout(() => previewTarget.set(0), 400);
    }), [previewTarget, sendPinchZoom, zoomEnabled]);

  const focusEnabled = !!pairing && !adjusting && previewReady && camera?.focusSupported === true;
  const focusArea = useRef({...previewBounds, frameZoom: 0});
  focusArea.current = {...previewBounds, frameZoom: frame?.zoom ?? 0};
  const [focusPoint, setFocusPoint] = useState<{x: number; y: number} | null>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    setFocusPoint(null);
    return () => clearTimeout(focusTimer.current);
  }, [pairing, adjusting, camera?.facing, focusEnabled]);
  const multipleFocusTouches = useRef(false);
  const tap = useMemo(() => Gesture.Tap().enabled(focusEnabled).runOnJS(true)
    .onTouchesDown(event => {
      if (event.numberOfTouches > 1) multipleFocusTouches.current = true;
    })
    .onEnd((event, success) => {
      if (!success || multipleFocusTouches.current || !sendAllowed.current.controls) return;
      const area = focusArea.current;
      const targetZoom = previewTarget.get();
      // A locally scaled preview can point at a different subject than the host frame.
      if (targetZoom > 0 && Math.abs(targetZoom - area.frameZoom) > 0.01) return;
      if (area.width <= 0 || area.height <= 0) return;
      const x = (event.x - area.left) / area.width;
      const y = (event.y - area.top) / area.height;
      if (!validFocusPoint(x, y)) return;
      clearTimeout(focusTimer.current);
      setFocusPoint({x, y});
      focusTimer.current = setTimeout(() => setFocusPoint(null), 900);
      send(`focus/${Number(x.toFixed(4))}/${Number(y.toFixed(4))}`);
    })
    .onFinalize(() => {multipleFocusTouches.current = false;}), [focusEnabled, previewTarget, send]);
  const viewfinderGesture = useMemo(() => Gesture.Race(pinch, tap), [pinch, tap]);

  const matrix = pairing ? appliedRemoteMatrix(camera) : undefined;
  const scanTargetSize = Math.max(0, Math.min(220, size.width * .62, size.height - 16));
  const monitor = <View collapsable={false} style={styles.monitor} onLayout={({nativeEvent: {layout}}) => setSize(previous =>
      previous.width === layout.width && previous.height === layout.height ? previous : layout)}>
  <View pointerEvents="none" style={[styles.overlay, width > 0 && height > 0 ? previewBounds : StyleSheet.absoluteFill]}>
    {[preview.wider, preview.visible, preview.pending].map(candidate => candidate &&
      <PreviewLayer key={candidate.id} frame={candidate} visible={preview.visible} wider={preview.wider} target={previewTarget}>
        <Image style={StyleSheet.absoluteFill} source={{uri: 'data:image/jpeg;base64,' + candidate.jpeg}}
          resizeMode="contain" fadeDuration={0}
          onLoad={({nativeEvent: {source: loadedSource}}) => setPreview(currentPreview => currentPreview.pending?.id === candidate.id
            ? promoteFrame(currentPreview, {...candidate, source: loadedSource}) : currentPreview)}
          onError={() => setPreview(currentPreview => currentPreview.pending?.id === candidate.id
            ? {...currentPreview, pending: undefined} : currentPreview)} />
      </PreviewLayer>)}
    {matrix && [preview.visible, preview.wider].map(candidate => candidate &&
      <PreviewLayer key={candidate === preview.visible ? 'live' : 'wide'} frame={candidate}
        visible={preview.visible} wider={preview.wider} target={previewTarget}>
        <RemoteFilm jpeg={candidate.jpeg} matrix={matrix} width={width} height={height} />
      </PreviewLayer>)}
  </View>
  {!pairing && <View pointerEvents="none" style={[styles.scanTarget, {width: scanTargetSize, height: scanTargetSize}]} />}
  {!pairing && onScanFocus && <Pressable accessibilityRole="button" accessibilityLabel="重新對焦"
    style={StyleSheet.absoluteFill} onPress={onScanFocus} />}
  {!!pairing && !!frame && width > 0 && height > 0 && <View pointerEvents="box-none"
    style={[styles.overlay, previewBounds]}>
    <View pointerEvents="none" style={StyleSheet.absoluteFill}><GuideRenderer guides={frame.guides} /></View>
    {onAligned && <CompositionEdgeGuide visible={!!edge} alignment={edge?.alignment ?? null}
      brightness={edge?.brightness ?? {up: 'dark', down: 'dark', left: 'dark', right: 'dark'}}
      safeTop={Math.max(0, safeTop - (size.height - height) / 2)} onLayout={ignoreLayout}
      scanLines={[]} onAligned={onAligned} />}
    {edge?.score !== undefined && <CompositionScoreBadge compact showPending
      top={Math.max(0, safeTop - (size.height - height) / 2) + 60}
      score={edge.score === null ? null : {total: edge.score}} />}
    {focusPoint && <FocusFrame {...focusPoint} width={width} height={height} />}
    {outline && <RemoteOutlineGesture key={outline.variant} outline={outline} width={width} height={height}
      enabled={adjusting && previewReady && canSend}
      onPlacement={({x, y, scale: nextScale}) => send(`placement/${x.toFixed(4)}/${y.toFixed(4)}/${nextScale.toFixed(4)}`)} />}
  </View>}
</View>;

  const outlineMirrored = outline?.mirrored;
  const controlsReady = previewReady || canStopVideo;
  useLayoutEffect(() => {
    session.publishControls(pairing ? {
      camera, outlineMirrored, ready: controlsReady,
      busy: sending || savingPhoto, autoShutterReady: canSetAutoShutter, adjusting, toggleAdjustment, send,
    } : null);
  }, [session, pairing, camera, outlineMirrored, controlsReady, sending, savingPhoto, canSetAutoShutter, adjusting, toggleAdjustment, send]);

  useLayoutEffect(() => {
    session.publishPreview(pairing ? <View style={StyleSheet.absoluteFill}>
      <GestureDetector gesture={viewfinderGesture}>{monitor}</GestureDetector>
      {camera?.burst !== undefined && <RemoteRoll send={send} disabled={!canSend} key={pairing} camera={camera} pairing={pairing} transport={transport} latency={latency.current} />}
      {autoShutterCountdown !== null && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.autoShutterOverlay]}>
        <Text style={styles.autoShutterCount} accessibilityLiveRegion="polite">{autoShutterCountdown}</Text>
      </View>}
      {(pendingCancel || cancelMessage) && <Text style={[styles.status, styles.remoteStatus]} accessibilityLiveRegion="polite">
        {pendingCancel ? '取消中…' : cancelMessage}
      </Text>}
      {!pendingCancel && !cancelMessage && autoShutterCountdown === null && (commandError || photoFeedback || displayStatus !== '已連線') && <Text style={[styles.status, styles.remoteStatus]} accessibilityLiveRegion="polite">{connected ? commandError || photoFeedback || displayStatus : displayStatus}</Text>}
    </View> : null);
  });
  useLayoutEffect(() => () => {
    session.publishControls(null);
    session.publishPreview(null);
  }, [session]);

  useEffect(() => {
    if (!pairing) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => subscription.remove();
  }, [close, pairing]);

  useLayoutEffect(() => session.registerScanner(pairing ? close : () => {
    setStatus('將配對碼放在框內，模糊時退後並點框對焦');
    setVisible(true);
  }), [session, pairing, close]);

  return <Modal presentationStyle="fullScreen" visible={visible && !pairing} supportedOrientations={['portrait', 'landscape-left', 'landscape-right']} onRequestClose={close}>
      {visible && !pairing && <SafeAreaProvider>
        <SafeAreaView style={styles.screen} edges={['top', 'bottom', 'left', 'right']}>
          <View style={styles.header}>
            <Pressable accessibilityRole="button" style={styles.closeButton} onPress={close}>
              <Text style={styles.label}>關閉</Text>
            </Pressable>
            <Text style={styles.title}>掃描拍攝端 QR code</Text>
          </View>
          <View style={styles.content}>
            {monitor}
            <ScrollView style={styles.scanStatus} contentContainerStyle={styles.scanStatusContent}>
              <Text style={styles.status} accessibilityLiveRegion="polite">{status}</Text>
            </ScrollView>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>}
  </Modal>;
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: '#121212'},
  header: {minHeight: 48, alignItems: 'center', flexDirection: 'row', gap: 12, paddingHorizontal: 16},
  closeButton: {minWidth: 44, minHeight: 44, justifyContent: 'center'},
  title: {flex: 1, color: '#fff', fontSize: 18, fontWeight: '600'},
  content: {flex: 1, minHeight: 0, padding: 8, gap: 4},
  scanStatus: {flexGrow: 0, maxHeight: '30%'},
  scanStatusContent: {alignItems: 'center'},
  monitor: {flex: 1, minHeight: 0, backgroundColor: '#000', overflow: 'hidden', alignItems: 'center', justifyContent: 'center'},
  overlay: {position: 'absolute', overflow: 'hidden'},
  scanTarget: {borderColor: '#ffce70', borderRadius: 18, borderWidth: 2},
  autoShutterOverlay: {alignItems: 'center', justifyContent: 'center'},
  autoShutterCount: {color: '#fff', fontSize: 64, fontWeight: '800', textShadowColor: '#000', textShadowRadius: 8},
  remoteStatus: {position: 'absolute', alignSelf: 'center', bottom: 10, backgroundColor: '#121212', borderRadius: 10},
  status: {color: '#ccc', textAlign: 'center', padding: 8},
  label: {color: '#ffce70', padding: 10, textAlign: 'center'},
});
