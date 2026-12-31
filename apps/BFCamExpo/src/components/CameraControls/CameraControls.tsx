import {useShotRange, RangePicker} from './PoseZoom';
import {matchesRange} from '../../templates/poseSuggestions';
import {recommendedStocks} from '../../filters/filmRecommendation';
import {FilmRecommendation, filmRowSpace} from '../RecommendationPanel/FilmRecommendation';
import {counts, gaps, type Progress} from '../../hooks/useBurst';
import {posePanelLayout} from './posePanelLayout';
import {OutlineOptions} from './OutlineOptions';
import {compositionThumbnail} from '../../utils/posePlacement';
import type {FaceFill} from '../../utils/faceFill';
import {rememberStrength} from '../../store/filterLibrary';
import {ZoomStrip, floatingZoomBottom, bottomAboveZoom} from './ZoomStrip';
import {ColorSlider} from '../Filters/ColorSlider';
import {PoseCatalogNavigation, type PoseCatalogStep} from './PoseCatalogNavigation';
import {PoseCatalogList} from './PoseCatalogList';
import {CameraPanelHeader} from './CameraPanelHeader';
import {CameraPanelTransition, useCameraPanelLayout} from './CameraPanelTransition';
import {ScenarioPanel} from './ScenarioPanel';
import {CameraFormOption} from './CameraFormOption';
import {CameraControlLabel} from './CameraControlLabel';
import {Pressable, Text, View} from '../../i18n/components';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {Animated, Platform, ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Aperture, BookOpen, Timer, ChevronDown, ChevronUp, FlipHorizontal2, Grid3X3, Images, PersonStanding, SlidersHorizontal, Sun, SwitchCamera, Video, X, Zap, ZapOff, type LucideIcon} from 'lucide-react-native';
import {compositionCategories, templatesForCategory, type CompositionCategoryId} from '../../templates/categories';
import {CompositionPoseSuggestions} from '../RecommendationPanel/CompositionPoseSuggestions';
import type {GuidedScene} from '../../scenarios/guidedCapture';
import {GuideRenderer} from '../GuideRenderer/GuideRenderer';
import {PoseDrawing} from '../Silhouette/Silhouette';
import {
  poseCatalog,
  hasPoseGroups,
  accessoryGroups, isAccessoryGroup, silhouettePoseGroups,
  type SilhouettePoseGroup,
  silhouetteCategories,
  type SilhouetteCategory,
} from '../../silhouettes/catalog';
import {filterCategories as categories, filters} from '../../filters';
import {FilterStrip} from '../Filters/FilterStrip';
import type {SkImage} from '@shopify/react-native-skia';
import {
  type ScenarioPreset,
} from '../../scenarios';
import type {SilhouetteDefinition} from '../../types/composition';
import type {CompositionTemplate} from '../../types/composition';
import {colors} from '../../theme';
import {usePoseLibrary} from '../../store/poseLibrary';
import {browsePoses, scenesFor} from '../../silhouettes/poseBrowser';
import {poseScenes, type PoseSceneId} from '../../silhouettes/poseScenes';
import {FoodCompositionPicker} from '../FoodComposition/FoodCompositionPicker';
import type {FoodAngle, FoodComposition} from '../../utils/foodComposition';
import {PoseCoaching} from '../PoseCoaching/PoseCoaching';
import type {NormalizedPose} from '../../utils/poseDetection';


type Props = {
  remoteControl?: boolean;
  landscapePhoto?: boolean;
  landscapeShutterEdge?: 'left' | 'right';
  landscapeToolsVisible?: boolean;
  landscapePanelFrame?: {top: number; bottom: number; left: number; right: number};
  landscapeHeader?: React.ReactNode;
  landscapeFlashControl?: React.ReactNode;
  onDismissLandscapeTools?: () => void;
  onOpenLandscapeTools?: () => void;
  hintTop: number;
  onDockHeight: (height: number) => void;
  dockHeight: number;
  hideFloatingZoom: boolean;
  onOpenLibrary: () => void;
  onApplyGuidedScene: (scene: GuidedScene, pose: SilhouetteDefinition['variant']) => void;
  onOpenPlans: () => void;
  coachingKey: string;
  checkPose: () => Promise<NormalizedPose | null | undefined>;
  stopPoseCheck: () => void;
  foodComposition: FoodComposition | null;
  detectedFoodAngle?: FoodAngle;
  onFoodComposition: (value: FoodComposition) => void;
  cameraReady: boolean;
  cameraError: string;
  onRetryCamera: () => void;

  activeScenarioId: string | null;

  filterIndex: number;
  filterPreviewCameraKey: string;
  sampleFilterPreview: () => Promise<SkImage | null>;
  filterStrength: number;

  onSelectFilter: (
    index: number,
  ) => void;

  onFilterStrength: (
    value: number,
  ) => void;

  canUseFlash: boolean;
  flashEnabled: boolean;

  guideVisible: boolean;

  isCapturing: boolean;
  isDetecting: boolean;
  captureDelaySeconds?: 0 | 3 | 10;

  overlayOpacity: number;

  silhouetteLocked: boolean;
  silhouetteVisible: boolean;

  followZoom: boolean;

  zoomLevel: number;
  zoomOptions: number[];
  zoomDisplayFactor: number;
  onZoom: (zoom: number) => void;
  ultraWideActive?: boolean;
  telephotoActive?: boolean;
  onToggleTelephoto?: () => void;
  ultraWideLabel?: string;
  onToggleUltraWide?: () => void;

  template: CompositionTemplate;

  /**
   * 智慧構圖目前是否啟用
   */
  smartCompositionActive: boolean;
  smartHint: string;

  onCapture: () => void;
  onBurst?: (total: number, gap: number) => void;
  onStopBurst?: () => void;
  suggestedFilms?: string[];
  sceneFilmSuggestions?: boolean;
  onRemoteFilm?: (index: number) => void;
  filmOverlay?: React.ReactNode;
  burstProgress?: Progress | null;
  onPrepareVideo?: () => void;
  onLongPressShutter?: () => void;
  onStartRemoteVideo?: () => void;
  remoteRecording?: boolean;
  remoteCancelsCountdown?: boolean;
  remoteCancelDisabled?: boolean;
  onCycleCaptureDelay?: () => void;

  /**
   * 開始智慧構圖
   */
  onDetectComposition: () => void;

  /**
   * 清除智慧構圖
   */
  onClearComposition: () => void;

  onSelectTemplate: (
    index: number,
  ) => void;

  onSelectPose: (
    pose: SilhouetteDefinition['variant'],
  ) => void;

  onApplyScenario: (
    scenario: ScenarioPreset,
  ) => void;

  onCycleOpacity: () => void;

  onFlip: () => void;

  onNextTemplate: () => void;

  onResetSilhouette: () => void;

  compositionMirrored?: boolean;
  poseMirrored?: boolean;
  onMirrorComposition?: () => void;
  onMirrorPose?: () => void;
  onRotateSilhouette: (
    degrees: number,
  ) => void;

  onToggleFlash: () => void;

  faceFill?: FaceFill;
  onFaceFill?: (level: number) => void;
  lamp?: FaceFill;
  lampActive?: boolean;
  lampAdjustable?: boolean;
  lampTwoLevels?: boolean;
  onLamp?: (level: number) => void;
  lightingEnabled?: boolean;
  exposureWarningsOnly?: boolean;
  reserveLightingSpace?: boolean;
  onLightingOptions?: () => void;
  onToggleLighting?: () => void;
  onToggleGuide: () => void;

  onToggleSilhouette: () => void;

  onToggleSilhouetteLock: () => void;

  onToggleFollowZoom: () => void;
  outlineActions?: React.ReactNode;
  onShowOnboarding: () => void;
};

