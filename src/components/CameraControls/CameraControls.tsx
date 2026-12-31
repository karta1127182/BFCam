import {useShotRange, RangePicker} from './PoseZoom';
import {matchesRange} from '../../templates/poseSuggestions';
import {recommendedStocks} from '../../filters/filmRecommendation';
import {FilmRecommendation} from '../RecommendationPanel/FilmRecommendation';
import {counts, gaps, type Progress} from '../../hooks/useBurst';
import {posePanelLayout} from './posePanelLayout';
import {OutlineOptions} from './OutlineOptions';
import {compositionThumbnail} from '../../utils/posePlacement';
import type {FaceFill} from '../../utils/faceFill';
import {rememberStrength} from '../../store/filterLibrary';
import {ZoomStrip, floatingZoomBottom, bottomAboveZoom} from './ZoomStrip';
import {OutlineRail} from './OutlineRail';
import {PoseCatalogNavigation, type PoseCatalogStep} from './PoseCatalogNavigation';
import {PoseCatalogList} from './PoseCatalogList';
import {CameraPanelHeader} from './CameraPanelHeader';
import {CameraPanelTransition} from './CameraPanelTransition';
import {ScenarioPanel} from './ScenarioPanel';
import {CameraFormOption} from './CameraFormOption';
import {CameraControlLabel} from './CameraControlLabel';
import {Pressable, Text, View} from '../../i18n/components';
import {usePoseLibrary} from '../../store/poseLibrary';
import {browsePoses, scenesFor} from '../../silhouettes/poseBrowser';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AccessibilityInfo, ActivityIndicator, Animated, BackHandler, Platform, ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Aperture, SlidersHorizontal, BookOpen, Check, ChevronDown, ChevronUp, FlipHorizontal2, Focus, Grid3X3, Images, PersonStanding, RotateCcw, RotateCw, Sun, SwitchCamera, Timer, Undo2, Video, WandSparkles, X, Zap, ZapOff, type LucideIcon} from 'lucide-react-native';
import {compositionCategories, templatesForCategory, type CompositionCategoryId} from '../../templates/categories';
import type {GuidedScene} from '../../scenarios/guidedCapture';
import {GuideRenderer} from '../GuideRenderer/GuideRenderer';
import {PoseDrawing} from '../Silhouette/Silhouette';
import {
  poseCatalog,
  silhouetteCategories,
  hasPoseGroups,
  accessoryGroups, isAccessoryGroup, silhouettePoseGroups,
  type SilhouetteCategory,
  type SilhouettePoseGroup,
} from '../../silhouettes/catalog';
import {poseScenes, type PoseSceneId} from '../../silhouettes/poseScenes';
import {CompositionPoseSuggestions} from '../RecommendationPanel/CompositionPoseSuggestions';
import {FoodCompositionPicker} from '../FoodComposition/FoodCompositionPicker';
import type {FoodAngle, FoodComposition} from '../../utils/foodComposition';
import {filterCategories as categories, filters} from '../../filters';
import {ColorSlider} from '../Filters/ColorSlider';
import type {SkImage} from '@shopify/react-native-skia';
import {FilterStrip} from '../Filters/FilterStrip';
import {
  type ScenarioPreset,
} from '../../scenarios';
import type {SilhouetteDefinition} from '../../types/composition';
import type {CompositionTemplate} from '../../types/composition';
import {colors} from '../../theme';

type Props = {
  coaching?: React.ReactNode;
  remoteControl?: boolean;
  landscape?: {
    shutterEdge: 'left' | 'right';
    panelFrame: {top: number; bottom: number; left: number; right: number};
    toolsVisible: boolean;
    onOpenTools: () => void;
    onCloseTools: () => void;
    onResumeRecommendations?: () => void;
  };
  onCaptureHeaderBottom?: (bottom: number) => void;
  onDockHeight?: (height: number) => void;
  premiumAction?: React.ReactNode;
  noticeOffset?: number;
  foodComposition: FoodComposition | null;
  detectedFoodAngle?: FoodAngle;
  onFoodComposition: (config: FoodComposition) => void;
  cameraReady: boolean;
  cameraError: string;
  onRetryCamera?: () => void;

  activeScenarioId: string | null;

  filterIndex: number;
  filterStrength: number;
  sampleFilterPreview?: () => Promise<SkImage | null>;
  filterPreviewCameraKey?: string;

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
  onToggleUltraWide?: () => void;

  template: CompositionTemplate;

  /**
   * 智慧構圖目前是否啟用
   */
  smartCompositionActive: boolean;
  autoCaptureEnabled?: boolean;
  autoCaptureDisabled?: boolean;
  autoCaptureStatus?: string;
  onToggleAutoCapture?: () => void;
  remoteCameraAction?: React.ReactNode;

  onCapture: () => void;
  onBurst?: (total: number, gap: number) => void;
  onStopBurst?: () => void;
  suggestedFilms?: string[];
  sceneFilmSuggestions?: boolean;
  onRemoteFilm?: (index: number) => void;
  filmOverlay?: React.ReactNode;
  burstProgress?: Progress | null;
  captureDelaySeconds?: 0 | 3 | 10;
  onCycleCaptureDelay?: () => void;
  onVideoMode?: () => void;
  onPrepareVideo?: () => void;
  onLongPressShutter?: () => void;
  remoteRecording?: boolean;
  remoteCancelsCountdown?: boolean;
  remoteCancelDisabled?: boolean;
  outlineMenuBlocked?: boolean;
  onOpenLibrary?: () => void;
  onShowOnboarding?: () => void;

  /**
   * 開始智慧構圖
   */
  onDetectComposition: () => void;

  /**
   * 清除智慧構圖
   */
  onClearComposition: () => void;

  onApplyGuidedScene?: (scene: GuidedScene, pose: CompositionTemplate['silhouette']['variant']) => void;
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
  onLightingOptions?: () => void;
  onToggleLighting?: () => void;
  onToggleGuide: () => void;

  onToggleSilhouette: () => void;

  onToggleSilhouetteLock: () => void;

  onToggleFollowZoom: () => void;
};

