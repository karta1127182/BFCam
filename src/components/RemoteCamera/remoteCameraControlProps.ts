import {suggestedCompositionPoses} from '../../templates/poseSuggestions';
import {selectablePoseCatalog} from '../../silhouettes/catalog';
import {getReferencePose} from '../../silhouettes/referencePoses';
import type {ComponentProps} from 'react';
import type {CameraControls} from '../CameraControls/CameraControls';
import {compositionTemplates, getCompositionTemplate} from '../../templates';
import {filters} from '../../filters';
import type {RemoteSessionControls} from './RemoteCameraSession';

export function nextRemotePose(camera: RemoteSessionControls['camera']) {
  const current = getReferencePose(camera?.pose ?? '');
  const peers = current ? selectablePoseCatalog.filter(item => {
    const other = getReferencePose(item.id);
    return other?.group === current.group && other.subject === current.subject &&
      other.guide?.groupPosture === current.guide?.groupPosture;
  }) : [];
  const suggestions = suggestedCompositionPoses(camera?.template ?? 'centered',
    current?.subject === 'couple' ? 2 : camera?.recommendation?.personCount ?? 1);
  const choices = peers.length > 1 ? peers : suggestions.length ? suggestions
    : selectablePoseCatalog.filter(item => item.category === '人物' && getReferencePose(item.id)?.group === '站姿');
  return choices[(choices.findIndex(item => item.id === camera?.pose) + 1) % choices.length]?.id;
}

export function remoteCameraControlProps(
  {camera, outlineMirrored, ready, busy, autoShutterReady, adjusting, toggleAdjustment, send}: RemoteSessionControls,
  onHostOnly: () => void,
): Partial<ComponentProps<typeof CameraControls>> {
  const template = getCompositionTemplate(camera?.template ?? 'centered');
  const filterIndex = camera?.filterIndex ?? 0;
  const recording = camera?.remoteVideo === 'recording';
  const cancellingCountdown = !recording && camera?.autoShutter === true && (camera.autoShutterCountdown ?? 0) > 0;
  const startVideo = camera?.remoteVideo === 'available' ? () => send('video-start') : undefined;
  return {
    lamp: camera?.lamp,
    lampAdjustable: camera?.lampAdjustable === true,
    lampTwoLevels: camera?.lampTwoLevels === true,
    lampActive: camera?.lampActive === true,
    onLamp: camera?.lamp && !recording ? level => send(`lamp/${level}`) : undefined,
    faceFill: camera?.faceFill,
    onFaceFill: camera?.faceFill && !recording ? level => send(`fill/${level}`) : undefined,
    remoteRecording: recording,
    remoteCancelsCountdown: cancellingCountdown,
    remoteCancelDisabled: !autoShutterReady,
    remoteControl: true,
    captureDelaySeconds: camera?.delay,
    onCycleCaptureDelay: camera?.delay == null ? undefined : () => send('delay'),
    cameraReady: ready,
    cameraError: '',
    onRetryCamera: undefined,
    onOpenLibrary: undefined,
    onShowOnboarding: undefined,
    onVideoMode: startVideo,
    onLongPressShutter: undefined,
    autoCaptureEnabled: camera?.autoShutter === true,
    autoCaptureStatus: undefined,
    autoCaptureDisabled: !autoShutterReady,
    onToggleAutoCapture: typeof camera?.autoShutter === 'boolean'
      ? () => send(camera.autoShutter ? 'auto-shutter-off' : 'auto-shutter-on') : undefined,
    sampleFilterPreview: undefined,
    foodComposition: null,
    onFoodComposition: onHostOnly,
    activeScenarioId: camera?.scenario ?? null,
    filterIndex: filters[filterIndex] ? filterIndex : 0,
    filterStrength: camera?.filterStrength ?? 1,
    onSelectFilter: value => send(`filter/${value}`),
    onFilterStrength: value => send(`strength/${Math.round(100 * value)}`),
    canUseFlash: !!camera?.canUseFlash,
    flashEnabled: !!camera?.flash,
    guideVisible: !!camera?.guideVisible,
    isCapturing: busy,
    isDetecting: false,
    overlayOpacity: camera?.opacity ?? 1,
    silhouetteLocked: !adjusting,
    silhouetteVisible: !!camera?.silhouetteVisible,
    followZoom: !!camera?.followZoom,
    zoomLevel: camera?.zoom ?? 1,
    zoomOptions: camera ? [...new Set([...camera.zoomOptions,
      // The native digital limit can exceed 100×. Keep it available to pinch only.
      ...[1, 2, 3, 5, Math.min(camera.maxZoom, 10)].filter(value => value >= camera.minZoom && value <= camera.maxZoom)]
      .map(value => Number(value.toFixed(2))))].sort((a, b) => a - b) : [],
    zoomDisplayFactor: 1,
    onZoom: value => send(`zoom/${Number(value.toFixed(4))}`),
    telephotoActive: camera?.telephotoActive,
    onToggleTelephoto: camera?.telephoto ? () => send('telephoto') : undefined,
    ultraWideActive: camera?.ultraWideActive,
    onToggleUltraWide: camera?.ultraWide ? () => send('ultrawide') : undefined,
    template: {...template, silhouette: {...template.silhouette, variant: camera?.pose ?? template.silhouette.variant}},
    smartCompositionActive: !!camera?.smart,
    onCapture: () => send(recording ? 'video-stop' : cancellingCountdown ? 'auto-shutter-off' : 'shutter'),
    onDetectComposition: () => send('smart'),
    onClearComposition: () => send('smart'),
    onApplyGuidedScene: onHostOnly,
    onSelectTemplate: index => {
      const id = compositionTemplates[index]?.id;
      if (id && camera?.templateIds.includes(id)) send(`template/${id}`);
      else onHostOnly();
    },
    onSelectPose: value => send(`pose/${value}`),
    onApplyScenario: scenario => send(`scenario/${scenario.id}`),
    onCycleOpacity: () => send('opacity'),
    onFlip: () => send('flip'),
    onNextTemplate: () => send('next-guide'),
    compositionMirrored: camera?.mirrorGuide,
    poseMirrored: outlineMirrored,
    onMirrorComposition: () => send('mirror-guide'),
    onMirrorPose: () => send('mirror-outline'),
    onResetSilhouette: () => send('reset-outline'),
    onRotateSilhouette: degrees => send(degrees < 0 ? 'rotate-left' : 'rotate-right'),
    onToggleFlash: () => send('flash'),
    onToggleGuide: () => send('guides'),
    onToggleSilhouette: () => send('outline'),
    onToggleSilhouetteLock: toggleAdjustment,
    onToggleFollowZoom: () => send('follow'),
  };
}
