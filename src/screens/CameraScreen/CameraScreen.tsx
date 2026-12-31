import {usage} from '../../services/usage';
import {rangeZoomAction} from '../../silhouettes/poseZoom';
import {useZoomComposition} from '../../hooks/useZoomComposition';
import type {LineComposition} from '../../utils/geometryComposition';
import type {ShotRange} from '../../templates/poseSuggestions';
import {ConfirmFraming, useFramingLock} from '../../components/FramingLock';
import {compositionAdvisory} from '../../utils/compositionAdvisory';
import {requiresManualShutter} from '../../components/RecommendationPanel/shutterLabel';
import type {PoseLandmark} from '../../utils/poseDetection';
import {loadEditorDraft, clearEditorDraft, type EditorDraft} from '../../store/editorDraft';
import {markExportStarted, clearExportRecovery, consumeExportRecovery} from '../../store/exportRecovery';
import {poseStocks, recommendedStocks} from '../../filters/filmRecommendation';
import {usePoseDistance} from '../../hooks/usePoseDistance';
import {parseBurst, useBurst} from '../../hooks/useBurst';
import {useShotSession} from '../../hooks/useShotSession';
import {PoseZoomProvider} from '../../components/CameraControls/PoseZoom';
import {saveRemotePhoto, useRemotePhotoStatus} from '../../hooks/useRemotePhoto';
import {useSharedValue} from 'react-native-reanimated';
import {changeFill, type FaceFill} from '../../utils/faceFill';
import {coupleHalf} from '../../silhouettes/coupleHalf';
import {useShutterDelay} from '../../hooks/useShutterDelay';
import {loadFilterLibrary, rememberFilter, rememberStrength, selectCameraFilter} from '../../store/filterLibrary';
import {FilmRecommendation, filmRowSpace} from '../../components/RecommendationPanel/FilmRecommendation';
import {useFilmRecommendation} from '../../hooks/useFilmRecommendation';
import {createTrackingDisplay, waitingForPerson} from '../../utils/trackingDisplay';
import {smartPoseRecommendationsEnabled, useSelectedSmartPoseMatch, useSmartPoseGuide} from '../../hooks/useSmartPoseGuide';
import {analysisNow, compositionAnalysisUnavailable, createAnalysisGate, createGuidanceExpiry, debugCompositionAnalysis, liveAnalysisTimeout, sceneAnalysisTimeout} from '../../utils/compositionAnalysis';
import {LightingGuide, LightingNotice, lightingSlot} from '../../components/Camera/LightingGuide';
import {Vibration} from 'react-native';
import {decodeCompositionFrame} from '../../utils/compositionFrame';
import {autoShutterAligned, backgroundFrame, combinedAlignment, fitBackground} from '../../utils/backgroundReference';
import {BackgroundReferenceLayer, useBackgroundMatch} from '../../components/BackgroundReferenceLayer';
import {alignmentFromFramingHint, poseDistanceAlignment, withoutDistanceHint} from '../../utils/compositionAlignment';
import {CompositionEdgeGuide, useCompositionEdgeGuide} from '../../components/CompositionEdgeGuide/CompositionEdgeGuide';
import {bottomAboveZoom} from '../../components/CameraControls/ZoomStrip';
import {recommendationRevision} from '../../components/RemoteCamera/remoteRecommendations';
import type {SilhouettePlacementReader, SilhouettePlacementWriter} from '../../components/Silhouette/Silhouette';
import {suggestedCompositionPoses} from '../../templates/poseSuggestions';
import {orientComposition} from '../../utils/compositionMirror';
import {translate} from '../../i18n';
import {bytesToBase64} from '../../utils/base64';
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
import type {PhotoGeometry, RetouchSettings} from '../../filters';
import {SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';
import {Check} from 'lucide-react-native';
import {colors, radii} from '../../theme';
import {saveEditedPhoto, type PhotoExportOptions} from '../../filters/saveFilteredPhoto';
import {
  ActivityIndicator, AppState, NativeModules, PermissionsAndroid, Platform, ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {CameraRoll} from '@react-native-camera-roll/camera-roll';
import {Skia} from '@shopify/react-native-skia';
import Share from 'react-native-share';
import {
  useCameraDevice,
  useCameraDevices,
  useCameraPermission,
  useMicrophonePermission,
  usePhotoOutput,
  useVideoOutput,
  CommonResolutions,
  type CameraRef,
} from 'react-native-vision-camera';
import {useImageFaceDetector} from 'react-native-vision-camera-face-detector';
import {CameraPreview, type ZoomCapabilities} from '../../components/Camera/CameraPreview';
import {CameraControls} from '../../components/CameraControls/CameraControls';
import {FirstLaunchGuide} from '../../components/Camera/FirstLaunchGuide';
import type {RemoteOutline} from '../../components/RemoteCamera/RemoteCameraViewer';
import {RemoteCamera, remoteCamera} from '../../components/RemoteCamera/RemoteCamera';
import {RemoteCameraViewer} from '../../components/RemoteCamera/RemoteCameraViewer';
import {createRemoteCameraSession, RemotePreviewSlot, RemoteScannerButton} from '../../components/RemoteCamera/RemoteCameraSession';
import {remoteCameraControlProps} from '../../components/RemoteCamera/remoteCameraControlProps';
import {VideoControls} from '../../components/Camera/VideoControls';
import {GuideRenderer} from '../../components/GuideRenderer/GuideRenderer';
import {CompositionOverlay} from '../../components/CompositionOverlay/CompositionOverlay';
import {RecommendationPanel} from '../../components/RecommendationPanel/RecommendationPanel';
import {EditorScreen} from '../EditorScreen/EditorScreen';
import {useCameraZoom} from '../../hooks/useCameraZoom';
import {useVideoRecording} from '../../hooks/useVideoRecording';
import {usePremiumTrial} from '../../hooks/usePremiumTrial';
import {PremiumTrialPanel} from '../../components/PremiumTrialPanel';
import {compositionTemplates} from '../../templates';
import {poseCatalog} from '../../silhouettes/catalog';
import {foodAngleFromGravity, normalizeFoodComposition, type FoodAngle, type FoodComposition} from '../../utils/foodComposition';
import {resolveScenario, scenarioPresets, type ScenarioPreset} from '../../scenarios';
import type {SilhouetteDefinition} from '../../types/composition';
import {
  normalizeFaceBounds,
  type CompositionRecommendation,
  type NormalizedFaceBounds,
} from '../../utils/compositionRecommender';
import {cameraMaximumZoom, cameraZoomOptions, initialCameraZoom, normalizeRotation} from '../../utils/zoom';
import {videoResolutionAction} from '../../utils/videoResolution';
import {friendlyCameraError, isCameraTransitionError} from '../../utils/cameraErrors';
import {filters} from '../../filters';
import {
  defaultCameraPreferences,
  loadCameraPreferences,
  type RecordingResolution,
  flushCameraPreferencesSave,
  scheduleCameraPreferencesSave,
} from '../../store/cameraPreferences';
import {
  detectImageLabels,
  detectSceneObjects,
  detectPose,
  sampleGeometry,
  readFoodGravity,
} from '../../utils/poseDetection';
import {compositionGuidance, mirrorFaceBounds} from '../../utils/sceneComposition';
import {autoCaptureCountdownSeconds, createLiveComposition, isAutoCaptureFrameReady, updateLiveComposition, type TrackedFace} from '../../utils/liveComposition';
import {detectedSkeleton, makeCoverProjection, traceObjectEdges, type SmartSubjectGeometry} from '../../utils/smartSubjectGeometry';
import {buildSubjectRecommendations} from '../../utils/subjectComposition';
import {PoseCoaching} from '../../components/PoseCoaching/PoseCoaching';
import {guidedScenes, guidedSceneTemplateIndex, type GuidedScene} from '../../scenarios/guidedCapture';
import {SmartCompositionHint} from '../../components/SmartCompositionHint/SmartCompositionHint';
import {createSmartCompositionResetState, createSmartCompositionRuntime, resetSmartCompositionRuntime} from '../../utils/smartCompositionState';
import {spacePeople, spaceTarget, usesSpaceFraming} from '../../utils/spaceFraming';
import {compositionForPose, compositionPlacementForPose, coupleFaceTargets, isPortraitCrop, portraitFaceTarget, portraitPlacement, smallPersonFrame, smartPosePlacement} from '../../utils/posePlacement';
import {autoCaptureCompositionMinimum, scoreCoupleComposition, scoreFaceComposition, type CompositionScore} from '../../utils/compositionScore';

const sceneAnalysisGate = createAnalysisGate(__DEV__);

export function CameraScreen() {
  const [scannerOpen, setScannerOpen] = useState(false);
  const scanZoom = useSharedValue(1.5);
  const [scanFocus, setScanFocus] = useState(0);
  const [remoteSession] = useState(createRemoteCameraSession);
  const remote = useSyncExternalStore(remoteSession.subscribeControls, remoteSession.getControls);
  const hostOnly = () => Alert.alert('請在拍攝端操作', '這個功能需要在拍攝手機上開啟。');
  const remoteOverrides = remote ? remoteCameraControlProps(remote, hostOnly) : undefined;
  const remoteScanner = remoteCamera && <RemoteScannerButton session={remoteSession} viewing={!!remote} />;

  const insets = useSafeAreaInsets();
  const window = useWindowDimensions();
  const [guideRequested, setGuideRequested] = useState(false);
  const [captureHeaderBottom, setCaptureHeaderBottom] = useState(0);
  const [dockHeight, setDockHeight] = useState(212);
  const [bannerHeight, setBannerHeight] = useState(insets.top + 41);
  const [saveNotice, setSaveNotice] = useState<'saved' | null>(null);
  useEffect(() => {
    if (!saveNotice) return;
    const timer = setTimeout(() => setSaveNotice(null), 2600);
    return () => clearTimeout(timer);
  }, [saveNotice]);
  const trial = usePremiumTrial();
  const {requireAccess, recordExport} = trial;


  const [foodComposition, setFoodComposition] = useState<FoodComposition | null>(null);
  const [detectedFoodAngle, setDetectedFoodAngle] = useState<FoodAngle>();

  const [preferencesHydrated, setPreferencesHydrated] = useState(false);

  const readyRef = useRef(false);
  const captureLock = useRef(false);
  const editExportLock = useRef(false);
  const permissionRequestedRef = useRef(false);
  const [appActive, setAppActive] = useState(AppState.currentState === 'active');
  const recordFromShutter = useRef(false);
  const [exposureWarningsOnly, setExposureWarningsOnly] = useState(false);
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
  const [videoMode, setVideoMode] = useState<{audio: boolean} | null>(null);
  const landscapePhoto = Platform.OS === 'android' && window.width > window.height && !videoMode;
  const [landscapeToolsVisible, setLandscapeToolsVisible] = useState(false);
  const [landscapeShutterEdge, setLandscapeShutterEdge] = useState<'left' | 'right'>('right');
  useEffect(() => {
    if (!landscapePhoto) setLandscapeToolsVisible(false);
  }, [landscapePhoto]);
  useEffect(() => {
    if (!landscapePhoto || !appActive) return;
    const bridge = NativeModules.PoseDetectorModule as {landscapeShutterEdge?: () => Promise<'left' | 'right' | null>} | undefined;
    if (!bridge?.landscapeShutterEdge) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function readShutterEdge() {
      const edge = await bridge?.landscapeShutterEdge?.().catch(() => null);
      if (!active) return;
      if (edge) setLandscapeShutterEdge(edge);
      timer = setTimeout(readShutterEdge, 250);
    }
    readShutterEdge();
    return () => {active = false; clearTimeout(timer);};
  }, [landscapePhoto, appActive]);
  const [videoGuides, setVideoGuides] = useState(true);
  const [videoTrackingAvailable, setVideoTrackingAvailable] = useState(true);
  const [videoTrackingAttached, setVideoTrackingAttached] = useState(true);
  const [videoHint, setVideoHint] = useState('');
  const [viewfinderSize, setViewfinderSize] = useState({width: 0, height: 0});
  const microphone = useMicrophonePermission();
  const [videoAudio, setVideoAudio] = useState(false);
  const [changingMicrophone, setChangingMicrophone] = useState(false);
  const microphoneRequest = useRef(false);

  const cameraPreviewRef = useRef<CameraRef>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraRestartRequest, setCameraRestartRequest] = useState(0);
  const [zoomCapabilities, setZoomCapabilities] = useState<ZoomCapabilities | null>(null);

  const markStopped = useCallback(() => {
    readyRef.current = false;
    setCameraReady(false);
  }, []);

  const markConfigured = useCallback(() => {
    readyRef.current = true;
    setCameraReady(true);
    setCameraError('');
  }, []);

  const handleCameraError = useCallback((error: Error) => {
    markStopped();
    setFlashEnabled(false);
    if (isCameraTransitionError(error)) {
      return;
    }
    setCameraError(friendlyCameraError(error, '相機無法啟動，請稍後再試。'));
  }, [markStopped]);

  const restartCamera = useCallback(() => {
    markStopped();
    setCameraError('');
    setFlashEnabled(false);
    setCameraRestartRequest(value => value + 1);
  }, [markStopped]);

  const recoverCaptureError = useCallback((error: unknown) => {
    if (!isCameraTransitionError(error)) return false;
    // Restart only the session. Retrying capture could create a duplicate photo.
    restartCamera();
    return true;
  }, [restartCamera]);

  const [filterIndex, setFilterIndex] = useState(0);
  const [activeScenarioId, setActiveScenarioId] =
    useState<string | null>(null);

  const [filterStrength, setFilterStrength] = useState(1);
  // A paired controller can select a filter before this phone opens its filter panel.
  useEffect(() => { loadFilterLibrary(); }, []);
  const shutterFilter = useRef({index: filterIndex, strength: filterStrength});
  const [capturedFilter, setCapturedFilter] = useState<typeof shutterFilter.current>();
  useEffect(() => {
    shutterFilter.current = {index: filterIndex, strength: filterStrength};
  }, [filterIndex, filterStrength]);
  const [position, setPosition] =
    useState<'back' | 'front'>('back');

  const [flashEnabled, setFlashEnabled] = useState(false);

  const [guideVisible, setGuideVisible] = useState(true);
  const [silhouetteVisible, setSilhouetteVisible] = useState(true);
  const [silhouetteLocked, setSilhouetteLocked] = useState(true);

  const [followZoom, setFollowZoom] = useState(false);

  const [pose, setPose] =
    useState<SilhouetteDefinition['variant']>('full-body');

  const [
    silhouetteRotationOffset,
    setSilhouetteRotationOffset,
  ] = useState(0);

  const [silhouetteResetKey, setSilhouetteResetKey] = useState(0);
  const [poseCoachingRevision, setPoseCoachingRevision] = useState(0);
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

  const [isCapturing, setIsCapturing] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);

  /**
   * 是否目前正在使用「智慧構圖」。
   *
   * 不直接用 guideVisible / silhouetteVisible 判斷，
   * 因為使用者也可能手動使用構圖或輪廓。
   */
  const livePeople = useRef<{faces: NormalizedFaceBounds[]; at: number}>({faces: [], at: -Infinity});
  const liveBody = useRef<{pose: Awaited<ReturnType<typeof detectPose>>; at: number} | null>(null);

  const [shotRange, setShotRange] = useState<ShotRange>('auto');
  const [smartCompositionActive, setSmartCompositionActive] =
    useState(false);

  const [detectedFaces, setDetectedFaces] =
    useState<NormalizedFaceBounds[]>([]);

  const [smartGeometry, setSmartGeometry] = useState<SmartSubjectGeometry | null>(null);
  const [smartGeometryVisible, setSmartGeometryVisible] = useState(true);
  const [smartReferencePose, setSmartReferencePose] = useState(false);
  const smartCompositionRuntimeRef = useRef(createSmartCompositionRuntime());
  const iosSelectedPose = Platform.OS === 'ios';
  const usesSelectedPose = iosSelectedPose || smartReferencePose;
  const androidSmartComposition = Platform.OS === 'android' && smartCompositionActive;
  const canAdjustSmartPose = androidSmartComposition
    ? smartReferencePose || Boolean(smartGeometry?.pose) ||
      smartCompositionRuntimeRef.current.tracking.subject !== null || detectedFaces.length > 0
    : iosSelectedPose && smartCompositionActive;
  const visibleSilhouette = smartCompositionActive && !usesSelectedPose
    ? smartGeometryVisible && (smartGeometry !== null || canAdjustSmartPose)
    : silhouetteVisible;

  const [previewChoice, setPreviewChoice] = useState<CompositionRecommendation>();
  const [recommendations, setRecommendations] =
    useState<CompositionRecommendation[]>([]);
  const currentChoice = previewChoice && recommendations.includes(previewChoice) ? previewChoice : recommendations[0];
  const [recommendedPosePersonCount, setRecommendedPosePersonCount] = useState<number | null>(null);
  const [smartHint, setSmartHint] = useState('');
  const [autoCaptureEnabled, setAutoCaptureEnabled] = useState(false);
  const selectedPose = poseCatalog.find(item => item.id === pose) ?? poseCatalog[0];
  const [guideOnly, setGuideOnly] = useState(false);
  const priorChoices = useRef<CompositionRecommendation[]>([]);
  const manualCapturePose = (androidSmartComposition && guideOnly) || requiresManualShutter(pose) || (smartCompositionActive && usesSelectedPose &&
    usesSpaceFraming(compositionTemplates[templateIndex]) && spacePeople(selectedPose) > 1);
  const [autoShutterAcknowledgement, setAutoShutterAcknowledgement] = useState<{id: string; cancelled: boolean}>();
  const autoCaptureArmedAt = useRef(Infinity);
  const lastAutoCaptureAt = useRef(-Infinity);
  const autoCaptureDeadline = useRef(0);
  const lastEligibleAutoFrame = useRef(-Infinity);
  const [autoCountdown, setAutoCountdown] = useState(0);
  const clearAutoCountdown = useCallback(() => {
    lastEligibleAutoFrame.current = -Infinity;
    autoCaptureDeadline.current = 0;
    setAutoCountdown(0);
  }, []);
  const [sceneDetectionNotice, setSceneDetectionNotice] = useState('');
  const sceneAnalysis = useRef<ReturnType<typeof sceneAnalysisGate.start>>(undefined);
  const cancelSceneAnalysis = useCallback(() => {
    sceneAnalysis.current?.revoke();
    sceneAnalysis.current = undefined;
  }, []);
  const expireTracking = useCallback(() => {
    setDetectedFaces(faces => faces.length ? [] : faces);
    setSmartHint('');
    clearAutoCountdown();
  }, [clearAutoCountdown]);
  const liveGuidance = useMemo(() => createGuidanceExpiry(expireTracking), [expireTracking]);
  const sceneGuidance = useMemo(() => createGuidanceExpiry(() =>
    setSmartGeometry(value => value?.pose ? (value.edges.length ? {...value, pose: null} : null) : value)), []);

  const resetSmartComposition = useCallback(() => {
    setSelectedSmartPose(null);
    cancelSceneAnalysis();
    liveGuidance.clear();
    sceneGuidance.clear();
    setIsDetecting(false);
    resetSmartCompositionRuntime(smartCompositionRuntimeRef.current);
    const reset = createSmartCompositionResetState();
    setSmartCompositionActive(reset.smartCompositionActive);
    setDetectedFaces(reset.detectedFaces);
    setSmartGeometry(reset.smartGeometry);
    setGuideOnly(false);
    setSmartReferencePose(false);
    autoCaptureArmedAt.current = Infinity;
    clearAutoCountdown();
    setAutoCaptureEnabled(false);
    setRecommendations(reset.recommendations);
    setRecommendedPosePersonCount(null);
    setSmartHint(reset.smartHint);
    setSceneDetectionNotice(reset.sceneDetectionNotice);
    setSilhouetteLocked(reset.silhouetteLocked);
  }, [cancelSceneAnalysis, clearAutoCountdown, liveGuidance, sceneGuidance]);

  const [pendingPhotoPath, setPendingPhotoPath] =
    useState<string | null>(null);

  const importedPhotoIdentity = useRef<{path: string; photoId: string} | null>(null);
  const [importedPhotoPath, setImportedPhotoPath] = useState<string | null>(null);
  const photoPicker = Platform.OS === 'android' ? NativeModules.BFCamPhotoPicker as
    {pinDraft(path: string): Promise<string>; clearDraftSource(): void;
      captureMetadata?(source: string, target: string): Promise<void>;
      copyMetadata(source: string, target: string, location: boolean): Promise<boolean>;
      pickPhoto(): Promise<{path: string; photoId: string} | string | null>; removePhoto(path: string): void;
      removeExportedPhoto?(path: string): void; saveExportedPhoto?(path: string): Promise<void>; exportPhotoId(path: string): Promise<string>} | undefined : undefined;
  const [initialDraft, setInitialDraft] = useState<EditorDraft | null>(null);
  const [restoring, setRestoring] = useState(Boolean(photoPicker?.pinDraft));
  const [draftSource, setDraftSource] = useState<Promise<string>>();
  const pinDraft = useCallback((path: string) => {
    if (!photoPicker?.pinDraft) return;
    const task = photoPicker.pinDraft(path);
    task.catch(() => undefined); // Editor reports recovery errors without blocking export.
    setDraftSource(task);
  }, [photoPicker]);
  useEffect(() => {
    if (!photoPicker?.pinDraft) return;
    let active = true;
    const restore = async () => {
      const draft = await loadEditorDraft();
      if (!draft || !active || !draft.path.endsWith('/editor-draft.jpg')) return;
      const path = await photoPicker.pinDraft(draft.path);
      if (!active) return;
      const recovery = await consumeExportRecovery().catch(() => null);
      if (!active) return;
      importedPhotoIdentity.current = {path, photoId: draft.photoId ?? path};
      if (draft.imported) setImportedPhotoPath(path);
      setInitialDraft(draft);
      setDraftSource(Promise.resolve(path));
      setPendingPhotoPath(path);
      if (recovery?.sourcePath === path) Alert.alert('已恢復編輯', '上次輸出未完成，請重新儲存或分享。');
    };
    restore().catch(() => {
      if (active) Alert.alert('草稿無法恢復');
    }).finally(() => {if (active) setRestoring(false);});
    return () => {active = false;};
  }, [photoPicker]);
  const exportCancelled = useRef(false);
  const [exportProgress, setExportProgress] = useState(0);
  const checkpoint = useCallback(async (progress: number) => {
    setExportProgress(progress);
    await new Promise<void>(resolve => setTimeout(resolve, 0));
    if (exportCancelled.current) throw new Error('已取消輸出');
  }, []);
  const finishRender = useCallback(async (source: string, output: string, options: PhotoExportOptions) => {
    await checkpoint(.9);
    if (options.preserveMetadata) {
      if (!await photoPicker?.copyMetadata(source, output, options.includeLocation === true)) {
        throw new Error('無法保留照片資訊');
      }
    }
    await checkpoint(1);
  }, [checkpoint, photoPicker]);
  const removeTemporaryJpeg = useCallback((path: string) => {
    try { photoPicker?.removeExportedPhoto?.(path); }
    catch { /* Cache cleanup must not change the operation result. */ }
  }, [photoPicker]);
  useEffect(() => {
    if (!importedPhotoPath) return;
    return () => photoPicker?.removePhoto(importedPhotoPath);
  }, [importedPhotoPath, photoPicker]);
  const publishPhoto = useCallback(async (path: string) => {
    if (Platform.OS === 'android' && Platform.Version >= 29 && photoPicker?.saveExportedPhoto) {
      await photoPicker.saveExportedPhoto(path);
    } else {
      await CameraRoll.saveAsset(path.startsWith('file://') ? path : `file://${path}`, {type: 'photo', album: 'BFCam'});
    }
  }, [photoPicker]);
  const publishRemotePhoto = useCallback(async (path: string) => {
    if (!photoPicker) throw new Error('無法儲存');
    const photoId = await photoPicker.exportPhotoId(path);
    await publishPhoto(path);
    return {photoId, addedToAlbum: true};
  }, [photoPicker, publishPhoto]);
  const closePhotoEditor = useCallback(() => {
    if (pendingPhotoPath && !importedPhotoPath) removeTemporaryJpeg(pendingPhotoPath);
    clearEditorDraft().catch(() => undefined);
    photoPicker?.clearDraftSource?.();
    setInitialDraft(null);
    setDraftSource(undefined);
    importedPhotoIdentity.current = null;
    setImportedPhotoPath(null);
    setPendingPhotoPath(null);
  }, [importedPhotoPath, pendingPhotoPath, photoPicker, removeTemporaryJpeg]);
  const openPhotoLibrary = async () => {
    if (!photoPicker || captureLock.current) return;
    captureLock.current = true;
    clearAutoCountdown();
    try {
      const picked = await photoPicker.pickPhoto();
      if (!picked) return;
      const path = typeof picked === 'string' ? picked : picked.path;
      importedPhotoIdentity.current = typeof picked === 'string' ? null : picked;
      resetSmartComposition();
      setImportedPhotoPath(path);
      pinDraft(path);
      setPendingPhotoPath(path);
    } catch (error) {
      Alert.alert('無法開啟相簿', friendlyCameraError(error, '請再選一次照片。'));
    } finally {
      captureLock.current = false;
    }
  };

  const inlineTrial = Platform.OS === 'android' && !landscapePhoto && !videoMode && !!(photoPicker || remote);
  const trialPanel = <PremiumTrialPanel compact={inlineTrial || !!pendingPhotoPath} billing={trial.billing} topInset={!pendingPhotoPath} remaining={trial.remaining} status={trial.status}
    visible={trial.plansVisible} unlimited={trial.unlimited} redeemCode={trial.redeemCode} onOpen={() => {trial.setPlansVisible(true); trial.billing.refresh();}}
    onClose={() => trial.setPlansVisible(false)} onRetry={trial.reload} />;

  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [isSharingEdit, setIsSharingEdit] = useState(false);

  const permission = useCameraPermission();
  const {canRequestPermission, requestPermission} = permission;
  const permissionInFlight = useRef(false);
  const [requestingPermission, setRequestingPermission] = useState(false);
  const askCameraPermission = useCallback(async () => {
    if (permissionInFlight.current || !canRequestPermission) return;
    permissionRequestedRef.current = true;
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
  }, [canRequestPermission, requestPermission]);

  const [useSeparateUltraWide, setUseSeparateUltraWide] = useState(false);
  const [useSeparateTelephoto, setUseSeparateTelephoto] = useState(false);
  const requestedMainZoom = useRef<number | null>(null);
  const cameraDevices = useCameraDevices();
  const scanDevice = useCameraDevice('back', {physicalDevices: ['wide-angle']});
  const separateUltraWide = cameraDevices.find(candidate => candidate.position === 'back' && candidate.type === 'ultra-wide-angle' && !candidate.isVirtualDevice);
  const separateTelephoto = cameraDevices.find(candidate => candidate.position === 'back' && candidate.type === 'telephoto' && !candidate.isVirtualDevice);
  const wideDevice = cameraDevices.find(candidate => candidate.position === 'back' && candidate.type === 'wide-angle' && !candidate.isVirtualDevice);
  const preferredDevice = useCameraDevice(
    position,
    position === 'back'
      ? {physicalDevices: ['ultra-wide-angle', 'wide-angle', 'telephoto']}
      : undefined,
  );
  const telephotoActive = position === 'back' && useSeparateTelephoto && !!separateTelephoto;
  const device = telephotoActive ? separateTelephoto
    : position === 'back' && useSeparateUltraWide && separateUltraWide ? separateUltraWide : preferredDevice;
  const autoFoodAngle = !videoMode && appActive && !!device && foodComposition?.angle === 'auto';
  useEffect(() => {
    setDetectedFoodAngle(undefined);
    if (!autoFoodAngle) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    let previous: FoodAngle | undefined;
    async function sample() {
      const z = await readFoodGravity();
      if (stopped) return;
      previous = z === null ? undefined : foodAngleFromGravity(z, position, previous);
      setDetectedFoodAngle(previous);
      timer = setTimeout(sample, 650);
    }
    sample();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [autoFoodAngle, position]);

  const photoOutput = usePhotoOutput({
    qualityPrioritization: 'balanced',
  });
  const videoTarget = recordingResolution === '1080p' ? CommonResolutions.FHD_16_9 : CommonResolutions.HD_16_9;
  const videoOutput = useVideoOutput({targetResolution: videoTarget, enableAudio: videoMode?.audio ?? false, fileType: 'mp4'});
  const returnToPhotoMode = useCallback(() => {
    markStopped();
    setCameraError('');
    recordFromShutter.current = false;
    setVideoMode(null);
  }, [markStopped]);
  const finishVideoSave = useCallback(() => {
    if (videoMode) returnToPhotoMode();
    setSaveNotice('saved');
  }, [returnToPhotoMode, videoMode]);
  const finishVideoSaveFailure = useCallback(() => {
    if (videoMode) returnToPhotoMode();
  }, [returnToPhotoMode, videoMode]);
  const video = useVideoRecording(videoOutput, captureLock, appActive && videoMode !== null && cameraReady,
    readyRef, finishVideoSave, finishVideoSaveFailure);
  const {state: videoState, start: startVideo} = video;
  useEffect(() => {
    if (!appActive) recordFromShutter.current = false;
    if (!recordFromShutter.current || !videoMode || !cameraReady || videoState !== 'idle') return;
    recordFromShutter.current = false;
    startVideo();
  }, [appActive, cameraReady, videoMode, videoState, startVideo]);
  const videoBusy = video.state !== 'idle' && video.state !== 'saveFailed';
  const onPreviewConfigured = useCallback(() => {
    if (Platform.OS === 'android' && videoMode && !videoBusy) {
      const action = videoResolutionAction(videoTarget, videoOutput.currentResolution, videoTrackingAttached);
      if (action !== 'ready') {
        markStopped();
        if (action === 'retryWithoutTracking') {
          setVideoTrackingAvailable(false);
          setVideoTrackingAttached(false);
          setVideoHint('');
        } else {
          recordFromShutter.current = false;
          setCameraError('無法使用此解析度，請切換解析度或鏡頭。');
        }
        return;
      }
    }
    markConfigured();
  }, [markConfigured, markStopped, videoBusy, videoMode, videoOutput, videoTarget, videoTrackingAttached]);
  useEffect(() => {
    if (!videoTrackingAvailable && !videoBusy) setVideoTrackingAttached(false);
  }, [videoBusy, videoTrackingAvailable]);

  const openVideoMode = async (startImmediately = false) => {
    if (video.state === 'saveFailed') {
      Alert.alert('影片尚未儲存', '請先處理上一段影片。');
      return;
    }
    if (captureLock.current || !readyRef.current) return;
    captureLock.current = true;
    try {
      if (Platform.OS === 'android' && Platform.Version <= 28 &&
        await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE) !== PermissionsAndroid.RESULTS.GRANTED) {
        Alert.alert('需要相簿寫入權限才能儲存影片。');
        return;
      }
      const audio = videoAudio && microphone.hasPermission;
      markStopped();
      setCameraError('');
      setFlashEnabled(false);
      resetSmartComposition();
      setVideoTrackingAvailable(true);
      setVideoTrackingAttached(true);
      setVideoHint('');
      recordFromShutter.current = startImmediately;
      setVideoMode({audio});
    } catch {
      Alert.alert('錄影失敗，請再試一次。');
    } finally {
      captureLock.current = false;
    }
  };

  const flipCamera = () => {
    if (captureLock.current) return;
    markStopped();
    resetSmartComposition();
    setVideoHint('');
    setPosition(value => value === 'back' ? 'front' : 'back');
    setUseSeparateUltraWide(false);
    setUseSeparateTelephoto(false);
    requestedMainZoom.current = null;
    setFlashEnabled(false);
  };

  useEffect(() => {
    setZoomCapabilities(null);
    setFlashEnabled(false);
  }, [device?.id]);

  const detectorOptions = useMemo(
    () => ({
      performanceMode: 'fast' as const,
      minFaceSize: 0.1,
    }),
    [],
  );

  const imageFaceDetector =
    useImageFaceDetector(detectorOptions);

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
        setSilhouetteAnchor({x: hydratedTemplate.silhouette.x, y: hydratedTemplate.silhouette.y});

        setFoodComposition(preferences.foodComposition ?? null);
        setPose(preferences.pose);
        setPoseRecommendationStyle(preferences.poseRecommendationStyle);
        setExposureWarningsOnly(preferences.exposureWarningsOnly);
        setFaceFill(preferences.faceFill);
        setLightingEnabled(preferences.lightingEnabled);
        setLightingIntroduced(preferences.lightingIntroduced);
        setRecordingResolution(preferences.recordingResolution);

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
        resetSmartComposition();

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
  }, [resetSmartComposition]);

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
      recordingResolution, foodComposition,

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
    });
    if (AppState.currentState !== 'active') flushCameraPreferencesSave();
  }, [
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
    recordingResolution, foodComposition,
    silhouetteVisible,
    templateIndex,
  ]);

  /**
   * 相機權限
   */
  useEffect(() => {
    if (canRequestPermission && !permissionRequestedRef.current) askCameraPermission();
  }, [askCameraPermission, canRequestPermission]);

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
      const active = state === 'active';
      setAppActive(active);
      if (!active) {
        cancelSceneAnalysis();
        setIsDetecting(false);
        readyRef.current = false;
        setCameraReady(false);
        setFlashEnabled(false);
        setVideoHint('');
        smartCompositionRuntimeRef.current.tracking = createLiveComposition();
      }
    });
    return () => subscription.remove();
  }, [cancelSceneAnalysis]);

  const minimumZoom = zoomCapabilities?.minimum ?? device?.minZoom ?? 1;

  const telephotoFactor = separateTelephoto?.focalLength && wideDevice?.focalLength
    ? separateTelephoto.focalLength / wideDevice.focalLength : undefined;
  const zoomDisplayFactor = (telephotoActive ? telephotoFactor : undefined) ?? zoomCapabilities?.displayFactor ?? 1;

  const maximumZoom = cameraMaximumZoom(minimumZoom,
    zoomCapabilities?.maximum ?? device?.maxZoom ?? 1, zoomDisplayFactor);

  const initialZoom = initialCameraZoom(
    minimumZoom, maximumZoom, zoomDisplayFactor,
    position === 'back' && (useSeparateUltraWide || useSeparateTelephoto),
  );

  const {pinchGesture, setZoom, zoom, zoomLevel, pinching} = useCameraZoom(
    minimumZoom,
    maximumZoom,
    initialZoom,
  );

  useEffect(() => {
    if (!cameraReady || telephotoActive || requestedMainZoom.current === null) return;
    const target = requestedMainZoom.current;
    requestedMainZoom.current = null;
    setZoom(target / zoomDisplayFactor);
  }, [cameraReady, setZoom, telephotoActive, zoomDisplayFactor]);

  const localCamera = !remote;
  const suggestingPose = !smartCompositionActive || (visibleSilhouette && usesSelectedPose);
  const filmSession = `${smartCompositionActive}/${suggestingPose}/${templateIndex}/${pose}/${poseCoachingRevision}`;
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
  const [heldScore, setHeldScore] = useState<CompositionScore | null>(null);
  const scoreDisplay = useMemo(() => createTrackingDisplay(setHeldScore), []);
  useLayoutEffect(() => {
    scoreDisplay.clear();
    return scoreDisplay.clear;
  }, [scoreDisplay, androidSmartComposition, pose, usesSelectedPose, silhouetteResetKey, templateIndex, compositionMirrored, appActive, cameraReady,
    cameraRestartRequest, device?.id, localCamera, pendingPhotoPath, position, videoMode, zoomLevel,
    viewfinderSize.width, viewfinderSize.height, isDetecting]);

  useLayoutEffect(() => {
    setIsDetecting(false);
    expireTracking();
    setSmartGeometry(null);
    smartCompositionRuntimeRef.current.tracking = createLiveComposition();
    return () => {
      cancelSceneAnalysis();
      liveGuidance.clear();
      sceneGuidance.clear();
    };
  }, [appActive, cameraReady, cameraRestartRequest, cancelSceneAnalysis, device?.id, expireTracking, landscapePhoto,
    liveGuidance, pendingPhotoPath, position, localCamera, sceneGuidance, videoMode, viewfinderSize.width, viewfinderSize.height, zoomLevel]);

  const zoomOptions = useMemo(() => cameraZoomOptions(minimumZoom, maximumZoom, zoomDisplayFactor), [maximumZoom, minimumZoom, zoomDisplayFactor]);

  const choosingPose = androidSmartComposition && !isDetecting && !recommendations.length && recommendedPosePersonCount !== null;
  const framingStage = androidSmartComposition && !isDetecting && !recommendations.length &&
    !choosingPose;
  const lineGuide = useCompositionEdgeGuide();
  const showLineScan = lineGuide.showScan;
  const framingLens = `${position}/${device?.id}/${zoomLevel}/${landscapePhoto}`;
  const {background, pending: locking, failed: lockFailed, confirm, accepts, save: saveFraming} = useFramingLock(
    framingStage ? `${pose}/${poseCoachingRevision}` : null,
    framingLens,
    cameraReady && appActive && !pinching && !videoMode && !pendingPhotoPath && !remote,
  );
  const {personOnly, backgroundAligned, backgroundOpacity, cancelBackgroundAt, observeBackground} =
    useBackgroundMatch(background?.image);
  const needsConfirmation = framingStage && !background;
  const scanZoomFrame = useCallback((image: Parameters<typeof showLineScan>[0]) => showLineScan(image, position === 'front'), [showLineScan, position]);
  const applyZoom = useCallback((fits: LineComposition[]) => {
    const best = fits[0];
    setTemplateIndex(best.templateIndex);
    setCompositionMirrored(Boolean(best.mirrorComposition));
    setSilhouetteResetKey(key => key + 1);
    setSilhouetteRotationOffset(0);
    const choices = fits.map(fit => ({
      ...fit, pose: compositionTemplates[fit.templateIndex].silhouette.variant, showSilhouette: false,
    }));
    if (priorChoices.current.length) priorChoices.current = choices;
    setRecommendations(items => items.length ? choices : items);
  }, []);
  const {reference: guideReference, observe: observeZoom, remember: rememberFits, keepTemplate} = useZoomComposition(
    smartCompositionActive && !isDetecting, framingLens, cameraReady && appActive && !pinching && !videoMode && !remote,
    background, scanZoomFrame, applyZoom,
  );

  const previewTemplate = currentChoice && smartCompositionActive
    ? fitBackground(orientComposition(compositionTemplates[currentChoice.templateIndex], currentChoice.mirrorComposition), guideReference)
    : undefined;
  const baseTemplate = useMemo(() => {
    const scene = fitBackground(orientComposition(compositionTemplates[templateIndex], compositionMirrored), smartCompositionActive ? guideReference : null);
    if (smartCompositionActive && !usesSelectedPose && usesSpaceFraming(scene)) return scene;
    return compositionForPose(scene, selectedPose, smartCompositionActive);
  }, [templateIndex, compositionMirrored, selectedPose, smartCompositionActive, usesSelectedPose, guideReference]);

  useEffect(() => {
    if (!smartCompositionActive) setShotRange('auto');
  }, [smartCompositionActive]);
  const smartPoseGuide = useSmartPoseGuide({
    range: shotRange,
    available: Platform.OS === 'android' && localCamera && cameraReady && appActive && smartCompositionActive &&
      recommendedPosePersonCount !== null && !videoMode && !pendingPhotoPath && !trial.plansVisible &&
      (!landscapePhoto || (landscapeToolsVisible && !recommendations.length)),
    session: `${device?.id}/${cameraRestartRequest}/${position}/${zoomLevel}/${viewfinderSize.width}/${viewfinderSize.height}`,
    target: {...baseTemplate.silhouette, scale: baseTemplate.subjectScale},
    style: poseRecommendationStyle,
    setStyle: setPoseRecommendationStyle,
  });
  const {active: sampleRecommendationPose, observe: observeRecommendationPose, unavailable: pauseRecommendationPose} = smartPoseGuide;
  const smartPoseFitSelected = selectedSmartPose === pose && smartCompositionActive && usesSelectedPose;
  const smartPoseFitActive = smartPoseFitSelected && silhouetteVisible && silhouetteLocked && localCamera && appActive && cameraReady && !videoMode && !pendingPhotoPath;
  const {canMeasure: canMeasureSmartPose, aligned: smartPoseAligned, observe: observeSelectedSmartPose, reset: clearSelectedSmartPoseMatch} =
    useSelectedSmartPoseMatch(smartPoseFitActive ? selectedSmartPose : null,
      `${device?.id}/${position}/${viewfinderSize.width}/${viewfinderSize.height}/${zoomLevel}`,
      poseMirrored, normalizeRotation((baseTemplate.silhouette.rotation ?? 0) + silhouetteRotationOffset));
  const recentJoints = useRef<{time: number; points: PoseLandmark[]}>({time: -Infinity, points: []});
  const sampleSelectedSmartPose = smartPoseFitActive && canMeasureSmartPose;
  useLayoutEffect(() => {
    if (!sampleRecommendationPose && !sampleSelectedSmartPose) return;
    let stopped = false;
    let current: ReturnType<typeof sceneAnalysisGate.start>;
    const sample = async () => {
      const camera = cameraPreviewRef.current;
      if (!camera || stopped || current || !readyRef.current || captureLock.current) return;
      const job = sceneAnalysisGate.start(liveAnalysisTimeout, () => {
        if (sampleRecommendationPose) pauseRecommendationPose('paused');
        clearSelectedSmartPoseMatch();
      });
      if (!job) {
        if (sceneAnalysisGate.unavailable && sampleRecommendationPose) pauseRecommendationPose('paused');
        return;
      }
      current = job;
      let path: string | undefined;
      let failed = false;
      const capturedAt = analysisNow();
      try {
        const image = await camera.takeSnapshot();
        let width: number;
        let height: number;
        try {
          if (!job.canPublish()) return;
          const scale = Math.min(1, 768 / Math.max(image.width, image.height));
          width = Math.max(1, Math.round(image.width * scale));
          height = Math.max(1, Math.round(image.height * scale));
          const thumbnail = await image.resizeAsync(width, height);
          try {
            if (!job.canPublish()) return;
            path = await thumbnail.saveToTemporaryFileAsync('jpg', 80);
          } finally { thumbnail.dispose(); }
        } finally { image.dispose(); }
        if (!job.canPublish()) return;
        const uri = `file://${path}`;
        const [poseSample, faceSample] = await Promise.allSettled([
          detectPose(uri),
          Promise.resolve().then(() => imageFaceDetector.detectFaces(uri)),
        ]);
        if (!job.canPublish()) return;
        if (poseSample.status === 'rejected') {
          failed = true;
          if (sampleRecommendationPose) pauseRecommendationPose('paused');
          clearSelectedSmartPoseMatch();
          return;
        }
        liveBody.current = {pose: poseSample.value, at: capturedAt};
        const seenFaces = faceSample.status === 'fulfilled' ? faceSample.value.length : null;
        const observation = {
          capturedAt, width, height, front: position === 'front',
          people: seenFaces === 0 && poseSample.value ? null : seenFaces,
          landmarks: poseSample.value?.landmarks ?? [],
        };
        if (sampleRecommendationPose) observeRecommendationPose(observation);
        if (sampleSelectedSmartPose) {
          recentJoints.current = {time: capturedAt, points: observation.landmarks};
          observeSelectedSmartPose(observation);
        }
      } catch {
        failed = true;
        if (job.canPublish()) {
          if (sampleRecommendationPose) pauseRecommendationPose('paused');
          clearSelectedSmartPoseMatch();
        }
      } finally {
        if (path) removeTemporaryJpeg(path);
        job.finish(failed);
        if (current === job) current = undefined;
      }
    };
    sample();
    const timer = setInterval(() => { sample(); }, 400);
    return () => {
      stopped = true;
      clearInterval(timer);
      current?.revoke();
    };
  }, [sampleRecommendationPose, sampleSelectedSmartPose, observeRecommendationPose, pauseRecommendationPose, observeSelectedSmartPose,
    clearSelectedSmartPoseMatch, device?.id, cameraRestartRequest,
    position, zoomLevel, viewfinderSize.width, viewfinderSize.height, imageFaceDetector, removeTemporaryJpeg]);



  const spacePose = usesSelectedPose && visibleSilhouette && selectedPose.category === '人物' &&
    usesSpaceFraming(baseTemplate) ? selectedPose : undefined;
  const spaceGroup = spacePose && spacePeople(spacePose) > 1;
  const coupleId = usesSelectedPose && visibleSilhouette ? coupleHalf(pose)?.id : undefined;
  const portraitId = usesSelectedPose && visibleSilhouette && isPortraitCrop(pose) ? pose : null;
  const guideFrame = smallPersonFrame(baseTemplate);
  const fixedPose = smartCompositionActive && usesSelectedPose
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

      height: fixedPose?.height ?? selectedPose.height * (baseTemplate.subjectScale ?? 1),
      width: fixedPose?.width ?? selectedPose.width * (baseTemplate.subjectScale ?? 1),

      ...guideFrame,
      rotation: normalizeRotation(
        (baseTemplate.silhouette.rotation ?? 0) +
          silhouetteRotationOffset,
      ),
    },

    description: `${baseTemplate.description} ${selectedPose.hint}`,
  };

  const samplePreviewJpeg = useCallback(async (maximumSize: number, quality: number) => {
    const camera = cameraPreviewRef.current;
    if (!camera || !cameraReady || !appActive) return null;
    const frame = await camera.takeSnapshot();
    try {
      const scale = Math.min(1, maximumSize / Math.max(frame.width, frame.height));
      const thumbnail = await frame.resizeAsync(Math.max(1, Math.round(frame.width * scale)),
        Math.max(1, Math.round(frame.height * scale)));
      try { return await thumbnail.toEncodedImageDataAsync('jpg', quality); }
      finally { thumbnail.dispose(); }
    } finally {
      frame.dispose();
    }
  }, [appActive, cameraReady]);

  const scanning = scannerOpen && video.state === 'idle';
  const edgeGuideVisible = smartCompositionActive && !isDetecting &&
    !videoMode && !scanning && !remote && appActive && cameraReady && !pendingPhotoPath && !trial.plansVisible;
  const onLineAligned = useCallback(() => Vibration.vibrate(16), []);

  const showEdgeGuide = edgeGuideVisible;
  const faceAlignment = alignmentFromFramingHint(smartHint);
  const edgeAlignment = combinedAlignment(faceAlignment, backgroundAligned, detectedFaces.length > 0);
  const [advisory, setAdvisory] = useState('');
  const currentSubject = useRef<NormalizedFaceBounds | null>(null);
  useLayoutEffect(() => {
    currentSubject.current = detectedFaces.length === 1 ? detectedFaces[0] : null;
  }, [detectedFaces]);
  const displayHint = advisory && edgeGuideVisible && detectedFaces.length === 1 ? advisory : androidSmartComposition && !detectedFaces.length && heldScore ? heldScore.hint : smartHint;
  const displayAlignment = androidSmartComposition && !detectedFaces.length && heldScore
    ? combinedAlignment(alignmentFromFramingHint(heldScore.hint), backgroundAligned, false) : edgeAlignment;
  const poseConfirmed = sampleSelectedSmartPose && smartPoseAligned && displayAlignment?.direction === 'aligned';
  const backgroundMatchAt = useRef(0);
  const updateEdgeTones = lineGuide.update;
  const updateLineGuide = useCallback((...args: Parameters<typeof updateEdgeTones>) => {
    const age = analysisNow() - (args[2] ?? analysisNow());
    const aligned = observeBackground(age < 500 ? args[0] : null, autoCaptureDeadline.current > 0);
    backgroundMatchAt.current = aligned ? Date.now() - age : 0;
    if (!aligned && autoCaptureDeadline.current) clearAutoCountdown();
    updateEdgeTones(...args);
  }, [observeBackground, updateEdgeTones, clearAutoCountdown]);

  useLayoutEffect(() => {
    updateLineGuide(null);
    setAdvisory('');
    let lastTip = '';
    if (!edgeGuideVisible) return;
    let cancelled = false;
    let sampling = false;
    const sample = async () => {
      if (sampling || captureLock.current) return;
      sampling = true;
      const capturedAt = analysisNow();
      try {
        const takeReference = accepts(capturedAt);
        const encoded = await samplePreviewJpeg(takeReference ? 960 : 128, takeReference ? 76 : 90);
        if (cancelled) return;
        if (!encoded) { updateLineGuide(null); return; }
        const data = Skia.Data.fromBytes(new Uint8Array(encoded.buffer));
        try {
          const frame = decodeCompositionFrame(data);
          if (!cancelled) {
            observeFilm(frame, capturedAt);
            const face = currentSubject.current;
            const joints = recentJoints.current;
            const next = face ? compositionAdvisory({
              face, projectedFace: face, image: frame, backgroundLocked: true,
              landmarks: capturedAt - joints.time < 1800 ? joints.points : [],
              fullBody: sampleSelectedSmartPose, projectPose: point => point,
            }) : '';
            setAdvisory(next === lastTip ? next : '');
            lastTip = next;
            const people = livePeople.current, body = liveBody.current;
            const masked = backgroundFrame(frame,
              Math.abs(capturedAt - people.at) < 500 ? people.faces : [],
              body && Math.abs(capturedAt - body.at) < 500 ? body.pose : null, []);
            if (takeReference && masked && accepts(capturedAt)) {
              const fits = showLineScan(masked, position === 'front');
              observeZoom(masked, capturedAt, fits);
              saveFraming(capturedAt, {image: masked, fits,
                uri: 'data:image/jpeg;base64,' + bytesToBase64(new Uint8Array(encoded.buffer))});
              return;
            }
            observeZoom(masked, capturedAt);
            updateLineGuide(masked, false, capturedAt);
          }
        } finally {data.dispose();}
      } catch {
        if (!cancelled) updateLineGuide(null);
      } finally {sampling = false;}
    };
    sample();
    const timer = setInterval(() => {sample();}, autoCaptureEnabled ? 250 : 500);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [accepts, saveFraming, observeZoom, showLineScan, edgeGuideVisible, autoCaptureEnabled, pose, sampleSelectedSmartPose, updateLineGuide, observeFilm, samplePreviewJpeg, position, device?.id, landscapePhoto,
    viewfinderSize.width, viewfinderSize.height, zoomLevel]);

  const sampleFilterPreview = useCallback(async () => {
    const encoded = await samplePreviewJpeg(240, 85);
    if (!encoded) return null;
    const data = Skia.Data.fromBytes(new Uint8Array(encoded.buffer));
    try { return Skia.Image.MakeImageFromEncoded(data); }
    finally { data.dispose(); }
  }, [samplePreviewJpeg]);

  const checkCoachingPose = useCallback(async () => {
    if (!readyRef.current || captureLock.current) return undefined;
    const job = sceneAnalysisGate.start(sceneAnalysisTimeout, () => {}, true, false);
    if (!job) return undefined;
    try {
      captureLock.current = true;
      let photo: Awaited<ReturnType<typeof photoOutput.capturePhoto>>;
      try {
        photo = await photoOutput.capturePhoto({flashMode: 'off', enableShutterSound: false}, {});
      } finally {
        captureLock.current = false;
      }
      let path: string;
      try {
        if (!job.canPublish()) return undefined;
        const image = await photo.toImageAsync();
        try {
          if (!job.canPublish()) return undefined;
          path = await image.saveToTemporaryFileAsync('jpg', 85);
        } finally {
          image.dispose();
        }
      } finally {
        photo.dispose();
      }
      try {
        if (!job.canPublish()) return undefined;
        const poseResult = await detectPose(path);
        return job.canPublish() ? poseResult : undefined;
      } finally {
        removeTemporaryJpeg(path);
      }
    } finally {
      job.finish();
    }
  }, [photoOutput, removeTemporaryJpeg]);

  /**
   * 拍照
   */
  const [remotePhoto, setRemotePhoto] = useRemotePhotoStatus();
  const shots = useShotSession(remoteCamera);
  const shotSaved = useRef(false);
  const capture = useCallback(async (fromRemote = false, inBurst = false, share = fromRemote) => {
    if ((fromRemote || smartCompositionActive) && !requireAccess()) {
      if (fromRemote) setRemotePhoto('failed');
      return;
    }
    if (!readyRef.current || captureLock.current) {
      return;
    }

    const captureFilter = shutterFilter.current;
    if (fromRemote) setRemotePhoto('saving');
    clearAutoCountdown();
    captureLock.current = true;
    setIsCapturing(true);

    try {
      if (
        Platform.OS === 'android' &&
        Platform.Version <= 28
      ) {
        const result =
          await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS
              .WRITE_EXTERNAL_STORAGE,
          );

        if (
          result !==
          PermissionsAndroid.RESULTS.GRANTED
        ) {
          throw new Error(
            '需要相簿寫入權限才能儲存照片。',
          );
        }
      }

      if (!readyRef.current) {
        if (fromRemote) setRemotePhoto('failed');
        return;
      }

      const photo =
        await photoOutput.capturePhoto(
          {
            enableShutterSound: Platform.OS === 'android' ? false : undefined,
            flashMode:
              flashEnabled && device?.hasFlash
                ? 'on'
                : 'off',
          },
          {},
        );

      let path: string;
      try {
        const oriented = await photo.toImageAsync();
        try {
          path = await oriented.saveToTemporaryFileAsync('jpg', 100);
          if (!fromRemote && photoPicker?.captureMetadata) {
            // The normalized JPEG loses the capture tags. Only the private
            // editor copy receives them, never an opt-out export.
            try {
              const original = await photo.saveToTemporaryFileAsync();
              await photoPicker.captureMetadata(original, path);
            } catch { /* Cameras may not supply EXIF. Keep the decoded image. */ }
          }
        } finally {
          oriented.dispose();
        }
      } finally {
        photo.dispose();
      }
      if (fromRemote) {
        try {
          const {recorded} = await saveRemotePhoto(path, captureFilter, publishRemotePhoto, recordExport, removeTemporaryJpeg, share ? shots.preview : undefined);
          if (inBurst) shotSaved.current = recorded;
          removeTemporaryJpeg(path);
          setRemotePhoto('saved');
          if (!recorded) Alert.alert('照片已儲存，體驗紀錄未完成', '請重新讀取體驗紀錄後再輸出照片。');
          return;
        } catch {
          // Keep the original available for a manual retry in the editor.
          setRemotePhoto('failed');
          Alert.alert('無法儲存', '照片已保留在修圖頁，請確認相簿權限與可用空間後再儲存。');
        }
      }
      pinDraft(path);
      setCapturedFilter(captureFilter);
      setPendingPhotoPath(path);
    } catch (error) {
      if (fromRemote) setRemotePhoto('failed');
      if (recoverCaptureError(error)) return;
      Alert.alert(
        '無法拍照',
        friendlyCameraError(error, '請稍後再試。'),
      );
    } finally {
      captureLock.current = false;
      setIsCapturing(false);
    }
  }, [
    clearAutoCountdown,
    smartCompositionActive,
    requireAccess,
    photoPicker, pinDraft, publishRemotePhoto, recordExport, removeTemporaryJpeg, setRemotePhoto, shots.preview,
    device?.hasFlash,
    flashEnabled,
    photoOutput,
    recoverCaptureError,
  ]);

  const shutterDelay = useShutterDelay(
    appActive && cameraReady && !scanning && !remote && !videoMode && !pendingPhotoPath && !trial.plansVisible,
    capture,
  );
  const burst = useBurst({
    enabled: appActive && cameraReady && !scanning && !remote && !videoMode && !pendingPhotoPath &&
      !trial.plansVisible && !shutterDelay.remaining,
    delay: shutterDelay.seconds,
    prepare: () => {
      setAutoCaptureEnabled(false);
      clearAutoCountdown();
    },
    capture, saved: shotSaved, connected: shots.connected,
  });

  const {timer: manualTimer} = shutterDelay;

  const outlinePlacementReader = useRef<SilhouettePlacementReader | null>(null);
  const remoteOutlineWriter = useRef<SilhouettePlacementWriter | null>(null);
  const registerRemoteOutlineWriter = useCallback((writer: SilhouettePlacementWriter | null) => {
    remoteOutlineWriter.current = writer;
  }, []);
  const registerOutlinePlacement = useCallback((reader: SilhouettePlacementReader | null) => {
    outlinePlacementReader.current = reader;
  }, []);

  const remoteFocusRef = useRef<((x: number, y: number) => void) | null>(null);

  const sampleRemotePreview = useCallback(async () => {
    if (!readyRef.current || (captureLock.current && video.state !== 'recording')) return null;
    const encoded = await samplePreviewJpeg(640, 60);
    return encoded ? bytesToBase64(new Uint8Array(encoded.buffer)) : null;
  }, [samplePreviewJpeg, video.state]);

  const sampleRemoteHostPreview = useCallback(async () => {
    const nativeZoom = cameraPreviewRef.current?.controller?.zoom;
    const previewZoom = typeof nativeZoom === 'number' ? nativeZoom * zoomDisplayFactor : null;
    const jpeg = await sampleRemotePreview();
    return jpeg ? {jpeg, zoom: previewZoom} : null;
  }, [sampleRemotePreview, zoomDisplayFactor]);

  const handleLiveFacesDetected = useCallback((faces: TrackedFace[]) => {
    if (videoMode ? !videoGuides || !videoTrackingAvailable : !smartCompositionActive || !smartCompositionRuntimeRef.current.faceTracking) return;
    const now = Date.now();
    const runtime = smartCompositionRuntimeRef.current;
    if (now - runtime.lastLiveFaceUpdate < 180) return;
    runtime.lastLiveFaceUpdate = now;

    if (!videoMode) {
      filmScene.current.people = faces.length;
      livePeople.current = {faces, at: analysisNow()};
    }
    if (!videoMode && (spaceGroup || coupleId)) {
      const visible = position === 'front' ? mirrorFaceBounds(faces) : faces;
      const outline = outlinePlacementReader.current?.();
      const groupTarget = spaceGroup ? spaceTarget(baseTemplate, spacePose, outline) : undefined;
      const score = spaceGroup
        ? groupTarget ? scoreFaceComposition(visible, baseTemplate, runtime.previousFramingHint, groupTarget) : null
        : scoreCoupleComposition(visible, baseTemplate, coupleFaceTargets(coupleId!, outline));
      runtime.previousFramingHint = score?.hint ?? '';
      if (Number.isFinite(lastEligibleAutoFrame.current)) clearAutoCountdown();
      if (score) {
        liveGuidance.refresh(analysisNow());
        scoreDisplay.observe(score, analysisNow());
      } else {
        liveGuidance.clear();
        scoreDisplay.clear();
      }
      setDetectedFaces(faces);
      setSmartHint(score?.hint ?? (spaceGroup ? '請讓所有人的臉都清楚入鏡。' : '請讓兩張臉都清楚入鏡。'));
      return;
    }
    const trackingFaces = !videoMode && Platform.OS === 'android' && faces.length !== 1 ? [] : faces;
    const framing = !videoMode && usesSpaceFraming(baseTemplate)
      ? spaceTarget(baseTemplate, spacePose, spacePose ? outlinePlacementReader.current?.() : undefined) : undefined;
    const tracked = updateLiveComposition(runtime.tracking, trackingFaces, now,
      videoMode ? compositionTemplates[0].silhouette : runtime.liveSilhouette ?? undefined, position === 'front',
      framing?.boxWidth !== undefined ? framing.expectedArea : undefined);
    const hint = now - tracked.hintTime <= 450 ? tracked.hint : '';
    if (videoMode) {
      setVideoHint(hint);
      return;
    }

    const trackedFace = tracked.subject && tracked.confidence >= .6 ? tracked.subject : null;
    if (trackingFaces.length > 0) liveGuidance.refresh(analysisNow());
    else liveGuidance.clear();
    const facesForScore = trackedFace ? [trackedFace] : [];
    const target = framing ?? (portraitId ? portraitFaceTarget(portraitId, outlinePlacementReader.current?.()) : undefined);
    const score = (spacePose && !framing) || (portraitId && !target) ? null : scoreFaceComposition(
      position === 'front' ? mirrorFaceBounds(facesForScore) : facesForScore,
      baseTemplate, runtime.previousFramingHint, target,
    );
    if (androidSmartComposition) {
      if (faces.length > 1) scoreDisplay.clear();
      else scoreDisplay.observe(score, analysisNow());
    }
    runtime.previousFramingHint = trackingFaces.length === 1 ? score?.hint ?? '' : '';
    setDetectedFaces(facesForScore);
    setSmartHint(androidSmartComposition
      ? faces.length === 0 ? waitingForPerson
        : trackingFaces.length !== 1 ? '請讓一張人臉入鏡。'
        : !trackedFace ? '請保持臉部穩定。'
          : score?.hint ?? '請依構圖參考線調整取景'
      : hint === '保持不動' ? (trackedFace && tracked.candidate === hint ? '構圖穩定，可以拍攝。' : '') : hint);

    if (scanning || remote || manualTimer.current !== null || trackingFaces.length !== 1 || !androidSmartComposition || !autoCaptureEnabled || manualCapturePose ||
      !silhouetteLocked || !appActive || !cameraReady || pendingPhotoPath || isCapturing ||
      isDetecting || recommendations.length || trial.plansVisible || !readyRef.current || captureLock.current ||
      !isAutoCaptureFrameReady(tracked, now, autoCaptureArmedAt.current, lastAutoCaptureAt.current)) {
      if (Number.isFinite(lastEligibleAutoFrame.current)) clearAutoCountdown();
      return;
    }
    if ((!autoCaptureDeadline.current && !backgroundAligned) || (score?.total ?? 0) < autoCaptureCompositionMinimum ||
        !autoShutterAligned(alignmentFromFramingHint(score?.hint), personOnly ? now : backgroundMatchAt.current, now)) {
      if (Number.isFinite(lastEligibleAutoFrame.current)) clearAutoCountdown();
      return;
    }

    // Require two consecutive eligible samples before the three-second countdown.
    const consecutive = now - lastEligibleAutoFrame.current <= 450;
    lastEligibleAutoFrame.current = now;
    if (!consecutive) {
      autoCaptureDeadline.current = 0;
      setAutoCountdown(0);
      return;
    }
    if (!autoCaptureDeadline.current) autoCaptureDeadline.current = now + 3000;
    const remaining = autoCaptureCountdownSeconds(autoCaptureDeadline.current, now);
    if (remaining > 0) {
      setAutoCountdown(remaining);
      return;
    }

    // Wait for a background sample taken after zero, not the previous preview.
    if (!personOnly && (cancelBackgroundAt.current !== null || backgroundMatchAt.current < autoCaptureDeadline.current)) return;
    clearAutoCountdown();

    lastAutoCaptureAt.current = now;
    autoCaptureArmedAt.current = Infinity;
    setAutoCaptureEnabled(false);
    capture();
  }, [scanning, remote, manualTimer, filmScene, personOnly, backgroundAligned, cancelBackgroundAt, androidSmartComposition, appActive, autoCaptureEnabled, baseTemplate, cameraReady, capture, clearAutoCountdown,
    isCapturing, isDetecting, liveGuidance, manualCapturePose, scoreDisplay, pendingPhotoPath, portraitId, coupleId, spacePose, spaceGroup, position, recommendations.length, silhouetteLocked,
    smartCompositionActive, trial.plansVisible, videoGuides, videoMode, videoTrackingAvailable]);

  useEffect(() => {
    if (!autoCountdown) return;
    if (scanning || remote || !androidSmartComposition || !autoCaptureEnabled || manualCapturePose || !silhouetteLocked || !appActive ||
      !cameraReady || videoMode || pendingPhotoPath || trial.plansVisible) {
      clearAutoCountdown();
      return;
    }
    const watchdog = setInterval(() => {
      const now = Date.now();
      const backgroundLost = now - backgroundMatchAt.current >= 1000 ||
        (cancelBackgroundAt.current !== null && now >= cancelBackgroundAt.current);
      if (now - lastEligibleAutoFrame.current > 450 || (!personOnly && backgroundLost)) clearAutoCountdown();
    }, 100);
    return () => clearInterval(watchdog);
  }, [scanning, remote, androidSmartComposition, personOnly, cancelBackgroundAt, appActive, autoCaptureEnabled, autoCountdown, cameraReady, clearAutoCountdown,
    manualCapturePose, pendingPhotoPath, silhouetteLocked, trial.plansVisible, videoMode]);

  /**
   * 儲存編輯完成照片
   */
  const saveEdit = useCallback(
    async (
      edit: number[],
      geometry: PhotoGeometry,
      retouch: RetouchSettings,
      options: PhotoExportOptions,
    ) => {
      if (
        !pendingPhotoPath ||
        isSavingEdit ||
        editExportLock.current
      ) {
        return;
      }

      const imported = importedPhotoIdentity.current;
      const photoId = imported?.path === pendingPhotoPath ? imported.photoId : pendingPhotoPath;
      if (!requireAccess(photoId)) return;
      editExportLock.current = true;
      exportCancelled.current = false;
      setExportProgress(0);
      setIsSavingEdit(true);

      let outputPath: string | undefined;
      try {
        if (Platform.OS === 'android' && Platform.Version <= 28 &&
          await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE) !== PermissionsAndroid.RESULTS.GRANTED) {
          Alert.alert('無法儲存', '需要相簿寫入權限才能儲存照片。');
          return;
        }
        if (draftSource) {
          const stored = await draftSource.catch(() => null);
          if (stored) await markExportStarted('save', stored).catch(() => undefined);
        }
        outputPath = await saveEditedPhoto(
            pendingPhotoPath,
            edit,
            geometry,
            retouch,
            {...options, checkpoint},
          );
        await finishRender(pendingPhotoPath, outputPath, options);

        await publishPhoto(outputPath);

        let trialRecordFailed = false;
        try { await recordExport(photoId); }
        catch { trialRecordFailed = true; }
        closePhotoEditor();

        if (trialRecordFailed) {
          Alert.alert('拍攝完成', '照片已儲存到 BFCam 相簿，但體驗紀錄未能保存；請重新讀取紀錄後再輸出照片。');
        } else if (importedPhotoPath) {
          Alert.alert('已儲存', '照片已另存至 BFCam 相簿，原始相簿照片保持不變。');
        } else setSaveNotice('saved');
      } catch (error) {
        if (exportCancelled.current) return;
        Alert.alert(
          '無法儲存',
          friendlyCameraError(error, '請稍後再試。'),
          [{text: '繼續編輯', style: 'cancel'}, {text: '立即重試', onPress: () => { saveEdit(edit, geometry, retouch, options); }}],
        );
      } finally {
        if (outputPath) removeTemporaryJpeg(outputPath);
        clearExportRecovery().catch(() => undefined);
        editExportLock.current = false;
        setIsSavingEdit(false);
      }
    },
    [checkpoint, draftSource, finishRender, importedPhotoPath, closePhotoEditor, isSavingEdit, pendingPhotoPath, publishPhoto, removeTemporaryJpeg, requireAccess, recordExport],
  );

  /**
   * 分享照片
   */
  const shareEdit = useCallback(
    async (
      edit: number[],
      geometry: PhotoGeometry,
      retouch: RetouchSettings,
      options: PhotoExportOptions,
    ) => {
      if (
        !pendingPhotoPath ||
        isSharingEdit ||
        editExportLock.current
      ) {
        return;
      }

      const imported = importedPhotoIdentity.current;
      const photoId = imported?.path === pendingPhotoPath ? imported.photoId : pendingPhotoPath;
      if (!requireAccess(photoId)) return;
      editExportLock.current = true;
      exportCancelled.current = false;
      setExportProgress(0);
      setIsSharingEdit(true);
      let outputPath: string | undefined;
      let shared = false;
      try {
        if (draftSource) {
          const stored = await draftSource.catch(() => null);
          if (stored) await markExportStarted('share', stored).catch(() => undefined);
        }
        outputPath = await saveEditedPhoto(
            pendingPhotoPath,
            edit,
            geometry,
            retouch,
            {...options, checkpoint},
          );
        await finishRender(pendingPhotoPath, outputPath, options);

        const result = await Share.open({
          title: translate('分享 BFCam-男友相機照片'),
          url: `file://${outputPath}`,
          type: 'image/jpeg',
          failOnCancel: false,
        });
        shared = result.success && !result.dismissedAction;
        if (shared) {
          try { await recordExport(photoId); }
          catch { Alert.alert('分享已完成', '體驗紀錄未能保存，請重新讀取紀錄後再輸出照片。'); }
        }
      } catch (error) {
        if (exportCancelled.current) return;
        Alert.alert(
          '無法分享',
          friendlyCameraError(error, '請稍後再試。'),
        );
      } finally {
        if (outputPath && outputPath !== pendingPhotoPath) {
          // A receiving app may open the URI after the chooser returns.
          const temporary = outputPath;
          if (shared) setTimeout(() => removeTemporaryJpeg(temporary), 10 * 60 * 1000);
          else removeTemporaryJpeg(temporary);
        }
        clearExportRecovery().catch(() => undefined);
        editExportLock.current = false;
        setIsSharingEdit(false);
      }
    },
    [checkpoint, draftSource, finishRender, isSharingEdit, pendingPhotoPath, requireAccess, recordExport, removeTemporaryJpeg],
  );

  /**
   * 智慧構圖偵測
   */
  const detectComposition = useCallback(async () => {
    if (!requireAccess()) return;
    if (
      !readyRef.current ||
      captureLock.current
    ) {
      return;
    }

    const job = sceneAnalysisGate.start(sceneAnalysisTimeout, () => {
      setIsDetecting(false);
      setSceneDetectionNotice(compositionAnalysisUnavailable);
    }, true);
    if (!job) {
      if (!sceneAnalysis.current?.canPublish()) setSceneDetectionNotice(compositionAnalysisUnavailable);
      return;
    }
    usage.record('smart');
    sceneAnalysis.current = job;
    setSelectedSmartPose(null);
    setSceneDetectionNotice('');
    if (landscapePhoto) setLandscapeToolsVisible(true);

    setFoodComposition(null);
    setSmartGeometry(null);
    setGuideOnly(false);
    setSmartReferencePose(false);
    autoCaptureArmedAt.current = autoCaptureEnabled ? Date.now() : Infinity;
    setDetectedFaces([]);
    setRecommendations([]);
    setRecommendedPosePersonCount(null);
    resetSmartCompositionRuntime(smartCompositionRuntimeRef.current);
    liveGuidance.clear();
    sceneGuidance.clear();
    setIsDetecting(true);

    let path: string | undefined;
    let failed = false;
    try {
      if (__DEV__) await debugCompositionAnalysis();
      if (!job.canPublish() || !readyRef.current || captureLock.current) return;
      const capturedAt = analysisNow();
      captureLock.current = true;
      let photo: Awaited<ReturnType<typeof photoOutput.capturePhoto>>;
      try {
        photo = await photoOutput.capturePhoto({flashMode: 'off', enableShutterSound: false}, {});
      } finally {
        captureLock.current = false;
      }
      let imageSize: {width: number; height: number};
      try {
        if (!job.canPublish()) return;
        const oriented = await photo.toImageAsync();
        try {
          if (!job.canPublish()) return;
          imageSize = {width: oriented.width, height: oriented.height};
          path = await oriented.saveToTemporaryFileAsync('jpg', 90);
        } finally {
          oriented.dispose();
        }
      } finally {
        photo.dispose();
      }

      if (!job.canPublish()) return;
      const uri = `file://${path}`;
      const [
        facesResult,
        poseResult,
        labelsResult,
        objectsResult,
        geometryResult,
        gravityResult,
      ] = await Promise.allSettled([
        Promise.resolve().then(() => imageFaceDetector.detectFaces(uri)),
        detectPose(uri),
        detectImageLabels(uri),
        detectSceneObjects(uri),
        sampleGeometry(uri),
        readFoodGravity(),
      ]);

      if (!job.canPublish()) return;
      const faces =
        facesResult.status === 'fulfilled'
          ? facesResult.value
          : [];

      const bounds =
        faces.map(face => face.bounds);

      const nextPose =
        poseResult.status === 'fulfilled'
          ? poseResult.value
          : null;

      const labelDetection = labelsResult.status === 'fulfilled'
        ? labelsResult.value
        : {status: 'failed' as const, labels: [], message: '場景辨識失敗，人物智慧構圖仍可使用'};
      const labels = labelDetection.labels;
      const objectDetection = objectsResult.status === 'fulfilled' ? objectsResult.value : {status: 'failed', objects: []};
      setSceneDetectionNotice([
        labelDetection.status === 'available' ? '' : labelDetection.message,
        objectDetection.status === 'available' ? '' : '景物位置辨識暫不可用，本次提供基本構圖建議',
      ].filter(Boolean).join('；'));
      const geometryImage = geometryResult.status === 'fulfilled' ? geometryResult.value : null;
      const skeleton = detectedSkeleton(nextPose);
      const normalizedFaces = normalizeFaceBounds(bounds, imageSize.width, imageSize.height);
      const backgroundImage = backgroundFrame(geometryImage, normalizedFaces, nextPose, objectDetection.objects);
      const reference = {uri: null, fits: showLineScan(backgroundImage, position === 'front')};
      const personPoints = [
        ...normalizedFaces.map(face => ({x: face.x + face.width / 2, y: face.y + face.height / 2})),
        ...(skeleton?.landmarks.filter(point => point.confidence >= .55) ?? []),
      ];
      const sceneObjects = objectDetection.objects.filter(object =>
        !object.labels.some(label => /^(person|people|man|woman|boy|girl)$/i.test(label.text))
        && !personPoints.some(point => point.x >= object.x && point.x <= object.x + object.width
          && point.y >= object.y && point.y <= object.y + object.height));
      const edges = geometryImage ? traceObjectEdges(geometryImage, sceneObjects) : [];
      const geometry = skeleton || edges.length
        ? {width: imageSize.width, height: imageSize.height, pose: skeleton, edges} : null;
      rememberFits(reference.fits);
      const nextRecommendations = buildSubjectRecommendations({
        faces: bounds, width: imageSize.width, height: imageSize.height,
        pose: nextPose, labels, objects: objectDetection.objects, mirrored: position === 'front',
        geometryImage: backgroundImage,
        cameraGravityZ: gravityResult.status === 'fulfilled' ? gravityResult.value : null,
        faceAngles: faces.length === 1 ? {yaw: faces[0].yawAngle} : undefined,
      });
      if (!nextRecommendations.length) {
        resetSmartComposition();
        Alert.alert('尚未辨識拍攝主題', '請讓人物、風景或其他主體清楚出現在畫面中，再重新分析；也可以手動選擇構圖。');
        return;
      }
      const freshSkeleton = skeleton && sceneGuidance.refresh(capturedAt);
      setSmartGeometry(geometry && (freshSkeleton || edges.length)
        ? {...geometry, pose: freshSkeleton ? skeleton : null} : null);
      setSmartGeometryVisible(!landscapePhoto);

      const allowLateFace = Platform.OS === 'android';
      smartCompositionRuntimeRef.current.faceTracking = !landscapePhoto && (allowLateFace || normalizedFaces.length === 1)
        && nextRecommendations[0]?.showSilhouette !== false
        && !nextRecommendations[0]?.pose.startsWith('person-with-');
      const project = makeCoverProjection(imageSize, viewfinderSize);
      const previewFaces = normalizedFaces.flatMap(face => {
        const topLeft = project(face);
        const bottomRight = project({x: face.x + face.width, y: face.y + face.height});
        const x = Math.max(0, topLeft.x);
        const y = Math.max(0, topLeft.y);
        const width = Math.min(1, bottomRight.x) - x;
        const height = Math.min(1, bottomRight.y) - y;
        return width > 0 && height > 0 ? [{x, y, width, height}] : [];
      });
      const freshSubject = liveGuidance.refresh(capturedAt);
      if (freshSubject) setDetectedFaces(previewFaces);
      const displayFaces = position === 'front' ? mirrorFaceBounds(previewFaces) : previewFaces;

      const displayPose = nextPose && {...nextPose, landmarks: nextPose.landmarks.map(point => {
        const {x, y} = project(point);
        return {...point, x: position === 'front' ? 1 - x : x, y};
      })};
      setSmartHint(freshSubject && (previewFaces.length || displayPose)
        ? compositionGuidance(displayFaces, displayPose, nextRecommendations[0]?.silhouette)
        : '請依構圖參考線調整取景');
      smartCompositionRuntimeRef.current.tracking = createLiveComposition();

      priorChoices.current = [];
      setRecommendations(
        nextRecommendations,
      );

      const best = nextRecommendations[0];
      if (best && !landscapePhoto) {
        setTemplateIndex(best.templateIndex);
        const pair = best.pose.startsWith('person-with-');
        setSmartGeometryVisible(best.showSilhouette !== false);
        setSmartReferencePose(pair);
        if (pair) setPose(best.pose);
        setCompositionMirrored(Boolean(best.mirrorComposition));
        const bestTemplate = fitBackground(orientComposition(compositionTemplates[best.templateIndex], best.mirrorComposition), reference);
        setSilhouetteAnchor({x: bestTemplate.silhouette.x, y: bestTemplate.silhouette.y});
        smartCompositionRuntimeRef.current.liveSilhouette = best.silhouette ?? null;
        setSilhouetteRotationOffset(0);
        setGuideVisible(true);
        setSilhouetteResetKey(value => value + 1);
      }

      setSilhouetteLocked(true);
      filmScene.current = {labels, people: Math.max(normalizedFaces.length, nextPose ? 1 : 0)};
      setRecommendedPosePersonCount(landscapePhoto ? Math.max(normalizedFaces.length, nextPose ? 1 : 0) : normalizedFaces.length);
      setSmartCompositionActive(true);
    } catch (error) {
      failed = true;
      if (!job.canPublish()) return;
      if (recoverCaptureError(error)) return;
      setSceneDetectionNotice(compositionAnalysisUnavailable);
    } finally {
      if (path) removeTemporaryJpeg(path);
      const publish = job.canPublish();
      job.finish(failed);
      if (sceneAnalysis.current === job) {
        sceneAnalysis.current = undefined;
        if (publish) setIsDetecting(false);
      }
    }
  }, [
    autoCaptureEnabled,
    filmScene,
    imageFaceDetector,
    photoOutput,
    position,
    requireAccess,
    resetSmartComposition,
    recoverCaptureError,
    removeTemporaryJpeg,
    viewfinderSize,
    showLineScan,
    rememberFits,
    landscapePhoto,
    liveGuidance,
    sceneGuidance,
  ]);

  /**
   * 清除智慧構圖
   *
   * 這裡就是解決「智慧構圖套用之後框架遺留」的地方。
   */
  const clearSmartComposition =
    useCallback(() => {
      setFoodComposition(null);
      resetSmartComposition();

      // 隱藏構圖框線
      setGuideVisible(false);

      // 隱藏人物輪廓
      setSilhouetteVisible(false);

      // 關閉智慧構圖的跟隨縮放
      setFollowZoom(false);

      // 不再視為正在使用情境
      setActiveScenarioId(null);

      // 重置輪廓角度
      setSilhouetteRotationOffset(0);

      // 強制重置輪廓
      setSilhouetteResetKey(
        value => value + 1,
      );
    }, [resetSmartComposition]);

  const meterDistance = (pose !== 'full-body' || poseCoachingRevision > 0) &&
    visibleSilhouette && selectedPose.category === '人物' && !foodComposition &&
    !scanning && !remote && !videoMode && !pendingPhotoPath && appActive && !isDetecting;
  const distance = usePoseDistance(meterDistance && cameraReady, selectedPose, zoomLevel, outlinePlacementReader);
  // A CameraX stream failure needs a detach, unlike a missing sample.
  const [lightingSuspended, setLightingSuspended] = useState(false);
  const streamFailures = useRef(0);
  useEffect(() => {
    streamFailures.current = 0;
    setLightingSuspended(false);
  }, [device?.id, appActive, cameraRestartRequest, lightingEnabled, lamp.enabled, faceFill.enabled, videoMode]);
  useEffect(() => {
    if (!lightingSuspended || streamFailures.current > 2) return;
    const timer = setTimeout(() => setLightingSuspended(false), streamFailures.current * 2000);
    return () => clearTimeout(timer);
  }, [lightingSuspended]);
  const suspendLighting = useCallback(() => {
    streamFailures.current++;
    setLightingSuspended(true);
    if (lightingEnabled && streamFailures.current === 2) setLightingUnavailableVisible(true);
  }, [lightingEnabled]);
  const lightingAttached = !lightingSuspended && Platform.OS === 'android' && !!NativeModules.BFCamLighting &&
    (lightingEnabled || lamp.enabled || faceFill.enabled || meterDistance) && !videoMode && !scanning && !remote && !pendingPhotoPath && appActive && !trial.plansVisible;
  const handleLiveFaceDetectionError = useCallback((error: Error) => {
    if (lightingAttached && !(smartCompositionActive && smartCompositionRuntimeRef.current.faceTracking)) {
      suspendLighting();
      return;
    }
    if (videoMode) {
      setVideoTrackingAvailable(false);
      setVideoHint('');
      return;
    }
    clearSmartComposition();
    Alert.alert(
      '即時追蹤已停止',
      friendlyCameraError(error, '請點選「智慧構圖」重新偵測。'),
    );
  }, [lightingAttached, suspendLighting, smartCompositionActive, clearSmartComposition, videoMode]);

  const handlePreviewError = useCallback((error: Error) => {
    if (lightingAttached && !(smartCompositionActive && smartCompositionRuntimeRef.current.faceTracking)) {
      suspendLighting();
      return;
    }
    if (videoMode && videoTrackingAvailable && !videoBusy) {
      setVideoTrackingAvailable(false);
      setVideoTrackingAttached(false);
      setVideoHint('');
      restartCamera();
      return;
    }
    handleCameraError(error);
  }, [lightingAttached, suspendLighting, smartCompositionActive, handleCameraError, restartCamera, videoBusy, videoMode, videoTrackingAvailable]);

  /**
   * 套用情境
   *
   * 情境是手動功能，所以離開智慧構圖模式。
   */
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
      resetSmartComposition();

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
      setPoseCoachingRevision(value => value + 1);

      setSilhouetteResetKey(
        value => value + 1,
      );
    },
    [resetSmartComposition],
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

      setFoodComposition(null);
      setGuideVisible(true);
      setTemplateIndex(nextIndex);
      setCompositionMirrored(false);
      const nextTemplate = compositionTemplates[nextIndex];
      setSilhouetteAnchor({
        x: nextTemplate.silhouette.x,
        y: nextTemplate.silhouette.y,
      });
      setActiveScenarioId(null);
      setSilhouetteRotationOffset(0);
      setSilhouetteResetKey(key => key + 1);
      if (smartCompositionActive) {
        keepTemplate();
        setPoseCoachingRevision(value => value + 1);
        setRecommendations([]);
        clearAutoCountdown();
        smartCompositionRuntimeRef.current.tracking = createLiveComposition();
        return;
      }
      resetSmartComposition();
    },
    [smartCompositionActive, keepTemplate, clearAutoCountdown, resetSmartComposition],
  );

  const selectedGuidedScene = guidedScenes.find(scene => scene.id === activeScenarioId);
  const selectPose = (value: typeof pose, targetTemplate?: typeof baseTemplate) => {
    setSelectedSmartPose(null);
    const nextPose = poseCatalog.find(item => item.id === value) ?? poseCatalog[0];
    setFoodComposition(null);
    setPose(nextPose.id);
    setPoseCoachingRevision(current => current + 1);
    setSilhouetteLocked(true);
    if ((androidSmartComposition || (iosSelectedPose && smartCompositionActive)) && !targetTemplate) {
      setGuideOnly(false);
      setSmartReferencePose(true);
      smartCompositionRuntimeRef.current.faceTracking = true;
      setRecommendations([]);
      setRecommendedPosePersonCount(null);
      clearAutoCountdown();
      autoCaptureArmedAt.current = autoCaptureEnabled ? Date.now() : Infinity;
    } else {
      resetSmartComposition();
    }
    setSilhouetteVisible(true);
    const {x, y} = (targetTemplate ?? baseTemplate).silhouette;
    setSilhouetteAnchor(smartCompositionActive && !targetTemplate ? {x, y} : compositionPlacementForPose(nextPose, {x, y}));
    setSilhouetteRotationOffset(0);
    setSilhouetteResetKey(current => current + 1);
    setActiveScenarioId(null);
  };

  const changeSilhouetteLock = (locked: boolean, autoShutter = autoCaptureEnabled) => {
    if (canAdjustSmartPose && !usesSelectedPose) {
      setGuideOnly(false);
      setSmartReferencePose(true);
      setRecommendations([]);
      setRecommendedPosePersonCount(null);
      setSilhouetteVisible(true);
      setSilhouetteAnchor({x: baseTemplate.silhouette.x, y: baseTemplate.silhouette.y});
    }
    if (iosSelectedPose && smartCompositionActive && !locked) {
      setRecommendations([]);
      setRecommendedPosePersonCount(null);
    }
    if (androidSmartComposition) {
      clearAutoCountdown();
      autoCaptureArmedAt.current = autoShutter && locked ? Date.now() : Infinity;
    }
    setSilhouetteLocked(locked);
  };

  const changeAutoCapture = (enabled: boolean) => {
    if (enabled && manualCapturePose) return;
    if (!enabled) clearAutoCountdown();
    if (enabled === autoCaptureEnabled) return;
    if (enabled && !silhouetteLocked) changeSilhouetteLock(true, enabled);
    else autoCaptureArmedAt.current = enabled ? Date.now() : Infinity;
    setAutoCaptureEnabled(enabled);
  };

  const requestPhoto = async (fromRemote = false) => {
    if (burst.active.current) return;
    if (autoCaptureDeadline.current > 0) {
      changeAutoCapture(false);
      return;
    }
    if (readyRef.current && !captureLock.current) await shutterDelay.request(fromRemote);
  };

  const applyGuidedScene = (scene: GuidedScene, value: typeof pose) => {
    const index = guidedSceneTemplateIndex(scene);
    if (index < 0) return;
    selectPose(value, compositionTemplates[index]);
    setTemplateIndex(index);
    setCompositionMirrored(false);
    setGuideVisible(true);
    setActiveScenarioId(scene.id);
  };

  /**
   * 編輯頁
   */
  useEffect(() => {
    setMeterPoint(undefined);
  }, [lightingEnabled, position, landscapePhoto, appActive, videoMode, device?.id]);

  const editor = pendingPhotoPath ? (
    <EditorScreen
      path={pendingPhotoPath}
      initialDraft={initialDraft}
      draftSource={draftSource}
      photoId={importedPhotoIdentity.current?.photoId ?? pendingPhotoPath}
      exportProgress={exportProgress}
      onCancelExport={() => {exportCancelled.current = true;}}
      saving={isSavingEdit}
      sharing={isSharingEdit}
      initialFilterIndex={importedPhotoPath ? 0 : capturedFilter?.index ?? filterIndex}
      initialFilterStrength={importedPhotoPath ? 1 : capturedFilter?.strength ?? filterStrength}
      importedPhoto={Boolean(importedPhotoPath)}
      onCancel={() => {
        if (!editExportLock.current) closePhotoEditor();
      }}
      trialPanel={trialPanel}
      onRequestPremium={() => requireAccess(importedPhotoIdentity.current?.path === pendingPhotoPath
        ? importedPhotoIdentity.current.photoId : pendingPhotoPath)}
      onSave={saveEdit}
      onShare={shareEdit}
    />
  ) : null;

  /**
   * 權限畫面
   */
  if (restoring) return <SafeAreaView style={styles.container} />;
  if (!permission.hasPermission) {
    return editor ?? (
      <CameraPermission
        canRequest={permission.canRequestPermission}
        busy={requestingPermission}
        onRequest={askCameraPermission}
        onImport={photoPicker ? openPhotoLibrary : undefined}
      />
    );
  }

  /**
   * 找不到相機
   */
  if (!device) {
    return editor ?? (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.message}>
          <View style={styles.messageCard}>
            <Text style={styles.brand}>BFCam-男友相機</Text>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.title}>準備拍攝</Text>
            <Text style={styles.body}>正在連接相機與載入鏡頭能力…</Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  const landscapePanelFrame = {
    top: insets.top + 60,
    bottom: Math.max(insets.bottom, 12) + 64,
    left: Math.max(insets.left, 12) + 90,
    right: Math.max(insets.right, 12) + 90,
  };
  const landscapeRecommendations = landscapePhoto && (isDetecting || recommendations.length > 0 ||
    choosingPose);
  const videoAspect = window.width > window.height ? 16 / 9 : 9 / 16;
  const videoPreviewWidth = Math.max(1, Math.min(viewfinderSize.width - 2, (viewfinderSize.height - 2) * videoAspect));
  const showPoseCoaching = !choosingPose && !guideOnly && !previewTemplate && !selectedGuidedScene && silhouetteVisible && !foodComposition && selectedPose.category === '人物';
  const toggleUltraWide = position === 'back' && separateUltraWide && separateUltraWide.id !== preferredDevice?.id && (useSeparateUltraWide || minimumZoom * zoomDisplayFactor >= .9) ? () => {
          if (captureLock.current || !readyRef.current) return;
          markStopped(); setFlashEnabled(false); setCameraError('');
          clearAutoCountdown();
          setUseSeparateTelephoto(false);
          setUseSeparateUltraWide(value => !value);
        } : undefined;
  const toggleRemoteTelephoto = position === 'back' && separateTelephoto && separateTelephoto.id !== preferredDevice?.id ? () => {
    if (captureLock.current || !readyRef.current) return;
    markStopped();
    setFlashEnabled(false);
    setCameraError('');
    clearAutoCountdown();
    setUseSeparateUltraWide(false);
    setUseSeparateTelephoto(value => !value);
  } : undefined;
  const changePhotoZoom = (value: number) => {
    if (useSeparateUltraWide && toggleUltraWide) {
      if (captureLock.current || !readyRef.current) return;
      requestedMainZoom.current = value * zoomDisplayFactor;
      toggleUltraWide();
    } else {
      setZoom(value);
    }
  };
  const changeShotRange = (range: ShotRange) => {
    if (remote || captureLock.current || !cameraReady || !readyRef.current) return;
    setShotRange(range);
    const action = rangeZoomAction(range, zoomOptions, zoomDisplayFactor, !!toggleUltraWide, useSeparateUltraWide);
    if (action?.kind === 'openWide') toggleUltraWide?.();
    if (action?.kind === 'resetWide') setZoom(initialZoom);
    if (action?.kind === 'zoom') changePhotoZoom(action.value);
  };
  const applySmartRecommendation = (recommendation: CompositionRecommendation, localStep = false) => {
          keepTemplate();
          setSelectedSmartPose(null);
          setFoodComposition(null);
          setTemplateIndex(
            recommendation.templateIndex,
          );
          const pair = !localStep && recommendation.pose.startsWith('person-with-');
          const guidesOnly = recommendation.showSilhouette === false;
          setSmartGeometryVisible(!guidesOnly);
          setSmartReferencePose(pair);
          if (pair) setPose(recommendation.pose);
          smartCompositionRuntimeRef.current.faceTracking = !pair && !guidesOnly;
          smartCompositionRuntimeRef.current.liveSilhouette = recommendation.silhouette ?? null;
          smartCompositionRuntimeRef.current.tracking = createLiveComposition();
          setSilhouetteLocked(true);
          setSmartHint('請依構圖參考線調整取景');
          setCompositionMirrored(Boolean(recommendation.mirrorComposition));
          const recommendedTemplate = fitBackground(orientComposition(compositionTemplates[recommendation.templateIndex], recommendation.mirrorComposition), guideReference);
          setSilhouetteAnchor({x: recommendedTemplate.silhouette.x, y: recommendedTemplate.silhouette.y});

          setSilhouetteRotationOffset(0);

          /**
           * 套用智慧構圖後，
           * 確保框線與輪廓顯示。
           */
          setGuideVisible(true);

          /**
           * 套用完成後，
           * 不需要再留下偵測框。
           */
          setDetectedFaces([]);
          setRecommendations([]);
          if (!localStep && landscapePhoto && (pair || (!smartPoseRecommendationsEnabled && !suggestedCompositionPoses(recommendedTemplate.id,
            Math.max(1, recommendedPosePersonCount ?? 0)).length))) {
            setRecommendedPosePersonCount(null);
            setLandscapeToolsVisible(false);
          }

          /**
           * 保持智慧構圖模式，
           * 讓底部按鈕變成「清除構圖」。
           */
          setSilhouetteLocked(true);
          setSmartCompositionActive(true);

          setSilhouetteResetKey(
            value => value + 1,
          );
  };
  const backToSmartComposition = () => {
    setRecommendedPosePersonCount(null);
    if (!recommendations.length) detectComposition();
  };
  const remoteRecommendationRevision = recommendationRevision(recommendations);
  const readRemoteOutline = (): RemoteOutline | null => {
    if (!(visibleSilhouette && !foodComposition && (usesSelectedPose || !(smartCompositionActive || isDetecting)))) return null;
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
  const compositionHint = autoCountdown > 0 ? '' : isDetecting ? '偵測中…'
    : sceneDetectionNotice === compositionAnalysisUnavailable ? sceneDetectionNotice
    : poseConfirmed ? '構圖穩定，姿勢已對齊。'
    : smartCompositionActive ? withoutDistanceHint(displayHint || sceneDetectionNotice || '請依構圖參考線調整取景')
    : guideVisible && (silhouetteLocked || !silhouetteVisible) ? selectedGuidedScene?.hint ?? '' : '';

  const remoteCapturePaused = !appActive || Boolean(editor || trial.plansVisible);
  const poseCue = !remoteCapturePaused && (!smartCompositionActive || showEdgeGuide)
    ? distance.value : undefined;
  const guideAlignment = (showEdgeGuide ? displayAlignment : null) ??
    poseDistanceAlignment(poseCue, smartCompositionActive);
  const viewfinderTop = landscapePhoto || inlineTrial ? 0 : bannerHeight + 8;
  const scoreTop = Platform.OS === 'android'
    ? Math.max(insets.top, landscapePhoto ? 0 : captureHeaderBottom, viewfinderTop) - viewfinderTop + 8
    : undefined;
  const samplePausedPreview = async () => null;
  const filmBottom = bottomAboveZoom + (landscapePhoto ? Math.max(insets.bottom, 12) : 0);
  const films = suggestingPose ? poseStocks(pose, sceneFilms, distance.dim) : sceneFilms;
  const filmNames = films.map(film => film.name);
  const roomForFilms = viewfinderSize.height - filmBottom - (scoreTop ?? 0)
    >= scoreHeight + 64 + filmRowSpace;
  const showFilms = !needsConfirmation && filmsAvailable && roomForFilms && cameraReady && !isCapturing && !isDetecting &&
    !(landscapePhoto && landscapeToolsVisible) && !autoCountdown && (silhouetteLocked || !visibleSilhouette);
  const canMeter = !videoMode && !scanning && !remote && appActive && cameraReady && !cameraError && !pendingPhotoPath;
  const meterFace = faceFill.enabled && canMeter;
  const lampSupported = position === 'back' && !!NativeModules.BFCamLighting && device.hasTorch;
  const lampSteps = device.supportsTorchStrength ? device.maxTorchStrength : 1;
  const selectedLamp = lamp.level > lampSteps
    ? {...lamp, level: lampSteps === 2 ? 2 as const : 1 as const}
    : lamp;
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
    recommendations.length || recommendedPosePersonCount !== null || autoCountdown || saveNotice ||
    (!silhouetteLocked && visibleSilhouette);
  const lightSlot = !lightingBlocked && lightingSlot(
    viewfinderSize.height, scoreTop ?? 0, smartCompositionActive || detectedFaces.length ? scoreHeight : 0,
    (landscapePhoto ? Math.max(insets.bottom, 12) : 0) + (showFilms ? filmRowSpace : 0),
  );
  const renderCamera = (remoteAction: React.ReactNode) => editor ?? (
    <PoseZoomProvider onRange={smartCompositionActive && !remote ? changeShotRange : undefined} range={smartCompositionActive && !remote ? shotRange : 'auto'} templateId={remote ? remote.camera?.template : baseTemplate.id}
      options={remoteOverrides?.zoomOptions ?? zoomOptions}
      factor={remoteOverrides?.zoomDisplayFactor ?? zoomDisplayFactor} remote={!!remoteOverrides}
      ultraWide={!!(remoteOverrides ? remoteOverrides.onToggleUltraWide : toggleUltraWide)}>
    <View style={styles.container}>
      <FirstLaunchGuide requested={guideRequested} onDismiss={() => setGuideRequested(false)} />
      {!inlineTrial && <View onLayout={event => setBannerHeight(event.nativeEvent.layout.height)}>
        {trialPanel}
      </View>}
      <View style={[styles.viewfinder, landscapePhoto ? styles.landscapeViewfinder :
        {top: bannerHeight + 8, left: insets.left + 8, right: insets.right + 8, bottom: dockHeight + 8},
        inlineTrial && [styles.portraitPhotoViewfinder, {bottom: dockHeight}]]}
        onLayout={event => {
          const {width, height} = event.nativeEvent.layout;
          setViewfinderSize(current => current.width === width && current.height === height ? current : {width, height});
        }}>
        <View style={videoMode ? {width: videoPreviewWidth, height: videoPreviewWidth / videoAspect} : StyleSheet.absoluteFill}>
        {remote ? <>
          <RemotePreviewSlot session={remoteSession} />
          {remote.camera?.recommendation && <RecommendationPanel
            landscapeFrame={landscapePhoto ? landscapePanelFrame : undefined}
            step={remote.camera.recommendation.step}
            analyzing={remote.camera.recommendation.analyzing}
            hint={withoutDistanceHint(remote.camera.recommendation.hint ?? '')}
            recommendations={remote.camera.recommendation.choices}
            personCount={remote.camera.recommendation.personCount}
            templateId={remote.camera.template}
            onBack={() => remote.send('smart-back')}
            onRetry={() => remote.send('smart-retry')}
            onDismiss={() => remote.send('smart-dismiss')}
            onSelectPose={selected => remote.send(`pose/${selected}`)}
            onApply={choice => {
              const menu = remote.camera?.recommendation;
              if (menu) remote.send(`recommend/${menu.revision}/${menu.choices.indexOf(choice)}`);
            }}
          />}
        </> : <>
        <View
          style={styles.cameraFill}
          pointerEvents={
            !landscapePhoto && !videoMode && (!smartCompositionActive || usesSelectedPose) && !foodComposition && !silhouetteLocked &&
            visibleSilhouette
              ? 'none'
              : 'auto'
          }>
          <CameraPreview
            lampLevel={lampActive ? lampRequested : 0} onLampError={disableLamp}
            scanning={scanning} scanFocus={scanFocus}
            onManualExposure={() => {applyFill(0); disableLamp();}}
            faceExposureSteps={meterFace ? exposureSteps : 0}
            onMetering={lightingEnabled || meterFace || meterLamp ? resetMetering : undefined}
            key={scanning ? "qr-scan" : videoMode ? `${device.id}-video-${recordingResolution}-${videoTrackingAttached}` : device.id}
            previewRef={cameraPreviewRef}
            remoteFocusRef={remoteFocusRef}
            restartRequest={cameraRestartRequest}
            onConfigured={onPreviewConfigured}
            onStopped={markStopped}
            onError={handlePreviewError}
            onZoomCapabilities={setZoomCapabilities}
            onLiveFacesDetected={handleLiveFacesDetected}
            onLiveFaceDetectionError={handleLiveFaceDetectionError}
            liveFaceDetectionEnabled={scanning ? false : videoMode ? videoTrackingAttached : lightingAttached || (smartCompositionActive && smartCompositionRuntimeRef.current.faceTracking)}
            device={scanning ? wideDevice ?? scanDevice ?? device : device}
            photoOutput={photoOutput}
            filterIndex={scanning ? 0 : filterIndex}
            filterStrength={filterStrength}
            videoOutput={videoMode ? videoOutput : undefined}
            lockConfiguration={videoBusy}
            pinchGesture={pinchGesture}
            torchEnabled={!scanning && flashEnabled && device.hasTorch}
            zoom={scanning ? scanZoom : zoom}
            isActive={appActive}
          />
        </View>

        {!videoMode && smartCompositionActive && !personOnly && background?.uri &&
          <BackgroundReferenceLayer uri={background.uri} mirrored={position === 'front'} targetOpacity={backgroundOpacity} />}
        {lightSlot && lightingEnabled && lightingUnavailableVisible && <LightingNotice state="unavailable" {...lightSlot} />}
        {(lightSlot || meterFace || meterLamp || meterDistance) && lightingAttached &&
          <LightingGuide onFaces={(faces, light) => {
              streamFailures.current = 0;
              distance.observe(faces, light);
            }}
            key={`${device.id}-${landscapePhoto}-${flashEnabled}-${meteringRevision}-${Math.round(Math.log2(zoomLevel)*3)}`}
            {...(lightSlot || {top: 0})}
            showHints={!!lightSlot && lightingEnabled}
            lampLevel={selectedLamp.level} onLamp={meterLamp ? setLampRequested : undefined} exposureLimit={meterFace ? faceFill.level : 0}
            onExposure={meterFace ? setExposureSteps : undefined}
            exposureWarningsOnly={exposureWarningsOnly}
            tap={meterPoint}
            mirror={position === 'front'}
            onUnavailable={setLightingUnavailableVisible}
            sample={async (active, delay) => NativeModules.BFCamLighting.poll(
              active ? viewfinderSize.width / viewfinderSize.height : 0,
              !(smartCompositionActive && smartCompositionRuntimeRef.current.faceTracking),
              delay, exposureWarningsOnly && !meterFace && !meterLamp && !meterDistance,
            )}
          />}
        {!videoMode && <CompositionEdgeGuide
          onAligned={onLineAligned}
          brightness={lineGuide.brightness}
          safeTop={insets.top}
          top={scoreTop === undefined ? undefined : scoreTop + 4}
          visible={showEdgeGuide || !!guideAlignment}
          alignment={guideAlignment}
          onLayout={lineGuide.onLayout}
          scanLines={smartCompositionActive ? lineGuide.scanLines : []}
        />}
        {videoMode ? videoGuides && <>
          <View pointerEvents="none" style={StyleSheet.absoluteFill}><GuideRenderer guides={compositionTemplates[0].guides} /></View>
          <SmartCompositionHint text={videoHint} notice="" />
        </> : <>
        <CompositionOverlay
          foodComposition={foodComposition}
          detectedFoodAngle={detectedFoodAngle}
          template={previewTemplate ?? (smartCompositionActive ? baseTemplate : template)}
          referenceSilhouette={usesSelectedPose ? template.silhouette : undefined}
          useTrackedScore={guideOnly || !!previewTemplate || (androidSmartComposition && !!(portraitId || coupleId || spacePose))}
          heldScore={androidSmartComposition && !guideOnly && !previewTemplate ? heldScore : null}
          showPendingScore={androidSmartComposition && !guideOnly && !previewTemplate}
          alignmentStatus={androidSmartComposition && !guideOnly && background ? {
            person: detectedFaces.length > 0 && faceAlignment?.direction === 'aligned',
            background: personOnly ? undefined : backgroundAligned,
          } : undefined}
          scoreTop={scoreTop}
          onScoreHeightChange={setScoreHeight}
          guidesVisible={!!previewTemplate || guideVisible}
          silhouetteVisible={!previewTemplate && !guideOnly && visibleSilhouette}
          onOutlinePlacementReader={registerOutlinePlacement}
          onOutlinePlacementWriter={registerRemoteOutlineWriter}
          silhouetteOpacity={overlayOpacity}
          silhouetteLocked={silhouetteLocked}
          silhouetteResetKey={silhouetteResetKey}
          detectedFaces={guideOnly || previewTemplate ? [] : detectedFaces}
          smartGeometry={smartGeometry}
          smartCompositionActive={smartCompositionActive || isDetecting}
          mirrored={position === 'front'}
          cameraZoom={zoom}
          followZoom={followZoom && !smartCompositionActive}
        />

        {(autoCountdown > 0 || shutterDelay.remaining > 0) && <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.autoCountdownOverlay]}>
          <Text accessibilityLiveRegion="polite" style={styles.autoCountdownText}>{shutterDelay.remaining || autoCountdown}</Text>
        </View>}
        {(!landscapePhoto || landscapeToolsVisible) && <RecommendationPanel
        actions={{
          current: currentChoice,
          preview: setPreviewChoice,
          next: item => {
            priorChoices.current = recommendations;
            applySmartRecommendation(item, true);
            setRecommendedPosePersonCount(recommendedPosePersonCount ?? 0);
            if (landscapePhoto) setLandscapeToolsVisible(true);
          },
          skip: item => {
            if (item) applySmartRecommendation(item, true);
            clearAutoCountdown();
            setAutoCaptureEnabled(false);
            setSelectedSmartPose(null);
            setGuideOnly(true);
            setSmartReferencePose(false);
            setSmartGeometryVisible(false);
            smartCompositionRuntimeRef.current.faceTracking = false;
            smartCompositionRuntimeRef.current.liveSilhouette = null;
            setRecommendedPosePersonCount(null);
            if (landscapePhoto) setLandscapeToolsVisible(false);
          },
        }}
        step={choosingPose ? 'pose' : undefined}
        onBack={() => {
          if (priorChoices.current.length) setRecommendations(priorChoices.current);
          else detectComposition();
        }}
        filmInset={showFilms ? filmRowSpace : 0}
        landscapeFrame={landscapePhoto ? landscapePanelFrame : undefined}
        analyzing={landscapePhoto && isDetecting}
        personCount={recommendedPosePersonCount}
        range={shotRange}
        onRange={changeShotRange}
        smartPoseGuide={smartPoseRecommendationsEnabled && Platform.OS === 'android' ? smartPoseGuide : undefined}
        onSelectSmartPose={(value, mirror) => {
          selectPose(value);
          setSelectedSmartPose(value);
          setPoseMirrored(mirror);
          smartPoseGuide.setExpanded(false);
          if (landscapePhoto) {
            smartCompositionRuntimeRef.current.faceTracking = true;
            setLandscapeToolsVisible(false);
          }
        }}
        templateId={baseTemplate.id}
        onSelectPose={value => {
          selectPose(value);
          if (landscapePhoto) {
            smartCompositionRuntimeRef.current.faceTracking = true;
            setLandscapeToolsVisible(false);
          }
        }}
        recommendations={
          recommendations
        }
        onDismiss={() => {
          /**
           * 關閉智慧構圖推薦時，
           * 同時清除偵測框。
           */
          if (landscapePhoto) setLandscapeToolsVisible(false);
          else clearSmartComposition();
        }}
        onApply={applySmartRecommendation}
        />}

        {!previewTemplate && !choosingPose && !needsConfirmation && !landscapePhoto && !showPoseCoaching && <SmartCompositionHint text={compositionHint}
          bottom={filmBottom + (showFilms ? filmRowSpace : 0)} />}
        </>}
        </>}
        </View>
      </View>

      {(!!saveNotice || remotePhoto === 'saved') && <View pointerEvents="none" accessibilityLiveRegion="polite" style={[styles.saveNotice, {top: bannerHeight + 24}]}>
        <Check size={18} color={colors.success} /><Text style={styles.saveNoticeText}>已儲存至 BFCam 相簿</Text>
      </View>}
      {video.state === 'saveFailed' && <View style={[styles.saveNotice, styles.saveFailure, {top: bannerHeight + 24}]}>
        <Text style={styles.saveNoticeText} accessibilityLiveRegion="polite">影片尚未儲存</Text>
        <Pressable accessibilityRole="button" onPress={() => { if (!captureLock.current) video.save(); }}><Text style={styles.saveNoticeText}>重新儲存</Text></Pressable>
        <Pressable accessibilityRole="button" onPress={() => Alert.alert('捨棄未儲存的影片？', undefined, [
          {text: '取消', style: 'cancel'}, {text: '捨棄', style: 'destructive', onPress: video.discard},
        ])}><Text style={styles.saveNoticeText}>捨棄</Text></Pressable>
      </View>}
      {videoMode && <View pointerEvents="box-none" style={[styles.videoRemoteActions, {top: insets.top + 8, right: insets.right + 8}]}>
        {remoteAction}
      </View>}
      {videoMode ? <VideoControls
        state={video.state}
        ready={cameraReady}
        audio={videoMode.audio}
        changingMicrophone={changingMicrophone}
        onToggleAudio={async () => {
          if (captureLock.current || microphoneRequest.current || video.state !== 'idle') return;
          microphoneRequest.current = true;
          setChangingMicrophone(true);
          try {
            const audio = !videoMode.audio;
            if (audio && !microphone.hasPermission &&
              !(microphone.canRequestPermission && await microphone.requestPermission().catch(() => false))) {
              Alert.alert('無聲錄影', '請至系統設定允許麥克風權限。');
              return;
            }
            markStopped();
            setVideoAudio(audio);
            setVideoMode(current => current && {audio});
          } finally {
            microphoneRequest.current = false;
            setChangingMicrophone(false);
          }
        }}
        resolution={recordingResolution}
        onChooseResolution={() => {
          if (captureLock.current) return;
          const choices: RecordingResolution[] = ['1080p', '720p'];
          Alert.alert('錄影解析度', undefined, [
            ...choices.map(resolution => ({
              text: resolution === recordingResolution ? `✓ ${resolution}` : resolution,
              onPress: () => {
                if (captureLock.current || resolution === recordingResolution) return;
                markStopped();
                setCameraError('');
                setRecordingResolution(resolution);
              },
            })),
            {text: '取消', style: 'cancel'},
          ]);
        }}
        guides={videoGuides}
        error={cameraError || (video.error === 'save' ? '影片儲存失敗' : video.error === 'record' ? '錄影失敗，請再試一次。' : '')}
        cameraError={!!cameraError}
        bottom={insets.bottom}
        onLayout={setDockHeight}
        onCapture={() => {
          if (microphoneRequest.current) return;
          if (video.state === 'recording') video.stop();
          else video.start();
        }}
        onPhoto={() => {
          if (captureLock.current) return;
          returnToPhotoMode();
        }}
        onToggleGuides={() => {
          smartCompositionRuntimeRef.current.tracking = createLiveComposition();
          setVideoHint('');
          setVideoGuides(value => !value);
        }}
        onRetryCamera={restartCamera}
        onFlip={flipCamera}
      /> : <CameraControls
        coaching={!remote && !needsConfirmation && showPoseCoaching && !landscapePhoto && <PoseCoaching
          key={pose + ':' + poseCoachingRevision + ':' + position}
          pose={selectedPose}
          bottom={filmBottom + (showFilms ? filmRowSpace : 0)}
          hint={compositionHint}
          checkPose={checkCoachingPose}
          initiallyCollapsed
        />}
        landscape={landscapePhoto ? {
          shutterEdge: landscapeShutterEdge,
          panelFrame: landscapePanelFrame,
          toolsVisible: landscapeToolsVisible && !landscapeRecommendations,
          onOpenTools: () => {
            if (landscapeRecommendations) {
              setRecommendations([]);
              setRecommendedPosePersonCount(null);
            }
            setLandscapeToolsVisible(true);
          },
          onCloseTools: () => setLandscapeToolsVisible(false),
          onResumeRecommendations: landscapeRecommendations && !landscapeToolsVisible
            ? () => setLandscapeToolsVisible(true) : undefined,
        } : undefined}
        onOpenLibrary={photoPicker ? openPhotoLibrary : undefined}
        onShowOnboarding={() => {setLandscapeToolsVisible(false); setGuideRequested(true);}}
        onCaptureHeaderBottom={setCaptureHeaderBottom}
        onDockHeight={setDockHeight}
        remoteCameraAction={remoteAction}
        premiumAction={inlineTrial ? trialPanel : undefined}
        noticeOffset={inlineTrial ? 0 : bannerHeight - insets.top + 8}
        foodComposition={foodComposition}
        detectedFoodAngle={detectedFoodAngle}
        onFoodComposition={config => {
          setFoodComposition(normalizeFoodComposition(config));
          resetSmartComposition();
          setActiveScenarioId(null);
          setSilhouetteVisible(true);
          setFollowZoom(false);
        }}
        activeScenarioId={
          activeScenarioId
        }
        cameraReady={cameraReady}
        cameraError={cameraError}
        onRetryCamera={restartCamera}
        filterIndex={filterIndex}
        sampleFilterPreview={sampleFilterPreview}
        filterPreviewCameraKey={device.id}
        filterStrength={
          filterStrength
        }
        onSelectFilter={applyCameraFilter}
        onFilterStrength={applyCameraStrength}
        canUseFlash={
          device.hasFlash ||
          device.hasTorch
        }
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
          visibleSilhouette
        }
        followZoom={followZoom}
        zoomLevel={zoomLevel}
        zoomOptions={zoomOptions}
        zoomDisplayFactor={zoomDisplayFactor}
        onZoom={changePhotoZoom}
        ultraWideActive={position === 'back' && useSeparateUltraWide}
        onToggleUltraWide={toggleUltraWide}
        template={template}

        /**
         * 智慧構圖新增
         */
        smartCompositionActive={
          smartCompositionActive
        }
        autoCaptureEnabled={autoCaptureEnabled && !manualCapturePose}
        autoCaptureDisabled={isCapturing || manualCapturePose}
        autoCaptureStatus={needsConfirmation ? '請先確認構圖' : guideOnly ? undefined : manualCapturePose ? '此姿勢使用手動快門。' : !autoCaptureEnabled ? undefined : !silhouetteLocked ? '輪廓調整中，自動快門暫停'
          : detectedFaces.length !== 1 ? '等待單張人臉入鏡並穩定'
            : autoCountdown > 0 ? '自動快門倒數中' : (personOnly ? '人物對齊且達 80 分後倒數' : '背景與人物對齊且達 80 分後倒數')}
        onToggleAutoCapture={!landscapePhoto || androidSmartComposition
          ? () => changeAutoCapture(!autoCaptureEnabled) : undefined}
        onDetectComposition={
          detectComposition
        }
        onClearComposition={
          clearSmartComposition
        }

        onCapture={() => requestPhoto()}
        captureDelaySeconds={shutterDelay.seconds}
        onCycleCaptureDelay={shutterDelay.cycle}
        onPrepareVideo={() => { openVideoMode(); }}
        onVideoMode={() => { openVideoMode(); }}
        onLongPressShutter={() => {
          if (autoCountdown === 0) openVideoMode(true);
        }}
        outlineMenuBlocked={isDetecting || recommendations.length > 0 || recommendedPosePersonCount !== null}
        onSelectTemplate={
          selectTemplate
        }
        onSelectPose={selectPose}
        onApplyGuidedScene={applyGuidedScene}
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
        onFlip={flipCamera}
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
          const runtime = smartCompositionRuntimeRef.current;
          if (runtime.liveSilhouette) runtime.liveSilhouette = {...runtime.liveSilhouette, x: 1 - runtime.liveSilhouette.x};
          runtime.tracking = createLiveComposition();
          clearAutoCountdown();
        }}
        onMirrorPose={foodComposition ? undefined : () => {
          setPoseMirrored(value => !value);
          clearAutoCountdown();
        }}
        onResetSilhouette={() => {
          setPoseMirrored(false);
          setSilhouetteRotationOffset(
            0,
          );

          setSilhouetteResetKey(
            value => value + 1,
          );
        }}
        onRotateSilhouette={degrees =>
          setSilhouetteRotationOffset(
            value =>
              normalizeRotation(
                value + degrees,
              ),
          )
        }
        onToggleFlash={() => {
          if (!readyRef.current) return;
          toggleFlash();
        }}
        lamp={selectedLamp} lampActive={lampActive} lampAdjustable={lampSteps >= 2} lampTwoLevels={lampSteps === 2}
        onLamp={!remote && !videoMode && lampSupported && preferencesHydrated ? applyLamp : undefined}
        faceFill={faceFill}
        onFaceFill={!remote && !videoMode && preferencesHydrated && Platform.OS === 'android' && !!NativeModules.BFCamLighting ? applyFill : undefined}
        lightingEnabled={lightingEnabled}
        exposureWarningsOnly={exposureWarningsOnly}
        onLightingOptions={showLightingOptions}
        onToggleLighting={!remote && Platform.OS === 'android' && !!NativeModules.BFCamLighting && preferencesHydrated
          ? toggleLighting : undefined}
        onToggleGuide={() =>
          setGuideVisible(
            value => !value,
          )
        }
        onToggleSilhouette={() => {
          if (smartCompositionActive && !usesSelectedPose) setSmartGeometryVisible(value => !value);
          else setSilhouetteVisible(value => !value);
        }}
        onToggleSilhouetteLock={() => {
          if (silhouetteLocked) {
            setFoodComposition(null);
            setSilhouetteVisible(true);
            if (smartCompositionActive && !usesSelectedPose && !canAdjustSmartPose) {
              setGuideOnly(false);
              setSmartReferencePose(true);
              setSilhouetteAnchor({x: baseTemplate.silhouette.x, y: baseTemplate.silhouette.y});
            }
          }
          changeSilhouetteLock(!silhouetteLocked);
        }}
        onToggleFollowZoom={() =>
          setFollowZoom(
            value => !value,
          )
        }
        filmOverlay={!remote && needsConfirmation && cameraReady && !videoMode && !isCapturing && !scanning
          ? <ConfirmFraming bottom={filmBottom + (landscapePhoto ? 0 : dockHeight)} pending={locking || pinching} failed={lockFailed} onConfirm={confirm} />
          : !remote && showFilms && <FilmRecommendation key={filmSession} poseBased={suggestingPose} films={films} bottom={filmBottom + (landscapePhoto ? 0 : dockHeight)}
          disabled={isCapturing || isDetecting || !!autoCountdown} onHide={hideFilms}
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
    </View>
    </PoseZoomProvider>
  );

  return (
    <RemoteCamera
      scannerAction={remoteScanner} viewing={!!remote}
      active={Platform.OS === 'android'}
      guides={guideVisible && !foodComposition ? (smartCompositionActive ? baseTemplate : template).guides : []}
      readOutline={readRemoteOutline}
      onViewerLost={() => {shutterDelay.cancelRemote(); burst.stopRemote();}}
      onSession={shots.changeSession}
      cameraState={{
        filmNames, filmSource: suggestingPose ? 'pose' : 'scene', distance: poseCue,
        burst: burst.progress ?? null, recent: shots.recent, receipt: shots.receipt, health: shots.health,
        remotePhoto,
        delay: shutterDelay.seconds,
        edge: showEdgeGuide && !remoteCapturePaused ? {
          alignment: guideAlignment, brightness: lineGuide.brightness,
          score: heldScore?.total ?? null,
        } : undefined,
        autoShutter: !videoMode && !remoteCapturePaused && !manualCapturePose ? autoCaptureEnabled : undefined,
        autoShutterPriority: true,
        autoShutterAcknowledgement,
        autoShutterCountdown: autoCountdown,
        remoteVideo: video.state === 'recording' ? 'recording'
          : remoteCapturePaused || (videoMode && (!cameraReady || video.state !== 'idle')) ? 'paused' : video.state === 'saveFailed' ? undefined : 'available',
        template: baseTemplate.id, templateIds: compositionTemplates.map(option => option.id), zoom: zoomLevel * zoomDisplayFactor,
        zoomOptions: zoomOptions.map(value => value * zoomDisplayFactor),
        minZoom: minimumZoom * zoomDisplayFactor, maxZoom: maximumZoom * zoomDisplayFactor,
        fastZoom: true, focusSupported: device.supportsFocusMetering, facing: position, ultraWide: !!toggleUltraWide, telephoto: !!toggleRemoteTelephoto, telephotoActive,
        flash: flashEnabled || lampActive, canUseFlash: !!(device.hasFlash || device.hasTorch),
        guideVisible, silhouetteVisible: visibleSilhouette, mirrorGuide: compositionMirrored,
        lamp: !videoMode && lampSupported && preferencesHydrated ? selectedLamp : undefined,
        lampActive, lampAdjustable: lampSteps >= 2, lampTwoLevels: lampSteps === 2,
        faceFill: !videoMode && preferencesHydrated && Platform.OS === 'android' && !!NativeModules.BFCamLighting ? faceFill : undefined,
        followZoom, opacity: overlayOpacity, smart: smartCompositionActive, filterIndex, filterStrength,
        recommendation: isDetecting || recommendations.length > 0 || recommendedPosePersonCount !== null ? {
          step: isDetecting ? 'scene' : recommendations.length > 0 ? 'composition' : 'pose',
          analyzing: isDetecting, choices: recommendations,
          personCount: recommendedPosePersonCount, hint: smartHint, revision: remoteRecommendationRevision,
        } : undefined,
        scenario: activeScenarioId, pose, ultraWideActive: position === 'back' && useSeparateUltraWide,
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
          const cancelled = autoCaptureDeadline.current > 0;
          changeAutoCapture(false);
          if (action !== 'auto-shutter-off') setAutoShutterAcknowledgement({id: action.slice('auto-shutter-off/'.length), cancelled});
          return;
        }
        if (remoteCapturePaused) return;
        if (action === 'video-start') {
          if (videoMode) {
            if (video.state === 'idle') video.start();
          } else if (autoCountdown === 0) openVideoMode(true);
          return;
        }
        if (videoMode) return;
        if (action === 'auto-shutter-on') changeAutoCapture(true);
        else if (action === 'delay') shutterDelay.cycle();
        else if (action === 'guides') setGuideVisible(value => !value);
        else if (action === 'outline') setSilhouetteVisible(value => !value);
        else if (action === 'next-guide') selectTemplate((templateIndex + 1) % compositionTemplates.length);
        else if (action === 'mirror-outline' && !foodComposition) setPoseMirrored(value => !value);
        else if (action === 'flip') flipCamera();
        else if (action === 'ultrawide') toggleUltraWide?.();
        else if (action === 'telephoto') toggleRemoteTelephoto?.();
        else if (action === 'flash' && readyRef.current && (device.hasFlash || device.hasTorch)) toggleFlash();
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
          const runtime = smartCompositionRuntimeRef.current;
          if (runtime.liveSilhouette) runtime.liveSilhouette = {...runtime.liveSilhouette, x: 1 - runtime.liveSilhouette.x};
          runtime.tracking = createLiveComposition();
          clearAutoCountdown();
        } else if (action === 'follow') setFollowZoom(value => !value);
        else if (action === 'rotate-left' || action === 'rotate-right') setSilhouetteRotationOffset(value => normalizeRotation(value + (action === 'rotate-left' ? -15 : 15)));
        else if (action === 'reset-outline') {
          setPoseMirrored(false);
          setSilhouetteRotationOffset(0);
          setSilhouetteResetKey(value => value + 1);
        }
        else if (action.startsWith('template/')) {
          const index = compositionTemplates.findIndex(option => option.id === action.slice(9));
          if (index >= 0) selectTemplate(index);
        } else if (action.startsWith('zoom/')) {
          const value = Number(action.slice(5));
          if (Number.isFinite(value) && value > 0) {
            if (telephotoActive && value < minimumZoom * zoomDisplayFactor && toggleRemoteTelephoto) {
              requestedMainZoom.current = value;
              toggleRemoteTelephoto();
            } else {
              setZoom(value / zoomDisplayFactor);
            }
          }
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
      sample={remoteCapturePaused ? samplePausedPreview : sampleRemoteHostPreview}
      capture={async () => {
        // Keep polling the session while the capture lock protects the album write.
        if (!remoteCapturePaused && !videoMode) {
          requestPhoto(true).catch(() => setRemotePhoto('failed'));
        }
      }}
    >
      {remoteAction => <>
        {remoteCamera && <RemoteCameraViewer onScanFocus={() => setScanFocus(value => value + 1)} onScanningChange={setScannerOpen} onAligned={onLineAligned} safeTop={insets.top} transport={remoteCamera} session={remoteSession} sample={sampleRemotePreview} />}
        {renderCamera(remoteAction)}
      </>}
    </RemoteCamera>
  );
}