export function CameraControls(
  props: Props,
) {
  const isAndroid = Platform.OS === 'android';
  const {landscape} = props;
  const landscapePhoto = Boolean(landscape);
  const landscapeToolsVisible = Boolean(landscape?.toolsVisible);
  const [toolsCollapsed, setToolsCollapsed] = useState(isAndroid);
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
      | 'composition'
      | 'pose'
      | 'lighting'
      | 'settings'
      | 'filters'
      | null
    >(null);

  const {height: windowHeight, width: windowWidth} = useWindowDimensions();
  const useAndroidCameraLayout = isAndroid && Boolean(props.onOpenLibrary || props.remoteControl);
  const smartLabel = props.isDetecting ? '偵測中…' : props.smartCompositionActive && !landscape?.onResumeRecommendations ? '清除構圖' : '智慧構圖';
  const smartDisabled = props.isCapturing || props.isDetecting || (!props.cameraReady && !props.smartCompositionActive);
  const shutterScale = useRef(new Animated.Value(1)).current;
  const reduceMotion = useRef(false);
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
    AccessibilityInfo.isReduceMotionEnabled().then(value => {reduceMotion.current = value;}).catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {reduceMotion.current = value;});
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    updatePanel(null);
  }, [landscapePhoto]);
  useEffect(() => {
    if (landscapePhoto && !landscapeToolsVisible) updatePanel(null);
  }, [landscapePhoto, landscapeToolsVisible]);
  const [filterPreview, setFilterPreview] = useState<SkImage | null>(null);
  useEffect(() => () => {filterPreview?.dispose();}, [filterPreview]);
  // Drag locally so a pending preview command cannot block the final remote value.
  const [remoteDraft, setRemoteDraft] = useState<number | null>(null);
  const displayStrength = props.remoteControl ? remoteDraft ?? props.filterStrength : props.filterStrength;
  useEffect(() => {
    setRemoteDraft(null);
  }, [panel, props.remoteControl, props.filterIndex, props.isCapturing]);
  const {filterPreviewCameraKey, sampleFilterPreview} = props;
  const filterPanelOpen = panel === 'filters' && (!landscapePhoto || landscapeToolsVisible);
  useEffect(() => {
    setFilterPreview(null);
    if (!filterPanelOpen || !sampleFilterPreview) return;
    let active = true;
    let retry: ReturnType<typeof setTimeout> | undefined;
    const sample = async (retryOnFailure: boolean) => {
      const image = await sampleFilterPreview().catch(() => null);
      if (!active) image?.dispose();
      else if (image) setFilterPreview(image);
      else if (retryOnFailure) retry = setTimeout(() => { sample(false); }, 250);
    };
    sample(true);
    return () => {
      active = false;
      if (retry !== undefined) clearTimeout(retry);
    };
  }, [filterPanelOpen, filterPreviewCameraKey, sampleFilterPreview]);

  const closeLandscapeTools = landscape?.onCloseTools;
  useEffect(() => {
    if (!panel && !landscapeToolsVisible) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      updatePanel(null);
      if (landscapeToolsVisible) closeLandscapeTools?.();
      return true;
    });
    return () => subscription.remove();
  }, [panel, landscapeToolsVisible, closeLandscapeTools]);
  const setPanel = updatePanel;
  const animateShutter = (pressed: boolean) => Animated.timing(shutterScale, {
    toValue: pressed && !reduceMotion.current ? .92 : 1, duration: 100, useNativeDriver: true,
  }).start();
  const panelTitles = {scenario: '拍攝情境', composition: '構圖指南', pose: '姿勢圖鑑', lighting: '光線', settings: '拍攝設定', filters: '濾鏡'};
  const panelIcons = {scenario: Images, composition: Grid3X3, pose: PersonStanding, lighting: Sun, settings: Timer, filters: WandSparkles};
  const closePanel = () => {
    setPanel(null);
    closeLandscapeTools?.();
  };

  const [
    silhouetteCategory,
    setSilhouetteCategory,
  ] =
    useState<
      | '收藏'
      | '最近'
      | SilhouetteCategory
    >('全部');

  const [
    filterCategory,
    setFilterCategory,
  ] = useState('全部');
  const [silhouettePoseGroup, setSilhouettePoseGroup] =
    useState<SilhouettePoseGroup | null>(null);

  const [compositionCategory, setCompositionCategory] = useState<CompositionCategoryId>('all');
  const visibleTemplates = templatesForCategory(compositionCategory);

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
  const insets = useSafeAreaInsets();
  const dockWidth = windowWidth - insets.left - insets.right;
  const tabWidth = Math.max(48, (dockWidth - 24) / (isAndroid ? 4 : 6));
  const portraitAndroidTools = isAndroid && !landscapePhoto;
  const ToolTabs = portraitAndroidTools ? View : ScrollView;

  const collectionIds = silhouetteCategory === '收藏' ? favoritePoseIds
    : silhouetteCategory === '最近' ? recentPoseIds : undefined;
  const {range = 'auto', onRange} = useShotRange();
  const unfilteredPoses = useMemo(() => panel === 'pose'
    ? browsePoses(silhouetteCategory, silhouettePoseGroup, poseScene, collectionIds)
    : [], [panel, silhouetteCategory, silhouettePoseGroup, poseScene, collectionIds]);
  const visibleSilhouettes = useMemo(() => unfilteredPoses.filter(item =>
    item.category !== '人物' || matchesRange(item, range)), [unfilteredPoses, range]);

  const visiblePoseGroups = hasPoseGroups(silhouetteCategory)
    ? silhouettePoseGroups[silhouetteCategory]
    : [];
  const poseCategories = ['全部', '收藏', '最近', ...silhouetteCategories.slice(1)] as const;
  const availablePoseScenes = panel === 'pose' && (poseCatalogStep === 'scene' || poseCatalogStep === 'results')
    ? scenesFor(silhouetteCategory, silhouettePoseGroup) : [];
  const choosePoseCategory = (category: typeof silhouetteCategory) => {
    setSilhouetteCategory(category);
    setSilhouettePoseGroup(null);
    setPoseScene(null);
    setPoseCatalogStep(hasPoseGroups(category) ? 'group'
      : scenesFor(category, null).length ? 'scene' : 'results');
  };
  const choosePoseGroup = (group: typeof silhouettePoseGroup) => {
    setSilhouettePoseGroup(group);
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
      setSilhouettePoseGroup(null);
      setPoseCatalogStep('group');
    } else if (silhouettePoseGroup === '配件' || isAccessoryGroup(silhouettePoseGroup)) {
      setSilhouettePoseGroup('配件');
      setPoseCatalogStep('accessory');
    } else {
      setSilhouettePoseGroup(null);
      if ((poseCatalogStep === 'scene' || poseCatalogStep === 'results') && visiblePoseGroups.length > 0) {
        setPoseCatalogStep('group');
      } else {
        setSilhouetteCategory('全部');
        setPoseCatalogStep('category');
      }
    }
  };
  const resetPoseCatalog = () => {
    setPoseScene(null);
    setSilhouettePoseGroup(null);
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
    group: [null, ...visiblePoseGroups].map(group => ({
      label: group ?? '全部姿態', accessibilityLabel: group ? `${silhouetteCategory} · ${group}輪廓` : '全部姿態',
      selected: silhouettePoseGroup === group, onPress: () => choosePoseGroup(group),
    })),
    accessory: [
      {label: '全部', selected: silhouettePoseGroup === '配件', onPress: () => choosePoseGroup('配件')},
      ...accessoryGroups.map(accessory => ({
        label: accessory, accessibilityLabel: `${silhouetteCategory} · 配件 · ${accessory}輪廓`,
        selected: silhouettePoseGroup === accessory, onPress: () => choosePoseGroup(accessory),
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

  const button = (
    label: string,
    action: () => void,
    selected = false,
    disabled = false,
  ) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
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
      style={({pressed}) => [styles.tab, portraitAndroidTools ? styles.portraitAndroidTab : {width: tabWidth}, selected && styles.cameraShortcutSelected, pressed && styles.pressed, disabled && styles.disabled]}>
      <View style={smart ? [styles.smartIconContainer, selected && styles.smartIconActive] : styles.tabIcon}>
      <Icon size={smart ? 20 : 21} color={selected ? colors.primary : colors.textSecondary} strokeWidth={1.8} />
      </View>
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}
        style={[styles.toolName, selected && styles.activeToolName]}>{label}</Text>
      {selected && <View style={styles.activeIndicator} />}
    </Pressable>
  );

  const cameraShortcut = (label: string, Icon: LucideIcon, action: () => void, selected: boolean, disabled = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected, disabled}}
      disabled={disabled} onPress={action}
      style={({pressed}) => [styles.cameraShortcut, landscapePhoto && styles.landscapeShortcut, selected && styles.cameraShortcutSelected,
        pressed && styles.pressed, disabled && styles.disabled]}>
      <Icon size={17} color={selected ? colors.primarySoft : colors.textSecondary} />
      <CameraControlLabel text={label} visible width={landscapePhoto ? 44 : label === '濾鏡' ? 36 : 48} />
    </Pressable>
  );

  const cameraAction = (label: string, Icon: LucideIcon, action: () => void, selected = false, disabled = false, iconOnly = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected, disabled}} disabled={disabled} onPress={action} style={[styles.cameraAction, iconOnly && styles.cameraIconAction, selected && styles.cameraShortcutSelected, disabled && styles.disabled]}>
      <Icon size={22} color={selected ? colors.primary : colors.text} strokeWidth={1.8} />
      <CameraControlLabel text={label} visible={selected} width={42} stacked />
    </Pressable>
  );

  const filterStrengthControl = panel === 'filters' && props.filterIndex !== 0 && (
    <View style={styles.filterStrengthControls}>
      <Text style={styles.label}>
        {filters[props.filterIndex].name} · 強度 {Math.round(displayStrength * 100)}%
      </Text>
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
  );

  const toolPanel = panel && (landscapePhoto || !toolsCollapsed || (isAndroid && panel === 'filters')) && <View
      style={landscapePhoto ? styles.landscapePanelBody : portraitAndroidTools ? styles.portraitToolPanel : undefined}>
          <CameraPanelHeader outlineSettings={outlineSettings} icon={panelIcons[panel]} title={panelTitles[panel]} onClose={closePanel}
            detail={panel === 'filters' && filterPreview ? '取景縮圖' : undefined} />
          <CameraPanelTransition key={panel} style={landscapePhoto ? styles.landscapePanelBody : undefined}>
          <ScrollView ref={poseScroll}
            style={landscapePhoto ? styles.landscapePanelBody : {maxHeight: panel === 'pose' ? poseLayout.maxHeight : Math.max(120, Math.min(360, windowHeight * .38))}}
            contentContainerStyle={portraitAndroidTools && panel !== 'pose' ? styles.portraitToolPanelContent : undefined}
            nestedScrollEnabled
            showsVerticalScrollIndicator={portraitAndroidTools}
            persistentScrollbar={portraitAndroidTools}
            indicatorStyle="white">
        {panel === 'scenario' && <ScenarioPanel landscape={landscapePhoto}
          activeScenarioId={props.activeScenarioId} activePose={props.template.silhouette.variant}
          onApplyPreset={scenario => {
            props.onApplyScenario(scenario);
            if (scenario.id === 'food' || scenario.id === 'restaurant') {
              setPanel('pose');
              choosePoseCategory('美食');
              props.onFoodComposition({plates: scenario.id === 'restaurant' ? 3 : 1, cups: 1, arrangement: 'auto'});
            }
          }}
          onApplyGuidedScene={props.onApplyGuidedScene && ((scene, poseId) => {
            props.onApplyGuidedScene?.(scene, poseId);
            setPanel(null);
            if (landscapePhoto) closeLandscapeTools?.();
          })} />}

        {/* 濾鏡 */}
        {panel === 'filters' && (
          <View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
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
              <FilterStrip suggested={props.suggestedFilms} cameraCarousel category={filterCategory} image={filterPreview} selectedIndex={props.filterIndex}
                strength={displayStrength} disabled={props.isCapturing} onSelect={props.onSelectFilter} />
            </CameraPanelTransition>

            {!landscapePhoto && filterStrengthControl}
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
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categoryTabs}>
              {compositionCategories.map(category => <Pressable key={category.id} accessibilityRole="tab" accessibilityLabel={category.label + '構圖分類'} accessibilityState={{selected: compositionCategory === category.id}} onPress={() => setCompositionCategory(category.id)} style={[styles.categoryTab, compositionCategory === category.id && styles.activeCategoryTab]}><Text style={[styles.categoryTabLabel, compositionCategory === category.id && styles.activeCategoryTabLabel]}>{category.label}</Text></Pressable>)}
            </ScrollView>
            {(compositionCategory === 'wall' || compositionCategory === 'stairs') && <Text style={styles.catalogMeta}>{compositionCategory === 'wall' ? '牆面可以留白，讓人物靠畫面的一側。' : '沿著階梯或扶手帶出方向，並保留人物腳下空間。'}</Text>}
            <Text style={styles.catalogMeta}>{visibleTemplates.length} 款構圖 · 左右滑動選擇</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={
              false
            }
            contentContainerStyle={
              styles.choices
            }>
            {visibleTemplates.map(({template, index}) => (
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
            <Text style={styles.catalogMeta}>{props.template.description}</Text>
            {!props.foodComposition &&
              <CompositionPoseSuggestions range={range} templateId={props.template.id} onSelect={props.onSelectPose} />}
          </View>
        )}

        {/* 輪廓 */}
        {panel === 'pose' && (
          <View>
            {optionsExpanded && <OutlineOptions silhouetteVisible={props.silhouetteVisible} overlayOpacity={props.overlayOpacity}
              onToggleSilhouette={props.onToggleSilhouette} onCycleOpacity={props.onCycleOpacity} />}
            {onRange && silhouetteCategory !== '美食' && <RangePicker value={range} onChange={onRange} />}
            <PoseCatalogNavigation step={poseCatalogStep} options={poseCatalogOptions[poseCatalogStep]}
              summary={[silhouetteCategory, isAccessoryGroup(silhouettePoseGroup) ? '配件' : null, silhouettePoseGroup, poseScenes.find(scene => scene.id === poseScene)?.label].filter(Boolean).join(' · ')}
              onBack={backInPoseCatalog} onReset={resetPoseCatalog} />
            {poseCatalogStep === 'results' && (poseScene === 'wall' || poseScene === 'stairs') &&
              button('查看適合的構圖', () => {
                setCompositionCategory(poseScene);
                setPanel('composition');
              })}
            {silhouetteCategory === '美食' && <FoodCompositionPicker value={props.foodComposition} detectedAngle={props.detectedFoodAngle} onChange={props.onFoodComposition} />}
            {silhouetteCategory !== '美食' && <PoseCatalogList
              key={`${range}:${silhouetteCategory}:${silhouettePoseGroup ?? 'all'}:${poseScene ?? 'all'}`}
              artworkHeight={poseLayout.artworkHeight} onBrowse={resetPoseCatalog}
              onClearRange={onRange && unfilteredPoses.length && !visibleSilhouettes.length ? () => onRange('auto') : undefined}
              poses={visibleSilhouettes} category={silhouetteCategory} compact={landscapePhoto}
              selected={props.template.silhouette.variant} favorites={favoritePoseIds} onSelect={props.onSelectPose} />}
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
          <View
            style={
              [styles.settings, landscapePhoto && styles.landscapeSettings]
            }>
            {landscapePhoto && props.onOpenLibrary && <CameraFormOption compact={landscapePhoto} label="相簿" icon={Images} onPress={props.onOpenLibrary} />}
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
          </View>
        )}

          </ScrollView>
          {landscapePhoto && filterStrengthControl}
          </CameraPanelTransition>
        </View>;
  const [headerHeight, setHeaderHeight] = useState(44);
  const [dockHeight, setDockHeight] = useState(212);
  const compactHeader = useAndroidCameraLayout && !landscapePhoto && windowWidth - insets.left - insets.right < 390;
  const headerTop = insets.top + 6 + (props.noticeOffset ?? 0);
  const {onCaptureHeaderBottom} = props;
  useEffect(() => {
    onCaptureHeaderBottom?.(!landscapePhoto && useAndroidCameraLayout ? headerTop + headerHeight : 0);
  }, [headerTop, headerHeight, landscapePhoto, useAndroidCameraLayout, onCaptureHeaderBottom]);
  const adjustingOutline = props.silhouetteVisible && !props.silhouetteLocked;
  const landscapeAdjustingOutline = landscapePhoto && adjustingOutline;
  const outlineDisabled = props.isCapturing || props.isDetecting || Boolean(props.outlineMenuBlocked);
  const toggleOutlineLock = () => {
    setPanel(null);
    if (landscapeToolsVisible) closeLandscapeTools?.();
    props.onToggleSilhouetteLock();
  };
  const outlineActions = [
    {label: '左轉 15°', compactLabel: '左轉', Icon: RotateCcw, run: () => props.onRotateSilhouette(-15)},
    {label: '右轉 15°', compactLabel: '右轉', Icon: RotateCw, run: () => props.onRotateSilhouette(15)},
    {label: '左右反轉', Icon: FlipHorizontal2, run: props.onMirrorPose, selected: props.poseMirrored},
    {label: '跟隨縮放', Icon: Focus, run: props.onToggleFollowZoom, selected: props.followZoom, state: props.followZoom ? '開' : '關'},
    {label: '重設輪廓', compactLabel: '重設', Icon: Undo2, run: props.onResetSilhouette},
  ].map(({label, compactLabel, Icon, run, selected, state}) => run && (
    <Pressable key={label} accessibilityLabel={label} accessibilityRole={state ? 'switch' : 'button'}
      accessibilityState={state ? {checked: selected, disabled: outlineDisabled} : {selected, disabled: outlineDisabled}}
      disabled={outlineDisabled} onPress={() => {
        run();
        if (!state && selected === undefined) showOutlineFeedback(label);
      }}
      style={({pressed}) => [styles.outlineAction, landscapePhoto && styles.landscapeOutlineAction,
        (selected || outlineFeedback === label) && styles.outlineActionSelected, pressed && styles.pressed, outlineDisabled && styles.disabled]}>
      <Icon size={landscapePhoto ? 15 : 17} color={selected ? '#E8CC94' : '#E5E7EA'} strokeWidth={1.8} />
      <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72}
        style={[styles.outlineName, !landscapePhoto && styles.portraitOutlineName,
          (selected || outlineFeedback === label) && styles.activeOutlineName]}>
        {landscapePhoto && compactLabel ? compactLabel : label}
      </Text>
    </Pressable>
  ));
  const outlineLabel = adjustingOutline ? '完成調整' : '調整輪廓';
  const outlineControl = <View pointerEvents="box-none">
    <Pressable accessibilityRole="button" accessibilityLabel={outlineLabel}
      accessibilityState={{expanded: adjustingOutline, disabled: outlineDisabled}}
      disabled={outlineDisabled} onPress={toggleOutlineLock}
      style={({pressed}) => [styles.outlineToggle, compactHeader && styles.stackedCaptureAction, adjustingOutline && styles.outlineDone,
        pressed && styles.pressed, outlineDisabled && styles.disabled]}>
      {adjustingOutline ? <Check size={16} color="#17130E" strokeWidth={2.5} /> : <Focus size={18} color={colors.textSecondary} />}
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.captureName, styles.outlineToggleLabel, adjustingOutline && styles.outlineDoneLabel]}>{outlineLabel}</Text>
    </Pressable>
    {!landscapePhoto && !useAndroidCameraLayout && adjustingOutline && <View style={styles.portraitOutlineMenu}>
      {outlineActions}
      <Text style={styles.outlineGestureHint}>調整輪廓：拖曳移動 · 雙指改變大小</Text>
    </View>}
  </View>;
  const hasZoomControls = props.zoomOptions.length > 0 || !!props.onToggleUltraWide || !!props.onToggleTelephoto;
  const zoomControls = hasZoomControls && <ZoomStrip {...props} recommendedPose={props.silhouetteVisible ? props.template.silhouette.variant : undefined} />;
  const remoteVideoAction = props.remoteControl && props.onVideoMode
    ? cameraAction('開始錄影', Video, props.onVideoMode, false,
      props.isCapturing || !props.cameraReady, true)
    : null;
  const shutter = (
    <Animated.View style={{transform: [{scale: shutterScale}]}}>
          <Pressable
            onPressIn={() => {heldBurst.current = false; animateShutter(true);}}
            onPressOut={() => animateShutter(false)}
            accessibilityRole="button"
            accessibilityLabel={series ? '停止連拍' : props.remoteRecording ? '停止錄影' : props.remoteCancelsCountdown ? '取消自動快門倒數' : '拍照'}
            accessibilityHint={series ? undefined : longBurst ? '長按開始連拍，再按停止' : !landscapePhoto && props.onLongPressShutter ? '短按拍照，長按錄影' : undefined}
            onLongPress={landscapePhoto && !longBurst ? undefined : handleHold}
            accessibilityActions={series ? undefined : longBurst ? [{name: 'longpress', label: '自動連拍'}] : !landscapePhoto && props.onLongPressShutter ? [{name: 'longpress', label: '錄影'}] : undefined}
            onAccessibilityAction={event => {
              if ((!landscapePhoto || longBurst) && event.nativeEvent.actionName === 'longpress') holdShutter?.();
            }}
            accessibilityState={{disabled: series ? false : props.remoteCancelsCountdown
              ? props.remoteCancelDisabled : props.isCapturing || !props.cameraReady}}
            disabled={series ? false : props.remoteCancelsCountdown ? props.remoteCancelDisabled : props.isCapturing || !props.cameraReady}
            onPress={pressShutter}
            style={[
              styles.shutterOuter,
              portraitAndroidTools && styles.photoShutter,
              props.remoteRecording && styles.recordingShutterOuter,

              !series && (props.isCapturing ||
                !props.cameraReady) &&
                styles.disabled,
            ]}>
            <View style={props.remoteRecording ? styles.stopSquare : styles.shutterInner}>
              {!!burstLabel && <Text numberOfLines={1} adjustsFontSizeToFit style={styles.burstCount}>{burstLabel}</Text>}
              {props.remoteCancelsCountdown ? <X size={25} color={colors.background} />
                : !series && props.isCapturing && <ActivityIndicator color={colors.background} />}
            </View>
          </Pressable>
          </Animated.View>
  );
  const autoCaptureDisabled = props.autoCaptureDisabled ?? props.isCapturing;
  const autoCaptureSwitch = props.onToggleAutoCapture && <Pressable
          accessibilityRole="switch"
          accessibilityLabel="自動快門"
          accessibilityState={{checked: Boolean(props.autoCaptureEnabled), disabled: autoCaptureDisabled}}
          disabled={autoCaptureDisabled}
          onPress={props.onToggleAutoCapture}
          style={({pressed}) => [styles.autoCaptureSwitch, portraitAndroidTools && styles.autoCaptureSlot, compactHeader && styles.stackedCaptureAction, props.autoCaptureEnabled && styles.cameraShortcutSelected, pressed && styles.pressed]}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.captureName, styles.label, props.autoCaptureEnabled && styles.autoCaptureLabelActive]}>自動快門</Text>
          <View pointerEvents="none" style={[styles.autoCaptureTrack, props.autoCaptureEnabled && styles.autoCaptureTrackOn]}>
            <View style={styles.autoCaptureThumb} />
          </View>
        </Pressable>;
  const landscapeTabs = [
    ['濾鏡', WandSparkles, 'filters'],
    ['構圖', Grid3X3, 'composition'],
    ['輪廓', PersonStanding, 'pose'],
    ['情境', Images, 'scenario'],
    ...(showLighting ? [['光線', Sun, 'lighting'] as const] : []),
    ['拍攝', Timer, 'settings'],
  ] as const;

  return (
    <View
      pointerEvents="box-none"
      style={
        [StyleSheet.absoluteFill, portraitAndroidTools && styles.portraitAndroidControls]
      }>
      {panel && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="關閉選單"
          onPress={() => {setPanel(null); closeLandscapeTools?.();}}
          style={StyleSheet.absoluteFill}
        />
      )}
      {!landscapePhoto && useAndroidCameraLayout && <View pointerEvents="box-none"
        onLayout={event => setHeaderHeight(event.nativeEvent.layout.height)} style={[styles.captureHeader, {
        top: headerTop, left: insets.left + 8, right: insets.right + 8,
      }]}>
        {props.premiumAction}
        <View pointerEvents="box-none" style={styles.portraitCaptureActions}>
          {autoCaptureSwitch}
          <View pointerEvents="box-none" style={styles.portraitOutlineActions}>
            {outlineControl}
          </View>
        </View>
        {props.remoteCameraAction}
        {cameraAction(props.flashEnabled ? '閃光開' : '閃光關', props.flashEnabled ? Zap : ZapOff,
          props.onToggleFlash, props.flashEnabled, !props.canUseFlash, true)}
      </View>}
      {!landscapePhoto && useAndroidCameraLayout && adjustingOutline &&
        <OutlineRail top={headerTop + headerHeight + 8} left={insets.left + 10} bottom={dockHeight + 8}>
          {outlineActions}
        </OutlineRail>}
      {portraitAndroidTools && !panel && !props.cameraError && hasZoomControls &&
        <View pointerEvents="box-none" style={[styles.landscapeZoom, {bottom: dockHeight + floatingZoomBottom,
          left: insets.left + 14, right: insets.right + 14}]}>
          {zoomControls}
        </View>}
      {!panel && !adjustingOutline && !props.cameraError && <>
        {props.filmOverlay}
        {showRemoteFilms && <FilmRecommendation key={`${props.template.id}/${props.template.silhouette.variant}/${props.sceneFilmSuggestions}`} poseBased={!props.sceneFilmSuggestions} films={remoteFilms}
          bottom={(landscapePhoto ? insets.bottom : dockHeight) + bottomAboveZoom + 98}
          disabled={!props.cameraReady || props.isCapturing || !!series}
          onHide={() => hideRemoteFilms(true)}
          onApply={({name}) => {
            const index = filters.findIndex(filter => filter.name === name);
            if (index > 0) props.onRemoteFilm?.(index);
          }} />}
      </>}
      {/* Keep coaching in the controls hit-test layer, above the preview gestures. */}
      {props.coaching && <View pointerEvents="box-none"
        style={[styles.coachingLayer, {bottom: dockHeight, left: insets.left, right: insets.right},
          (!!panel || adjustingOutline || !!props.cameraError) && styles.hiddenCoaching]}>
        {props.coaching}
      </View>}
      {/* 上方提示 */}
      {(!!props.cameraError || !props.cameraReady) && <View
        pointerEvents={props.cameraError ? 'auto' : 'none'}
        style={[
          styles.hint,
          {
            top:
              insets.top + (useAndroidCameraLayout ? 62 : 12) + (props.noticeOffset ?? 0),
              marginLeft: insets.left,
              marginRight: insets.right,
          },
        ]}>
        <Text style={styles.label}>
          {props.cameraError
            ? `相機無法就緒：${props.cameraError}`
            : '相機準備中…'}
        </Text>
        {!!props.cameraError && props.onRetryCamera && (
          <Pressable accessibilityRole="button" disabled={props.isCapturing || props.isDetecting}
            onPress={props.onRetryCamera}>
            <Text style={styles.label}>{'\u91cd\u65b0\u555f\u52d5\u76f8\u6a5f'}</Text>
          </Pressable>
        )}
      </View>}

      {landscape ? <>
        <View pointerEvents="box-none"
          style={[styles.landscapeAutoCapture, {top: insets.top + 8, left: insets.left, right: insets.right}]}>
          {autoCaptureSwitch}
          {outlineControl}
          {props.remoteCameraAction}
        </View>
        {landscapeToolsVisible && !landscapeAdjustingOutline && <View pointerEvents="box-none"
          style={[styles.landscapePanel, landscape.panelFrame, panel && styles.landscapePanelSurface]}>
          {toolPanel}
        </View>}
        <View pointerEvents="box-none" style={[styles.landscapeZoom, {bottom: Math.max(insets.bottom, 12)}]}>
          {zoomControls}
        </View>
        <View pointerEvents="box-none" style={[styles.landscapeShutter, {
          [landscape.shutterEdge]: Math.max(12, insets[landscape.shutterEdge]),
        }]}>
          <View pointerEvents="box-none" style={styles.landscapeFlash}>
            {props.remoteControl ? remoteVideoAction : cameraAction(props.flashEnabled ? '閃光開' : '閃光關', props.flashEnabled ? Zap : ZapOff,
              props.onToggleFlash, props.flashEnabled, !props.canUseFlash || !props.cameraReady || props.isCapturing || props.isDetecting, true)}
          </View>
          {shutter}
          <View pointerEvents="box-none" style={styles.landscapeFlip}>
            {cameraAction('翻轉', SwitchCamera, props.onFlip, false, props.isCapturing, true)}
          </View>
        </View>
        <View style={[styles.landscapeRail, {
          top: insets.top + 6, bottom: insets.bottom + 6,
          ...(landscape.shutterEdge === 'left' ? {right: Math.max(12, insets.right)} : {left: Math.max(12, insets.left)}),
        }]}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.landscapeRailContent}>
            {landscapeAdjustingOutline ? <CameraPanelTransition key="outline" style={styles.landscapeRailButtons}>
              {outlineActions}
            </CameraPanelTransition> : <CameraPanelTransition key="camera" style={styles.landscapeRailButtons}>
            {cameraShortcut(smartLabel, Aperture, () => {
              setPanel(null);
              if (landscape.onResumeRecommendations) landscape.onResumeRecommendations();
              else if (props.smartCompositionActive) props.onClearComposition();
              else props.onDetectComposition();
            }, props.smartCompositionActive, smartDisabled)}

            {landscapeTabs.map(([label, Icon, tab]) => <React.Fragment key={tab}>
              {cameraShortcut(label, Icon, () => {
                if (panel === tab && landscapeToolsVisible) {
                  setPanel(null);
                  landscape.onCloseTools();
                } else {
                  setPanel(tab);
                  landscape.onOpenTools();
                }
              }, panel === tab && landscapeToolsVisible, props.isCapturing || props.isDetecting)}
            </React.Fragment>)}
            </CameraPanelTransition>}
          </ScrollView>
        </View>
      </> : <View
        onLayout={event => {
          const height = event.nativeEvent.layout.height;
          setDockHeight(height);
          props.onDockHeight?.(height);
        }}
        style={[
          styles.dock,
          portraitAndroidTools && styles.photoDock,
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
        <View style={isAndroid ? styles.cameraShortcuts : undefined}>
          {isAndroid && <>
            {cameraShortcut(smartLabel, Aperture, () => {
              setPanel(null);
              if (props.smartCompositionActive) props.onClearComposition();
              else {
                setToolsCollapsed(true);
                props.onDetectComposition();
              }
            }, props.smartCompositionActive, smartDisabled)}
            {cameraShortcut('濾鏡', SlidersHorizontal, () => setPanel(panel === 'filters' ? null : 'filters'), panel === 'filters')}
          </>}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={toolsCollapsed ? '展開工具面板' : '收合工具面板'}
          accessibilityState={{expanded: !toolsCollapsed}}
          onPress={() => {
            setPanel(null);
            setToolsCollapsed(value => !value);
          }}
          style={[styles.toolsToggle, isAndroid && styles.androidToolsToggle,
            !toolsCollapsed && styles.cameraShortcutSelected]}>
          {toolsCollapsed
            ? <ChevronUp size={24} color={colors.primarySoft} strokeWidth={2.6} />
            : <ChevronDown size={24} color={colors.primarySoft} strokeWidth={2.6} />}
          <CameraControlLabel text="工具" visible width={isAndroid ? 36 : 30} stacked={!isAndroid} />
        </Pressable>

        </View>
        {!portraitAndroidTools && toolPanel}

        {!useAndroidCameraLayout && outlineControl}

        {/* 主選單 */}
        {!toolsCollapsed && <ToolTabs {...(portraitAndroidTools
          ? {style: [styles.tabs, styles.portraitAndroidTabs]}
          : {horizontal: true, showsHorizontalScrollIndicator: false, contentContainerStyle: styles.tabs})}>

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

          {!isAndroid && tabButton(props.smartCompositionActive || props.isDetecting ? smartLabel : '智慧',
            Aperture, props.smartCompositionActive ? props.onClearComposition : props.onDetectComposition,
            props.smartCompositionActive, smartDisabled, true)}
          {!isAndroid && tabButton('濾鏡', WandSparkles, () => setPanel(panel === 'filters' ? null : 'filters'), panel === 'filters')}
          {tabButton('拍攝', Timer, () => setPanel(panel === 'settings' ? null : 'settings'), panel === 'settings')}
        </ToolTabs>}
        {portraitAndroidTools && toolPanel}

        {!isAndroid && !toolsCollapsed && zoomControls}

        {props.onToggleAutoCapture && props.autoCaptureStatus &&
          <Text style={styles.autoCaptureStatus}>{props.autoCaptureStatus}</Text>}
        {/* 快門 */}
        <View
          style={
            [styles.shutterRow, portraitAndroidTools && styles.photoShutterRow]
          }>
          {props.remoteControl ? (remoteVideoAction ?? <View style={styles.cameraIconAction} pointerEvents="none" />) : useAndroidCameraLayout && props.onOpenLibrary ? cameraAction('相簿', Images, props.onOpenLibrary, false, props.isCapturing, true) : cameraAction(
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
            useAndroidCameraLayout,
          )}
          {!useAndroidCameraLayout && !props.remoteControl && props.onVideoMode && cameraAction('錄影', Video, props.onVideoMode, false, props.isCapturing || !props.cameraReady)}
        </View>
      </View>}
    </View>
  );
}

