import {usage} from '../../services/usage';
import {rangeZoomAction} from '../../silhouettes/poseZoom';
import {useZoomComposition} from '../../hooks/useZoomComposition';
import type {LineComposition} from '../../utils/geometryComposition';
import type {ShotRange} from '../../templates/poseSuggestions';
import {ConfirmFraming, useFramingLock} from '../../components/FramingLock';
import {poseStocks, recommendedStocks} from '../../filters/filmRecommendation';
import {usePoseDistance} from '../../hooks/usePoseDistance';
import {parseBurst, useBurst} from '../../hooks/useBurst';
import {useShotSession} from '../../hooks/useShotSession';
import {PoseZoomProvider} from '../../components/CameraControls/PoseZoom';
import {saveRemotePhoto, useRemotePhotoStatus} from '../../hooks/useRemotePhoto';
import {useSharedValue} from 'react-native-reanimated';
import {changeFill, type FaceFill} from '../../utils/faceFill';
import {coupleHalf} from '../../silhouettes/coupleHalf';
import {loadFilterLibrary, rememberFilter, rememberStrength, selectCameraFilter} from '../../store/filterLibrary';
import {FilmRecommendation, filmRowSpace} from '../../components/RecommendationPanel/FilmRecommendation';
import {useFilmRecommendation} from '../../hooks/useFilmRecommendation';
import {createTrackingDisplay, waitingForPerson} from '../../utils/trackingDisplay';
import {smartPoseRecommendationsEnabled, useSelectedSmartPoseMatch, useSmartPoseGuide} from '../../hooks/useSmartPoseGuide';
import {analysisNow, compositionAnalysisUnavailable, compositionResultTtl, createAnalysisGate, createGuidanceExpiry, debugCompositionAnalysis, liveAnalysisTimeout, sceneAnalysisTimeout} from '../../utils/compositionAnalysis';
import {LightingGuide, LightingNotice, lightingSlot} from '../../components/Camera/LightingGuide';
import {autoShutterAligned, backgroundFrame, combinedAlignment, fitBackground} from '../../utils/backgroundReference';
import {BackgroundReferenceLayer, useBackgroundMatch} from '../../components/BackgroundReferenceLayer';
import {alignmentFromFramingHint, poseDistanceAlignment, withoutDistanceHint} from '../../utils/compositionAlignment';
import {CompositionEdgeGuide, useCompositionEdgeGuide} from '../../components/CompositionEdgeGuide/CompositionEdgeGuide';
import {bottomAboveZoom} from '../../components/CameraControls/ZoomStrip';
import {OutlineRail} from '../../components/CameraControls/OutlineRail';
import {recommendationRevision} from '../../components/RemoteCamera/remoteRecommendations';
import type {SilhouettePlacementWriter} from '../../components/Silhouette/Silhouette';
import type {RemoteOutline} from '../../components/RemoteCamera/RemoteCameraViewer';
import {RemoteCamera, remoteCamera} from '../../components/RemoteCamera/RemoteCamera';
import {RemoteCameraViewer} from '../../components/RemoteCamera/RemoteCameraViewer';
import {createRemoteCameraSession, RemotePreviewSlot, RemoteScannerButton} from '../../components/RemoteCamera/RemoteCameraSession';
import {remoteCameraControlProps} from '../../components/RemoteCamera/remoteCameraControlProps';
import {CameraControlLabel} from '../../components/CameraControls/CameraControlLabel';
import {orientComposition} from '../../utils/compositionMirror';
import {suggestedCompositionPoses} from '../../templates/poseSuggestions';
import {Alert, Pressable, Text, View} from '../../i18n/components';
import {CameraPermission} from '../../components/Camera/CameraPermission';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import type {ExportOptions, PhotoGeometry, RetouchSettings} from '../../filters';
import {saveEditedPhoto} from '../../filters/saveFilteredPhoto';
import {AccessibilityInfo, ActivityIndicator, AppState, Animated, LayoutAnimation, Vibration, StyleSheet, useWindowDimensions} from 'react-native';
import {Camera, Check, ChevronDown, FlipHorizontal2, Focus, Images, RotateCcw, RotateCw, Undo2, Zap, ZapOff} from 'lucide-react-native';
import {CameraView, useCameraPermissions, useMicrophonePermissions} from 'expo-camera';
import {Skia} from '@shopify/react-native-skia';
import {File} from 'expo-file-system';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {LibraryPicker, QuickStart} from '../../components/Camera/LibraryAndOnboarding';
import {prepareEditorImage, removeEditorFile, cleanupEditorFiles, editorRuntime, type PreparedImage} from '../../utils/editorFiles';
import {loadEditorDraft, saveEditorDraft, clearEditorDraft, type EditorDraft} from '../../store/editorDraft';
import {markExportStarted, clearExportRecovery, consumeExportRecovery} from '../../store/exportRecovery';
import {
  Album,
  Asset,
  requestPermissionsAsync,
} from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import {CameraPreview, type ZoomCapabilities} from '../../components/Camera/CameraPreview';
import {useVideoRecording} from '../../hooks/useVideoRecording';
import {VideoControls} from '../../components/Camera/VideoControls';
import {CameraControls} from '../../components/CameraControls/CameraControls';
import {CompositionScoreBadge} from '../../components/CompositionScoreBadge/CompositionScoreBadge';
import {CompositionOverlay} from '../../components/CompositionOverlay/CompositionOverlay';
import {RecommendationPanel} from '../../components/RecommendationPanel/RecommendationPanel';
import {EditorScreen} from '../EditorScreen/EditorScreen';
import {useCameraZoom} from '../../hooks/useCameraZoom';
import {compositionTemplates} from '../../templates';
import {poseCatalog} from '../../silhouettes/catalog';
import {isManualCaptureReference} from '../../silhouettes/referencePoses';
import {guidedScenes, guidedSceneTemplateIndex} from '../../scenarios/guidedCapture';
import {resolveScenario, scenarioPresets, type ScenarioPreset} from '../../scenarios';
import type {SilhouetteDefinition} from '../../types/composition';
import type {
  CompositionRecommendation,
  NormalizedFaceBounds,
} from '../../utils/compositionRecommender';
import {
  normalizeFaceBounds,
} from '../../utils/compositionRecommender';
import {detectFaces} from '../../utils/faceDetection';
import {friendlyCameraError} from '../../utils/cameraErrors';
import {fallbackCameraCapabilities} from '../../utils/cameraCapabilities';
import {cameraZoomOptions, initialCameraZoom, normalizeRotation} from '../../utils/zoom';
import {filterMatrix, filters} from '../../filters';
import {
  defaultCameraPreferences,
  type RecordingResolution,
  loadCameraPreferences,
  flushCameraPreferencesSave,
  scheduleCameraPreferencesSave,
} from '../../store/cameraPreferences';
import {
  detectGroupPoseFrame, detectPose, detectPoseFrame, isGroupPoseAvailable,
} from '../../utils/poseDetection';
import {detectScene, foodSceneObjects, type SceneObjectBox} from '../../utils/sceneDetection';
import {resolveSmartSubject} from '../../utils/smartComposition';
import {spacePeople, spaceTarget, usesSpaceFraming} from '../../utils/spaceFraming';
import {compositionForPose, compositionPlacementForPose, coupleFaceTargets, isPortraitCrop, portraitFaceTarget, portraitPlacement, smallPersonFrame, smartPosePlacement} from '../../utils/posePlacement';
import {foodAngleFromGravity, normalizeFoodComposition, type FoodAngle, type FoodComposition} from '../../utils/foodComposition';
import {usePremiumTrial} from '../../hooks/usePremiumTrial';
import {PremiumTrialPanel} from '../../components/PremiumTrialPanel';
import {closedTesting} from '../../store/testingAccess';
import {TRIAL_LIMIT} from '../../store/premiumTrial';
import {Platform} from 'react-native';
import {createLiveComposition, updateLiveComposition} from '../../utils/liveComposition';
import {readCompositionFrame} from '../../utils/compositionFrame';
import {compositionAdvisory, darkFaceAdvisory} from '../../utils/compositionAdvisory';
import {autoCaptureReferenceArtwork} from '../../silhouettes/referenceJoints';
import {groupReferenceJoints, isGroupReferencePose} from '../../silhouettes/groupReferenceJoints';
import {groupFaceTarget, matchOutlineGroup, matchReferencePoseDetails, outlineFaceTarget, type OutlinePlacementReader} from '../../utils/referencePoseMatch';
import {autoCaptureCompositionMinimum, compositionMeetsAutoCapture, hasFreshCompositionMatch, iPhoneAutoCaptureCompositionMinimum, shutterAtDeadline} from '../../utils/smartCaptureTiming';
import {scoreCoupleComposition, scoreFaceComposition, type CompositionScore} from '../../utils/compositionScore';
import {makeCoverProjection, traceObjectEdges, type SmartSubjectGeometry} from '../../utils/smartSubjectGeometry';
import {buildSubjectRecommendations} from '../../utils/subjectComposition';

function toFileUri(path: string) {
  return path.startsWith('file://') ? path : `file://${path}`;
}

function deleteTemporaryPhoto(path: string | null | undefined) {
  if (!path) {
    return;
  }

  try {
    const file = new File(toFileUri(path));
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Cache cleanup must never hide the result of saving, sharing, or canceling.
  }
}