export function CameraControls(
  props: Props,
) {
  const {height: windowHeight} = useWindowDimensions();
  const shutterScale = useRef(new Animated.Value(1)).current;
  const animateShutter = (toValue: number) => {
    Animated.spring(shutterScale, {
      toValue,
      speed: 36,
      bounciness: 4,
      useNativeDriver: true,
    }).start();
  };

  const isIOS = Platform.OS === 'ios';
  const {landscapePhoto, landscapeToolsVisible, onDismissLandscapeTools, landscapeShutterEdge = 'right'} = props;
  const landscapeToolsEdge = landscapeShutterEdge === 'right' ? 'left' : 'right';
  const [toolsExpanded, setToolsExpanded] = useState(!isIOS);
  const [count, setCount] = useState(1);
  const [gap, setGap] = useState(2);
  useEffect(() => {setCount(1); setGap(2);}, [props.remoteControl]);
  const series = props.burstProgress;
  const canBurst = props.onBurst && !props.remoteRecording && !props.remoteCancelsCountdown;
  const [filmsHidden, hideRemoteFilms] = useState(false);
  useEffect(() => hideRemoteFilms(false), [props.remoteControl, props.template.id, props.template.silhouette.variant, props.sceneFilmSuggestions]);
  const remoteFilms = recommendedStocks(props.suggestedFilms ?? []);
  const showRemoteFilms = props.remoteControl && props.onRemoteFilm && !filmsHidden &&
    !props.remoteRecording && remoteFilms.length > 0;
  // Pressability reads the latest handlers on release. A new stop button
  // must not receive the release of the same gesture that started a burst.
  const heldBurst = useRef(false);
  const longBurst = canBurst && props.remoteControl && !series;
  const pressShutter = () => {
    if (heldBurst.current) {
      heldBurst.current = false;
      return;
    }
    if (series) props.onStopBurst?.();
    else if (canBurst && count > 1) props.onBurst?.(count, gap);
    else props.onCapture();
  };
  const holdShutter = longBurst ? () => props.onBurst?.(count === 1 ? 3 : count, gap)
    : series || props.remoteControl ? undefined : props.onLongPressShutter;
  const handleHold = longBurst ? () => {
    heldBurst.current = true;
    holdShutter?.();
  } : holdShutter;
  const burstLabel = series ? `${series.done}/${series.total}` : canBurst && count > 1 ? `×${count}` : '';
  const [panel, updatePanel] =
    useState<
      | 'scenario'
      | 'filters'
      | 'composition'
      | 'pose'
      | 'lighting'
      | 'settings'
      | 'coaching'
      | null
    >(null);
  const animatePanelLayout = useCameraPanelLayout();
  const setPanel = (next: typeof panel) => {
    if (next !== panel) animatePanelLayout();
    updatePanel(next);
  };
  const closePanel = () => {
    setPanel(null);
    if (landscapePhoto) onDismissLandscapeTools?.();
  };
  const panelTitles = {scenario: '拍攝情境', filters: '濾鏡', composition: '構圖指南',
    pose: '姿勢圖鑑', lighting: '光線', settings: '拍攝設定', coaching: '姿勢教學'};
  const panelIcons = {scenario: Images, filters: SlidersHorizontal, composition: Grid3X3,
    pose: PersonStanding, lighting: Sun, settings: Timer, coaching: PersonStanding};


  const [
    silhouetteCategory,
    setSilhouetteCategory,
  ] = useState<'全部' | '收藏' | '最近' | SilhouetteCategory>('全部');
  const {favoritePoseIds, recentPoseIds} = usePoseLibrary();
  const poseScroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [optionsOverride, setShowOptions] = useState<boolean>();
  const poseLayout = posePanelLayout(windowHeight, !!landscapePhoto, optionsOverride);
  const optionsExpanded = poseLayout.showOptions;
  const outlineSettings = panel === 'pose' ? {
    expanded: optionsExpanded,
    toggle: () => {
      if (!optionsExpanded) poseScroll.current?.scrollTo({y: 0, animated: false});
      setShowOptions(!optionsExpanded);
    },
  } : undefined;
  const [poseCatalogStep, setPoseCatalogStep] = useState<PoseCatalogStep>('category');
  const [poseScene, setPoseScene] = useState<PoseSceneId | null>(null);
  const [poseGroup, setPoseGroup] = useState<SilhouettePoseGroup | null>(null);
  const [compositionCategory, setCompositionCategory] = useState<CompositionCategoryId>('all');
  const [
    filterCategory,
    setFilterCategory,
  ] = useState('全部');

  const insets =
    useSafeAreaInsets();

  const collectionIds = silhouetteCategory === '收藏' ? favoritePoseIds
    : silhouetteCategory === '最近' ? recentPoseIds : undefined;
  const {range = 'auto', onRange} = useShotRange();
  const unfilteredPoses = useMemo(() => panel === 'pose'
    ? browsePoses(silhouetteCategory, poseGroup, poseScene, collectionIds)
    : [], [panel, silhouetteCategory, poseGroup, poseScene, collectionIds]);
  const visibleSilhouettes = useMemo(() => unfilteredPoses.filter(item =>
    item.category !== '人物' || matchesRange(item, range)), [unfilteredPoses, range]);

  const groups = hasPoseGroups(silhouetteCategory)
    ? silhouettePoseGroups[silhouetteCategory] : [];
  const poseCategories = ['全部', '收藏', '最近',
    ...silhouetteCategories.filter(category => category !== '全部')] as const;
  const availablePoseScenes = panel === 'pose' && (poseCatalogStep === 'scene' || poseCatalogStep === 'results')
    ? scenesFor(silhouetteCategory, poseGroup) : [];
  const choosePoseCategory = (category: typeof silhouetteCategory) => {
    setSilhouetteCategory(category);
    setPoseGroup(null);
    setPoseScene(null);
    setPoseCatalogStep(hasPoseGroups(category) ? 'group'
      : scenesFor(category, null).length ? 'scene' : 'results');
  };
  const choosePoseGroup = (group: typeof poseGroup) => {
    setPoseGroup(group);
    setPoseScene(null);
    if (group === '配件' && poseCatalogStep === 'group') {
      setPoseCatalogStep('accessory');
      return;
    }
    setPoseCatalogStep(scenesFor(silhouetteCategory, group).length ? 'scene' : 'results');
  };
  const choosePoseScene = (scene: PoseSceneId | null) => {
    setPoseScene(scene);
    setPoseCatalogStep('results');
  };
  const backInPoseCatalog = () => {
    setPoseScene(null);
    if (poseCatalogStep === 'results' && availablePoseScenes.length > 0) {
      setPoseCatalogStep('scene');
    } else if (poseCatalogStep === 'accessory') {
      setPoseGroup(null);
      setPoseCatalogStep('group');
    } else if (poseGroup === '配件' || isAccessoryGroup(poseGroup)) {
      setPoseGroup('配件');
      setPoseCatalogStep('accessory');
    } else {
      setPoseGroup(null);
      if ((poseCatalogStep === 'scene' || poseCatalogStep === 'results') && groups.length > 0) {
        setPoseCatalogStep('group');
      } else {
        setSilhouetteCategory('全部');
        setPoseCatalogStep('category');
      }
    }
  };
  const resetPoseCatalog = () => {
    setPoseScene(null);
    setPoseGroup(null);
    setSilhouetteCategory('全部');
    setPoseCatalogStep('category');
  };
  const favoriteCount = useMemo(() => browsePoses('收藏', null, null, favoritePoseIds).length, [favoritePoseIds]);
  const recentCount = useMemo(() => browsePoses('最近', null, null, recentPoseIds).length, [recentPoseIds]);
  const poseCatalogOptions = {
    category: poseCategories.map(category => ({
      label: category, accessibilityLabel: `${category}輪廓`, selected: silhouetteCategory === category,
      count: category === '收藏' ? favoriteCount : category === '最近' ? recentCount : undefined,
      onPress: () => choosePoseCategory(category),
    })),
    group: [null, ...groups].map(group => ({
      label: group ?? '全部姿態', accessibilityLabel: group ? `${silhouetteCategory} · ${group}輪廓` : '全部姿態',
      selected: poseGroup === group, onPress: () => choosePoseGroup(group),
    })),
    accessory: [
      {label: '全部', selected: poseGroup === '配件', onPress: () => choosePoseGroup('配件')},
      ...accessoryGroups.map(accessory => ({
        label: accessory, accessibilityLabel: `${silhouetteCategory} · 配件 · ${accessory}輪廓`,
        selected: poseGroup === accessory, onPress: () => choosePoseGroup(accessory),
      })),
    ],
    scene: [
      {label: '全部場景', selected: poseScene === null, onPress: () => choosePoseScene(null)},
      ...availablePoseScenes.map(scene => ({
        label: scene.label, selected: poseScene === scene.id, onPress: () => choosePoseScene(scene.id),
      })),
    ],
    results: [],
  };

  const filterCategories = ['全部', '收藏', '最近使用', ...categories];


  const [filterPreview, setFilterPreview] = useState<SkImage | null>(null);
  useEffect(() => () => {filterPreview?.dispose();}, [filterPreview]);
  // Drag locally so a pending preview command cannot block the final remote value.
  const [remoteDraft, setRemoteDraft] = useState<number | null>(null);
  const displayStrength = props.remoteControl ? remoteDraft ?? props.filterStrength : props.filterStrength;
  useEffect(() => {
    setRemoteDraft(null);
  }, [panel, props.remoteControl, props.filterIndex, props.isCapturing]);
  const {filterPreviewCameraKey, sampleFilterPreview} = props;

  useEffect(() => {
    setFilterPreview(null);
    if (panel !== 'filters') return;
    let active = true;
    sampleFilterPreview().then(image => {
      if (active) setFilterPreview(image);
      else image?.dispose();
    }).catch(() => undefined);
    return () => {active = false;};
  }, [filterPreviewCameraKey, panel, sampleFilterPreview]);

  const button = (
    label: string,
    action: () => void,
    selected = false,
    disabled = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{
        selected,
        disabled,
      }}
      disabled={disabled}
      onPress={action}
      style={[
        styles.control,
        selected && styles.selected,
        disabled && styles.disabled,
      ]}>
      <Text style={[styles.label, selected && styles.controlLabelSelected]}>
        {label}
      </Text>
    </Pressable>
  );

  const levelRow = (title: string, labels: string[], level: number, select: (level: number) => void) =>
    <View style={styles.levelRow}>
      <Text style={styles.levelTitle}>{title}</Text>
      {labels.map((label, index) => {
        const selected = level === index + 1;
        return <Pressable key={label} accessibilityRole="button" accessibilityLabel={label}
          accessibilityState={{selected, disabled: props.isCapturing}} disabled={props.isCapturing}
          onPress={() => select(index + 1)}
          style={[styles.levelChoice, selected && styles.levelSelected]}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.levelTitle, selected && styles.levelActive]}>{label}</Text>
        </Pressable>;
      })}
    </View>;
  const showLighting = Boolean(props.onFaceFill || props.onToggleLighting || props.onLamp);
  const openLighting = () => setPanel(panel === 'lighting' ? null : 'lighting');
  const tabButton = (label: string, Icon: LucideIcon, action: () => void, selected = false, disabled = false, smart = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected, disabled}} disabled={disabled} onPress={action}
      onLongPress={action === openLighting && props.onToggleLighting ? props.onLightingOptions : undefined}
      accessibilityHint={action === openLighting && props.onToggleLighting ? '長按選擇光線提示模式' : undefined}
      style={({pressed}) => [styles.tab, isIOS && styles.iosTab, isIOS && selected && styles.iosControlSelected, pressed && styles.pressedControl, disabled && styles.disabled]}>
      <View style={smart ? [styles.smartIconContainer, selected && styles.smartIconActive] : styles.tabIcon}>
      <Icon size={smart ? 20 : 21} color={selected ? colors.primary : colors.textSecondary} strokeWidth={1.8} />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
        style={[styles.toolName, selected && styles.activeToolName]}>{label}</Text>
      {selected && !isIOS && <View style={styles.activeIndicator} />}
    </Pressable>
  );

  const choosePose = (id: SilhouetteDefinition['variant']) => {
    props.onSelectPose(id);
    if (props.smartCompositionActive) setPanel(null);
  };

  const cameraAction = (label: string, Icon: LucideIcon, action: () => void, selected = false, disabled = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected, disabled}} disabled={disabled} onPress={action} style={({pressed}) => [styles.cameraAction, isIOS && styles.iosCameraAction, pressed && styles.pressedControl, disabled && styles.disabled]}>
      <Icon size={22} color={selected ? colors.primary : colors.text} strokeWidth={1.8} />
      {!isIOS && <Text style={[styles.cameraActionLabel, selected && styles.tabLabelActive]}>{label}</Text>}
    </Pressable>
  );

  const smartLabel = props.isDetecting ? '偵測中…' : props.smartCompositionActive ? '清除構圖' : '智慧構圖';
  const coachingPose = poseCatalog.find(item => item.id === props.template.silhouette.variant && item.category === '人物');
  const adjustingOutline = !props.silhouetteLocked && props.silhouetteVisible;
  useEffect(() => {
    if (isIOS && adjustingOutline) updatePanel(null);
  }, [adjustingOutline, isIOS]);
  // The upper reflection frame places the eyes directly under the floating caption.
  const reflectionHintInPanel = isIOS && props.template.id === 'reflection' && props.silhouetteVisible;
  const showHint = !props.cameraError && (!props.cameraReady ||
    (!reflectionHintInPanel && !props.reserveLightingSpace && !adjustingOutline && !props.smartCompositionActive && (!isIOS || toolsExpanded)));
  const smartDisabled = props.isCapturing || props.isDetecting ||
    (!props.cameraReady && !props.smartCompositionActive);

  const hasZoomControls = Boolean(props.onToggleUltraWide || props.onToggleTelephoto) || props.zoomOptions.length > 0;
  useEffect(() => {
    if (landscapePhoto && !landscapeToolsVisible) {
      updatePanel(null);
      setToolsExpanded(false);
    }
  }, [landscapePhoto, landscapeToolsVisible]);

  const zoomButtons = <ZoomStrip {...props} recommendedPose={props.silhouetteVisible ? props.template.silhouette.variant : undefined} />;

  const toggleSmartComposition = () => {
    setPanel(null);
    if (props.smartCompositionActive) {
      props.onClearComposition();
    } else {
      setToolsExpanded(false);
      props.onDetectComposition();
    }
  };
  const landscapeToolDisabled = props.isCapturing || props.isDetecting;
  const landscapeTabs = [
    ['濾鏡', SlidersHorizontal, 'filters'],
    ['構圖', Grid3X3, 'composition'],
    ['輪廓', PersonStanding, 'pose'],
    ['情境', Images, 'scenario'],
    ...(showLighting ? [['光線', Sun, 'lighting'] as const] : []),
    ['拍攝', Timer, 'settings'],
  ] as const;
  const AdjustmentPanel = landscapePhoto ? View : ScrollView;
  const toggleOutlineLock = () => {
    setPanel(null);
    if (landscapePhoto) onDismissLandscapeTools?.();
    props.onToggleSilhouetteLock();
  };
  const outlineAdjustmentActions = <>
    {button('左轉 15°', () => props.onRotateSilhouette(-15), false, props.isCapturing)}
    {button('右轉 15°', () => props.onRotateSilhouette(15), false, props.isCapturing)}
    {props.onMirrorPose && button('左右反轉', props.onMirrorPose, props.poseMirrored, props.isCapturing)}
    {button(`跟隨縮放 ${props.followZoom ? '開' : '關'}`, props.onToggleFollowZoom,
      props.followZoom, props.isCapturing || !props.silhouetteVisible)}
    {button('重設輪廓', props.onResetSilhouette, false, props.isCapturing)}
  </>;

  const adjustmentTools = <>
        {!landscapePhoto && <View style={[styles.captureTools, isIOS && styles.iosCaptureTools]}>
          {isIOS && <Pressable accessibilityRole="button" accessibilityLabel={smartLabel}
            accessibilityState={{selected: props.smartCompositionActive, busy: props.isDetecting}}
            disabled={smartDisabled}
            onPress={toggleSmartComposition} style={({pressed}) => [styles.toolShortcut, props.smartCompositionActive && styles.iosControlSelected,
              pressed && styles.pressedControl, smartDisabled && styles.disabled]}>
            <Aperture size={17} color={colors.primarySoft} />
            <CameraControlLabel text={smartLabel} visible />
          </Pressable>}
          {isIOS && <Pressable accessibilityRole="button" accessibilityLabel="濾鏡" accessibilityState={{expanded: panel === 'filters'}}
            onPress={() => setPanel(panel === 'filters' ? null : 'filters')}
            style={({pressed}) => [styles.toolShortcut,
              panel === 'filters' && styles.iosControlSelected, pressed && styles.pressedControl]}>
            <SlidersHorizontal size={17} color={colors.primarySoft} />
            <CameraControlLabel text="濾鏡" visible width={38} />
          </Pressable>}
          <Pressable accessibilityRole="button" accessibilityState={{expanded: toolsExpanded}}
            accessibilityLabel={toolsExpanded ? '收合工具面板' : '展開工具面板'}
            style={({pressed}) => isIOS ? [styles.toolShortcut, styles.iosToolToggle, toolsExpanded && styles.iosControlSelected,
              pressed && styles.pressedControl] : styles.toolToggle}
            onPress={() => {if (!panel) animatePanelLayout(); setToolsExpanded(value => !value); setPanel(null);}}>
            {toolsExpanded ? <ChevronDown size={17} color={colors.textSecondary} />
              : <ChevronUp size={17} color={colors.textSecondary} />}
            <CameraControlLabel text="工具" visible width={36} />
          </Pressable>
        </View>}
        {panel && (landscapePhoto || toolsExpanded || (isIOS && panel === 'filters')) && <>
          {!landscapePhoto && <CameraPanelHeader outlineSettings={outlineSettings} icon={panelIcons[panel]} title={panelTitles[panel]} onClose={closePanel}
            detail={panel === 'filters' ? (filterPreview ? '取景縮圖' : '色票預覽') : undefined} />}
          <AdjustmentPanel {...(!landscapePhoto && {ref: poseScroll, nestedScrollEnabled: true, style: {maxHeight: panel === 'pose' ? poseLayout.maxHeight : Math.max(120, windowHeight * .42 - 48)}})}>
            <CameraPanelTransition key={panel}>
        {panel === 'coaching' && <ScrollView style={styles.coachingScroll}>
          {(() => {const current = poseCatalog.find(item => item.id === props.template.silhouette.variant);
            return current?.category === '人物' ? <PoseCoaching key={props.coachingKey} pose={current} checkPose={props.checkPose} onStop={props.stopPoseCheck} /> : <Text style={styles.filterNotice}>請先選擇人物姿勢，再開始姿勢教學。</Text>;
          })()}
        </ScrollView>}

        {/* 情境 */}
        {panel === 'scenario' && <ScenarioPanel landscape={landscapePhoto}
          activeScenarioId={props.activeScenarioId} activePose={props.template.silhouette.variant}
          onApplyPreset={props.onApplyScenario}
          onApplyGuidedScene={(scene, poseId) => {
            props.onApplyGuidedScene(scene, poseId);
            setPanel(null);
            if (landscapePhoto) onDismissLandscapeTools?.();
          }} />}

        {/* 濾鏡 */}
        {panel === 'filters' && (
          <View>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={
                true
              }
              contentContainerStyle={
                styles.categoryTabs
              }>
              {filterCategories.map(
                category => (
                  <Pressable
                    key={category}
                    accessibilityRole="tab"
                    accessibilityState={{
                      selected:
                        filterCategory ===
                        category,
                    }}
                    onPress={() =>
                      setFilterCategory(
                        category,
                      )
                    }
                    style={[
                      styles.categoryTab,

                      filterCategory ===
                        category &&
                        styles.activeCategoryTab,
                    ]}>
                    <Text
                      style={[
                        styles.categoryTabLabel,

                        filterCategory ===
                          category &&
                          styles.activeCategoryTabLabel,
                      ]}>
                      {category}
                    </Text>
                  </Pressable>
                ),
              )}
            </ScrollView>

            <CameraPanelTransition key={filterCategory}>
              <FilterStrip suggested={props.suggestedFilms} cameraCarousel
                category={filterCategory}
                image={filterPreview}
                disabled={props.isCapturing}
                selectedIndex={props.filterIndex}
                strength={displayStrength}
                onSelect={props.onSelectFilter}
              />
            </CameraPanelTransition>

            {props.filterIndex !== 0 && (
              <View style={styles.filterStrengthRow}>
                <Text style={styles.label}>{filters[props.filterIndex].name} · {Math.round(displayStrength * 100)}%</Text>
                <ColorSlider key={props.filterIndex}
                  label="濾鏡強度"
                  previewPerFrame
                  value={displayStrength}
                  disabled={props.isCapturing}
                  onPreview={value => {
                    if (props.remoteControl) setRemoteDraft(value);
                    else if (value !== null && !props.isCapturing) props.onFilterStrength(value);
                  }}
                  onCommit={value => {
                    if (props.isCapturing) return;
                    if (!props.remoteControl) rememberStrength(props.filterIndex, value);
                    props.onFilterStrength(value);
                  }}
                />
              </View>
            )}
          </View>
        )}

        {/* 構圖 */}
        {panel ===
          'composition' && (
          <View>
            <View style={styles.optionPair}>
            <CameraFormOption compact label="構圖線" icon={Grid3X3} onPress={props.onToggleGuide}
              checked={props.guideVisible} value={props.guideVisible ? '開' : '關'} />
            {props.onMirrorComposition && <CameraFormOption compact label="左右反轉構圖" icon={FlipHorizontal2}
                value={props.compositionMirrored ? '已反轉' : '原方向'} checked={Boolean(props.compositionMirrored)}
                disabled={props.isCapturing || props.isDetecting} onPress={props.onMirrorComposition} />}
            </View>
          <ScrollView horizontal contentContainerStyle={styles.categoryTabs}>
            {compositionCategories.map(category => <View key={category.id}>{button(category.label, () => setCompositionCategory(category.id), compositionCategory === category.id)}</View>)}
          </ScrollView>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={
              false
            }
            contentContainerStyle={
              styles.choices
            }>
            {templatesForCategory(compositionCategory).map(
              ({template, index}) => (
                <Pressable
                  key={
                    template.id
                  }
                  accessibilityRole="button"
                  accessibilityLabel={
                    template.name
                  }
                  accessibilityState={{
                    selected:
                      template.id ===
                      props.template
                        .id,
                  }}
                  onPress={() =>
                    props.onSelectTemplate(
                      index,
                    )
                  }
                  style={[
                    styles.card,

                    template.id ===
                      props.template
                        .id &&
                      styles.selected,
                  ]}>
                  <View
                    style={
                      styles.compositionThumbnail
                    }>
                    <View
                      style={
                        styles.landscape
                      }
                    />

                    <CompositionFigure
                      template={template.id === props.template.id ? props.template : template}
                      variant={props.template.silhouette.variant}
                      mirrored={Boolean(props.poseMirrored)}
                    />
                  </View>

                  <Text
                    style={
                      styles.label
                    }>
                    {
                      template.name
                    }
                  </Text>

                  <View
                    style={[
                      styles.selectionDot,

                      template.id ===
                        props.template
                          .id &&
                        styles.activeDot,
                    ]}
                  />
                </Pressable>
              ),
            )}
          </ScrollView>
          {reflectionHintInPanel && <Text style={styles.label}>{props.template.description}</Text>}
          <CompositionPoseSuggestions range={range} templateId={props.template.id} onSelect={choosePose} />
          </View>
        )}

        {/* 輪廓 */}
        {panel === 'pose' && (
          <View>
            {optionsExpanded && <OutlineOptions silhouetteVisible={props.silhouetteVisible} overlayOpacity={props.overlayOpacity}
              onToggleSilhouette={props.onToggleSilhouette} onCycleOpacity={props.onCycleOpacity} />}
            {onRange && silhouetteCategory !== '美食' && <RangePicker value={range} onChange={onRange} />}
            <PoseCatalogNavigation step={poseCatalogStep} options={poseCatalogOptions[poseCatalogStep]}
              summary={[silhouetteCategory, isAccessoryGroup(poseGroup) ? '配件' : null, poseGroup, poseScenes.find(scene => scene.id === poseScene)?.label].filter(Boolean).join(' · ')}
              onBack={backInPoseCatalog} onReset={resetPoseCatalog} />
            {silhouetteCategory === '美食' && <FoodCompositionPicker value={props.foodComposition} detectedAngle={props.detectedFoodAngle} onChange={props.onFoodComposition} />}
            {silhouetteCategory !== '美食' && <PoseCatalogList
              key={`${range}:${silhouetteCategory}:${poseGroup ?? 'all'}:${poseScene ?? 'all'}`}
              artworkHeight={poseLayout.artworkHeight} onBrowse={resetPoseCatalog}
              onClearRange={onRange && unfilteredPoses.length && !visibleSilhouettes.length ? () => onRange('auto') : undefined}
              poses={visibleSilhouettes} category={silhouetteCategory} compact={!!landscapePhoto}
              selected={props.template.silhouette.variant} favorites={favoritePoseIds} onSelect={choosePose} />}
          </View>
        )}

        {panel === 'lighting' && <View style={styles.settings}>
            {props.lamp && props.onLamp && <CameraFormOption label="自動補燈" icon={Zap}
              checked={props.lamp.enabled} value={props.lampActive ? '亮燈中' : props.lamp.enabled ? '開' : '關'}
              onPress={() => props.onLamp?.(props.lamp?.enabled ? 0 : props.lamp?.level ?? 1)}
              disabled={props.isCapturing} />}
            {props.lampAdjustable && props.lamp?.enabled && props.onLamp &&
              levelRow('補燈亮度', props.lampTwoLevels ? ['低', '高'] : ['低', '中', '高'], props.lamp.level, props.onLamp)}
            {props.faceFill && props.onFaceFill && <CameraFormOption label="臉部自動曝光" icon={Sun}
              disabled={props.isCapturing} checked={props.faceFill.enabled} value={props.faceFill.enabled ? '開' : '關'}
              onPress={() => props.onFaceFill?.(props.faceFill?.enabled ? 0 : props.faceFill?.level ?? 2)} />}
            {props.faceFill?.enabled && props.onFaceFill &&
              levelRow('補償強度', ['自然', '標準', '加強'], props.faceFill.level, props.onFaceFill)}
            {props.onToggleLighting && <CameraFormOption label="光線提示" icon={Sun}
              checked={props.lightingEnabled} value={props.lightingEnabled ? '開' : '關'} onPress={props.onToggleLighting} />}
            {props.onToggleLighting && props.onLightingOptions && <CameraFormOption label="提示模式" icon={SlidersHorizontal}
              value={props.exposureWarningsOnly ? '僅曝光警告' : '人像與場景'} onPress={props.onLightingOptions} />}
          </View>}

        {/* 拍攝設定 */}
        {panel ===
          'settings' && (
          <>
          {landscapePhoto && props.landscapeHeader}
          <View style={[styles.settings, landscapePhoto && styles.landscapeSettings]}>
            {landscapePhoto && <CameraFormOption compact={landscapePhoto} label="相簿" icon={Images} onPress={props.onOpenLibrary}
              disabled={props.isCapturing || props.isDetecting} />}
            {props.onBurst && <>
              <CameraFormOption compact={landscapePhoto} label="自動連拍" icon={Images}
                value={count === 1 ? '關' : `×${count}`} disabled={!!series || props.isCapturing}
                onPress={() => setCount(counts[(counts.indexOf(count) + 1) % counts.length])} />
              {count > 1 && <Text style={styles.burstNote}>每張直接存入相簿並分別計次，再按快門停止。</Text>}
              {(count > 1 || props.remoteControl) && <CameraFormOption compact={landscapePhoto} label="連拍間隔" icon={Timer}
                value={`${gap} 秒`} disabled={!!series || props.isCapturing}
                onPress={() => setGap(gaps[(gaps.indexOf(gap) + 1) % gaps.length])} />}
            </>}
            {props.onCycleCaptureDelay && <CameraFormOption compact={landscapePhoto} label="倒數" icon={Timer} onPress={props.onCycleCaptureDelay}
              value={props.captureDelaySeconds ? `${props.captureDelaySeconds} 秒` : '關'} disabled={props.isCapturing} />}
            {!props.remoteControl && props.onPrepareVideo && <CameraFormOption compact={landscapePhoto}
              label="錄影" icon={Video} onPress={props.onPrepareVideo}
              disabled={props.isCapturing || props.isDetecting || !!series} />}
            {props.onShowOnboarding && <CameraFormOption compact={landscapePhoto} label="快速上手" icon={BookOpen} onPress={props.onShowOnboarding} />}
            {!isIOS && button('Pro 體驗與方案', props.onOpenPlans)}
          </View>
          </>
        )}

            </CameraPanelTransition>
          </AdjustmentPanel>
        </>}
        {/* 主選單 */}
        {!landscapePhoto && toolsExpanded && <ScrollView
          horizontal
          showsHorizontalScrollIndicator={
            false
          }
          contentContainerStyle={
            [styles.tabs, isIOS && styles.iosTabs]
          }>


          {!isIOS && tabButton('濾鏡', SlidersHorizontal, () => setPanel(panel === 'filters' ? null : 'filters'), panel === 'filters')}
          {showLighting && tabButton('光線', Sun, openLighting, panel === 'lighting', props.isCapturing)}
          {tabButton(
            '情境', Images,
            () =>
              setPanel(
                panel ===
                  'scenario'
                  ? null
                  : 'scenario',
              ),
            panel === 'scenario',
          )}

          {tabButton(
            '構圖', Grid3X3,
            () =>
              setPanel(
                panel ===
                  'composition'
                  ? null
                  : 'composition',
              ),
            panel ===
              'composition',
          )}

          {tabButton(
            '姿勢', PersonStanding,
            () =>
              setPanel(
                panel === 'pose'
                  ? null
                  : 'pose',
              ),
            panel === 'pose',
          )}

          {!isIOS && tabButton(
            props.isDetecting ? '偵測中…' : props.smartCompositionActive ? '清除構圖' : '智慧',
            Aperture,
            props.smartCompositionActive ? props.onClearComposition : props.onDetectComposition,
            props.smartCompositionActive,
            smartDisabled,
            true,
          )}

          {tabButton(
            '拍攝', Timer,
            () =>
              setPanel(
                panel ===
                  'settings'
                  ? null
                  : 'settings',
              ),
            panel === 'settings',
          )}

        </ScrollView>}
        {(!landscapePhoto && !isIOS && toolsExpanded) && <View style={styles.quickTools}>
          {!isIOS && button(props.silhouetteLocked ? '調整輪廓' : '完成調整', toggleOutlineLock, !props.silhouetteLocked, !props.silhouetteVisible || props.isCapturing)}
          {!isIOS && toolsExpanded && button('姿勢教學', () => setPanel(panel === 'coaching' ? null : 'coaching'),
            panel === 'coaching', props.isCapturing || !props.silhouetteVisible)}
          {!props.silhouetteLocked && outlineAdjustmentActions}
        </View>}

        {!isIOS && toolsExpanded && hasZoomControls && <View style={styles.zoomRow}>{zoomButtons}</View>}

  </>;

  const shutterDisabled = props.isCapturing || !props.cameraReady;
  const remoteVideoAction = props.onStartRemoteVideo
    ? cameraAction('開始錄影', Video, props.onStartRemoteVideo, false, shutterDisabled)
    : null;
  const shutter = (
    <Animated.View style={{transform: [{scale: shutterScale}]}}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={series ? '停止連拍' : props.remoteRecording ? '停止錄影' : props.remoteCancelsCountdown ? '取消自動快門倒數' : '拍照'}
        accessibilityState={{disabled: series ? false : props.remoteCancelsCountdown ? props.remoteCancelDisabled : shutterDisabled}}
        disabled={series ? false : props.remoteCancelsCountdown ? props.remoteCancelDisabled : shutterDisabled}
        accessibilityHint={series ? undefined : longBurst ? '長按開始連拍，再按停止' : props.onLongPressShutter ? '短按拍照，長按錄影' : undefined}
        accessibilityActions={series ? undefined : longBurst ? [{name: 'longpress', label: '自動連拍'}] : props.onLongPressShutter ? [{name: 'longpress', label: '錄影'}] : undefined}
        onAccessibilityAction={event => {
          if (event.nativeEvent.actionName === 'longpress') holdShutter?.();
        }}
        onPress={pressShutter}
        onLongPress={handleHold}
        onPressIn={() => {heldBurst.current = false; animateShutter(0.9);}}
        onPressOut={() => animateShutter(1)}
        style={[
          styles.shutterOuter,
          props.remoteRecording && styles.recordingShutterOuter,
          isIOS && styles.iosShutterOuter,
          !series && shutterDisabled && styles.disabled,
        ]}>
        <View style={props.remoteRecording ? styles.stopSquare : styles.shutterInner}>
          {!!burstLabel && <Text numberOfLines={1} adjustsFontSizeToFit style={styles.burstCount}>{burstLabel}</Text>}
          {props.remoteCancelsCountdown && <X size={25} color={colors.background} />}
        </View>
      </Pressable>
    </Animated.View>
  );

  return (
    <View
      pointerEvents="box-none"
      style={
        StyleSheet.absoluteFill
      }>
      {panel && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="關閉選單"
          onPress={() => {setPanel(null); if (landscapePhoto) onDismissLandscapeTools?.();}}
          style={StyleSheet.absoluteFill}
        />
      )}
      {/* 智慧構圖啟用後由取景畫面顯示即時提示，避免兩組提示重疊。 */}
      {!!props.cameraError && <View style={[styles.cameraFailure, {top: props.hintTop, left: insets.left + 14, right: insets.right + 14}]}><Text style={styles.failureText}>{props.cameraError}</Text><Pressable accessibilityRole="button" onPress={props.onRetryCamera} style={styles.retryButton}><Text style={styles.retryText}>重新啟動相機</Text></Pressable></View>}
      {!landscapePhoto && showHint && <View
        pointerEvents="none"
        style={[
          styles.hint,
          {
            top: props.hintTop,
            marginLeft: insets.left,
            marginRight: insets.right,
          },
        ]}>
        <Text style={styles.label}>
          {!props.cameraReady
              ? '相機準備中…'
              : props.template.description}
        </Text>
      </View>}

      {isIOS && !landscapePhoto && hasZoomControls && props.dockHeight > 0 && !props.hideFloatingZoom && !panel && !props.cameraError &&
        <View pointerEvents="box-none" style={[styles.floatingZoomPosition, {
          bottom: props.dockHeight + floatingZoomBottom, left: insets.left + 14, right: insets.right + 14,
        }]}>
          <View pointerEvents="box-none" style={styles.floatingZoomContent}>{zoomButtons}</View>
        </View>}

      {!panel && !adjustingOutline && !props.cameraError && <>
        {props.filmOverlay}
        {showRemoteFilms && <FilmRecommendation key={`${props.template.id}/${props.template.silhouette.variant}/${props.sceneFilmSuggestions}`} poseBased={!props.sceneFilmSuggestions} films={remoteFilms}
          bottom={(landscapePhoto ? insets.bottom : props.dockHeight) + bottomAboveZoom + 98}
          disabled={!props.cameraReady || props.isCapturing || !!series}
          onHide={() => hideRemoteFilms(true)}
          onApply={({name}) => {
            const index = filters.findIndex(filter => filter.name === name);
            if (index > 0) props.onRemoteFilm?.(index);
          }} />}
      </>}
      {isIOS && !landscapePhoto && props.silhouetteVisible && !props.cameraError && coachingPose &&
        <View pointerEvents="box-none" style={[styles.floatingCoaching, (panel || props.hideFloatingZoom || adjustingOutline || props.dockHeight === 0) && styles.hiddenCoaching, {bottom: props.dockHeight + (props.remoteControl ? bottomAboveZoom + 98 + (showRemoteFilms ? filmRowSpace : 0) : (hasZoomControls ? bottomAboveZoom : 14) + (props.filmOverlay ? filmRowSpace : 0)), left: insets.left + 14, right: insets.right + 14}]}>
          <PoseCoaching key={props.coachingKey} pose={coachingPose} checkPose={props.checkPose} onStop={props.stopPoseCheck} collapsible />
        </View>}

      {landscapePhoto && landscapeToolsVisible && !adjustingOutline && <View pointerEvents="box-none"
        style={[styles.landscapeToolsPosition, props.landscapePanelFrame, panel && styles.landscapeToolsSurface]}>
        {panel ? <CameraPanelHeader outlineSettings={outlineSettings} icon={panelIcons[panel]} title={panelTitles[panel]}
          closeLabel="關閉調整面板" onClose={closePanel}
          detail={panel === 'filters' ? (filterPreview ? '取景縮圖' : '色票預覽') : undefined} />
          : <Pressable accessibilityRole="button" accessibilityLabel="關閉調整面板"
            onPress={closePanel} style={styles.landscapeClose}>
            <X size={18} color={colors.textSecondary} />
          </Pressable>}
        <ScrollView ref={poseScroll} key={panel ?? 'camera'} style={styles.landscapeTools} contentContainerStyle={styles.landscapeToolsContent}
          nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {adjustmentTools}
        </ScrollView>
      </View>}

      {landscapePhoto ? <>
        {hasZoomControls && !props.cameraError && <View pointerEvents="box-none"
          style={[styles.floatingZoomPosition, styles.zoomEdges, {bottom: Math.max(insets.bottom, 12)}]}>
          <View pointerEvents="box-none" style={styles.floatingZoomContent}>{zoomButtons}</View>
        </View>}
        <View pointerEvents="box-none"
          style={[styles.landscapeEdgeControl, {[landscapeShutterEdge]: Math.max(insets[landscapeShutterEdge], 12)}]}>
          <View pointerEvents="box-none" style={styles.landscapeFlash}>
            {props.remoteControl ? remoteVideoAction : props.landscapeFlashControl}
          </View>
          {shutter}
          <View pointerEvents="box-none" style={styles.landscapeFlip}>
            {cameraAction('翻轉', SwitchCamera, props.onFlip, false, props.isCapturing)}
          </View>
        </View>
        <View style={[styles.landscapeRail, {
          top: insets.top + 6,
          bottom: insets.bottom + 6,
          [landscapeToolsEdge]: Math.max(insets[landscapeToolsEdge], 12),
        }]}>
          <ScrollView showsVerticalScrollIndicator={false} alwaysBounceVertical={false}
            contentContainerStyle={styles.landscapeShortcuts}>
            {adjustingOutline ? <View key="outline" collapsable={false} style={styles.landscapeRailButtons}>
              {props.outlineActions}
            </View> : <View key="camera" collapsable={false} style={styles.landscapeRailButtons}>
            <Pressable accessibilityRole="button" accessibilityLabel={smartLabel}
              accessibilityState={{selected: props.smartCompositionActive, busy: props.isDetecting, disabled: smartDisabled}}
              disabled={smartDisabled} onPress={toggleSmartComposition}
              style={({pressed}) => [styles.landscapeShortcut,
                props.smartCompositionActive && styles.iosControlSelected,
                pressed && styles.pressedControl, smartDisabled && styles.disabled]}>
              <Aperture size={16} color={colors.primarySoft} />
              <CameraControlLabel text={smartLabel} visible width={46} />
            </Pressable>

            {landscapeTabs.map(([label, Icon, tab]) => {
              const selected = Boolean(landscapeToolsVisible && panel === tab);
              return <Pressable key={tab} accessibilityRole="button" accessibilityLabel={label}
                accessibilityState={{selected, disabled: landscapeToolDisabled}} disabled={landscapeToolDisabled}
                onPress={() => {
                  if (selected) {
                    closePanel();
                  } else {
                    setPanel(tab);
                    props.onOpenLandscapeTools?.();
                  }
                }}
                style={({pressed}) => [styles.landscapeShortcut, selected && styles.iosControlSelected,
                  pressed && styles.pressedControl, landscapeToolDisabled && styles.disabled]}>
                <Icon size={16} color={colors.primarySoft} />
                <CameraControlLabel text={label} visible width={44} />
              </Pressable>;
            })}
            </View>}
          </ScrollView>
        </View>
      </> : <View
        onLayout={event => props.onDockHeight(event.nativeEvent.layout.height)}
        style={[
          styles.dock,
          isIOS && styles.iosDock,
          {
            paddingLeft: insets.left,
            paddingRight: insets.right,
            paddingBottom:
              Math.max(
                insets.bottom,
                12,
              ),
          },
        ]}>
        {adjustmentTools}
        {/* 快門 */}
        <View
          style={
            [styles.shutterRow, isIOS && styles.iosShutterRow]
          }>
          {isIOS ? props.remoteControl ? (remoteVideoAction ?? <View style={styles.emptyCameraAction} pointerEvents="none" />) : cameraAction('相簿', Images, props.onOpenLibrary, false, props.isCapturing)
          : cameraAction(
            props.flashEnabled ? '閃光開' : '閃光關',
            props.flashEnabled ? Zap : ZapOff,
            props.onToggleFlash,
            props.flashEnabled,
            !props.canUseFlash,
          )}

          {shutter}

          {cameraAction(
            '翻轉', SwitchCamera,
            props.onFlip,
            false,
            props.isCapturing,
          )}
        </View>
      </View>}
    </View>
  );
}