const styles = StyleSheet.create({
  videoRemoteActions: {position: 'absolute', zIndex: 5},
  autoCountdownOverlay: {alignItems: 'center', justifyContent: 'center'},
  autoCountdownText: {color: colors.text, fontSize: 72, fontWeight: '800', textShadowColor: colors.background,
    textShadowOffset: {width: 0, height: 2}, textShadowRadius: 10},
  saveFailure: {flexWrap: 'wrap', maxWidth: '94%'},
  saveNotice: {position: 'absolute', alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 18, paddingVertical: 13, borderRadius: 24, backgroundColor: colors.overlay, zIndex: 50},
  saveNoticeText: {color: colors.text, fontSize: 14, fontWeight: '600'},
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },

  viewfinder: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    bottom: 230,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.large,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: '#050607',
    shadowColor: '#000',
    shadowOpacity: .12,
    shadowRadius: 18,
    elevation: 2,
  },

  landscapeViewfinder: {top: 0, left: 0, right: 0, bottom: 0, borderWidth: 0, borderRadius: 0, elevation: 0},
  portraitPhotoViewfinder: {elevation: 0, top: 0, left: 0, right: 0, borderRadius: 0, borderWidth: 0},

  cameraFill: {
    flex: 1,
  },

  message: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.background,
    padding: 28,
  },

  messageCard: {width: '100%', maxWidth: 360, alignItems: 'center', paddingHorizontal: 28, paddingVertical: 34, gap: 13, borderRadius: radii.xlarge, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, shadowColor: '#000', shadowOpacity: .45, shadowRadius: 20, elevation: 12},
  brand: {color: colors.primary, fontSize: 10, fontWeight: '900', letterSpacing: 3},

  title: {
    color: colors.text,
    fontSize: 21,
    fontWeight: '800',
  },

  body: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
  },
});