async function saveToBFCamAlbum(path: string) {
  const permission = await requestPermissionsAsync(false, ['photo']);

  if (!permission.granted) {
    throw new Error('需要相簿權限才能儲存照片。');
  }

  const asset = await Asset.create(toFileUri(path));
  // The legacy picker returns a PHAsset local identifier without the URI scheme.
  const photoId = 'library:asset:' + asset.id.replace(/^ph:\/\//, '');
  try {
    const targetAlbum = await Album.get('BFCam');
    if (targetAlbum) {
      await targetAlbum.add(asset);
    } else {
      await Album.create('BFCam', [asset], true);
    }
    return {photoId, addedToAlbum: true};
  } catch {
    // Photos already committed the asset. Retrying the export would create a duplicate.
    return {photoId, addedToAlbum: false};
  }
}

const compositionAnalysisGate = createAnalysisGate(__DEV__);

export function CameraScreen() {
  const [scannerOpen, setScannerOpen] = useState(false);
  const scanZoom = useSharedValue(1.5);
  const [scanFocus, setScanFocus] = useState(0);
  const [remoteSession] = useState(createRemoteCameraSession);
  const remote = useSyncExternalStore(remoteSession.subscribeControls, remoteSession.getControls);
  const hostOnly = () => Alert.alert('請在拍攝端操作', '這個功能需要在拍攝手機上開啟。');
  const remoteOverrides = remote ? remoteCameraControlProps(remote, hostOnly) : undefined;
  const remoteScanner = remoteCamera && <RemoteScannerButton session={remoteSession} viewing={!!remote} />;

  const isIOS = Platform.OS === 'ios';
  const premium = usePremiumTrial();
  const {requireAccess, recordExport} = premium;
  const showTrialRemaining = !closedTesting && !premium.unlimited && !premium.billing.access.active && premium.status === 'ready';
  const photoAccess = useRef({photoId: '', usedSmartComposition: false});
  const premiumPanel = <PremiumTrialPanel unlimited={premium.unlimited} bannerVisible={false} remaining={premium.remaining} status={premium.status} billing={premium.billing} visible={premium.plansVisible} onOpen={() => premium.setPlansVisible(true)} onClose={() => premium.setPlansVisible(false)} onRetry={premium.reload} />;
  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const landscape = window.width > window.height;
  const [captureHeaderHeight, setCaptureHeaderHeight] = useState(44);
  const [videoDockHeight, setVideoDockHeight] = useState(0);
  const [photoDockHeight, setPhotoDockHeight] = useState(0);
  const [preferencesHydrated, setPreferencesHydrated] = useState(false);

  const readyRef = useRef(false);
  const captureLock = useRef(false);
  const permissionRequestedRef = useRef(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');

  const [cameraReady, setCameraReady] = useState(false);
  const [cameraSession, setCameraSession] = useState(0);
  const [selectedLens, setSelectedLens] = useState<string | undefined>();
  const requestedMainZoom = useRef<number | null>(null);
  const [cameraError, setCameraError] = useState('');
  const [zoomCapabilities, setZoomCapabilities] = useState<ZoomCapabilities>(fallbackCameraCapabilities);
  const cameraRef = useRef<CameraView>(null);
  const lightingFaces = useRef({time: -Infinity, boxes: [] as number[]});
  const shareFaces = (uri: string, result: Awaited<ReturnType<typeof detectFaces>>) => {
    const stamp = Number(uri.match(/-(\d+)\.jpg$/)?.[1]) / 1000;
    if (!Number.isFinite(stamp)) return;
    const bounds = normalizeFaceBounds(result.faces.map(face => face.bounds), result.width, result.height);
    const boxes = bounds.flatMap((box, i) => {
      const face = result.faces[i];
      return [box.x, box.y, box.width, box.height, face.yawAngle ?? 0, face.pitchAngle ?? 0, face.rollAngle ?? 0];
    });
    lightingFaces.current = {time: performance.now(), boxes: [stamp, ...boxes]};
  };
  const [exposureWarningsOnly, setExposureWarningsOnly] = useState(false);
  const [lightingVisible, setLightingVisible] = useState(false);
  const [faceFill, setFaceFill] = useState(defaultCameraPreferences.faceFill);
  // Automatic use of physical light is opt-in for this session.
  const [lamp, setLamp] = useState<FaceFill>({enabled: false, level: 1});
  const [lampRequested, setLampRequested] = useState<0 | 1 | 2 | 3>(0);
  const disableLamp = useCallback(() => {
    setLampRequested(0);
    setLamp(previous => previous.enabled ? changeFill(previous, 0) : previous);
  }, []);
  const applyFill = (level: number) => setFaceFill(previous => changeFill(previous, level));
  const [exposureSteps, setExposureSteps] = useState(0);
  const [lightingEnabled, setLightingEnabled] = useState(false);
  const [meteringRevision, setMeteringRevision] = useState(0);
  const [meterPoint, setMeterPoint] = useState<{x: number; y: number}>();
  const resetMetering = useCallback((x?: number, y?: number) => {
    if (x !== undefined && y !== undefined) setMeterPoint({x, y});
    setMeteringRevision(value => value + 1);
  }, []);
  const [lightingIntroduced, setLightingIntroduced] = useState(false);
  const [scoreHeight, setScoreHeight] = useState(50);
  const [lightingUnavailableVisible, setLightingUnavailableVisible] = useState(false);
  useEffect(() => {
    if (!lightingUnavailableVisible) return;
    const timeout = setTimeout(() => setLightingUnavailableVisible(false), 2200);
    return () => clearTimeout(timeout);
  }, [lightingUnavailableVisible]);
  const toggleLighting = () => {
    setLightingUnavailableVisible(false);
    if (!lightingEnabled && !lightingIntroduced) {
      Alert.alert('光線', '提示會顯示在取景畫面上方。點選人臉可指定主角，長按光線可切換模式。');
      setLightingIntroduced(true);
    }
    setLightingEnabled(!lightingEnabled);
  };
  const showLightingOptions = () => {
    const selectMode = (warningsOnly: boolean) => {
      setExposureWarningsOnly(warningsOnly);
      setLightingIntroduced(true);
      setLightingUnavailableVisible(false);
      setLightingEnabled(true);
    };
    Alert.alert('光線', exposureWarningsOnly ? '目前只提示全畫面曝光問題。' : '人像與場景模式可點選人臉，優先判斷該人物的光線。', [
      {text: '人像與場景', onPress: () => selectMode(false)},
      {text: '僅曝光警告', onPress: () => selectMode(true)},
      {text: '取消', style: 'cancel'},
    ]);
  };
  const [recordingResolution, setRecordingResolution] = useState(defaultCameraPreferences.recordingResolution);
  const reduceOutlineMotion = useRef(true);
  const [outlineFeedback, setOutlineFeedback] = useState('');
  const outlineFeedbackTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (outlineFeedbackTimer.current) clearTimeout(outlineFeedbackTimer.current);
  }, []);
  const showOutlineFeedback = (label: string) => {
    if (outlineFeedbackTimer.current) clearTimeout(outlineFeedbackTimer.current);
    setOutlineFeedback(label);
    outlineFeedbackTimer.current = setTimeout(() => setOutlineFeedback(''), 800);
  };

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (active) reduceOutlineMotion.current = enabled;
    }).catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      reduceOutlineMotion.current = enabled;
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);
  const [videoMode, setVideoMode] = useState(false);
  const recordFromShutter = useRef(false);
  const landscapePhoto = isIOS && landscape && !videoMode;
  const [landscapeToolsVisible, setLandscapeToolsVisible] = useState(false);
  const [landscapeShutterEdge, setLandscapeShutterEdge] = useState<'left' | 'right'>('right');
  useEffect(() => {
    if (!landscapePhoto) setLandscapeToolsVisible(false);
  }, [landscapePhoto]);
  useEffect(() => {
    const runtime = editorRuntime;
    if (!landscapePhoto || !appActive || !runtime?.landscapeShutterEdge) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    const readShutterEdge = async () => {
      const edge = await runtime.landscapeShutterEdge?.().catch(() => null);
      if (!active) return;
      if (edge) setLandscapeShutterEdge(edge);
      timer = setTimeout(readShutterEdge, 250);
    };
    readShutterEdge();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [landscapePhoto, appActive]);
  const [videoGuides, setVideoGuides] = useState(true);
  const guidesEnabled = useRef(true);
  const [videoHint, setVideoHint] = useState('');
  const microphoneRequest = useRef(false);
  const [changingMicrophone, setChangingMicrophone] = useState(false);
  const [videoAudio, setVideoAudio] = useState(false);
  const [microphone, requestMicrophone] = useMicrophonePermissions();
  const [videoSavedNotice, setVideoSavedNotice] = useState('');
  const markStopped = useCallback(() => {
    readyRef.current = false;
    setCameraReady(false);
  }, []);

  const markConfigured = useCallback(() => {
    readyRef.current = true;
    setCameraReady(true);
    setCameraError('');
  }, []);
  const finishVideoSave = useCallback((notice: string) => {
    if (videoMode) {
      markStopped();
      recordFromShutter.current = false;
      setVideoMode(false);
    }
    setVideoSavedNotice(notice);
  }, [markStopped, videoMode]);
  const video = useVideoRecording(cameraRef, captureLock, appActive && videoMode, finishVideoSave);
  const {state: videoState, start: startVideo} = video;
  useEffect(() => {
    if (!appActive) recordFromShutter.current = false;
    if (!recordFromShutter.current || !videoMode || !cameraReady || videoState !== 'idle') return;
    recordFromShutter.current = false;
    startVideo();
  }, [appActive, cameraReady, videoMode, videoState, startVideo]);
  useEffect(() => {
    if (!videoSavedNotice) return;
    const timeout = setTimeout(() => setVideoSavedNotice(''), 2600);
    return () => clearTimeout(timeout);
  }, [videoSavedNotice]);

  const handleCameraError = useCallback((error: Error) => {
    readyRef.current = false;
    setCameraReady(false);
    const message = error.message ?? '';
    if (selectedLens) {
      requestedMainZoom.current = null;
      setSelectedLens(undefined);
      setCameraSession(value => value + 1);
      setFlashEnabled(false);
      Alert.alert('鏡頭切換失敗', '已切回預設鏡頭，請等畫面就緒後再拍攝。');
      return;
    }
    setFlashEnabled(false);
    setCameraError(
      message.includes('Camera is disabled') || message.includes('device policy')
        ? '相機目前被系統停用，請確認相機權限、隱私開關，並關閉其他正在使用相機的 App。'
        : message.split('\n')[0],
    );
  }, [selectedLens]);

  const [filterIndex, setFilterIndex] = useState(0);
  const [activeScenarioId, setActiveScenarioId] =
    useState<string | null>(null);

  const [filterStrength, setFilterStrength] = useState(1);
  // A paired controller can select a filter before this phone opens its filter panel.
  useEffect(() => { loadFilterLibrary(); }, []);
  const shutterFilter = useRef({index: filterIndex, strength: filterStrength});
  useEffect(() => {
    shutterFilter.current = {index: filterIndex, strength: filterStrength};
  }, [filterIndex, filterStrength]);
  const previewFilterMatrix = useMemo(() =>
    videoMode || filterIndex === 0 || filterStrength === 0 ? [] : filterMatrix(filterIndex, filterStrength),
  [filterIndex, filterStrength, videoMode]);
  const [position, setPosition] =
    useState<'back' | 'front'>('back');

  const [flashEnabled, setFlashEnabled] = useState(false);

  const [guideVisible, setGuideVisible] = useState(true);
  const [silhouetteVisible, setSilhouetteVisible] = useState(true);
  const [silhouetteLocked, setSilhouetteLocked] = useState(true);

  const [followZoom, setFollowZoom] = useState(false);

  const [pose, setPose] =
    useState<SilhouetteDefinition['variant']>('full-body');
  const [poseSelectionRevision, setPoseSelectionRevision] = useState(0);
  const [foodComposition, setFoodComposition] = useState<FoodComposition | null>(null);

  const [
    silhouetteRotationOffset,
    setSilhouetteRotationOffset,
  ] = useState(0);

  const [silhouetteResetKey, setSilhouetteResetKey] = useState(0);
  const [overlayOpacity, setOverlayOpacity] = useState(0.4);
  const [templateIndex, setTemplateIndex] = useState(0);
  const [compositionMirrored, setCompositionMirrored] = useState(false);
  const [selectedSmartPose, setSelectedSmartPose] = useState<SilhouetteDefinition['variant'] | null>(null);
  const [poseRecommendationStyle, setPoseRecommendationStyle] = useState(defaultCameraPreferences.poseRecommendationStyle);
  const [poseMirrored, setPoseMirrored] = useState(false);
  const [silhouetteAnchor, setSilhouetteAnchor] = useState(() => ({
    x: compositionTemplates[0].silhouette.x,
    y: compositionTemplates[0].silhouette.y,
  }));
  const [autoSilhouetteSize, setAutoSilhouetteSize] = useState<{
    width: number;
    height: number;
  } | null>(null);

  const [isCapturing, setIsCapturing] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);

  /**
   * 是否目前正在使用「智慧構圖」。
   *
   * 不直接用 guideVisible / silhouetteVisible 判斷，
   * 因為使用者也可能手動使用構圖或輪廓。
   */

  const [shotRange, setShotRange] = useState<ShotRange>('auto');
  const [smartCompositionActive, setSmartCompositionActive] =
    useState(false);
  const [smartHint, setSmartHint] = useState('');
  const [smartStep, setSmartStep] = useState<'scene' | 'composition' | 'pose' | 'tracking'>('scene');
  const [smartGuideOnly, setSmartGuideOnly] = useState(false);
  const [smartPersonCount, setSmartPersonCount] = useState(0);
  useEffect(() => {
    lightingFaces.current = {time: -Infinity, boxes: []};
  }, [cameraSession, position, selectedLens, landscape, appActive, smartCompositionActive]);
  const smartPose = smartStep === 'tracking' && !smartGuideOnly ? pose : null;
  const groupedAutoCapturePose = smartPose !== null && isGroupReferencePose(smartPose);
  const selectedPose = poseCatalog.find(item => item.id === pose) ?? poseCatalog[0];
  const manualCapturePose = isManualCaptureReference(pose) || (smartPose !== null &&
    usesSpaceFraming(compositionTemplates[templateIndex]) && spacePeople(selectedPose) > 1);
  const autoCaptureMinimum = isIOS ? iPhoneAutoCaptureCompositionMinimum : autoCaptureCompositionMinimum;
  const autoCaptureSupported = Boolean(smartPose && !manualCapturePose && (!isIOS || !groupedAutoCapturePose) &&
    (poseCatalog.find(item => item.id === smartPose)?.category === '人物' || autoCaptureReferenceArtwork(smartPose)));
  const [foodObjects, setFoodObjects] = useState<SceneObjectBox[]>([]);
  const [smartReady, setSmartReady] = useState(false);
  const [trackingScore, setTrackingScore] = useState<CompositionScore | null>(null);
  const [heldScore, setHeldScore] = useState<CompositionScore | null>(null);
  const [autoCaptureEnabled, setAutoCaptureEnabled] = useState(false);
  const [autoShutterAcknowledgement, setAutoShutterAcknowledgement] = useState<{id: string; cancelled: boolean}>();
  const [captureDelaySeconds, setCaptureDelaySeconds] = useState<0 | 3 | 10>(0);
  const [countdown, setCountdown] = useState(0);
  const [foodAngle, setFoodAngle] = useState<FoodAngle>();
  const readyStreak = useRef(0);
  const [analysisRevision, setAnalysisRevision] = useState(0);
  const shutterOpacity = useRef(new Animated.Value(0)).current;
  useEffect(() => () => {shutterOpacity.stopAnimation();}, [shutterOpacity]);
  const lastAnalysisAt = useRef(0);
  const outlinePlacementReader = useRef<OutlinePlacementReader | null>(null);
  const remoteOutlineWriter = useRef<SilhouettePlacementWriter | null>(null);
  const registerRemoteOutlineWriter = useCallback((writer: SilhouettePlacementWriter | null) => {
    remoteOutlineWriter.current = writer;
  }, []);
  const registerOutlinePlacement = useCallback((reader: OutlinePlacementReader | null) => {
    outlinePlacementReader.current = reader;
  }, []);
  const remoteCountdown = useRef(false);
  const autoCountdown = useRef(false);
  const autoCapturePaused = useRef(false);
  const countdownTimer = useRef<ReturnType<typeof setInterval> | null>(null);
  const captureRequest = useRef<(automatic: boolean) => void>(() => undefined);
  const clearCountdown = useCallback(() => {
    if (countdownTimer.current) clearInterval(countdownTimer.current);
    countdownTimer.current = null;
    remoteCountdown.current = false;
    autoCountdown.current = false;
    setCountdown(0);
  }, []);


  const [detectedFaces, setDetectedFaces] =
    useState<NormalizedFaceBounds[]>([]);

  const [subjectGeometry, setSubjectGeometry] =
    useState<SmartSubjectGeometry | null>(null);

  const [previewChoice, setPreviewChoice] = useState<CompositionRecommendation>();
  const [recommendations, setRecommendations] =
    useState<CompositionRecommendation[]>([]);
  const currentChoice = previewChoice && recommendations.includes(previewChoice) ? previewChoice : recommendations[0];

  const [pendingPhotoPath, setPendingPhotoPath] =
    useState<string | null>(null);

  const [preparedImage, setPreparedImage] = useState<PreparedImage | null>(null);
  const [restoredDraft, setRestoredDraft] = useState<EditorDraft | null>(null);
  const [sourceKind, setSourceKind] = useState<'camera' | 'library' | 'draft'>('camera');
  const [libraryVisible, setLibraryVisible] = useState(false);
  const [onboardingVisible, setOnboardingVisible] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const exportLock = useRef(false);
  const exportAbort = useRef<AbortController | null>(null);
  const [capturedFilter, setCapturedFilter] = useState<typeof shutterFilter.current>();
  const openEditor = useCallback(async (uri: string, kind: 'camera' | 'library', captureFilter?: typeof shutterFilter.current, libraryId?: string) => {
    const prepared = await prepareEditorImage(uri);
    photoAccess.current = {photoId: libraryId ? `library:asset:${libraryId}` : prepared.path, usedSmartComposition: kind === 'camera' && photoAccess.current.usedSmartComposition};
    setPreparedImage(prepared); setRestoredDraft(null); setSourceKind(kind);
    setLandscapeToolsVisible(false);
    setCapturedFilter(captureFilter);
    markStopped(); setPendingPhotoPath(prepared.path);
  }, [markStopped]);
  useEffect(() => {
    let active = true;
    AsyncStorage.getItem('@bfcam/onboarding/v1').then(value => {
      if (active && !value) setOnboardingVisible(true);
    }).catch(() => undefined);
    Promise.all([loadEditorDraft(), consumeExportRecovery()]).then(async ([draft, recovery]) => {
      if (!active) return;
      let retainedPath = draft?.path;
      if (draft) {
        if (new File(toFileUri(draft.path)).exists) {
          const prepared = await prepareEditorImage(toFileUri(draft.path));
          if (!active) {removeEditorFile(prepared.path);removeEditorFile(prepared.previewPath);return;}
          const restored = {...draft, path: prepared.path, photoId: draft.photoId ?? draft.path};
          try {
            await saveEditorDraft(restored);
            retainedPath = restored.path;
          } catch (error) {
            removeEditorFile(prepared.path);
            removeEditorFile(prepared.previewPath);
            throw error;
          }
          // The persisted draft now owns the new source, even if the screen closed while saving.
          removeEditorFile(draft.path);
          if (!active) {
            removeEditorFile(prepared.previewPath);
            return;
          }
          setPreparedImage(prepared); setRestoredDraft(restored);
          photoAccess.current = {photoId: restored.photoId, usedSmartComposition: restored.usedSmartComposition === true};
          setSourceKind('draft'); setPendingPhotoPath(prepared.path);
          if (recovery?.sourcePath === draft.path) Alert.alert('已恢復編輯', '上次輸出未完成，請重新儲存或分享。');
        } else await clearEditorDraft();
      }
      cleanupEditorFiles(retainedPath);
    }).catch(() => {if (active) Alert.alert('草稿無法恢復', '請重新開啟照片。');});
    return () => {active = false;};
  }, []);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isSharingEdit, setIsSharingEdit] = useState(false);

  const [permission, requestPermission, refreshPermission] = useCameraPermissions();
  const permissionInFlight = useRef(false);
  const [requestingPermission, setRequestingPermission] = useState(false);
  const askCameraPermission = useCallback(async () => {
    if (permissionInFlight.current) return;
    permissionInFlight.current = true;
    setRequestingPermission(true);
    try {
      await requestPermission();
    } catch {
      Alert.alert('無法確認相機權限');
    } finally {
      permissionInFlight.current = false;
      setRequestingPermission(false);
    }
  }, [requestPermission]);

  useEffect(() => {
    setZoomCapabilities(fallbackCameraCapabilities);
  }, [position]);

  /**
   * 載入相機設定
   */
  useEffect(() => {
    let active = true;

    loadCameraPreferences()
      .then(preferences => {
        if (!active) {
          return;
        }

        const nextTemplateIndex =
          compositionTemplates.findIndex(
            item => item.id === preferences.templateId,
          );

        const nextFilterIndex = filters.findIndex(
          item => item.name === preferences.filterName,
        );

        setTemplateIndex(
          nextTemplateIndex >= 0 ? nextTemplateIndex : 0,
        );
        const hydratedTemplate = compositionTemplates[nextTemplateIndex >= 0 ? nextTemplateIndex : 0];
        const guidedScene = guidedScenes.find(scene => scene.id === preferences.activeScenarioId);
        const guidedPose = guidedScene && poseCatalog.find(item => item.id === preferences.pose);
        setSilhouetteAnchor(guidedPose
          ? compositionPlacementForPose(guidedPose, hydratedTemplate.silhouette)
          : {x: hydratedTemplate.silhouette.x, y: hydratedTemplate.silhouette.y});

        setPose(preferences.pose);
        setPoseRecommendationStyle(preferences.poseRecommendationStyle);
        setExposureWarningsOnly(preferences.exposureWarningsOnly);
        setFaceFill(preferences.faceFill);
        setLightingEnabled(preferences.lightingEnabled);
        setLightingIntroduced(preferences.lightingIntroduced);
        setRecordingResolution(preferences.recordingResolution);
        setFoodComposition(preferences.foodComposition ?? null);

        setFilterIndex(
          nextFilterIndex >= 0 ? nextFilterIndex : 0,
        );

        setFilterStrength(preferences.filterStrength);

        setGuideVisible(preferences.guideVisible);
        setSilhouetteVisible(preferences.silhouetteVisible);

        setOverlayOpacity(preferences.overlayOpacity);
        setFollowZoom(preferences.followZoom);

        setActiveScenarioId(preferences.activeScenarioId);

        /**
         * 智慧構圖狀態不保存。
         * 每次重新進相機，都視為沒有正在使用智慧構圖。
         */
        setSmartCompositionActive(false);
        setDetectedFaces([]); setTrackingScore(null);
        setSubjectGeometry(null);
        setRecommendations([]);

        setSilhouetteResetKey(value => value + 1);
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) {
          setPreferencesHydrated(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  /**
   * 儲存相機設定
   */
  useEffect(() => {
    if (!preferencesHydrated) {
      return;
    }

    scheduleCameraPreferencesSave({
      version: 1,
      poseRecommendationStyle,
      exposureWarningsOnly,
      faceFill,
      lightingEnabled,
      lightingIntroduced,
      recordingResolution,

      templateId:
        compositionTemplates[templateIndex].id,

      pose,

      filterName:
        filters[filterIndex]?.name ?? filters[0].name,

      filterStrength,

      guideVisible,
      silhouetteVisible,
      overlayOpacity,
      followZoom,
      activeScenarioId,
      foodComposition,
    });
    if (AppState.currentState !== 'active') flushCameraPreferencesSave();
  }, [
    foodComposition,
    activeScenarioId,
    filterIndex,
    filterStrength,
    followZoom,
    guideVisible,
    overlayOpacity,
    pose, poseRecommendationStyle,
    preferencesHydrated,
    exposureWarningsOnly,
    faceFill,
    lightingEnabled,
    lightingIntroduced,
    recordingResolution,
    silhouetteVisible,
    templateIndex,
  ]);

  /**
   * 相機權限
   */
  useEffect(() => {
    if (
      permission &&
      !permission.granted &&
      permission.canAskAgain &&
      !permissionRequestedRef.current
    ) {
      permissionRequestedRef.current = true;
      askCameraPermission();
    }
  }, [permission, askCameraPermission]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') flushCameraPreferencesSave();
    });
    return () => {
      subscription.remove();
      flushCameraPreferencesSave();
    };
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active' && !permissionInFlight.current) {
        refreshPermission().catch(() => undefined);
      }
    });
    return () => subscription.remove();
  }, [refreshPermission]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      const active = state === 'active';
      setAppActive(active);
      if (!active && !videoMode) {
        readyRef.current = false;
        setCameraReady(false);
        setFlashEnabled(false);
      }
    });
    return () => subscription.remove();
  }, [videoMode]);

  const minimumZoom = zoomCapabilities.minimum;
  const maximumZoom = zoomCapabilities.maximum;
  const zoomDisplayFactor = zoomCapabilities.displayFactor;

  const telephotoActive = zoomCapabilities.telephotoActive === true;
  const ultraWideActive = Boolean(selectedLens && selectedLens === zoomCapabilities.ultraWideLens);
  const initialZoom = initialCameraZoom(
    minimumZoom, maximumZoom, zoomDisplayFactor,
    ultraWideActive || telephotoActive,
  );

  const {pinchGesture, setZoom, zoom, zoomLevel, pinching} = useCameraZoom(
    minimumZoom,
    maximumZoom,
    initialZoom,
  );

  useEffect(() => {
    if (!cameraReady || ultraWideActive || telephotoActive || requestedMainZoom.current === null) return;
    const target = requestedMainZoom.current;
    requestedMainZoom.current = null;
    setZoom(target / zoomDisplayFactor);
  }, [cameraReady, setZoom, telephotoActive, ultraWideActive, zoomDisplayFactor]);

  const zoomOptions = useMemo(() => {
    if (!zoomCapabilities.nativeControls) return [];
    return cameraZoomOptions(minimumZoom, maximumZoom, zoomDisplayFactor);
  }, [maximumZoom, minimumZoom, zoomDisplayFactor, zoomCapabilities.nativeControls]);

  const framingStage = smartCompositionActive && smartStep === 'tracking';
  const lineGuide = useCompositionEdgeGuide();
  const showLineScan = lineGuide.showScan;
  const framingLens = `${position}/${selectedLens}/${zoomLevel}/${landscapePhoto}`;
  const {background, pending: locking, failed: lockFailed, confirm, accepts, save: saveFraming} = useFramingLock(
    framingStage ? `${pose}/${poseSelectionRevision}` : null,
    framingLens,
    cameraReady && appActive && !pinching && !videoMode && !pendingPhotoPath && !remote,
  );
  const {personOnly, backgroundAligned, backgroundOpacity, cancelBackgroundAt, observeBackground} =
    useBackgroundMatch(background?.image);
  const needsConfirmation = framingStage && !background;
  const scanZoomFrame = useCallback((image: Parameters<typeof showLineScan>[0]) => showLineScan(image), [showLineScan]);
  const applyZoom = useCallback((fits: LineComposition[]) => {
    const best = fits[0];
    setTemplateIndex(best.templateIndex);
    setCompositionMirrored(Boolean(best.mirrorComposition));
    setSilhouetteResetKey(key => key + 1);
    setSilhouetteRotationOffset(0);
    setRecommendations(items => items.length ? fits.map(fit => ({
      ...fit, pose: compositionTemplates[fit.templateIndex].silhouette.variant, showSilhouette: false,
    })) : items);
    setAutoSilhouetteSize(null);
  }, []);
  const {reference: guideReference, observe: observeZoom, remember: rememberFits, keepTemplate} = useZoomComposition(
    smartCompositionActive && !isDetecting, framingLens, cameraReady && appActive && !pinching && !videoMode && !remote,
    background, scanZoomFrame, applyZoom,
  );

  const scoringRecommendation = smartStep === 'composition' ? currentChoice : undefined;
  const scoringTemplateIndex = scoringRecommendation?.templateIndex ?? templateIndex;
  const scoringMirrored = scoringRecommendation ? Boolean(scoringRecommendation.mirrorComposition) : compositionMirrored;
  const [advisory, setAdvisory] = useState('');
  const scanning = scannerOpen && video.state === 'idle';
  const edgeGuideVisible = smartCompositionActive && smartStep !== 'scene' && !videoMode && !scanning && !remote &&
      appActive && !pendingPhotoPath && !libraryVisible && !onboardingVisible;
  const onLineAligned = useCallback(() => {
    editorRuntime?.alignmentFeedback?.().catch(() => undefined);
  }, []);

  const showEdgeGuide = edgeGuideVisible && (countdown === 0 || autoCountdown.current);
  const faceAlignment = smartStep === 'tracking' && smartGuideOnly ? null : alignmentFromFramingHint(trackingScore?.hint);
  const alignmentStatus = background ? {
    person: faceAlignment?.direction === 'aligned',
    background: personOnly ? undefined : backgroundAligned,
  } : undefined;
  const edgeAlignment = combinedAlignment(faceAlignment, backgroundAligned, !!trackingScore);
  const updateEdgeTones = lineGuide.update;
  const updateLineGuide = useCallback((...args: Parameters<typeof updateEdgeTones>) => {
    updateEdgeTones(...args);
    return observeBackground(args[0], autoCountdown.current);
  }, [observeBackground, updateEdgeTones]);

  const trackingGuidance = useMemo(() => createGuidanceExpiry(() => {
    setTrackingScore(null);
    setSmartReady(false);
    setSmartHint(hint => hint === compositionAnalysisUnavailable ? hint : '');
    setAdvisory('');
  }), []);
  const localCamera = !remote;
  const suggestingPose = !smartCompositionActive || (silhouetteVisible && smartPose !== null);
  const filmSession = `${smartCompositionActive}/${suggestingPose}/${templateIndex}/${pose}/${poseSelectionRevision}`;
  const {films: sceneFilms, showFilms: filmsAvailable, hideFilms, filmScene, observeFilm} = useFilmRecommendation(
    localCamera && !videoMode && !scannerOpen, position === 'front', flashEnabled, filmSession,
  );
  const applyCameraFilter = (index: number) => {
    if (!suggestingPose) hideFilms();
    const next = selectCameraFilter(index, shutterFilter.current);
    shutterFilter.current = next;
    setFilterIndex(index);
    setFilterStrength(next.strength);
    setActiveScenarioId(null);
  };
  const applyCameraStrength = (strength: number) => {
    if (!suggestingPose) hideFilms();
    shutterFilter.current = {...shutterFilter.current, strength};
    setFilterStrength(strength);
    setActiveScenarioId(null);
  };
  const guideTemplate = fitBackground(orientComposition(compositionTemplates[scoringTemplateIndex], scoringMirrored), guideReference);
  useEffect(() => {
    if (!smartCompositionActive) setShotRange('auto');
  }, [smartCompositionActive]);
  const smartPoseGuide = useSmartPoseGuide({
    range: shotRange,
    available: localCamera && cameraReady && appActive && smartCompositionActive && smartStep === 'pose' &&
      Boolean(zoomCapabilities.previewFrames) && !videoMode && !pendingPhotoPath && !libraryVisible && !onboardingVisible,
    session: `${cameraSession}/${position}/${selectedLens}/${zoomLevel}/${landscape}/${window.width}/${window.height}/${photoDockHeight}`,
    target: {
      ...guideTemplate.silhouette,
      scale: guideTemplate.subjectScale,
    },
    style: poseRecommendationStyle,
    setStyle: setPoseRecommendationStyle,
  });
  const {active: sampleRecommendationPose, observe: observeRecommendationPose, unavailable: pauseRecommendationPose} = smartPoseGuide;

  const smartPoseFitSelected = selectedSmartPose === pose && smartCompositionActive && smartStep === 'tracking';
  const smartPoseFitActive = smartPoseFitSelected && silhouetteVisible && silhouetteLocked && localCamera && appActive && cameraReady && !videoMode && !pendingPhotoPath;
  const {aligned: smartPoseAligned, observe: observeSelectedSmartPose, reset: clearSelectedSmartPoseMatch} =
    useSelectedSmartPoseMatch(smartPoseFitActive ? selectedSmartPose : null,
      `${cameraSession}/${position}/${selectedLens}/${zoomLevel}/${window.width}/${window.height}`,
      poseMirrored, normalizeRotation((guideTemplate.silhouette.rotation ?? 0) + silhouetteRotationOffset));
  // Score, direction and green confirmation use one visual snapshot. Pose
  // matching contributes only to the text, never to the frame or shutter.
  const displayScore = trackingScore ?? (isIOS && !smartGuideOnly ? heldScore : null);
  const displayAlignment = !trackingScore && displayScore
    ? combinedAlignment(alignmentFromFramingHint(displayScore.hint), backgroundAligned, false) : edgeAlignment;
  const poseConfirmed = smartPoseFitActive && smartPoseAligned && displayAlignment?.direction === 'aligned';
  const displayHint = !silhouetteLocked ? '調整輪廓中，自動快門暫停。'
    : !trackingScore && displayScore ? displayScore.hint
    : poseConfirmed && !autoCaptureEnabled ? '構圖穩定，姿勢已對齊。' : smartHint;
  useLayoutEffect(() => {
    setAdvisory('');
    const tracking = smartStep === 'tracking' && smartPose !== null;
    const lineOnly = edgeGuideVisible && !tracking;
    const analyzingScene = smartStep === 'scene';
    const previewScoring = isIOS && zoomCapabilities.previewFrames &&
      (smartStep === 'composition' || smartStep === 'pose');
    if (!smartCompositionActive || (!tracking && !analyzingScene && !previewScoring && !lineOnly && !sampleRecommendationPose) ||
        !localCamera || videoMode || !appActive || pendingPhotoPath || libraryVisible || onboardingVisible || !cameraReady) {
      readyStreak.current = 0;
      autoCapturePaused.current = false;
      setSmartReady(false);
      setIsDetecting(false);
      if (tracking || analyzingScene || previewScoring) {
        setDetectedFaces([]); setTrackingScore(null);
        setSubjectGeometry(null);
      }
      return;
    }
    if (flashEnabled && !zoomCapabilities.previewFrames) {
      readyStreak.current = 0;
      setSmartReady(false);
      setIsDetecting(false);
      setDetectedFaces([]); setTrackingScore(null);
      setSubjectGeometry(null);
      setSmartHint('此鏡頭使用照片分析，請先關閉閃光燈。');
      return;
    }

    readyStreak.current = 0;
    setSmartReady(false);
    if (tracking) {
      setSmartHint('');
      setDetectedFaces([]); setTrackingScore(null);
      setSubjectGeometry(null);
    } else if (analyzingScene) setIsDetecting(true);
    const camera = cameraRef.current;
    const display = isIOS && (tracking || previewScoring) ? createTrackingDisplay(setHeldScore) : null;
    const publishScore = (score: CompositionScore | null, capturedAt: number) => {
      display?.observe(score, capturedAt);
      setTrackingScore(score);
    };
    let cancelled = false;
    let sceneFinished = false;
    let currentJob: ReturnType<typeof compositionAnalysisGate.start>;
    const sessionStartedAt = analysisNow();
    let previewWaitStartedAt: number | null = null;
    let advisoryCandidate: string | null = null;
    let advisoryFrames = 0;
    let previousFramingHint = '';
    let seenNativeCapture = -Infinity;
    let fallbackVisible = false;
    const reference = smartPose ? autoCaptureReferenceArtwork(smartPose) : undefined;
    const group = smartPose ? groupReferenceJoints[smartPose] : undefined;
    const fallback = () => {
      if (fallbackVisible) return;
      fallbackVisible = true;
      display?.clear();
      trackingGuidance.clear();
      if (sampleRecommendationPose) pauseRecommendationPose('paused');
      if (smartPoseFitActive) clearSelectedSmartPoseMatch();
      if (edgeGuideVisible) updateLineGuide(null);
      readyStreak.current = 0;
      lastAnalysisAt.current = 0;
      if (autoCountdown.current) clearCountdown();
      setSmartReady(false);
      setDetectedFaces([]); setTrackingScore(null);
      setSubjectGeometry(null);
      setSmartHint(compositionAnalysisUnavailable);
      setAdvisory('');
      advisoryCandidate = null;
      advisoryFrames = 0;
      if (analyzingScene) {
        sceneFinished = true;
        setIsDetecting(false);
      }
    };

    const sample = async () => {
      if (cancelled || sceneFinished || !readyRef.current || captureLock.current ||
          (countdownTimer.current && !autoCountdown.current)) return;
      const job = compositionAnalysisGate.start(analyzingScene ? sceneAnalysisTimeout : liveAnalysisTimeout,
        fallback, analyzingScene);
      if (!job) {
        if ((!currentJob && compositionAnalysisGate.unavailable) || (analyzingScene && analysisNow() - sessionStartedAt >= sceneAnalysisTimeout)) fallback();
        return;
      }
      currentJob = job;
      let uri: string | undefined;
      let waitingForPreview = false;
      let failed = false;
      let capturedAt = analysisNow();
      let nativeCapture: number | undefined;
      const fresh = () => job.canPublish() && analysisNow() - capturedAt < compositionResultTtl;
      try {
        if (__DEV__) await debugCompositionAnalysis();
        if (!job.canPublish() || !readyRef.current || captureLock.current) {
          waitingForPreview = true;
          return;
        }
        capturedAt = analysisNow();
        if (zoomCapabilities.previewFrames) {
          try {
            previewWaitStartedAt ??= analysisNow();
            if (isIOS) {
              const frame = await camera?.compositionPreviewBFCamAsync();
              uri = frame?.uri;
              if (frame) {
                if (!Number.isFinite(frame.ageMs) || frame.ageMs < 0 || !Number.isFinite(frame.captureId)) {
                  throw new Error('Invalid frame metadata');
                }
                capturedAt -= frame.ageMs;
                nativeCapture = frame.captureId;
              }
            } else {
              uri = await camera?.previewBFCamAsync() ?? undefined;
            }
            // The capture output may be running before the first JPEG is ready.
            waitingForPreview = !uri && analysisNow() - previewWaitStartedAt < 2000;
            if (waitingForPreview) return;
            if (!uri) throw new Error('Preview frame unavailable');
            previewWaitStartedAt = null;
          } catch (error) {
            if (job.canPublish()) setZoomCapabilities(value => ({...value, previewFrames: false}));
            throw error;
          }
        } else {
          captureLock.current = true;
          try {
            uri = (await camera?.takePictureAsync({quality: .4, shutterSound: false}))?.uri;
          } finally {
            captureLock.current = false;
          }
        }
        if (!job.canPublish()) return;
        if (!uri) throw new Error('Missing analysis frame');
        if (!analyzingScene && (!fresh() || (nativeCapture !== undefined && nativeCapture <= seenNativeCapture))) return;
        if (nativeCapture !== undefined) seenNativeCapture = nativeCapture;
        fallbackVisible = false;

        if (sampleRecommendationPose && smartStep === 'pose') {
          const [faces, poseFrame, lines] = await Promise.allSettled([
            detectFaces(uri),
            detectPoseFrame(uri),
            edgeGuideVisible ? readCompositionFrame(uri) : null,
          ]);
          if (!fresh()) return;
          if (poseFrame.status === 'rejected') {
            failed = true;
            pauseRecommendationPose('paused');
          } else {
            const frame = poseFrame.value;
            const people = faces.status === 'fulfilled' ? faces.value.faces.length : null;
            observeRecommendationPose({
              capturedAt, width: frame.width, height: frame.height, front: position === 'front',
              people: people === 0 && frame.pose ? null : people,
              landmarks: frame.pose?.landmarks ?? [],
            });
          }
          observeFilm(lines.status === 'fulfilled' ? lines.value : null, capturedAt,
            faces.status === 'fulfilled' ? faces.value.faces.length : undefined);
          if (lines.status === 'fulfilled' && edgeGuideVisible) {
            const boxes = faces.status === 'fulfilled'
              ? normalizeFaceBounds(faces.value.faces.map(face => face.bounds), faces.value.width, faces.value.height) : [];
            const masked = backgroundFrame(lines.value, boxes, poseFrame.status === 'fulfilled' ? poseFrame.value.pose : null, []);
            observeZoom(masked, capturedAt);
            updateLineGuide(masked, false, capturedAt);
          }
          if (faces.status === 'fulfilled' && trackingGuidance.refresh(capturedAt)) {
            const faceFrame = faces.value;
            const normalized = normalizeFaceBounds(faceFrame.faces.map(face => face.bounds), faceFrame.width, faceFrame.height);
            shareFaces(uri, faceFrame);
            publishScore(scoreFaceComposition(normalized, fitBackground(orientComposition(compositionTemplates[scoringTemplateIndex], scoringMirrored), guideReference)), capturedAt);
          }
          return;
        }

        const lockPreview = async (image: ReturnType<typeof backgroundFrame>) => {
          if (!image || !uri || !accepts(capturedAt)) return;
          const jpeg = await new File(toFileUri(uri)).base64().catch(() => null);
          if (!job.canPublish() || !accepts(capturedAt)) return;
          const fits = showLineScan(image);
          observeZoom(image, capturedAt, fits);
          saveFraming(capturedAt, {image, uri: jpeg ? 'data:image/jpeg;base64,' + jpeg : null, fits});
        };

        if (lineOnly || previewScoring) {
          const [lineFrame, result] = await Promise.all([
            lineOnly ? readCompositionFrame(uri) : null, detectFaces(uri).catch(() => null),
          ]);
          if (!fresh()) return;
          const faces = result ? normalizeFaceBounds(result.faces.map(face => face.bounds), result.width, result.height) : [];
          if (lineOnly) {
            observeFilm(lineFrame, capturedAt);
            const masked = backgroundFrame(lineFrame, faces, null, []);
            if (accepts(capturedAt)) {await lockPreview(masked); return;}
            observeZoom(masked, capturedAt);
            updateLineGuide(masked, false, capturedAt);
          }
          if (!previewScoring || !result || !trackingGuidance.refresh(capturedAt)) return;
          filmScene.current.people = faces.length;
          shareFaces(uri, result);
          publishScore(scoreFaceComposition(faces, fitBackground(orientComposition(compositionTemplates[scoringTemplateIndex], scoringMirrored), guideReference)), capturedAt);
          return;
        }

        if (tracking) {
          const groupTracking = Boolean(group && isGroupPoseAvailable);
          const poseAnalysis = groupTracking
            ? detectGroupPoseFrame(uri).catch(() => null).then(groupFrame => ({frame: null, groupFrame}))
            : detectPoseFrame(uri).catch(() => null).then(frame => ({frame, groupFrame: null}));
          const [faces, lineFrame, {frame, groupFrame}] = await Promise.all([
            detectFaces(uri), readCompositionFrame(uri).catch(() => null), poseAnalysis,
          ]);
          if (!fresh() || !trackingGuidance.refresh(capturedAt)) return;
          const outline = outlinePlacementReader.current?.();
          const normalizedFaces = normalizeFaceBounds(faces.faces.map(face => face.bounds), faces.width, faces.height);
          const liveBackground = backgroundFrame(lineFrame, normalizedFaces, frame?.pose ?? null, []);
          if (accepts(capturedAt)) {await lockPreview(liveBackground); return;}
          observeZoom(liveBackground, capturedAt);
          const aligned = edgeGuideVisible && updateLineGuide(liveBackground, false, capturedAt);
          shareFaces(uri, faces);
          const project = outline ? makeCoverProjection(faces, outline.viewport) : null;
          const projectedFaces = project ? normalizedFaces.map(face => {
            const start = project(face);
            const end = project({x: face.x + face.width, y: face.y + face.height});
            return {x: start.x, y: start.y, width: end.x - start.x, height: end.y - start.y};
          }) : normalizedFaces;
          const firstFace = projectedFaces[0];
          const portraitId = smartPose && isPortraitCrop(smartPose) ? smartPose : null;
          const portrait = portraitId ? portraitFaceTarget(portraitId, outline) : undefined;
          const target = portrait ?? (group && outline
            ? groupFaceTarget(group, outline, projectedFaces.length, firstFace && firstFace.x + firstFace.width / 2)
            : reference && outline ? outlineFaceTarget(reference, outline) : undefined);
          const pair = smartPose && coupleHalf(smartPose);
          const scene = fitBackground(orientComposition(compositionTemplates[templateIndex], compositionMirrored), background);
          const selected = poseCatalog.find(item => item.id === smartPose) ?? poseCatalog[0];
          const framed = compositionForPose(scene, selected, true);
          const space = usesSpaceFraming(scene) && selected.category === '人物';
          const spaceGroup = space && spacePeople(selected) > 1;
          const framing = space ? spaceTarget(framed, selected, outline) : undefined;
          const score = space
            ? framing ? scoreFaceComposition(projectedFaces, framed, framing, previousFramingHint) : null
            : pair ? scoreCoupleComposition(projectedFaces, scene, coupleFaceTargets(pair.id, outline))
              : portraitId && !portrait ? null : scoreFaceComposition(projectedFaces, framed, target, previousFramingHint);
          previousFramingHint = score?.hint ?? '';
          if ((spaceGroup || pair) && !score) display?.clear();
          publishScore(score, capturedAt);
          const multiplePeople = !isIOS && groupedAutoCapturePose;
          const eligible = !spaceGroup && autoCaptureSupported && silhouetteLocked && silhouetteVisible &&
            compositionMeetsAutoCapture(score?.total, projectedFaces.length, multiplePeople, autoCaptureMinimum);
          const now = Date.now();
          const sampledAt = now - (analysisNow() - capturedAt);
          const matched = eligible && autoShutterAligned(alignmentFromFramingHint(score?.hint),
            aligned ? sampledAt : 0, now);
          if (!matched && autoCountdown.current) clearCountdown();
          readyStreak.current = matched ? (sampledAt - lastAnalysisAt.current < (zoomCapabilities.previewFrames ? 1000 : 3000) ? readyStreak.current + 1 : 1) : 0;
          lastAnalysisAt.current = sampledAt;
          if (!matched) autoCapturePaused.current = false;
          setSmartReady(readyStreak.current >= 2);

          if (matched && autoCapturePaused.current) {
            setSmartHint('自動拍攝已取消，重新對齊可再啟動。');
          } else if (matched && autoCaptureEnabled) {
            setSmartHint(readyStreak.current >= 2 ? '已達標，即將自動拍攝。' : '請保持姿勢。');
          } else if (spaceGroup && !score) {
            setSmartHint('請讓所有人的臉都清楚入鏡。');
          } else if (pair && !score) {
            setSmartHint('請讓兩張臉都清楚入鏡。');
          } else if (!projectedFaces.length) {
            setSmartHint(waitingForPerson);
          } else if (autoCaptureEnabled && autoCaptureSupported && !multiplePeople && projectedFaces.length > 1) {
            setSmartHint('自動快門請保持單人入鏡。');
          } else {
            setSmartHint(score?.hint === '構圖穩定，可以拍攝。' && !matched && autoCaptureEnabled && autoCaptureSupported
              ? '再微調一下構圖。' : score?.hint ?? '');
          }

          const needsAdvisoryImage = isIOS && zoomCapabilities.previewFrames && normalizedFaces.length === 1;
          if (smartPoseFitActive && frame) {
            observeSelectedSmartPose({
              capturedAt, width: frame.width, height: frame.height, front: position === 'front',
              people: normalizedFaces.length || (frame.pose ? null : 0),
              landmarks: frame.pose?.landmarks ?? [],
            });
          } else if (smartPoseFitActive) clearSelectedSmartPoseMatch();
          observeFilm(lineFrame, capturedAt, normalizedFaces.length);
          const advisoryImage = needsAdvisoryImage ? lineFrame : null;
          if (eligible && !autoCaptureEnabled) {
            if (group && groupFrame && groupFrame.poses.length >= 2 &&
                !matchOutlineGroup(group, groupFrame.poses, groupFrame, outline)) {
              setSmartHint('請兩人依各自的輪廓調整站位和姿勢。');
            } else if (reference && frame &&
                matchReferencePoseDetails(reference.joints, frame.pose, frame.width / frame.height, outline?.rotation, outline?.mirrored || undefined).status === 'adjust') {
              setSmartHint('照著輪廓微調一下姿勢。');
            }
          }
          if (isIOS) {
            const image = advisoryImage;
            if (!fresh()) return;
            let next = '';
            if (normalizedFaces.length === 1 && firstFace && silhouetteLocked) {
              try {
                next = compositionAdvisory({
                  backgroundLocked: Boolean(background),
                  face: normalizedFaces[0],
                  projectedFace: firstFace,
                  landmarks: frame?.pose?.landmarks ?? [],
                  projectPose: frame && outline ? makeCoverProjection(frame, outline.viewport) : point => point,
                  fullBody: smartPose === 'full-body' || Boolean(reference?.joints.some(([joint]) => joint.endsWith('Ankle'))),
                  image,
                });
              } catch {
                // Advisory analysis must not change an existing score or readiness.
              }
            }
            advisoryFrames = advisoryCandidate === next ? advisoryFrames + 1 : 1;
            advisoryCandidate = next;
            if (advisoryFrames >= 2) setAdvisory(next);
          }
          return;
        }

        const [faceResult, sceneResult, poseResult, gravityResult, lineResult] = await Promise.allSettled([
          detectFaces(uri),
          detectScene(uri),
          detectPoseFrame(uri),
          Promise.resolve().then(() => editorRuntime?.foodGravityZ?.() ?? null),
          readCompositionFrame(uri),
        ]);
        if (!job.canPublish()) return;
        if (sceneResult.status === 'rejected') throw sceneResult.reason;
        const scene = sceneResult.value;
        const faces = faceResult.status === 'fulfilled' ? faceResult.value : null;
        const poseFrame = poseResult.status === 'fulfilled' ? poseResult.value : null;
        const cameraGravityZ = gravityResult.status === 'fulfilled' ? gravityResult.value : null;
        const frame = lineResult.status === 'fulfilled' ? lineResult.value : null;
        const sampledPose = poseFrame?.pose ?? null;
        if (!faces && !sampledPose && scene.capability === 'failed') throw new Error('Scene analysis unavailable');
        const subject = resolveSmartSubject(Boolean(faces?.faces.length), Boolean(sampledPose), scene);
        const people = subject === 'person' ? Math.max(1, faces?.faces.length ?? 0) : 0;
        filmScene.current = {people, labels: scene.labels ?? []};
        observeFilm(frame, capturedAt);
        const sampleFaces = faces ? normalizeFaceBounds(faces.faces.map(face => face.bounds), faces.width, faces.height) : [];
        const backgroundImage = backgroundFrame(frame, sampleFaces, sampledPose, scene.objects ?? []);
        const referenceFrame = {uri: null, fits: showLineScan(backgroundImage)};
        rememberFits(referenceFrame.fits);
        const suggested = buildSubjectRecommendations({
          faces: faces?.faces.map(face => face.bounds) ?? [],
          width: faces?.width ?? scene.imageWidth ?? poseFrame?.width ?? 0, height: faces?.height ?? scene.imageHeight ?? poseFrame?.height ?? 0,
          pose: sampledPose, labels: scene?.labels ?? [], objects: scene?.objects ?? [], mirrored: false, geometryImage: backgroundImage,
          cameraGravityZ: position === 'front' && cameraGravityZ != null ? -cameraGravityZ : cameraGravityZ,
          faceAngles: faces?.faces.length === 1 ? {yaw: faces.faces[0].yawAngle} : undefined,
        });
        if (!suggested.length) {
          setSmartCompositionActive(false);
          setSmartHint('');
          Alert.alert('尚未辨識拍攝主題', '請讓人物、風景或其他主體清楚出現在畫面中，再重新分析；也可以手動選擇構圖。');
          return;
        }
        setSmartPersonCount(people);
        setDetectedFaces([]);
        const initialFaces = isIOS && fresh() ? sampleFaces : [];
        const initialTemplate = fitBackground(orientComposition(compositionTemplates[suggested[0].templateIndex], suggested[0]?.mirrorComposition), referenceFrame);
        setTrackingScore(scoreFaceComposition(initialFaces, initialTemplate));
        const edges = frame ? traceObjectEdges(frame, scene?.objects ?? []) : [];
        setSubjectGeometry(frame && edges.length ? {width: frame.width, height: frame.height, edges, pose: null} : null);
        setFoodObjects(subject === 'food' ? foodSceneObjects(scene?.objects ?? []) : []);
        setRecommendations(suggested);
        setSmartStep('composition');
        setSmartHint('');
      } catch {
        failed = true;
        if (job.canPublish()) fallback();
      } finally {
        deleteTemporaryPhoto(uri);
        const publish = job.canPublish();
        job.finish(failed);
        if (currentJob === job) currentJob = undefined;
        if (publish && analyzingScene && !waitingForPreview) {
          sceneFinished = true;
          setIsDetecting(false);
        }
      }
    };

    sample();
    const interval = analyzingScene ? 200 : (zoomCapabilities.previewFrames ? (autoCaptureEnabled ? 250 : 400) : 2000);
    const timer = setInterval(() => {
      if (sceneFinished) clearInterval(timer);
      else sample();
    }, interval);
    return () => {
      cancelled = true;
      currentJob?.revoke();
      display?.clear();
      trackingGuidance.clear();
      if (edgeGuideVisible) updateLineGuide(null);
      clearInterval(timer);
      camera?.stopPreviewBFCamAsync().catch(() => undefined);
    };
  }, [videoMode, isIOS, smartCompositionActive, smartStep, smartPose, autoCaptureSupported, autoCaptureMinimum, groupedAutoCapturePose, silhouetteLocked, silhouetteVisible, templateIndex, compositionMirrored, scoringTemplateIndex, scoringMirrored, autoCaptureEnabled, appActive, cameraReady,
    pendingPhotoPath, position, selectedLens, cameraSession, flashEnabled, libraryVisible, onboardingVisible,
    analysisRevision, zoomCapabilities.previewFrames, zoomLevel, landscape, window.width, window.height, photoDockHeight,
    guideReference, background, accepts, saveFraming, observeZoom, rememberFits, edgeGuideVisible, updateLineGuide, showLineScan, observeFilm, filmScene, clearCountdown, trackingGuidance, localCamera,
    sampleRecommendationPose, observeRecommendationPose, pauseRecommendationPose, smartPoseFitActive,
    observeSelectedSmartPose, clearSelectedSmartPoseMatch]);
  useEffect(()=>{
    const foodActive = !smartCompositionActive && foodComposition?.angle === 'auto' && appActive && !videoMode && !pendingPhotoPath;
    if (!foodActive) {
      setFoodAngle(undefined);
      return;
    }
    let cancelled = false;
    const timer = setInterval(() => {
      if (foodActive) editorRuntime?.foodGravityZ?.().then(z => {
        if (!cancelled && z !== null) setFoodAngle(previous => foodAngleFromGravity(z, position, previous));
      }).catch(() => undefined);
    }, 250);
    return () => {
      cancelled = true;
      clearInterval(timer);
      editorRuntime?.stopLevel?.().catch(() => undefined);
    };
  }, [smartCompositionActive, appActive, foodComposition?.angle, position, videoMode, pendingPhotoPath]);

  useLayoutEffect(() => {
    setVideoHint('');
    if (!videoMode || !cameraReady || !appActive || !zoomCapabilities.previewFrames) return;
    const view = cameraRef.current;
    const tracking = createLiveComposition();
    const expiry = createGuidanceExpiry(() => setVideoHint(''));
    let cancelled = false;
    let currentJob: ReturnType<typeof compositionAnalysisGate.start>;
    const sample = async (warmup = false) => {
      if (cancelled || !view || (!warmup && !guidesEnabled.current)) return;
      const job = compositionAnalysisGate.start(liveAnalysisTimeout, () => {
        expiry.clear();
        setVideoHint('');
      });
      if (!job) return;
      currentJob = job;
      let uri: string | null = null;
      let failed = false;
      try {
        let capturedAt = analysisNow();
        if (isIOS) {
          const preview = await view.compositionPreviewBFCamAsync();
          if (preview) {
            uri = preview.uri;
            if (!Number.isFinite(preview.ageMs) || preview.ageMs < 0) return;
            capturedAt -= preview.ageMs;
          }
        } else {
          uri = await view.previewBFCamAsync();
        }
        if (!uri || !job.canPublish() || !guidesEnabled.current ||
            analysisNow() - capturedAt >= compositionResultTtl) return;
        const frame = await detectFaces(uri);
        if (!job.canPublish() || !guidesEnabled.current || !expiry.refresh(capturedAt)) return;
        const faces = normalizeFaceBounds(frame.faces.map(face => face.bounds), frame.width, frame.height);
        const now = Date.now();
        const result = updateLiveComposition(tracking, faces, now, compositionTemplates[0].silhouette);
        setVideoHint(result.confidence >= .6 && now - result.hintTime < 1500 ? result.hint : '');
      } catch {
        failed = true;
        if (job.canPublish()) setVideoHint('');
      } finally {
        deleteTemporaryPhoto(uri);
        job.finish(failed);
        if (currentJob === job) currentJob = undefined;
      }
    };
    sample(true);
    const timer = setInterval(() => {sample();}, 300);
    return () => {
      cancelled = true;
      currentJob?.revoke();
      expiry.clear();
      clearInterval(timer);
      view?.stopPreviewBFCamAsync().catch(() => undefined);
    };
  }, [appActive, cameraReady, cameraSession, isIOS, landscape, position, selectedLens, videoMode, zoomCapabilities.previewFrames, zoomLevel]);

  useEffect(()=>{
    if(!smartCompositionActive){setSmartReady(false);setFoodObjects([]);readyStreak.current=0;if (isIOS) setAutoCaptureEnabled(false);}
  },[isIOS, smartCompositionActive]);
  useEffect(() => {
    const armed = !!background && !scanning && !remote && autoCaptureEnabled && !manualCapturePose && smartCompositionActive && smartStep === 'tracking' &&
      silhouetteLocked && silhouetteVisible && appActive && !pendingPhotoPath && !libraryVisible && !onboardingVisible &&
      (!flashEnabled || zoomCapabilities.previewFrames);
    if (!armed) {
      if (autoCountdown.current) clearCountdown();
      return;
    }
    if (!backgroundAligned || !smartReady || countdown > 0) return;
    const tryCapture = () => {
      if (!readyRef.current || captureLock.current || countdownTimer.current || autoCapturePaused.current ||
          !trackingGuidance.isFresh() || !hasFreshCompositionMatch(readyStreak.current, lastAnalysisAt.current, Date.now())) return;
      captureRequest.current(true);
    };
    tryCapture();
    const timer = setInterval(tryCapture, 350);
    return () => clearInterval(timer);
  }, [background, scanning, remote, autoCaptureEnabled, manualCapturePose, smartCompositionActive, smartStep, backgroundAligned, smartReady, silhouetteLocked, silhouetteVisible, appActive, pendingPhotoPath,
    countdown, libraryVisible, onboardingVisible, flashEnabled, zoomCapabilities.previewFrames, clearCountdown, trackingGuidance]);

  useEffect(() => {
    clearCountdown();
    return () => {
      if (countdownTimer.current) clearInterval(countdownTimer.current);
      countdownTimer.current = null;
      autoCountdown.current = false;
    };
  }, [appActive, pendingPhotoPath, libraryVisible, onboardingVisible, position, selectedLens, cameraSession, clearCountdown]);

  const baseTemplate = useMemo(() => compositionForPose(
    fitBackground(orientComposition(compositionTemplates[templateIndex], compositionMirrored), smartCompositionActive ? guideReference : null), selectedPose, smartCompositionActive,
  ), [templateIndex, compositionMirrored, selectedPose, smartCompositionActive, guideReference]);



  const guideFrame = smallPersonFrame(baseTemplate);
  const fixedPose = smartCompositionActive && smartStep === 'tracking' && !smartGuideOnly && !autoSilhouetteSize
    ? smartPosePlacement(selectedPose, baseTemplate.silhouette, baseTemplate.subjectScale)
    : portraitPlacement(selectedPose, baseTemplate.silhouette);
  const template = {
    ...baseTemplate,

    silhouette: {
      ...baseTemplate.silhouette,

      id: pose,
      variant: pose,
      mirrored: poseMirrored,
      x: fixedPose?.x ?? (selectedPose.category === '人物' ? baseTemplate.silhouette.x : silhouetteAnchor.x),
      y: fixedPose?.y ?? (selectedPose.category === '人物' ? baseTemplate.silhouette.y : silhouetteAnchor.y),

      height: fixedPose?.height ?? autoSilhouetteSize?.height ?? selectedPose.height * (baseTemplate.subjectScale ?? 1),
      width: fixedPose?.width ?? autoSilhouetteSize?.width ?? selectedPose.width * (baseTemplate.subjectScale ?? 1),

      ...guideFrame,
      rotation: normalizeRotation(
        (baseTemplate.silhouette.rotation ?? 0) +
          silhouetteRotationOffset,
      ),
    },

    description: `${baseTemplate.description} ${selectedPose.hint}`,
  };

  /**
   * 拍照
   */
  const [remotePhoto, setRemotePhoto] = useRemotePhotoStatus();
  const shots = useShotSession(remoteCamera);
  const shotSaved = useRef(false);
  const capture = useCallback(async (fromRemote = false, inBurst = false, share = fromRemote) => {
    if (!readyRef.current || captureLock.current) {
      return;
    }

    if ((fromRemote || smartCompositionActive) && !requireAccess()) {
      if (fromRemote) setRemotePhoto('failed');
      return;
    }
    captureLock.current = true;
    const captureFilter = shutterFilter.current;
    if (fromRemote) setRemotePhoto('saving');
    photoAccess.current.usedSmartComposition = smartCompositionActive;
    setIsCapturing(true);
    Vibration.vibrate(12);
    shutterOpacity.stopAnimation();shutterOpacity.setValue(.6);
    Animated.timing(shutterOpacity,{toValue:0,duration:180,useNativeDriver:true}).start();
    if (!inBurst) {
      setSmartCompositionActive(false);
      setSmartHint('');
      setDetectedFaces([]); setTrackingScore(null);
      setSubjectGeometry(null);
      setRecommendations([]);
    }

    try {
      const photo = await cameraRef.current?.takePictureAsync({
        shutterSound: Platform.OS !== 'android',
        quality: 1,
      });

      if (!photo?.uri) {
        throw new Error('相機尚未準備完成，請稍後再試。');
      }

      if (fromRemote) {
        try {
          const {addedToAlbum, recorded} = await saveRemotePhoto(photo.uri, captureFilter, saveToBFCamAlbum, recordExport, deleteTemporaryPhoto, share ? shots.preview : undefined);
          if (inBurst) shotSaved.current = recorded;
          deleteTemporaryPhoto(photo.uri);
          setRemotePhoto(addedToAlbum ? 'saved' : 'library');
          if (!recorded) Alert.alert('照片已儲存，體驗紀錄未完成', '請重新讀取體驗紀錄後再輸出照片。');
          return;
        } catch {
          setRemotePhoto('failed');
          Alert.alert('無法儲存', '照片已保留在修圖頁，請確認相簿權限與可用空間後再儲存。');
        }
      }
      try {
        await openEditor(photo.uri, 'camera', captureFilter);
      } finally {
        deleteTemporaryPhoto(photo.uri);
      }
    } catch (error) {
      if (fromRemote) setRemotePhoto('failed');
      Alert.alert(
        '無法拍照',
        friendlyCameraError(error, '請稍後再試。'),
      );
    } finally {
      captureLock.current = false;
      setIsCapturing(false);
    }
  }, [openEditor, shutterOpacity, smartCompositionActive, recordExport, requireAccess, setRemotePhoto, shots.preview]);

  /**
   * 儲存編輯完成照片
   */
  const burst = useBurst({
    enabled: appActive && cameraReady && !scanning && !remote && !videoMode && !pendingPhotoPath &&
      !libraryVisible && !onboardingVisible && !premium.plansVisible && !countdown,
    delay: captureDelaySeconds,
    prepare: () => {
      setAutoCaptureEnabled(false);
      clearCountdown();
    },
    capture, saved: shotSaved, connected: shots.connected,
  });

  const requestCapture = useCallback((automatic = false, fromRemote = false) => {
    if (burst.active.current) return;
    if (countdownTimer.current) {
      if (!automatic) {
        if (autoCountdown.current) {
          autoCapturePaused.current = true;
          readyStreak.current = 0;
          setAutoCaptureEnabled(false);
          setSmartHint('自動拍攝已取消。');
        }
        clearCountdown();
      }
      return;
    }
    if (!readyRef.current || captureLock.current) return;
    const delay = automatic && isIOS ? 3 : captureDelaySeconds;
    if (!delay) {
      capture(fromRemote);
      return;
    }
    remoteCountdown.current = fromRemote;
    autoCountdown.current = automatic;
    let displayed: number = delay;
    const deadline = Date.now() + delay * 1000;
    setCountdown(displayed);
    Vibration.vibrate(18);
    countdownTimer.current = setInterval(() => {
      const now = Date.now();
      if (automatic && cancelBackgroundAt.current !== null && now >= cancelBackgroundAt.current) {
        readyStreak.current = 0;
        setSmartReady(false);
        clearCountdown();
        return;
      }
      if (automatic && (!autoCountdown.current || readyStreak.current < 2 ||
          now - lastAnalysisAt.current >= (zoomCapabilities.previewFrames ? 1000 : 3000))) {
        clearCountdown();
        return;
      }
      const remaining = Math.ceil((deadline - now) / 1000);
      if (remaining > 0) {
        if (displayed !== remaining) {
          displayed = remaining;
          setCountdown(remaining);
          Vibration.vibrate(18);
        }
        return;
      }
      // Never release the shutter while waiting for a transient shake to settle.
      if (automatic && cancelBackgroundAt.current !== null) return;
      const freshMatch = hasFreshCompositionMatch(readyStreak.current, lastAnalysisAt.current, now);
      if (automatic && isIOS && freshMatch && lastAnalysisAt.current < deadline && now - deadline < 3000) {
        setCountdown(0);
        return;
      }
      const decision = shutterAtDeadline({
        automatic,
        cameraReady: readyRef.current,
        cameraBusy: captureLock.current,
        freshCompositionMatch: freshMatch && (!automatic || trackingGuidance.isFresh()) &&
          (!automatic || !isIOS || lastAnalysisAt.current >= deadline),
        elapsedSinceDeadline: now - deadline,
      });
      if (decision === 'wait') return;
      clearCountdown();
      if (decision === 'capture') {
        if (automatic && isIOS) setAutoCaptureEnabled(false);
        capture(fromRemote);
      }
    }, 100);
  }, [burst.active, capture, captureDelaySeconds, clearCountdown, isIOS, trackingGuidance, zoomCapabilities.previewFrames, cancelBackgroundAt]);
  useEffect(()=>{captureRequest.current=requestCapture;},[requestCapture]);
  const exportEdit = useCallback(async (operation: 'save' | 'share', edit: number[], geometry: PhotoGeometry, retouch: RetouchSettings, options: ExportOptions) => {
    if (!pendingPhotoPath || exportLock.current) return;
    const {photoId} = photoAccess.current;
    if (!requireAccess(photoId)) return;
    exportLock.current = true; exportAbort.current = new AbortController(); setExportProgress(0);
    const setBusy = operation === 'save' ? setIsSavingEdit : setIsSharingEdit;
    setBusy(true); let output: string | null = null;
    let retryMessage: string | undefined;
    try {
      await markExportStarted(operation, pendingPhotoPath).catch(() => undefined);
      if (!await editorRuntime?.beginExport?.(operation === 'save' ? '正在儲存照片' : '正在準備分享')) throw new Error('無法啟動輸出保護，請更新 App 並在前景重試。');
      output = await saveEditedPhoto(pendingPhotoPath, edit, geometry, retouch, options, {onProgress: setExportProgress, signal: exportAbort.current.signal});
      if (exportAbort.current.signal.aborted) throw new Error('已取消輸出');
      if (operation === 'save') {
        const {addedToAlbum} = await saveToBFCamAlbum(output);
        const recorded = await recordExport(photoId).then(() => true, () => false);
        await clearEditorDraft().catch(() => undefined);
        removeEditorFile(pendingPhotoPath); removeEditorFile(preparedImage?.previewPath);
        setPendingPhotoPath(null); setPreparedImage(null); setRestoredDraft(null);
        if (!addedToAlbum) {
          const albumMessage = '可在「照片」的最近項目找到這張照片。';
          Alert.alert('照片已儲存，無法加入 BFCam 相簿', recorded
            ? albumMessage : `${albumMessage} 請重新讀取體驗紀錄後再輸出照片。`);
        } else if (recorded) {
          Alert.alert('已儲存', sourceKind === 'library'
            ? '照片已另存至 BFCam 相簿，原始相簿照片保持不變。'
            : '已儲存至 BFCam 相簿');
        } else {
          Alert.alert('照片已儲存，體驗紀錄未完成', '請重新讀取體驗紀錄後再輸出照片。');
        }
      } else {
        if (!await Sharing.isAvailableAsync()) throw new Error('這台裝置目前無法開啟分享功能。');
        if (Platform.OS === 'ios') {
          if (!editorRuntime?.sharePhoto) throw new Error('請重新建置 iOS App 以使用分享。');
          const completed = await editorRuntime.sharePhoto(toFileUri(output));
          if (completed) await recordExport(photoId).catch(() => Alert.alert('分享已完成，體驗紀錄未完成', '請重新讀取體驗紀錄。'));
        } else {
          await Sharing.shareAsync(toFileUri(output), {mimeType: 'image/jpeg', dialogTitle: '分享 BFCam 照片'});
          // Android's chooser reports handoff, not delivery to the other app.
          await recordExport(photoId).catch(() => Alert.alert('分享已開啟，體驗紀錄未完成', '請重新讀取體驗紀錄。'));
        }
      }
    } catch (error) {
      if (!exportAbort.current?.signal.aborted) {
        retryMessage = friendlyCameraError(error, '編輯內容已保留，請再試一次。');
      }
    } finally {
      removeEditorFile(output); await editorRuntime?.endExport?.().catch(() => false); await clearExportRecovery().catch(() => undefined);
      exportAbort.current = null; exportLock.current = false; setBusy(false);
    }
    if (retryMessage) {
      Alert.alert(operation === 'save' ? '無法儲存' : '無法分享', retryMessage, [
        {text: '稍後再試', style: 'cancel'},
        {text: '立即重試', onPress: () => {exportEdit(operation, edit, geometry, retouch, options);}},
      ]);
    }
  }, [pendingPhotoPath, preparedImage, requireAccess, recordExport, sourceKind]);
  const saveEdit = useCallback((edit: number[], geometry: PhotoGeometry, retouch: RetouchSettings, options: ExportOptions) => exportEdit('save', edit, geometry, retouch, options), [exportEdit]);
  const shareEdit = useCallback((edit: number[], geometry: PhotoGeometry, retouch: RetouchSettings, options: ExportOptions) => exportEdit('share', edit, geometry, retouch, options), [exportEdit]);

  /**
   * 智慧構圖偵測
   */
  const detectComposition = useCallback(() => {
    if(!readyRef.current||captureLock.current)return;
    if (!requireAccess()) return;
    if (landscapePhoto) setLandscapeToolsVisible(true);
    setFoodComposition(null);
    setSmartGuideOnly(false);
    setSmartStep('scene');
    setSmartPersonCount(0);
    setDetectedFaces([]); setTrackingScore(null);setSubjectGeometry(null);setFoodObjects([]);setRecommendations([]);setSmartReady(false);readyStreak.current=0;
    setAnalysisRevision(value=>value+1);
    setSilhouetteLocked(true);setSmartHint('正在讀取場景…');
    setSelectedSmartPose(null);
    usage.record('smart');
    setSmartCompositionActive(true);setIsDetecting(true);
  }, [landscapePhoto, requireAccess]);

  const clearSmartComposition = useCallback(() => {
    setSelectedSmartPose(null);
    setSmartGuideOnly(false);
    setSmartStep('scene');
    setSmartPersonCount(0);
    setSmartCompositionActive(false);setSmartReady(false);setSmartHint('');setDetectedFaces([]); setTrackingScore(null);setSubjectGeometry(null);setFoodObjects([]);setRecommendations([]);setIsDetecting(false);
  }, []);
  const restartSmartTracking = useCallback(() => {
    readyStreak.current = 0;
    autoCapturePaused.current = false;
    if (autoCountdown.current) clearCountdown();
    setSmartReady(false);
    setAnalysisRevision(revision => revision + 1);
  }, [clearCountdown]);

  const toggleOutlineLock = () => {
    if (smartCompositionActive) restartSmartTracking();
    if (landscapePhoto) setLandscapeToolsVisible(false);
    setSilhouetteLocked(value => !value);
  };

  const changeAutoCapture = (enabled: boolean) => {
    if (enabled && manualCapturePose) return;
    if (!enabled && autoCountdown.current) clearCountdown();
    if (enabled === autoCaptureEnabled) return;
    if (isIOS) {
      restartSmartTracking();
      if (enabled && !silhouetteLocked) setSilhouetteLocked(true);
    }
    setAutoCaptureEnabled(enabled);
  };

  const toggleAutoCapture = () => changeAutoCapture(!autoCaptureEnabled);

  const selectPose = useCallback((value: SilhouetteDefinition['variant']) => {
    setSelectedSmartPose(null);
    const selected = poseCatalog.find(item => item.id === value);
    if (!selected) return;
    if (smartCompositionActive) {
      setSilhouetteLocked(true);
      setSmartGuideOnly(false);
      restartSmartTracking();
      setDetectedFaces([]); setTrackingScore(null);
      setSubjectGeometry(null);
      setSmartStep('tracking');
      setSilhouetteLocked(true);
    }
    setPose(value);
    setFoodComposition(null);
    setSilhouetteVisible(true);
    const {x, y} = baseTemplate.silhouette;
    setSilhouetteAnchor(smartCompositionActive ? {x, y} : compositionPlacementForPose(selected, {x, y}));
    setAutoSilhouetteSize(null);
    setSilhouetteRotationOffset(0);
    setSilhouetteResetKey(key => key + 1);
    setPoseSelectionRevision(revision => revision + 1);
    setActiveScenarioId(null);
  }, [restartSmartTracking, smartCompositionActive, baseTemplate]);

  const applyScenario = useCallback(
    (scenario: ScenarioPreset) => {
      setFoodComposition(null);
      const resolved =
        resolveScenario(scenario);

      setTemplateIndex(
        resolved.templateIndex,
      );
      setCompositionMirrored(false);
      const scenarioTemplate = compositionTemplates[resolved.templateIndex];
      setSilhouetteAnchor({x: scenarioTemplate.silhouette.x, y: scenarioTemplate.silhouette.y});
      setAutoSilhouetteSize(null);

      setPose(resolved.pose);

      setSilhouetteRotationOffset(0);

      setFilterIndex(
        resolved.filterIndex,
      );

      setFilterStrength(
        scenario.filterStrength,
      );

      setFollowZoom(
        scenario.followZoom,
      );

      setActiveScenarioId(
        scenario.id,
      );

      setGuideVisible(true);
      setSilhouetteVisible(true);

      // 手動選情境 = 離開智慧構圖
      setSmartCompositionActive(false);
      setSmartHint('');

      setDetectedFaces([]); setTrackingScore(null);
      setSubjectGeometry(null);
      setRecommendations([]);

      setSilhouetteResetKey(
        value => value + 1,
      );
    },
    [],
  );

  /**
   * 手動選擇構圖
   */
  const selectTemplate = useCallback(
    (index: number) => {
      const nextIndex = Math.max(
        0,
        Math.min(
          compositionTemplates.length - 1,
          index,
        ),
      );

      setTemplateIndex(nextIndex);
      setCompositionMirrored(false);
      setFoodComposition(null);
      setGuideVisible(true);
      const selectedTemplate = compositionTemplates[nextIndex];
      setSilhouetteAnchor({x: selectedTemplate.silhouette.x, y: selectedTemplate.silhouette.y});
      setActiveScenarioId(null);
      setSilhouetteRotationOffset(0);
      setSilhouetteResetKey(key => key + 1);
      if (smartCompositionActive) {
        keepTemplate();
        setPoseSelectionRevision(value => value + 1);
        setRecommendations([]);
        setAutoSilhouetteSize(null);
        restartSmartTracking();
        return;
      }
      setAutoSilhouetteSize(null);
      clearSmartComposition();
    },
    [smartCompositionActive, keepTemplate, restartSmartTracking, clearSmartComposition],
  );

  const checkCoachingPose = useCallback(async () => {
    if (videoMode || !appActive || pendingPhotoPath || libraryVisible || onboardingVisible || countdown > 0 ||
        smartCompositionActive || !readyRef.current || captureLock.current) return undefined;
    const job = compositionAnalysisGate.start(sceneAnalysisTimeout, () => {}, true, false);
    if (!job) return undefined;
    let uri: string | undefined;
    try {
      if (zoomCapabilities.previewFrames) {
        uri = await cameraRef.current?.previewBFCamAsync() ?? undefined;
      } else if (!flashEnabled) {
        captureLock.current = true;
        try {
          uri = (await cameraRef.current?.takePictureAsync({quality: .35, skipProcessing: false, shutterSound: false}))?.uri;
        } finally {
          captureLock.current = false;
        }
      }
      if (!uri || !job.canPublish()) return undefined;
      const detectedPose = await detectPose(uri);
      return job.canPublish() ? detectedPose : undefined;
    } finally {
      deleteTemporaryPhoto(uri);
      job.finish();
    }
  }, [videoMode, appActive, pendingPhotoPath, libraryVisible, onboardingVisible, countdown, smartCompositionActive, zoomCapabilities.previewFrames, flashEnabled]);
  const stopCoachingPose = useCallback(() => {
    cameraRef.current?.stopPreviewBFCamAsync().catch(() => undefined);
  }, []);

  const sampleFilterPreview = useCallback(async () => {
    const camera = cameraRef.current;
    if (!camera || !cameraReady || !appActive || videoMode || !zoomCapabilities.previewFrames ||
        !readyRef.current || captureLock.current || countdownTimer.current) return null;

    captureLock.current = true;
    let uri: string | null = null;
    try {
      uri = await camera.previewBFCamAsync();
      if (!uri) {
        await new Promise<void>(resolve => setTimeout(resolve, 250));
        if (cameraRef.current === camera && readyRef.current) uri = await camera.previewBFCamAsync();
      }
      if (!uri) return null;
      const data = await Skia.Data.fromURI(toFileUri(uri));
      try { return Skia.Image.MakeImageFromEncoded(data); }
      finally { data.dispose(); }
    } finally {
      deleteTemporaryPhoto(uri);
      if (!smartCompositionActive) camera.stopPreviewBFCamAsync().catch(() => undefined);
      captureLock.current = false;
    }
  }, [appActive, cameraReady, smartCompositionActive, videoMode, zoomCapabilities.previewFrames]);

  const remoteFocusRef = useRef<((x: number, y: number) => void) | null>(null);

  const sampleRemotePreview = useCallback(async () => {
    const recording = video.state === 'recording';
    if (!readyRef.current || (!recording && captureLock.current) || countdownTimer.current) return null;
    const camera = cameraRef.current;
    if (!camera) return null;
    if (!recording) captureLock.current = true;
    let uri: string | null = null;
    try {
      uri = await camera.remotePreviewBFCamAsync();
      return uri ? await new File(toFileUri(uri)).base64() : null;
    } finally {
      deleteTemporaryPhoto(uri);
      if (!recording) captureLock.current = false;
    }
  }, [video.state]);

  const stopRemotePreview = useCallback(() => {
    if (remoteCountdown.current) clearCountdown();
    if (!smartCompositionActive) stopCoachingPose();
  }, [clearCountdown, smartCompositionActive, stopCoachingPose]);

  const captureRemotely = useCallback(async () => {
    requestCapture(false, true);
  }, [requestCapture]);

  /**
   * 編輯頁
   */
  useEffect(() => {
    setMeterPoint(undefined);
  }, [lightingEnabled, position, landscapePhoto, appActive, videoMode, cameraSession, selectedLens]);

  const meterDistance = (pose !== 'full-body' || poseSelectionRevision > 0) &&
    silhouetteVisible && (!smartCompositionActive || !smartGuideOnly) && selectedPose.category === '人物' && !foodComposition &&
    !scanning && !remote && !videoMode && !pendingPhotoPath && appActive && !isDetecting;
  const distance = usePoseDistance(meterDistance && cameraReady, selectedPose, zoomLevel, outlinePlacementReader);
  const editor = pendingPhotoPath ? (
    <>
    <EditorScreen
      trialPanel={<Pressable accessibilityRole="button" accessibilityLabel="Pro 體驗與方案"
        onPress={() => premium.setPlansVisible(true)} style={styles.headerIcon}>
        <Text style={styles.proLabel}>Pro</Text>
        {showTrialRemaining && <Text style={styles.proRemaining}>{premium.remaining}/{TRIAL_LIMIT}</Text>}
      </Pressable>}
      photoId={photoAccess.current.photoId}
      usedSmartComposition={photoAccess.current.usedSmartComposition}
      requirePremiumAccess={requireAccess}
      path={pendingPhotoPath}
      previewPath={preparedImage?.previewPath}
      sourceWidth={preparedImage?.width}
      sourceHeight={preparedImage?.height}
      initialDraft={restoredDraft}
      exportProgress={exportProgress}
      onCancelExport={() => exportAbort.current?.abort()}
      importedPhoto={sourceKind === 'library'}
      saveLabel={sourceKind === 'camera' ? '儲存' : '另存副本'}
      saving={isSavingEdit}
      sharing={isSharingEdit}
      initialFilterIndex={sourceKind === 'library' ? 0 : capturedFilter?.index ?? filterIndex}
      initialFilterStrength={capturedFilter?.strength ?? filterStrength}
      onCancel={() => {
        if (exportLock.current) return;
        clearEditorDraft(); removeEditorFile(pendingPhotoPath); removeEditorFile(preparedImage?.previewPath);
        setPendingPhotoPath(null); setPreparedImage(null); setRestoredDraft(null);
      }}
      onSave={saveEdit}
      onShare={shareEdit}
    />
    {premiumPanel}
    </>
  ) : null;

  /**
   * 權限畫面
   */
  if (!permission) {
    return editor ?? (
      <View style={styles.message}>
        <ActivityIndicator color="#fff" />
        <Text style={styles.body}>
          正在確認相機權限…
        </Text>
      </View>
    );
  }

  if (!permission.granted) {
    return editor ?? (
      <>
        <CameraPermission
          canRequest={permission.canAskAgain}
          busy={requestingPermission}
          onRequest={askCameraPermission}
          onImport={() => setLibraryVisible(true)}
        />
        <LibraryPicker visible={libraryVisible} onClose={() => setLibraryVisible(false)}
          onPick={(uri, assetId) => openEditor(uri, 'library', undefined, assetId)} />
      </>
    );
  }

  function changeCaptureMode(recordVideo: boolean, startImmediately = false) {
    if (recordVideo && video.state === 'saveFailed') {
      Alert.alert('影片尚未儲存', '請先處理上一段影片。');
      return;
    }
    if (captureLock.current || countdownTimer.current || microphoneRequest.current) return;
    recordFromShutter.current = recordVideo && startImmediately;
    markStopped();
    setCameraError('');
    setFlashEnabled(false);
    setSmartCompositionActive(false);
    setSmartHint('');
    setRecommendations([]);
    setDetectedFaces([]); setTrackingScore(null);
    setSubjectGeometry(null);
    setFoodObjects([]);
    setVideoMode(recordVideo);
  }

  function chooseRecordingResolution() {
    if (captureLock.current || microphoneRequest.current) return;
    const choices: RecordingResolution[] = ['1080p', '720p'];
    Alert.alert('錄影解析度', undefined, [
      ...choices.map(resolution => ({
        text: resolution === recordingResolution ? `✓ ${resolution}` : resolution,
        onPress: () => {
          if (captureLock.current || resolution === recordingResolution) return;
          markStopped();
          setRecordingResolution(resolution);
        },
      })),
      {text: '取消', style: 'cancel'},
    ]);
  }

  const captureHeaderTop = insets.top + 6;
  const headerBottom = captureHeaderTop + captureHeaderHeight + 8;
  const photoHintTop = isIOS ? headerBottom + 6 : insets.top + 70;
  const videoDockBottom = Math.max(videoDockHeight, insets.bottom);
  const modeLocked = changingMicrophone || isCapturing || countdown > 0 || ['starting', 'recording', 'stopping', 'saving'].includes(video.state);
  const videoAspect = landscape ? 16 / 9 : 9 / 16;
  const videoWidth = Math.max(1, Math.min(
    window.width - insets.left - insets.right,
    (window.height - headerBottom - videoDockBottom) * videoAspect,
  ));
  const showRecommendationPanel = smartCompositionActive && smartStep !== 'tracking';
  const filmBottom = (landscapePhoto ? Math.max(insets.bottom, 12) : photoDockHeight) + bottomAboveZoom;
  const films = suggestingPose ? poseStocks(pose, sceneFilms, distance.dim) : sceneFilms;
  const filmNames = films.map(film => film.name);
  const roomForFilms = window.height - filmBottom - (landscapePhoto ? insets.top + 8 : photoHintTop)
    >= scoreHeight + 64 + filmRowSpace;
  const showFilms = !needsConfirmation && filmsAvailable && roomForFilms && cameraReady && !isCapturing && !isDetecting &&
    !(landscapePhoto && landscapeToolsVisible) && countdown === 0 && (silhouetteLocked || !silhouetteVisible);
  const canMeter = !videoMode && !scanning && !remote && appActive && cameraReady && !cameraError && !pendingPhotoPath;
  const meterFace = faceFill.enabled && canMeter;
  const lampSupported = position === 'back' && isIOS && !!zoomCapabilities.hasTorch;
  const meterLamp = lampSupported && lamp.enabled && canMeter && !flashEnabled;
  const lampActive = meterLamp && lampRequested > 0;
  const applyLamp = (level: number) => {
    if (!level) {disableLamp(); return;}
    if (!lampSupported) return;
    setFlashEnabled(false);
    setLamp(previous => changeFill(previous, level));
  };
  const toggleFlash = () => {
    disableLamp();
    setFlashEnabled(!flashEnabled && !lampActive);
  };
  const lightingBlocked = needsConfirmation || scanning || !cameraReady || cameraError || isCapturing || isDetecting || videoMode || remote ||
    !appActive || pendingPhotoPath || video.state === 'saveFailed' || (landscapePhoto && landscapeToolsVisible) ||
    showRecommendationPanel || countdown > 0 || videoSavedNotice || (!silhouetteLocked && silhouetteVisible);
  const lightSlot = !lightingBlocked && lightingSlot(
    window.height - (landscapePhoto ? 0 : Math.max(photoDockHeight, insets.bottom)),
    landscapePhoto ? insets.top + 8 : photoHintTop,
    smartCompositionActive && smartStep === 'tracking' && !smartGuideOnly ? scoreHeight : 0,
    (landscapePhoto ? Math.max(insets.bottom, 12) : 0) + (showFilms ? filmRowSpace : 0),
  );
  const viewfinderChromeVisible = !landscapePhoto || landscapeToolsVisible;
  const dimLandscapePreview = landscapePhoto && landscapeToolsVisible && smartStep !== 'composition' &&
    (showRecommendationPanel || silhouetteLocked || !silhouetteVisible);
  const landscapeAutoCaptureVisible = landscapePhoto && smartCompositionActive &&
    (smartStep === 'pose' || (smartStep === 'tracking' && !smartGuideOnly));
  const outlineControlVisible = isIOS && !videoMode;
  const showTopAutoCapture = landscapePhoto ? landscapeAutoCaptureVisible : isIOS && !videoMode;
  const outlineControlDisabled = modeLocked || showRecommendationPanel;
  const mirrorPose = foodComposition ? undefined : () => {
    setPoseMirrored(value => !value);
    if (smartCompositionActive) restartSmartTracking();
  };
  const resetOutline = () => {
    setPoseMirrored(false);
    if (smartCompositionActive && silhouetteLocked) restartSmartTracking();
    setSilhouetteRotationOffset(0);
    setSilhouetteResetKey(value => value + 1);
  };
  const rotateOutline = (degrees: number) => {
    if (smartCompositionActive && silhouetteLocked) restartSmartTracking();
    setSilhouetteRotationOffset(value => normalizeRotation(value + degrees));
  };
  const toggleFollowZoom = () => setFollowZoom(value => !value);
  const outlineActions = [
    {label: '左轉 15°', compactLabel: '左轉', Icon: RotateCcw, run: () => rotateOutline(-15)},
    {label: '右轉 15°', compactLabel: '右轉', Icon: RotateCw, run: () => rotateOutline(15)},
    {label: '左右反轉', Icon: FlipHorizontal2, run: mirrorPose, selected: poseMirrored},
    {label: '跟隨縮放', Icon: Focus, run: toggleFollowZoom, selected: followZoom, state: followZoom ? '開' : '關'},
    {label: '重設輪廓', compactLabel: '重設', Icon: Undo2, run: resetOutline},
  ].map(({label, compactLabel, Icon, run, selected, state}) => run && (
    <Pressable key={label} accessibilityRole={state ? 'switch' : 'button'} accessibilityLabel={label}
      accessibilityState={state ? {checked: selected, disabled: modeLocked} : {selected, disabled: modeLocked}}
      disabled={modeLocked} onPress={() => {
        run();
        if (!state && selected === undefined) showOutlineFeedback(label);
      }}
      style={({pressed}) => [styles.outlineAction, landscapePhoto && styles.landscapeOutlineAction,
        (selected || outlineFeedback === label) && styles.outlineActionSelected, pressed && styles.outlineActionPressed,
        modeLocked && styles.outlineControlDisabled]}>
      <Icon size={landscapePhoto ? 15 : 17} color={selected ? '#E8CC94' : '#E5E7EA'} strokeWidth={1.8} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}
        style={[styles.outlineName, !landscapePhoto && styles.portraitOutlineName,
          (selected || outlineFeedback === label) && styles.activeOutlineName]}>
        {landscapePhoto && compactLabel ? compactLabel : label}
      </Text>
    </Pressable>
  ));
  const openOutlineAdjustment = () => {
    if (!reduceOutlineMotion.current) {
      LayoutAnimation.configureNext({
        duration: 180,
        create: {type: 'easeInEaseOut', property: 'opacity'},
        update: {type: 'easeInEaseOut'},
        delete: {type: 'easeInEaseOut', property: 'opacity'},
      });
    }
    if (silhouetteLocked) {
      setSilhouetteVisible(true);
      setFoodComposition(null);
    }
    toggleOutlineLock();
  };
  const landscapePanelFrame = {
    top: insets.top + (landscapeAutoCaptureVisible || outlineControlVisible ? 60 : 8),
    bottom: Math.max(insets.bottom, 12) + 56,
    left: Math.max(insets.left, 12) + (landscapeShutterEdge === 'left' ? 70 : 76) + 8,
    right: Math.max(insets.right, 12) + (landscapeShutterEdge === 'right' ? 70 : 76) + 8,
  };
  const flashControl = isIOS && !videoMode && <Pressable accessibilityRole="switch"
    accessibilityLabel="閃光燈" accessibilityState={{checked: remote ? !!remote.camera?.flash : flashEnabled || lampActive}}
    disabled={remote ? !remote.ready || !remote.camera?.canUseFlash : modeLocked || !cameraReady || (position !== 'front' && !zoomCapabilities.hasFlash)}
    onPress={() => {if (remote) remote.send('flash'); else if (readyRef.current) toggleFlash();}}
    style={({pressed}) => [styles.headerIcon, (flashEnabled || lampActive) && styles.outlineActionSelected,
      pressed && styles.outlineActionPressed, (!remote && !cameraReady) && {opacity: .45}]}>
    {(remote ? remote.camera?.flash : flashEnabled || lampActive) ? <Zap size={18} color="#E8CC94" /> : <ZapOff size={21} color="#F7F8F9" />}
    <CameraControlLabel text="閃光燈" visible={remote ? !!remote.camera?.flash : flashEnabled || lampActive} width={42} stacked />
  </Pressable>;
  const portraitPhoto = isIOS && !landscapePhoto && !videoMode;
  const previewTemplate = smartCompositionActive && scoringRecommendation
    ? fitBackground(orientComposition(compositionTemplates[scoringTemplateIndex], scoringMirrored), guideReference)
    : template;
  const photoGuidesVisible = smartCompositionActive && smartStep === 'composition'
    ? Boolean(scoringRecommendation) : guideVisible && (!smartCompositionActive || smartStep !== 'scene');
  const remoteOutlineLocked = remote ? !remote.adjusting : silhouetteLocked;
  const portraitAdjustingOutline = portraitPhoto && (remote ? remote.adjusting : !silhouetteLocked && silhouetteVisible);
  const remoteOutlineDisabled = remote ? !remote.ready || remote.busy : outlineControlDisabled;
  const showAutoShutter = remote ? typeof remote.camera?.autoShutter === 'boolean' : showTopAutoCapture;
  const autoShutterOn = remote ? remote.camera?.autoShutter === true : autoCaptureEnabled && !manualCapturePose;
  const autoShutterDisabled = remote ? !remote.autoShutterReady : modeLocked || manualCapturePose;
  const compactHeader = portraitPhoto && window.width - insets.left - insets.right < 390;
  const photoCaptureActions = (landscapeRemote?: React.ReactNode) => (
    (landscapeRemote || remote || showTopAutoCapture || outlineControlVisible) && <View pointerEvents="box-none"
        style={landscapePhoto
          ? [styles.landscapeAutoCapturePosition, {top: insets.top + 8, left: insets.left, right: insets.right}]
          : styles.portraitCaptureActions}>
        {showAutoShutter && <Pressable accessibilityRole="switch" accessibilityLabel="自動快門"
          accessibilityState={{checked: autoShutterOn, disabled: autoShutterDisabled}}
          disabled={autoShutterDisabled} onPress={remote ? () => remote.send(autoShutterOn ? 'auto-shutter-off' : 'auto-shutter-on') : toggleAutoCapture}
          style={({pressed}) => [styles.landscapeAutoCapture, !landscapePhoto && styles.portraitCaptureAction, compactHeader && styles.stackedCaptureAction,
            autoShutterOn && styles.outlineActionSelected, pressed && styles.outlineActionPressed, autoShutterDisabled && {opacity: .5}]}>
          <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1} style={[styles.proLabel, styles.actionName, !autoShutterOn && styles.inactiveAutoCaptureLabel]}>自動快門</Text>
          <View pointerEvents="none" style={[styles.landscapeAutoCaptureTrack,
            autoShutterOn && styles.landscapeAutoCaptureTrackOn]}>
            <View style={styles.landscapeAutoCaptureThumb} />
          </View>
        </Pressable>}
        {(remote || outlineControlVisible) && <View pointerEvents="box-none" style={portraitPhoto && styles.outlineSlot}>
          <Pressable accessibilityRole="button"
            accessibilityLabel={remoteOutlineLocked ? '調整輪廓' : '完成調整'}
            accessibilityState={{expanded: !remoteOutlineLocked, disabled: remoteOutlineDisabled}}
            disabled={remoteOutlineDisabled} onPress={remote?.toggleAdjustment ?? openOutlineAdjustment}
            style={({pressed}) => [styles.landscapeAutoCapture, !landscapePhoto && styles.portraitCaptureAction, compactHeader && styles.stackedCaptureAction,
              !remoteOutlineLocked && styles.outlineDone, pressed && styles.outlineActionPressed,
              remoteOutlineDisabled && styles.outlineControlDisabled]}>
            {remoteOutlineLocked ? <Focus size={18} color="#E5E7EA" />
              : <Check size={16} color="#17130E" strokeWidth={2.5} />}
            <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}
              style={[styles.proLabel, styles.actionName, remoteOutlineLocked ? styles.inactiveOutlineLabel : styles.outlineDoneLabel]}>
              {remoteOutlineLocked ? '調整輪廓' : '完成調整'}
            </Text>
          </Pressable>
        </View>}
        {landscapeRemote}
      </View>
  );
  const toggleUltraWide = position === 'back' && zoomCapabilities.ultraWideLens ? () => {
          if (captureLock.current) return;
          if (isIOS && ultraWideActive) {
            if (smartCompositionActive) restartSmartTracking();
            setZoom(1);
            return;
          }
          markStopped();
          setFlashEnabled(false);
          if (isIOS && smartCompositionActive) restartSmartTracking();
          else clearSmartComposition();
          setZoom(1);
          setSelectedLens(selectedLens === zoomCapabilities.ultraWideLens ? zoomCapabilities.mainLens : zoomCapabilities.ultraWideLens);
        } : undefined;
  const toggleRemoteTelephoto = position === 'back' && zoomCapabilities.telephotoLens ? () => {
    if (captureLock.current || !readyRef.current) return;
    markStopped();
    setFlashEnabled(false);
    if (smartCompositionActive) restartSmartTracking();
    setZoom(1);
    setSelectedLens(telephotoActive ? zoomCapabilities.mainLens : zoomCapabilities.telephotoLens);
  } : undefined;
  const changePhotoZoom = (value: number) => {
          if (isIOS && (ultraWideActive || (telephotoActive && value < minimumZoom)) && zoomCapabilities.mainLens) {
            if (captureLock.current) return;
            requestedMainZoom.current = value * zoomDisplayFactor;
            markStopped();
            setFlashEnabled(false);
            if (smartCompositionActive) restartSmartTracking();
            setSelectedLens(zoomCapabilities.mainLens);
            return;
          }
          if (isIOS && smartCompositionActive) restartSmartTracking();
          setZoom(value);
        };
  const changeShotRange = (range: ShotRange) => {
    if (remote || captureLock.current || !cameraReady || !readyRef.current) return;
    setShotRange(range);
    const action = rangeZoomAction(range, zoomOptions, zoomDisplayFactor, !!toggleUltraWide, ultraWideActive);
    if (action?.kind === 'openWide') toggleUltraWide?.();
    if (action?.kind === 'resetWide') setZoom(initialZoom);
    if (action?.kind === 'zoom') changePhotoZoom(action.value);
  };
  const flipPhotoCamera = () => {
          if (captureLock.current) {
            return;
          }

          markStopped();

          /**
           * 翻轉鏡頭後清除智慧偵測。
           */
          setSmartCompositionActive(false);
          setSmartHint('');
          setDetectedFaces([]); setTrackingScore(null);
          setSubjectGeometry(null);
          setRecommendations([]);

          setZoom(1);
          setSelectedLens(undefined);
          setPosition(value =>
            value === 'back'
              ? 'front'
              : 'back',
          );

          setFlashEnabled(false);
        };
  const applySmartRecommendation = (recommendation: CompositionRecommendation, localStep = false) => {
          keepTemplate();
          const choice = fitBackground(orientComposition(compositionTemplates[recommendation.templateIndex], recommendation.mirrorComposition), guideReference);
          if (!choice) return;
          setSelectedSmartPose(null);
          setTemplateIndex(recommendation.templateIndex);
          setCompositionMirrored(Boolean(recommendation.mirrorComposition));
          setSilhouetteAnchor({x: choice.silhouette.x, y: choice.silhouette.y});
          setGuideVisible(true);
          setSilhouetteLocked(true);
          const guidesOnly = recommendation.showSilhouette === false;
          if (localStep) return;
          setSmartGuideOnly(guidesOnly);
          if (guidesOnly) setAutoCaptureEnabled(false);
          if (guidesOnly) {
            const hasSuggestedPoses = isIOS && ((smartPoseRecommendationsEnabled && zoomCapabilities.previewFrames) ||
              suggestedCompositionPoses(choice.id, Math.max(1, smartPersonCount)).length > 0);
            setSmartStep(hasSuggestedPoses ? 'pose' : 'tracking');
            if (landscapePhoto && !hasSuggestedPoses) setLandscapeToolsVisible(false);
          } else if (recommendation.pose.startsWith('person-with-')) {
            if (landscapePhoto) setLandscapeToolsVisible(false);
            setPose(recommendation.pose);
            setAutoSilhouetteSize(recommendation.silhouette ?? null);
            setSmartStep('tracking');
          } else {
            setSmartStep('pose');
          }
  };
  const backToSmartComposition = () => {
          setSmartReady(false);
          setDetectedFaces([]); setTrackingScore(null);
          setSubjectGeometry(null);
          setSmartHint('');
          setSmartStep('composition');
  };
  const remoteRecommendationRevision = recommendationRevision(recommendations);
  const readRemoteOutline = (): RemoteOutline | null => {
    if (!(silhouetteVisible && (!foodComposition || smartCompositionActive) && (!silhouetteLocked || !(smartCompositionActive && smartGuideOnly)) && (!(smartCompositionActive || isDetecting) || (smartCompositionActive && (smartStep === 'tracking' || !silhouetteLocked))))) return null;
    const placement = outlinePlacementReader.current?.();
    if (!placement || placement.viewport.width <= 0 || placement.viewport.height <= 0) return null;
    const {viewport, centerX, centerY, width, height, scale, rotation, mirrored} = placement;
    return {
      variant: template.silhouette.variant,
      x: centerX / viewport.width, y: centerY / viewport.height,
      width: width * scale / viewport.width, height: height * scale / viewport.height,
      rotation, mirrored: !!mirrored, opacity: overlayOpacity, scale: placement.gestureScale ?? 1,
    };
  };
  const renderCaptureHeader = (remoteAction: React.ReactNode) => (
      <View pointerEvents="box-none"
        onLayout={landscapePhoto ? undefined : event => setCaptureHeaderHeight(event.nativeEvent.layout.height)}
        style={[styles.captureHeader, landscapePhoto
          ? styles.landscapeCaptureHeader : [styles.portraitHeaderGap, {top: captureHeaderTop, left: insets.left + (portraitPhoto ? 8 : 14), right: insets.right + (portraitPhoto ? 8 : 14)}]]}>
        <View style={[styles.headerSide, portraitPhoto && styles.portraitAction]}>
          {isIOS && !remote && <Pressable
            accessibilityRole="button"
            accessibilityLabel={showTrialRemaining ? `Pro 體驗與方案，免費體驗共 ${TRIAL_LIMIT} 張，剩餘 ${premium.remaining} 張` : 'Pro 體驗與方案'}
            disabled={modeLocked}
            onPress={() => premium.setPlansVisible(true)}
            style={({pressed}) => [styles.headerIcon, showTrialRemaining && !portraitPhoto && styles.proWithRemaining, pressed && styles.proPressed, modeLocked && styles.proDisabled]}>
            <Text style={styles.proLabel}>Pro</Text>
            {showTrialRemaining && <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1} style={styles.proRemaining}>{premium.remaining}/{TRIAL_LIMIT}</Text>}
          </Pressable>}
          {!isIOS && !videoMode && <Pressable style={styles.headerIcon} accessibilityRole="button" accessibilityLabel="從相簿匯入照片"
            disabled={isCapturing} onPress={() => setLibraryVisible(true)}>
            <Images size={21} strokeWidth={1.7} color="#F7F8F9" />
          </Pressable>}
        </View>
        {portraitPhoto && photoCaptureActions()}
        {remoteAction}
        {isIOS && videoMode && video.state === 'idle' && !recordFromShutter.current && !modeLocked &&
          <Pressable accessibilityRole="button" accessibilityLabel="返回拍照"
            onPress={() => changeCaptureMode(false)} style={styles.headerIcon}>
            <Camera size={21} color="#E8CC94" />
          </Pressable>}
        <View style={[styles.headerSide, styles.headerEnd, portraitPhoto && styles.portraitAction]}>
          {!landscapePhoto && flashControl}
          {videoMode && <Pressable accessibilityRole="button" accessibilityLabel={`錄影解析度 ${recordingResolution}`}
            disabled={modeLocked} onPress={chooseRecordingResolution} style={styles.resolutionButton}>
            <Text style={styles.resolutionLabel}>{recordingResolution}</Text>
            <ChevronDown size={13} color="#D7B978" />
          </Pressable>}
        </View>
      </View>
  );
  const remoteCapturePaused = !appActive || Boolean(editor || libraryVisible || onboardingVisible || premium.plansVisible);
  const poseCue = !remoteCapturePaused && (!smartCompositionActive || showEdgeGuide)
    ? distance.value : undefined;
  const guideAlignment = (showEdgeGuide ? displayAlignment : null) ??
    poseDistanceAlignment(poseCue, smartCompositionActive);
  const samplePausedPreview = async () => null;
  const renderCamera = (remoteAction: React.ReactNode) => editor ?? (
    <PoseZoomProvider onRange={smartCompositionActive && !remote ? changeShotRange : undefined} range={smartCompositionActive && !remote ? shotRange : 'auto'} templateId={remote ? remote.camera?.template : baseTemplate.id}
      options={remoteOverrides?.zoomOptions ?? zoomOptions}
      factor={remoteOverrides?.zoomDisplayFactor ?? zoomDisplayFactor} remote={!!remoteOverrides}
      ultraWide={!!(remoteOverrides ? remoteOverrides.onToggleUltraWide : toggleUltraWide)}>
    <View style={styles.container}>
      <View pointerEvents="box-none" style={videoMode
        ? [styles.videoViewfinder, {top: headerBottom, bottom: videoDockBottom, left: insets.left, right: insets.right}]
        : [StyleSheet.absoluteFill, !landscapePhoto && {bottom: Math.max(photoDockHeight, insets.bottom)}]}>
        <View pointerEvents="box-none" style={videoMode
          ? {width: videoWidth, height: videoWidth / videoAspect}
          : StyleSheet.absoluteFill}>
        {remote ? <RemotePreviewSlot session={remoteSession} /> : <>
        <View
          style={styles.container}
          pointerEvents={
            !landscapePhoto && !videoMode && !silhouetteLocked &&
            silhouetteVisible
              ? 'none'
              : 'auto'
          }>
          <CameraPreview
            lampLevel={lampActive ? lampRequested : 0} onLampError={disableLamp}
            scanning={scanning} scanFocus={scanFocus}
            faceExposureSteps={meterFace ? exposureSteps : 0}
            onManualExposure={() => {applyFill(0); disableLamp();}}
            onMetering={lightingEnabled || meterFace || meterLamp ? resetMetering : undefined}
            previewFilterMatrix={previewFilterMatrix}
            key={scanning ? "qr-scan" : `${position}-${cameraSession}-${selectedLens ?? "default"}-${videoMode ? "video" : appActive}-${videoAudio && videoMode}-${videoMode ? recordingResolution : ""}`}
            cameraRef={cameraRef}
            remoteFocusRef={remoteFocusRef}
            onRecordingProgress={video.onProgress}
            videoQuality={videoMode ? recordingResolution : undefined}
            mode={videoMode ? 'video' : 'picture'}
            mute={videoMode && !(videoAudio && microphone?.granted)}
            onConfigured={markConfigured}
            onStopped={markStopped}
            onError={handleCameraError}
            onZoomCapabilities={setZoomCapabilities}
            position={scanning ? 'back' : position}
            selectedLens={scanning ? 'AVCaptureDeviceTypeBuiltInWideAngleCamera' : selectedLens}
            pinchGesture={pinchGesture}
            torchEnabled={!scanning && flashEnabled}
            zoom={scanning ? scanZoom : zoom}
            isActive={(appActive || videoMode) && !libraryVisible && !onboardingVisible}
          />
        </View>

        {!videoMode && smartCompositionActive && !personOnly && background?.uri &&
          <BackgroundReferenceLayer uri={background.uri} mirrored={false} targetOpacity={backgroundOpacity} />}
        {lightSlot && lightingEnabled && lightingUnavailableVisible && <LightingNotice state="unavailable" onVisibilityChange={setLightingVisible} {...lightSlot} />}
        {((lightSlot && lightingEnabled) || meterFace || meterLamp || meterDistance) && isIOS && !premium.plansVisible && !libraryVisible && !onboardingVisible && <LightingGuide onFaces={distance.observe}
            key={`${position}-${cameraSession}-${selectedLens}-${landscape}-${flashEnabled}-${meteringRevision}-${Math.round(Math.log2(zoomLevel)*3)}`}
            {...(lightSlot || {top: 0})}
            showHints={!!lightSlot && lightingEnabled}
            lampLevel={lamp.level} onLamp={meterLamp ? setLampRequested : undefined} exposureLimit={meterFace ? faceFill.level : 0}
            onExposure={meterFace ? setExposureSteps : undefined}
            onVisibilityChange={setLightingVisible}
            exposureWarningsOnly={exposureWarningsOnly}
            tap={meterPoint}
            onUnavailable={setLightingUnavailableVisible}
            sample={async (active, delay) => {
              const shared = smartCompositionActive && (smartPose || smartStep === 'composition' || smartStep === 'pose');
              const {time, boxes} = lightingFaces.current;
              // Reuse a fresh composition result. Between ML samples, Vision
              // measures the current buffer instead of applying old coordinates.
              const faces = shared && performance.now() - time < 250 ? boxes : null;
              return cameraRef.current?.lightingBFCamAsync(active, exposureWarningsOnly && !meterFace && !meterLamp && !meterDistance ? [delay, -1] : [delay, ...(faces ?? [])]) ?? null;
            }}
          />}
        <CompositionEdgeGuide
          onAligned={onLineAligned}
          brightness={lineGuide.brightness}
          safeTop={insets.top}
          top={landscapePhoto ? insets.top + 12 : photoHintTop + 4}
          visible={showEdgeGuide || !!guideAlignment}
          alignment={guideAlignment}
          onLayout={lineGuide.onLayout}
          scanLines={smartCompositionActive ? lineGuide.scanLines : []}
        />
        <CompositionOverlay
          foodComposition={videoMode || smartCompositionActive || !foodComposition ? null : {...foodComposition, angle: foodComposition.angle === 'auto' ? foodAngle ?? 'overhead' : foodComposition.angle}}
          template={videoMode ? compositionTemplates[0] : previewTemplate}
          showScore={viewfinderChromeVisible && !videoMode && !smartCompositionActive}
          guidesVisible={videoMode ? videoGuides : photoGuidesVisible}
          silhouetteVisible={!videoMode && smartStep !== 'composition' && silhouetteVisible && (!silhouetteLocked || !(smartCompositionActive && smartGuideOnly))}
          silhouetteOpacity={overlayOpacity}
          silhouetteLocked={silhouetteLocked}
          silhouetteResetKey={
            silhouetteResetKey
          }
          detectedFaces={smartCompositionActive ? [] : detectedFaces}
          smartCompositionActive={!videoMode && (smartCompositionActive || isDetecting)}
          onOutlinePlacementReader={registerOutlinePlacement}
          onOutlinePlacementWriter={registerRemoteOutlineWriter}
          showReferenceOutline={smartCompositionActive && (smartStep === 'tracking' || !silhouetteLocked)}
          subjectGeometry={
            isIOS || smartStep === 'tracking' ? null : subjectGeometry
          }
          mirrored={false}
          cameraZoom={zoom}
          followZoom={followZoom && !smartCompositionActive}
        />
        {viewfinderChromeVisible && foodObjects.map((box,index)=><View pointerEvents="none" key={index} style={[styles.foodBounds, {left:`${box.x*100}%`, top:`${box.y*100}%`, width:`${box.width*100}%`, height:`${box.height*100}%`}]} />)}
        </>}
        </View>
      </View>

      {!remote && dimLandscapePreview && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.landscapePanelBackdrop]} />}
      {!remote && countdown>0&&<Text accessibilityLiveRegion="assertive" style={styles.countdownLabel}>{countdown}</Text>}
      <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill,styles.shutterFlash, {opacity:shutterOpacity}]} />
      {!remote && isIOS && showRecommendationPanel && smartStep !== 'composition' &&
        <CompositionScoreBadge score={displayScore} alignmentStatus={alignmentStatus} onHeightChange={setScoreHeight} showPending compact top={landscapePhoto ? insets.top + 8 : photoHintTop} right={insets.right + 14} />}
      {!remote && smartCompositionActive && smartStep === 'tracking' && !smartGuideOnly &&
        <CompositionScoreBadge score={displayScore} alignmentStatus={alignmentStatus} onHeightChange={setScoreHeight}
          showPending
          compact={landscapePhoto || portraitAdjustingOutline}
          autoCaptureThreshold={autoCaptureEnabled && autoCaptureSupported
            ? autoCaptureMinimum : undefined}
          autoCaptureStatus={needsConfirmation ? '請先確認構圖' : manualCapturePose ? '此姿勢使用手動快門。' : !autoCaptureEnabled ? isIOS ? undefined : '自動快門已關閉。'
            : autoCountdown.current && countdown > 0 ? '自動快門倒數中。'
            : autoCaptureSupported ? (personOnly ? '人物對齊且達 80 分後倒數' : '背景與人物對齊且達 80 分後倒數') : '此姿勢使用手動快門。'}
          trackingHint={displayHint}
          top={landscapePhoto ? insets.top + 8 : photoHintTop}
          right={insets.right + 14} />}
      {isIOS && background && smartCompositionActive && smartStep === 'tracking' && advisory.length > 0 && countdown === 0 &&
        !(lightingVisible && advisory === darkFaceAdvisory) && !portraitAdjustingOutline &&
        (!landscapePhoto || !landscapeToolsVisible) && (
          <View pointerEvents="none" style={[styles.compositionAdvisory, {
            bottom: filmBottom + (showFilms ? filmRowSpace : 0),
          }]}>
            <Text style={styles.compositionAdvisoryText}>{advisory}</Text>
          </View>
        )}
      {remote?.camera?.recommendation && <RecommendationPanel
        step={remote.camera.recommendation.step}
        analyzing={remote.camera.recommendation.analyzing}
        recommendations={remote.camera.recommendation.choices}
        personCount={remote.camera.recommendation.personCount ?? 1}
        templateId={remote.camera.template}
        autoCapture={false}
        hint={withoutDistanceHint(remote.camera.recommendation.hint ?? '')}
        fixedFrame={landscapePhoto}
        {...(landscapePhoto ? landscapePanelFrame : {
          top: photoHintTop + 56, bottom: photoDockHeight + 12, left: insets.left + 14, right: insets.right + 14,
        })}
        onSelectPose={selected => remote.send(`pose/${selected}`)}
        onBack={() => remote.send('smart-back')}
        onRetry={() => remote.send('smart-retry')}
        onDismiss={() => remote.send('smart-dismiss')}
        onApply={choice => {
          const menu = remote.camera?.recommendation;
          if (menu) remote.send(`recommend/${menu.revision}/${menu.choices.indexOf(choice)}`);
        }}
      />}
      {!remote && viewfinderChromeVisible && showRecommendationPanel && <RecommendationPanel
        actions={{
          current: currentChoice,
          preview: setPreviewChoice,
          next: item => {
            applySmartRecommendation(item, true);
            setSmartGuideOnly(false);
            setSmartStep('pose');
          },
          skip: item => {
            if (item) applySmartRecommendation(item, true);
            clearCountdown();
            setSmartReady(false);
            setSelectedSmartPose(null);
            setAutoSilhouetteSize(null);
            setSmartGuideOnly(true);
            setAutoCaptureEnabled(false);
            setSmartStep('tracking');
            if (landscapePhoto) setLandscapeToolsVisible(false);
          },
        }}
        step={smartStep}
        analyzing={isDetecting}
        recommendations={recommendations}
        personCount={smartPersonCount}
        templateId={compositionTemplates[templateIndex].id}
        autoCapture={autoCaptureEnabled}
        hint={withoutDistanceHint(smartHint)}
        fixedFrame={landscapePhoto}
        {...(landscapePhoto ? landscapePanelFrame : {
          top: photoHintTop + (isIOS ? scoreHeight + 6 : 0),
          bottom: photoDockHeight + 12,
          left: insets.left + 14,
          right: insets.right + 14,
        })}
        {...(showFilms ? {bottom: filmBottom + filmRowSpace} : {})}
        range={shotRange}
        onRange={changeShotRange}
        smartPoseGuide={smartPoseRecommendationsEnabled && zoomCapabilities.previewFrames ? smartPoseGuide : undefined}
        onSelectSmartPose={(poseId, mirror) => {
          selectPose(poseId);
          setSelectedSmartPose(poseId);
          setPoseMirrored(mirror);
          smartPoseGuide.setExpanded(false);
          if (landscapePhoto) setLandscapeToolsVisible(false);
        }}
        onSelectPose={poseId => {
          selectPose(poseId);
          if (landscapePhoto) setLandscapeToolsVisible(false);
        }}
        onBack={backToSmartComposition}
        onToggleAutoCapture={isIOS || manualCapturePose ? undefined : toggleAutoCapture}
        onRetry={detectComposition}
        onDismiss={clearSmartComposition}
        onApply={applySmartRecommendation}
      />}

      <LibraryPicker visible={libraryVisible} onClose={() => setLibraryVisible(false)} onPick={(uri, assetId) => openEditor(uri, 'library', undefined, assetId)} />
      <QuickStart visible={onboardingVisible} onClose={() => {setOnboardingVisible(false); AsyncStorage.setItem('@bfcam/onboarding/v1', '1').catch(() => undefined);}} />
      {landscapePhoto && photoCaptureActions(remoteAction)}
      {!landscapePhoto && renderCaptureHeader(remoteAction)}
      {portraitAdjustingOutline &&
        <OutlineRail left={insets.left + 10} top={headerBottom} bottom={photoDockHeight + 8}>
          {remote ? ['rotate-left', 'rotate-right', 'mirror-outline', 'reset-outline'].map((action, index) => (
            <Pressable key={action} accessibilityRole="button" style={styles.outlineAction}
              onPress={() => remote.send(action as 'rotate-left' | 'rotate-right' | 'mirror-outline' | 'reset-outline')}>
              <Text style={styles.proLabel}>{['左轉', '右轉', '反轉', '重設'][index]}</Text>
            </Pressable>
          )) : outlineActions}
        </OutlineRail>}
      {video.state === 'saveFailed' && <View style={[styles.videoSavedNotice, styles.videoFailure, {top: photoHintTop + 8}]}>
        <Text style={styles.proLabel} accessibilityLiveRegion="polite">影片尚未儲存</Text>
        <Pressable accessibilityRole="button" onPress={() => {if (!captureLock.current) video.save();}}><Text style={styles.proLabel}>重新儲存</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => Alert.alert('捨棄未儲存的影片？', undefined, [
          {text: '取消', style: 'cancel'}, {text: '捨棄', style: 'destructive', onPress: () => {video.discard(); setVideoSavedNotice('');}},
        ])}><Text style={styles.proLabel}>捨棄</Text></Pressable>
      </View>}
      {(remotePhoto === 'saved' || remotePhoto === 'library') && (
        <View pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.videoSavedNotice, {top: photoHintTop + 8}]}>
          <Check size={17} color="#E8CC94" />
          <Text style={styles.proLabel}>{remotePhoto === 'saved' ? '已儲存至 BFCam 相簿' : '已儲存至照片圖庫'}</Text>
        </View>
      )}
      {!videoMode && video.state !== 'saveFailed' && videoSavedNotice.length > 0 && (
        <View pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.videoSavedNotice, {top: photoHintTop + 8}]}>
          {videoSavedNotice !== '影片未儲存' && <Check size={17} color="#E8CC94" />}
          <Text style={styles.proLabel}>{videoSavedNotice}</Text>
        </View>
      )}
      {videoMode ? <VideoControls
        state={video.state}
        ready={cameraReady && appActive}
        changingMicrophone={changingMicrophone}
        audio={Boolean(videoAudio && microphone?.granted)}
        guides={videoGuides}
        hint={videoHint}
        error={video.error || cameraError}
        cameraError={Boolean(cameraError)}
        insets={insets}
        onLayout={setVideoDockHeight}
        onCapture={() => {
          if (microphoneRequest.current) return;
          if (video.state === 'recording') video.stop();
          else if (readyRef.current) video.start();
        }}
        onToggleGuides={() => {
          guidesEnabled.current = !guidesEnabled.current;
          setVideoGuides(guidesEnabled.current);
          setVideoHint('');
        }}
        onToggleAudio={async () => {
          if (captureLock.current || microphoneRequest.current) return;
          microphoneRequest.current = true;
          setChangingMicrophone(true);
          try {
            const enable = !videoAudio && (microphone?.granted || (await requestMicrophone()).granted);
            if (!enable && !videoAudio) {
              Alert.alert('無聲錄影', '請至系統設定允許麥克風權限。');
              return;
            }
            markStopped();
            setVideoAudio(Boolean(enable));
          } catch {
            Alert.alert('無聲錄影', '請至系統設定允許麥克風權限。');
          } finally {
            microphoneRequest.current = false;
            setChangingMicrophone(false);
          }
        }}
        onRetryCamera={() => {markStopped(); setCameraError(''); setCameraSession(value => value + 1);}}
        onFlip={() => {
          if (captureLock.current || microphoneRequest.current) return;
          markStopped();
          setZoom(1);
          setSelectedLens(undefined);
          setPosition(value => value === 'back' ? 'front' : 'back');
        }}
      /> : <CameraControls
        landscapePhoto={landscapePhoto}
        landscapeShutterEdge={landscapeShutterEdge}
        landscapeToolsVisible={landscapeToolsVisible && !showRecommendationPanel}
        landscapeHeader={renderCaptureHeader(null)}
        landscapeFlashControl={flashControl}
        landscapePanelFrame={landscapePanelFrame}
        onDismissLandscapeTools={() => setLandscapeToolsVisible(false)}
        onOpenLandscapeTools={() => {
          if (showRecommendationPanel) clearSmartComposition();
          setLandscapeToolsVisible(true);
        }}
        hintTop={photoHintTop}
        onOpenLibrary={() => setLibraryVisible(true)}
        onDockHeight={setPhotoDockHeight}
        dockHeight={photoDockHeight}
        hideFloatingZoom={smartCompositionActive && smartStep !== 'tracking'}
        onApplyGuidedScene={(scene, poseId) => {
          const index = guidedSceneTemplateIndex(scene);
          const selected = poseCatalog.find(item => item.id === poseId);
          if (index < 0 || !selected) return;
          selectTemplate(index);
          setPose(poseId);
          setCompositionMirrored(false);
          setSilhouetteAnchor(compositionPlacementForPose(selected, compositionTemplates[index].silhouette));
          setSilhouetteVisible(true);
          setSilhouetteLocked(true);
          setSilhouetteRotationOffset(0);
          setSilhouetteResetKey(value => value + 1);
          setPoseSelectionRevision(revision => revision + 1);
          setActiveScenarioId(scene.id);
        }}
        onOpenPlans={() => premium.setPlansVisible(true)}
        coachingKey={`${pose}-${position}-${selectedLens}-${cameraSession}-${poseSelectionRevision}-${silhouetteResetKey}`}
        checkPose={checkCoachingPose}
        stopPoseCheck={stopCoachingPose}
        foodComposition={foodComposition}
        detectedFoodAngle={foodAngle}
        onFoodComposition={value => {
          setFoodComposition(normalizeFoodComposition(value));
          setPose('food-plate');
          setAutoSilhouetteSize(null);
          setActiveScenarioId(null);
          setSilhouetteAnchor({x: .5, y: .5});
          setSilhouetteRotationOffset(0);
          setSilhouetteResetKey(key => key + 1);
          setSmartCompositionActive(false);
          setSmartHint('');
          setDetectedFaces([]); setTrackingScore(null); setSubjectGeometry(null); setRecommendations([]);
          setGuideVisible(false); setSilhouetteVisible(true); setSilhouetteLocked(true);
          setPoseSelectionRevision(revision => revision + 1);
        }}
        onShowOnboarding={() => setOnboardingVisible(true)}
        activeScenarioId={
          activeScenarioId
        }
        cameraReady={cameraReady}
        cameraError={cameraError}
        onRetryCamera={() => {
          if (captureLock.current) return;
          markStopped();
          setFlashEnabled(false);
          setCameraError('');
          setSelectedLens(undefined);
          setSmartCompositionActive(false);
          setSmartHint('');
          setDetectedFaces([]); setTrackingScore(null);
          setSubjectGeometry(null);
          setRecommendations([]);
          setCameraSession(value => value + 1);
        }}
        filterIndex={filterIndex}
        sampleFilterPreview={sampleFilterPreview}
        filterPreviewCameraKey={`${position}:${selectedLens ?? ''}`}
        filterStrength={
          filterStrength
        }
        onSelectFilter={applyCameraFilter}
        onFilterStrength={applyCameraStrength}
        canUseFlash={position === 'front' || zoomCapabilities.hasFlash}
        flashEnabled={flashEnabled || lampActive}
        guideVisible={guideVisible}
        isCapturing={isCapturing || !!burst.progress}
        isDetecting={isDetecting}
        overlayOpacity={
          overlayOpacity
        }
        silhouetteLocked={
          silhouetteLocked
        }
        silhouetteVisible={
          silhouetteVisible
        }
        followZoom={followZoom}
        ultraWideActive={ultraWideActive}
        onToggleUltraWide={toggleUltraWide}
        zoomLevel={zoomLevel}
        zoomOptions={zoomOptions}
        zoomDisplayFactor={zoomDisplayFactor}
        onZoom={changePhotoZoom}
        template={template}

        /**
         * 智慧構圖新增
         */
        smartCompositionActive={
          smartCompositionActive
        }
        smartHint={smartHint}
        onDetectComposition={
          detectComposition
        }
        onClearComposition={
          clearSmartComposition
        }

        onCapture={() => requestCapture()}
        onPrepareVideo={() => changeCaptureMode(true)}
        onLongPressShutter={isIOS && !landscapePhoto && !modeLocked ? () => changeCaptureMode(true, true) : undefined}
        captureDelaySeconds={captureDelaySeconds}
        onCycleCaptureDelay={() => setCaptureDelaySeconds(value => value === 0 ? 3 : value === 3 ? 10 : 0)}
        onSelectTemplate={
          selectTemplate
        }
        onSelectPose={selectPose}
        onApplyScenario={
          applyScenario
        }
        onCycleOpacity={() =>
          setOverlayOpacity(value =>
            value >= 0.8
              ? 0.2
              : value + 0.2,
          )
        }
        onFlip={flipPhotoCamera}
        onNextTemplate={() =>
          selectTemplate(
            (templateIndex + 1) %
              compositionTemplates.length,
          )
        }
        compositionMirrored={compositionMirrored}
        poseMirrored={poseMirrored}
        onMirrorComposition={() => {
          setCompositionMirrored(value => !value);
          setSilhouetteAnchor(anchor => ({...anchor, x: 1 - anchor.x}));
          setGuideVisible(true);
          if (smartCompositionActive) restartSmartTracking();
        }}
        outlineActions={outlineActions}
        onMirrorPose={mirrorPose}
        onResetSilhouette={resetOutline}
        onRotateSilhouette={rotateOutline}
        onToggleFlash={() => {
          if (!readyRef.current) return;
          toggleFlash();
        }}
        lamp={lamp} lampActive={lampActive} lampAdjustable={true}
        onLamp={!remote && !videoMode && lampSupported && preferencesHydrated ? applyLamp : undefined}
        faceFill={faceFill}
        onFaceFill={!remote && !videoMode && preferencesHydrated && isIOS ? applyFill : undefined}
        lightingEnabled={lightingEnabled}
        reserveLightingSpace={lightingVisible}
        exposureWarningsOnly={exposureWarningsOnly}
        onLightingOptions={showLightingOptions}
        onToggleLighting={!remote && isIOS && preferencesHydrated
          ? toggleLighting : undefined}
        onToggleGuide={() =>
          setGuideVisible(
            value => !value,
          )
        }
        onToggleSilhouette={() => {
          if (smartCompositionActive) restartSmartTracking();
          setSilhouetteVisible(value => !value);
        }}
        onToggleSilhouetteLock={toggleOutlineLock}
        onToggleFollowZoom={toggleFollowZoom}
        filmOverlay={!remote && needsConfirmation && cameraReady && !videoMode && !isCapturing && !scanning
          ? <ConfirmFraming bottom={filmBottom} pending={locking || pinching} failed={lockFailed} onConfirm={confirm} />
          : !remote && showFilms && <FilmRecommendation key={filmSession} poseBased={suggestingPose} films={films} bottom={filmBottom}
          disabled={isCapturing || isDetecting || !!countdown} onHide={hideFilms}
          onApply={({name, strength}) => {
            const index = filters.findIndex(filter => filter.name === name);
            if (index < 0) return;
            rememberFilter(name);
            shutterFilter.current = {index, strength};
            setFilterIndex(index);
            setFilterStrength(strength);
            setActiveScenarioId(null);
            if (!suggestingPose) hideFilms();
          }} />}
        sceneFilmSuggestions={remote?.camera?.filmSource === 'scene'}
        onRemoteFilm={remote ? index => remote.send(`film/${index}`) : undefined}
        suggestedFilms={remote ? remote.camera?.filmNames : filmNames}
        burstProgress={remote ? remote.camera?.burst : burst.progress}
        onBurst={remote ? (remote.camera?.burst !== undefined ? (n, gap) => remote.send(`burst/${n}/${gap}`) : undefined)
          : (n, gap) => burst.start(n, gap, false)}
        onStopBurst={remote ? () => remote.send('burst-stop') : burst.stop}
        {...remoteOverrides}
      />}
      {premiumPanel}
    </View>
    </PoseZoomProvider>
  );

  return (
    <RemoteCamera
      scannerAction={remoteScanner} viewing={!!remote}
      active={isIOS}
      guides={photoGuidesVisible ? previewTemplate.guides : []}
      readOutline={readRemoteOutline}
      onViewerLost={burst.stopRemote}
      onSession={shots.changeSession}
      cameraState={{
        filmNames, filmSource: suggestingPose ? 'pose' : 'scene', distance: poseCue,
        burst: burst.progress ?? null, recent: shots.recent, receipt: shots.receipt, health: shots.health,
        remotePhoto,
        edge: showEdgeGuide && !remoteCapturePaused ? {
          alignment: guideAlignment, brightness: lineGuide.brightness,
          score: smartGuideOnly ? undefined : displayScore?.total ?? null,
        } : undefined,
        autoShutter: !videoMode && !remoteCapturePaused && !manualCapturePose ? autoCaptureEnabled : undefined,
        autoShutterPriority: true,
        autoShutterAcknowledgement,
        autoShutterCountdown: autoCountdown.current ? countdown : 0,
        remoteVideo: video.state === 'recording' ? 'recording'
          : remoteCapturePaused || (videoMode && (!cameraReady || video.state !== 'idle')) ? 'paused' : video.state === 'saveFailed' ? undefined : 'available',
        focusSupported: zoomCapabilities.focusSupported,
        template: baseTemplate.id, templateIds: compositionTemplates.map(option => option.id), zoom: zoomLevel * zoomDisplayFactor,
        zoomOptions: zoomOptions.map(value => value * zoomDisplayFactor),
        minZoom: minimumZoom * zoomDisplayFactor, maxZoom: maximumZoom * zoomDisplayFactor,
        facing: position, ultraWide: !!toggleUltraWide, telephoto: !!toggleRemoteTelephoto, telephotoActive,
        flash: flashEnabled || lampActive, canUseFlash: position === 'front' || zoomCapabilities.hasFlash,
        guideVisible, silhouetteVisible: silhouetteVisible, mirrorGuide: compositionMirrored,
        lamp: !videoMode && lampSupported && preferencesHydrated ? lamp : undefined,
        lampActive, lampAdjustable: true,
        faceFill: !videoMode && preferencesHydrated && isIOS ? faceFill : undefined,
        followZoom, opacity: overlayOpacity, smart: smartCompositionActive, filterIndex, filterStrength,
        recommendation: showRecommendationPanel ? {
          step: smartStep, analyzing: isDetecting, choices: recommendations, personCount: smartPersonCount,
          hint: smartHint, revision: remoteRecommendationRevision,
        } : undefined,
        scenario: activeScenarioId, pose, ultraWideActive: ultraWideActive, delay: captureDelaySeconds,
      }}
      onAdjustment={action => {
        if (action === 'burst-stop') {burst.stopRemote(); return;}
        if (burst.active.current) return;
        const series = parseBurst(action);
        if (series) {
          if (!remoteCapturePaused && !videoMode) burst.start(series.total, series.gap, true);
          return;
        }
        if (action === 'video-stop') {
          if (video.state === 'recording') video.stop();
          return;
        }
        if (action === 'auto-shutter-off' || action.startsWith('auto-shutter-off/')) {
          const cancelled = autoCountdown.current && countdownTimer.current !== null;
          changeAutoCapture(false);
          if (action !== 'auto-shutter-off') setAutoShutterAcknowledgement({id: action.slice('auto-shutter-off/'.length), cancelled});
          return;
        }
        if (remoteCapturePaused) return;
        if (action === 'video-start') {
          if (videoMode) {
            if (video.state === 'idle') video.start();
          } else if (!modeLocked) changeCaptureMode(true, true);
          return;
        }
        if (videoMode) return;
        if (action === 'auto-shutter-on') changeAutoCapture(true);
        else if (action === 'guides') setGuideVisible(value => !value);
        else if (action === 'outline') setSilhouetteVisible(value => !value);
        else if (action === 'next-guide') selectTemplate((templateIndex + 1) % compositionTemplates.length);
        else if (action === 'mirror-outline' && !foodComposition) setPoseMirrored(value => !value);
        else if (action === 'flip') flipPhotoCamera();
        else if (action === 'ultrawide') toggleUltraWide?.();
        else if (action === 'telephoto') toggleRemoteTelephoto?.();
        else if (action === 'flash' && readyRef.current && (position === 'front' || zoomCapabilities.hasFlash)) toggleFlash();
        else if (action === 'smart-dismiss') clearSmartComposition();
        else if (action === 'smart-retry') detectComposition();
        else if (action === 'smart-back') backToSmartComposition();
        else if (action.startsWith('recommend/')) {
          const [, revision, selection] = action.split('/');
          const choice = recommendations[Number(selection)];
          if (revision === remoteRecommendationRevision && choice) applySmartRecommendation(choice);
        } else if (action === 'smart') {
          if (smartCompositionActive) clearSmartComposition();
          else detectComposition();
        } else if (action === 'opacity') setOverlayOpacity(value => value >= 0.8 ? 0.2 : value + 0.2);
        else if (action.startsWith('pose/')) {
          const picked = poseCatalog.find(option => option.id === action.slice(5));
          if (picked) selectPose(picked.id);
        } else if (action.startsWith('scenario/')) {
          const picked = scenarioPresets.find(option => option.id === action.slice(9));
          if (picked) applyScenario(picked);
        } else if (action.startsWith('film/')) {
          const index = Number(action.slice(5));
          const name = filters[index]?.name;
          const stock = name && recommendedStocks([name])[0];
          if (stock) {
            rememberFilter(name);
            applyCameraFilter(index);
            applyCameraStrength(stock.strength);
          }
        } else if (action.startsWith('filter/')) {
          const index = Number(action.slice(7));
          if (Number.isInteger(index) && index >= 0 && index < filters.length) {
            applyCameraFilter(index);
          }
        } else if (/^lamp\/[0-3]$/.test(action) && preferencesHydrated) {
          applyLamp(Number(action.slice(5)));
        } else if (/^fill\/[0-3]$/.test(action) && preferencesHydrated) {
          applyFill(Number(action.slice(5)));
        } else if (action.startsWith('strength/')) {
          const strength = Number(action.slice(9)) / 100;
          if (Number.isFinite(strength) && strength >= 0 && strength <= 1) {
            rememberStrength(shutterFilter.current.index, strength);
            applyCameraStrength(strength);
          }
        } else if (action === 'mirror-guide') {
          setCompositionMirrored(value => !value);
          setSilhouetteAnchor(anchor => ({...anchor, x: 1 - anchor.x}));
          setGuideVisible(true);
          if (smartCompositionActive) restartSmartTracking();
        } else if (action === 'follow') toggleFollowZoom();
        else if (action === 'rotate-left' || action === 'rotate-right') rotateOutline(action === 'rotate-left' ? -15 : 15);
        else if (action === 'reset-outline') resetOutline();
        else if (action === 'delay') setCaptureDelaySeconds(value => value === 0 ? 3 : value === 3 ? 10 : 0);
        else if (action.startsWith('template/')) {
          const index = compositionTemplates.findIndex(option => option.id === action.slice(9));
          if (index >= 0) selectTemplate(index);
        } else if (action.startsWith('zoom/')) {
          const value = Number(action.slice(5));
          if (Number.isFinite(value) && value > 0) changePhotoZoom(value / zoomDisplayFactor);
        } else if (action.startsWith('focus/')) {
          const [x, y] = action.slice(6).split('/').map(Number);
          if (readyRef.current && Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 1 && y >= 0 && y <= 1) {
            remoteFocusRef.current?.(x, y);
          }
        } else if (action.startsWith('placement/')) {
          const [x, y, scale] = action.slice(10).split('/').map(Number);
          if ([x, y, scale].every(Number.isFinite) && x >= 0 && x <= 1 && y >= 0 && y <= 1 && scale >= 0.5 && scale <= 2) {
            remoteOutlineWriter.current?.(x, y, scale);
          }
        }
      }}
      sample={remoteCapturePaused ? samplePausedPreview : sampleRemotePreview}
      capture={async () => {
        if (!remoteCapturePaused && !videoMode) await captureRemotely();
      }}
      stopSampling={stopRemotePreview}
    >
      {remoteAction => <>
        {isIOS && remoteCamera && <RemoteCameraViewer onScanFocus={() => setScanFocus(value => value + 1)} onScanningChange={setScannerOpen} onAligned={onLineAligned} safeTop={insets.top} transport={remoteCamera} session={remoteSession}
          sample={sampleRemotePreview} stopSampling={stopRemotePreview} />}
        {renderCamera(remoteAction)}
      </>}
    </RemoteCamera>
  );
}