const styles =
  StyleSheet.create({
    coachingLayer: {position: 'absolute', top: 0},
    hiddenCoaching: {display: 'none'},
    portraitAndroidControls: {zIndex: 3},
    portraitAndroidTabs: {marginHorizontal: 12, marginVertical: 4, paddingHorizontal: 4, paddingVertical: 4,
      borderRadius: 16, backgroundColor: colors.card},
    portraitAndroidTab: {flex: 1, minWidth: 0, width: 'auto', borderRadius: 12},
    portraitToolPanel: {borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong},
    portraitToolPanelContent: {paddingBottom: 12},
    landscapePanel: {position: 'absolute'},
    landscapePanelSurface: {borderRadius: 18, backgroundColor: 'rgba(17,19,22,0.94)', overflow: 'hidden'},
    landscapePanelBody: {flex: 1},
    landscapeAutoCapture: {position: 'absolute', flexDirection: 'row', gap: 8, justifyContent: 'center', alignItems: 'center', zIndex: 5},
    landscapeFlip: {position: 'absolute', left: 0, right: 0, top: '50%', marginTop: 48, alignItems: 'center'},
    landscapeShutter: {position: 'absolute', top: 0, bottom: 0, justifyContent: 'center'},
    landscapeFlash: {position: 'absolute', left: 0, right: 0, bottom: '50%', marginBottom: 48, alignItems: 'center'},
    landscapeZoom: {position: 'absolute', left: 0, right: 0, alignItems: 'center'},
    landscapeRail: {position: 'absolute', width: 82},
    landscapeRailButtons: {gap: 4},
    landscapeRailContent: {flexGrow: 1, justifyContent: 'center', gap: 4},
    landscapeShortcut: {justifyContent: 'center', paddingHorizontal: 5, gap: 3, borderRadius: 12, backgroundColor: colors.card},
    photoDock: {backgroundColor: colors.background, paddingTop: 6, borderTopLeftRadius: 18, borderTopRightRadius: 18},
    dock: {
      position: 'absolute',
      bottom: 0,
      left: 0,
      right: 0,

      backgroundColor:
        colors.surface,

      paddingTop: 10,

      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,

      borderTopWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOpacity: .18,
      shadowRadius: 20,
      elevation: 5,
    },



    toolsToggle: {alignSelf: 'center', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18},
    captureHeader: {gap: 4, position: 'absolute', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', zIndex: 5},
    portraitCaptureActions: {flexDirection: 'row', flex: 1, marginHorizontal: 4, justifyContent: 'center', gap: 4},
    portraitOutlineActions: {flex: 1, maxWidth: 112, minWidth: 44},
    portraitOutlineMenu: {position: 'absolute', top: '100%', right: 0, marginTop: 6, width: 116,
      padding: 4, gap: 2, borderRadius: 14, backgroundColor: 'rgba(17,19,22,.97)', borderWidth: 1,
      borderColor: 'rgba(255,255,255,.18)', elevation: 8},
    outlineGestureHint: {padding: 5, fontSize: 11, lineHeight: 16, color: colors.text, textAlign: 'center'},
    outlineToggle: {minWidth: 44, minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, borderRadius: 18, flexDirection: 'row',
      alignItems: 'center', gap: 5, backgroundColor: 'rgba(17,19,22,.94)'},
    outlineName: {maxWidth: '100%', color: '#E5E7EA', fontSize: 11, lineHeight: 16, fontWeight: '600'},
    portraitOutlineName: {flex: 1, fontSize: 12},
    activeOutlineName: {color: '#FFF0CF', fontWeight: '800'},
    outlineAction: {minHeight: 44, borderWidth: 1, borderColor: 'transparent', paddingHorizontal: 6, borderRadius: 10, flexDirection: 'row',
      alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: 'rgba(17,19,22,.9)'},
    landscapeOutlineAction: {paddingHorizontal: 4, gap: 2, flexDirection: 'column', justifyContent: 'center',
      borderWidth: 1, borderColor: 'rgba(255,255,255,.18)'},
    outlineActionSelected: {backgroundColor: '#47351F', borderColor: '#A5804A'},
    outlineDone: {backgroundColor: '#E8CC94'},
    captureName: {flexShrink: 1, textAlign: 'center'},
    outlineToggleLabel: {color: '#E5E7EA', fontSize: 13, fontWeight: '600'},
    outlineDoneLabel: {color: '#17130E'},
    cameraIconAction: {width: 44, minWidth: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(14,17,20,.86)'},
    cameraShortcuts: {alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 4,
      paddingHorizontal: 4, borderRadius: 24, backgroundColor: colors.card},
    cameraShortcut: {minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, borderRadius: 22},
    cameraShortcutSelected: {backgroundColor: colors.primaryMuted},
    androidToolsToggle: {width: 78, justifyContent: 'center', paddingHorizontal: 4, borderRadius: 22},
    autoCaptureSwitch: {alignSelf: 'center', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, borderRadius: 18, backgroundColor: 'rgba(17,19,22,.94)'},
    autoCaptureSlot: {flex: 1, minWidth: 44, maxWidth: 112, justifyContent: 'center', paddingHorizontal: 5, gap: 4},
    stackedCaptureAction: { flexDirection: 'column', gap: 2, paddingHorizontal: 3},
    autoCaptureLabelActive: {color: '#FFF0CF'},
    autoCaptureTrack: {width: 34, height: 20, borderRadius: 10, justifyContent: 'center', paddingHorizontal: 3, backgroundColor: colors.borderStrong},
    autoCaptureTrackOn: {alignItems: 'flex-end', backgroundColor: colors.primary},
    autoCaptureThumb: {width: 14, height: 14, borderRadius: 7, backgroundColor: colors.text},
    autoCaptureStatus: {color: colors.textSecondary, textAlign: 'center', fontSize: 12, paddingHorizontal: 10},
    pressed: {opacity: .65},
    catalogMeta: {fontSize: 12, color: colors.textSecondary, paddingHorizontal: 16, paddingTop: 6},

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

    filterStrengthControls: {gap: 4, paddingVertical: 6, paddingHorizontal: 12},

    tabs: {
      flexDirection: 'row',
      paddingHorizontal: 12,
      paddingVertical: 6,
      gap: 0,
    },

    tab: {
      borderRadius: 12,
      width: 58,
      height: 54,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },

    toolName: {maxWidth: '100%', fontSize: 11, lineHeight: 15, fontWeight: '600', color: colors.textSecondary},
    activeToolName: {color: colors.primarySoft, fontWeight: '800'},
    tabIcon: {height: 24, alignItems: 'center', justifyContent: 'center'},
    activeIndicator: {position: 'absolute', bottom: 0, width: 18, height: 2, borderRadius: 2, backgroundColor: '#D7B978', shadowColor: '#D7B978', shadowOpacity: .65, shadowRadius: 4},
    smartIconContainer: {width: 32, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(215,185,120,0.10)', borderWidth: 1, borderColor: 'rgba(215,185,120,0.28)'},
    smartIconActive: {backgroundColor: 'rgba(215,185,120,0.16)', borderColor: 'rgba(215,185,120,0.55)'},

    photoShutterRow: {justifyContent: 'space-between', alignSelf: 'center', width: '100%', maxWidth: 360,
      paddingHorizontal: 30, paddingTop: 8, paddingBottom: 2},
    shutterRow: {
      flexDirection: 'row',

      justifyContent:
        'space-evenly',

      alignItems: 'center',
      paddingHorizontal: 20,
      paddingTop: 2,
    },

    cameraAction: {width: 70, flexShrink: 1, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8},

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
      paddingHorizontal: 13,
      paddingVertical: 7,

      borderRadius: 16,

      backgroundColor:
        colors.card,

      borderWidth: 1,
      borderColor: '#394149',
    },

    activeCategoryTab: {
      backgroundColor:
        colors.primaryMuted,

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
      width: 106,

      alignItems: 'center',

      padding: 8,

      borderRadius: 16,

      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.08)',

      backgroundColor:
        colors.surfaceElevated,
    },






    compositionThumbnail: {
      width: 86,
      height: 110,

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

    photoShutter: {width: 70, height: 70, borderRadius: 35},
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
      shadowOpacity: .08,
      shadowRadius: 9,
      elevation: 2,
    },

    recordingShutterOuter: {alignItems: 'center', justifyContent: 'center'},
    stopSquare: {width: 26, height: 26, borderRadius: 6, backgroundColor: '#F45961'},
    shutterInner: {
      alignItems: 'center',
      justifyContent: 'center',
      flex: 1,

      borderRadius: 34,

      backgroundColor: '#FFFFFF',
    },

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