const styles =
  StyleSheet.create({
  coachingScroll: {maxHeight: 260},
  cameraFailure: {position: 'absolute', padding: 14, backgroundColor: '#391f24', borderRadius: 16},
  failureText: {color: 'white'},
  retryButton: {padding: 14},
  retryText: {color: '#ffe49a'},
  hiddenCoaching: {display: 'none'},
  zoomEdges: {left: 0, right: 0},
  emptyCameraAction: {width: 44},
    dock: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,

      backgroundColor:
        '#111316',

      paddingTop: 0,

      borderTopLeftRadius: 22,
      borderTopRightRadius: 22,

      borderTopWidth: 1,
      borderColor: colors.borderStrong,
      shadowColor: '#000',
      shadowOpacity: .6,
      shadowRadius: 20,
      elevation: 22,
    },


    hint: {
      position: 'absolute',
      alignSelf: 'center',
      maxWidth: '90%',

      backgroundColor:
        'rgba(10,15,20,0.78)',

      borderRadius: 14,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.10)',
      paddingHorizontal: 13,
      paddingVertical: 9,
    },

    filterNotice: {
      color: '#c8d0d6',
      fontSize: 12,

      paddingHorizontal: 14,
      paddingTop: 8,
    },


    filterStrengthRow: {paddingHorizontal: 24, alignItems: 'stretch'},

    landscapeEdgeControl: {position: 'absolute', top: 0, bottom: 0, justifyContent: 'center'},
    landscapeFlash: {position: 'absolute', left: 0, right: 0, bottom: '50%', marginBottom: 44, alignItems: 'center'},
    landscapeRail: {position: 'absolute', width: 76},
    landscapeRailButtons: {gap: 4},
    landscapeShortcuts: {flexGrow: 1, justifyContent: 'center', gap: 4},
    landscapeShortcut: {minHeight: 44, paddingHorizontal: 4, flexDirection: 'row',
      justifyContent: 'center', alignItems: 'center', gap: 3, borderRadius: 12,
      backgroundColor: 'rgba(17,19,22,0.9)', borderWidth: 1, borderColor: colors.borderStrong},
    landscapeToolsPosition: {position: 'absolute', gap: 4},
    landscapeToolsSurface: {padding: 8, borderRadius: 18, borderWidth: 1,
      borderColor: colors.borderStrong, backgroundColor: 'rgba(17,19,22,0.94)'},
    landscapeClose: {width: 44, height: 44, alignSelf: 'flex-end', alignItems: 'center',
      justifyContent: 'center', borderRadius: 22, backgroundColor: 'rgba(17,19,22,0.9)'},
    landscapeTools: {flex: 1},
    landscapeToolsContent: {gap: 4},
    landscapeFlip: {position: 'absolute', left: 0, right: 0, top: '50%', marginTop: 44, alignItems: 'center'},
    iosDock: {paddingTop: 6, borderTopLeftRadius: 18, borderTopRightRadius: 18, shadowOpacity: .24},
    iosCaptureTools: {alignSelf: 'center', flexWrap: 'nowrap', gap: 2, paddingHorizontal: 3,
      borderRadius: 24, backgroundColor: colors.card},
    iosControlSelected: {backgroundColor: colors.primaryMuted},
    pressedControl: {opacity: .7},
    toolToggle: {alignSelf: 'center', minWidth: 72, minHeight: 44, flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center'},
    captureTools: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8},
    toolShortcut: {minHeight: 44, minWidth: 44, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, borderRadius: 22},
    iosToolToggle: {minWidth: 44},
    quickTools: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 6, paddingHorizontal: 8, paddingBottom: 4},

    tabs: {
      flexDirection: 'row',
      paddingHorizontal: 8,
      paddingVertical: 2,
      gap: 2,
    },

    tab: {
      borderRadius: 12,
      minWidth: 58,
      minHeight: 46,
      paddingHorizontal: 6,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },

    iosTabs: {flexGrow: 1, justifyContent: 'center', gap: 4, paddingTop: 6, paddingBottom: 4, paddingHorizontal: 10},
    iosTab: {flexGrow: 1, flexBasis: 0, minWidth: 51, maxWidth: 90, borderRadius: 12},
    toolName: {maxWidth: '100%', fontSize: 11, lineHeight: 15, fontWeight: '600', color: colors.textSecondary},
    activeToolName: {color: colors.primarySoft, fontWeight: '800'},
    tabIcon: {height: 24, alignItems: 'center', justifyContent: 'center'},
    tabLabelActive: {color: '#FFF0CF', fontWeight: '700'},
    activeIndicator: {position: 'absolute', bottom: 0, width: 18, height: 2, borderRadius: 2, backgroundColor: '#D7B978', shadowColor: '#D7B978', shadowOpacity: .65, shadowRadius: 4},
    smartIconContainer: {width: 32, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(215,185,120,0.10)', borderWidth: 1, borderColor: 'rgba(215,185,120,0.28)'},
    smartIconActive: {backgroundColor: 'rgba(215,185,120,0.16)', borderColor: 'rgba(215,185,120,0.55)'},

    shutterRow: {
      flexDirection: 'row',

      justifyContent:
        'space-evenly',

      alignItems: 'center',
      paddingHorizontal: 20,
      paddingTop: 2,
    },

    iosShutterRow: {justifyContent: 'space-between', alignSelf: 'center', width: '100%', maxWidth: 360,
      paddingHorizontal: 30, paddingTop: 8, paddingBottom: 2},
    iosCameraAction: {minWidth: 48, width: 48, height: 48, borderRadius: 24, backgroundColor: colors.card},
    cameraAction: {minWidth: 64, minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8},
    cameraActionLabel: {color: colors.textSecondary, fontSize: 12, fontWeight: '500'},

    zoomRow: {
      minHeight: 36,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
      gap: 3,
      paddingHorizontal: 4,
      paddingVertical: 3,
      borderRadius: 21,
      backgroundColor: '#202327',
    },

    floatingCoaching: {position: 'absolute', alignItems: 'flex-end'},
    floatingZoomPosition: {position: 'absolute', alignItems: 'center'},
    floatingZoomContent: {flexDirection: 'row', alignItems: 'center', gap: 2},

    choices: {
      flexDirection: 'row',

      gap: 10,
      padding: 14,
    },

    categoryTabs: {
      flexDirection: 'row',

      gap: 7,

      paddingHorizontal: 14,
      paddingTop: 12,
    },

    categoryTab: {
      minHeight: 44,
      justifyContent: 'center',
      paddingHorizontal: 13,
      paddingVertical: 7,

      borderRadius: 16,

      backgroundColor:
        '#242c33',

      borderWidth: 1,
      borderColor: '#394149',
    },

    activeCategoryTab: {
      backgroundColor:
        '#5a4930',

      borderColor: '#d8bc86',
    },

    categoryTabLabel: {
      color: '#aeb6bd',

      fontSize: 12,
      fontWeight: '600',
    },

    activeCategoryTabLabel: {
      color: '#fff0cf',
    },

    compositionOption: {paddingHorizontal: 12, paddingVertical: 4},
    optionPair: {flexDirection: 'row', gap: 6, paddingHorizontal: 10, paddingVertical: 4},
    levelRow: {flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 4},
    levelChoice: {flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 12,
      backgroundColor: colors.card, borderColor: colors.borderStrong, borderWidth: 1, paddingHorizontal: 4},
    levelSelected: {backgroundColor: colors.primaryMuted, borderColor: colors.primary},
    levelTitle: {color: colors.textSecondary, fontSize: 13, fontWeight: '600', flexShrink: 1},
    levelActive: {color: colors.primarySoft, fontWeight: '700'},
    settings: {gap: 6, paddingHorizontal: 12, paddingVertical: 8},
    landscapeSettings: {flexDirection: 'row', flexWrap: 'wrap'},

    card: {
      width: 94,

      alignItems: 'center',

      padding: 8,

      borderRadius: 16,

      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.08)',

      backgroundColor:
        'rgba(28,34,39,0.92)',
    },






    compositionThumbnail: {
      width: 76,
      height: 94,

      marginBottom: 8,

      borderRadius: 8,
      overflow: 'hidden',

      backgroundColor:
        '#384852',
    },

    landscape: {
      position: 'absolute',

      bottom: 0,
      left: 0,
      right: 0,

      height: '30%',

      backgroundColor:
        '#28383b',
    },

    miniPerson: {position: 'absolute'},

    selectionDot: {
      width: 4,
      height: 4,

      borderRadius: 2,

      marginTop: 6,

      backgroundColor:
        'transparent',
    },

    activeDot: {
      backgroundColor:
        '#f2d6a0',
    },

    selected: {
      backgroundColor:
        'rgba(215,185,120,0.12)',

      borderColor: '#D7B978',
    },

    container: {
      position: 'absolute',

      left: 16,
      right: 16,
      bottom: 28,

      flexDirection: 'row',

      alignItems: 'center',

      justifyContent:
        'space-between',
    },

    leftControls: {
      gap: 8,
      alignItems: 'flex-start',
    },

    rightControls: {
      gap: 8,
      alignItems: 'flex-end',
    },

    control: {
      minHeight: 44,
      justifyContent: 'center',
      backgroundColor:
        'rgba(31,38,44,0.92)',

      borderRadius: 18,

      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.08)',

      paddingHorizontal: 12,
      paddingVertical: 9,
    },

    label: {
      color: colors.text,

      fontSize: 13,
      fontWeight: '600',
    },

    controlLabelSelected: {color: colors.primarySoft},

    disabledText: {
      color: '#777',
    },

    burstNote: {color: colors.textSecondary, fontSize: 12, paddingHorizontal: 6},
    burstCount: {color: colors.background, fontWeight: '800', fontSize: 15, textAlign: 'center', alignSelf: 'center'},
    shutterOuter: {
      width: 78,
      height: 78,

      borderRadius: 39,

      borderWidth: 3,
      borderColor: '#FFFFFF',

      padding: 5,
      backgroundColor: 'rgba(255,255,255,0.08)',
      shadowColor: '#FFFFFF',
      shadowOpacity: .22,
      shadowRadius: 9,
      elevation: 7,
    },

    recordingShutterOuter: {alignItems: 'center', justifyContent: 'center'},
    stopSquare: {width: 26, height: 26, borderRadius: 6, backgroundColor: '#F45961'},
    shutterInner: {alignItems: 'center', justifyContent: 'center',
      flex: 1,

      borderRadius: 34,

      backgroundColor: '#FFFFFF',
    },

    iosShutterOuter: {width: 70, height: 70, borderRadius: 35, shadowOpacity: .12},

    disabled: {
      opacity: 0.5,
    },
  });

function CompositionFigure({template, variant, mirrored}: {
  template: CompositionTemplate;
  variant: CompositionTemplate['silhouette']['variant'];
  mirrored: boolean;
}) {
  const pose = poseCatalog.find(item => item.id === variant) ?? poseCatalog[0];
  const {width, height} = styles.compositionThumbnail;
  const {onRange} = useShotRange();
  const preview = compositionThumbnail(template, pose, mirrored, width, height, Boolean(onRange));
  return (
    <>
      <View style={[styles.miniPerson, preview.style]}>
        <PoseDrawing variant={variant} />
      </View>
      <GuideRenderer guides={preview.guides} />
    </>
  );
}