const styles = StyleSheet.create({
  portraitHeaderGap: {gap: 4},
  portraitAction: {width: 44},
  foodBounds: {position:'absolute', borderColor:'rgba(255,240,207,.75)', borderWidth:1, borderRadius:12},
  countdownLabel: {position:'absolute', top:'40%', alignSelf:'center', fontSize:64, color:'white'},
  shutterFlash: {backgroundColor:"white", zIndex:60},
  videoFailure: {flexWrap: 'wrap', maxWidth: '94%'},
  landscapePanelBackdrop: {backgroundColor: 'rgba(0,0,0,0.36)'},
  videoSavedNotice: {position: 'absolute', alignSelf: 'center', zIndex: 45, flexDirection: 'row',
    alignItems: 'center', gap: 8, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 16,
    backgroundColor: 'rgba(17,19,22,.95)'},
  compositionAdvisory: {position: 'absolute', left: '20%', right: '20%', alignItems: 'center'},
  compositionAdvisoryText: {color: 'white', textAlign: 'center', fontSize: 13, paddingVertical: 6,
    paddingHorizontal: 12, borderRadius: 12, overflow: 'hidden', backgroundColor: 'rgba(17,19,22,.9)'},
  captureHeader: {position: 'absolute', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', zIndex: 40},
  landscapeCaptureHeader: {position: 'relative'},
  landscapeAutoCapturePosition: {position: 'absolute', flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center', zIndex: 40},
  landscapeAutoCapture: {flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44,
    paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(17,19,22,0.94)'},
  outlineName: {maxWidth: '100%', color: '#E5E7EA', fontSize: 11, lineHeight: 16, fontWeight: '600'},
  portraitOutlineName: {flex: 1, fontSize: 12},
  activeOutlineName: {color: '#FFF0CF', fontWeight: '800'},
  outlineAction: {minHeight: 44, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: 6, borderRadius: 10, flexDirection: 'row',
    alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: 'rgba(17,19,22,.9)'},
  outlineActionSelected: {backgroundColor: '#47351F', borderColor: '#A5804A'},
  outlineActionPressed: {opacity: .75},
  outlineControlDisabled: {opacity: .5},
  landscapeOutlineAction: {paddingHorizontal: 4, gap: 2, flexDirection: 'column', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255,255,255,.18)'},
  outlineDone: {backgroundColor: '#E8CC94'},
  inactiveOutlineLabel: {color: '#E5E7EA'},
  outlineDoneLabel: {color: '#17130E'},
  portraitCaptureActions: {flexDirection: 'row', alignItems: 'center', flex: 1, marginHorizontal: 4, gap: 4},
  outlineSlot: {flex: 1, minWidth: 44, maxWidth: 112, flexDirection: 'row'},
  actionName: {flexShrink: 1, textAlign: 'center'},
  stackedCaptureAction: {flexDirection: 'column', gap: 2, paddingHorizontal: 2},
  portraitCaptureAction: {flexGrow: 1, flexBasis: 0, minWidth: 44, maxWidth: 112, paddingHorizontal: 5, gap: 4, justifyContent: 'center'},
  inactiveAutoCaptureLabel: {color: '#E5E7EA'},
  landscapeAutoCaptureTrack: {width: 32, height: 20, borderRadius: 10, paddingHorizontal: 3,
    justifyContent: 'center', backgroundColor: '#555A61'},
  landscapeAutoCaptureTrackOn: {alignItems: 'flex-end', backgroundColor: '#97702E'},
  landscapeAutoCaptureThumb: {width: 14, height: 14, borderRadius: 7, backgroundColor: '#F7F8F9'},
  headerSide: {width: 82, minHeight: 44, justifyContent: 'center'},
  headerEnd: {alignItems: 'flex-end'},
  headerIcon: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(14,17,20,.86)', borderWidth: 1, borderColor: 'rgba(255,255,255,.15)'},
  proLabel: {color: '#E8CC94', fontSize: 13, fontWeight: '800'},
  proWithRemaining: {width: '100%', flexDirection: 'row', gap: 4},
  proRemaining: {color: '#F7F8F9', fontSize: 11, fontWeight: '600', fontVariant: ['tabular-nums']},
  proPressed: {opacity: .8},
  proDisabled: {opacity: .45},
  resolutionButton: {minHeight: 44, paddingHorizontal: 10, gap: 3, flexDirection: 'row', alignItems: 'center', borderRadius: 15, backgroundColor: '#1B1E22', borderWidth: 1, borderColor: '#38322A'},
  resolutionLabel: {color: '#FFF0CF', fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums']},
  videoViewfinder: {position: 'absolute', left: 0, right: 0, alignItems: 'center', justifyContent: 'center'},
  container: {
    flex: 1,
    backgroundColor: '#000',
  },

  message: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#101010',
    padding: 28,
    gap: 12,
  },

  title: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '700',
  },

  body: {
    color: '#ccc',
    fontSize: 15,
    textAlign: 'center',
  },
});
