import {CameraFormOption} from './CameraFormOption';
import {CameraControlLabel} from './CameraControlLabel';
import {Pressable, Text, View} from '../../i18n/components';
import React, {useEffect, useRef, useState} from 'react';
import {Animated, Platform, ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Aperture, BookOpen, Layers, Timer, ChevronDown, ChevronUp, Eye, FlipHorizontal2, Grid3X3, Images, PersonStanding, SlidersHorizontal, SwitchCamera, X, Zap, ZapOff, type LucideIcon} from 'lucide-react-native';
import {compositionTemplates} from '../../templates';
import {compositionCategories, templatesForCategory, type CompositionCategoryId} from '../../templates/categories';
import {CompositionPoseSuggestions} from '../RecommendationPanel/CompositionPoseSuggestions';
import {guidedScenes, guidedSceneOptions, type GuidedScene} from '../../scenarios/guidedCapture';
import {GuideRenderer} from '../GuideRenderer/GuideRenderer';
import {PoseDrawing} from '../Silhouette/Silhouette';
import {
  poseCatalog,
  selectablePoseCatalog,
  silhouettePoseGroups,
  matchesSilhouettePoseGroup,
  type SilhouettePoseGroup,
  silhouetteCategories,
  matchesSilhouetteCategory,
  type SilhouetteCategory,
} from '../../silhouettes/catalog';
import {filters} from '../../filters';
import {FilterStrip} from '../Filters/FilterStrip';
import type {SkImage} from '@shopify/react-native-skia';
import {
  scenarioPresets,
  type ScenarioPreset,
} from '../../scenarios';
import type {SilhouetteDefinition} from '../../types/composition';
import type {CompositionTemplate} from '../../types/composition';
import {colors} from '../../theme';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {poseScenes, poseSceneIds, type PoseSceneId} from '../../silhouettes/poseScenes';
import {FoodCompositionPicker} from '../FoodComposition/FoodCompositionPicker';
import type {FoodAngle, FoodComposition} from '../../utils/foodComposition';
import {PoseCoaching} from '../PoseCoaching/PoseCoaching';
import type {NormalizedPose} from '../../utils/poseDetection';

const FAVORITE_POSES_KEY = '@bfcam/favorite-poses/v1';
const RECENT_POSES_KEY = '@bfcam/recent-poses/v1';

type Props = {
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
  captureDelaySeconds: 0 | 3 | 10;

  overlayOpacity: number;

  silhouetteLocked: boolean;
  silhouetteVisible: boolean;

  followZoom: boolean;

  zoomLevel: number;
  zoomOptions: number[];
  zoomDisplayFactor: number;
  onZoom: (zoom: number) => void;
  ultraWideActive?: boolean;
  ultraWideLabel?: string;
  onToggleUltraWide?: () => void;

  template: CompositionTemplate;

  /**
   * 智慧構圖目前是否啟用
   */
  smartCompositionActive: boolean;
  smartHint: string;
  smartCompositionReady: boolean;

  onCapture: () => void;
  onLongPressShutter?: () => void;
  onCycleCaptureDelay: () => void;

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
  const [panel, setPanel] =
    useState<
      | 'scenario'
      | 'filters'
      | 'composition'
      | 'pose'
      | 'settings'
      | 'coaching'
      | null
    >(null);

  const [
    silhouetteCategory,
    setSilhouetteCategory,
  ] = useState<'全部' | '收藏' | '最近' | SilhouetteCategory>('全部');
  const [favoritePoseIds, setFavoritePoseIds] = useState<string[]>([]);
  const [poseScene, setPoseScene] = useState<PoseSceneId | null>(null);
  const [poseGroup, setPoseGroup] = useState<SilhouettePoseGroup | null>(null);
  const [guidedScene, setGuidedScene] = useState<GuidedScene | null>(() => guidedScenes.find(scene => scene.id === props.activeScenarioId) ?? null);
  useEffect(() => {
    setGuidedScene(guidedScenes.find(scene => scene.id === props.activeScenarioId) ?? null);
  }, [props.activeScenarioId]);
  const [compositionCategory, setCompositionCategory] = useState<CompositionCategoryId>('all');
  const [recentPoseIds, setRecentPoseIds] = useState<string[]>([]);
  useEffect(() => {Promise.all([AsyncStorage.getItem(FAVORITE_POSES_KEY), AsyncStorage.getItem(RECENT_POSES_KEY)]).then(([favorites, recent]) => {try {if (favorites) setFavoritePoseIds(JSON.parse(favorites));} catch {} try {if (recent) setRecentPoseIds(JSON.parse(recent));} catch {}}).catch(() => undefined);}, []);

  const [
    filterCategory,
    setFilterCategory,
  ] = useState('全部');

  const insets =
    useSafeAreaInsets();

  const categorySilhouettes =
    silhouetteCategory === '全部'
      ? selectablePoseCatalog
      : silhouetteCategory === '收藏'
      ? favoritePoseIds.map(id => poseCatalog.find(item => item.id === id)).filter((pose): pose is typeof poseCatalog[number] => Boolean(pose))
      : silhouetteCategory === '最近'
      ? recentPoseIds.map(id => poseCatalog.find(item => item.id === id)).filter((pose): pose is typeof poseCatalog[number] => Boolean(pose))
      : selectablePoseCatalog.filter(
          item =>
            matchesSilhouetteCategory(item, silhouetteCategory),
        );
  const visibleSilhouettes = categorySilhouettes.filter(item =>
    (!poseGroup || matchesSilhouettePoseGroup(item, poseGroup)) &&
    (!poseScene || poseSceneIds(item).includes(poseScene)));
  const groups = silhouetteCategory === '男' || silhouetteCategory === '女' || silhouetteCategory === '多人'
    ? silhouettePoseGroups[silhouetteCategory] : [];

  const filterCategories = [
    '全部',
    ...Array.from(
      new Set(
        filters.map(
          filter => filter.category,
        ),
      ),
    ),
  ];


  const filterStrengthWidth = useRef(1);
  const changeFilterStrength = (value: number) => {
    if (Number.isFinite(value)) props.onFilterStrength(Math.round(Math.max(0, Math.min(1, value)) * 100) / 100);
  };
  const [filterPreview, setFilterPreview] = useState<SkImage | null>(null);
  const {filterPreviewCameraKey, sampleFilterPreview} = props;

  useEffect(() => {
    setFilterPreview(null);
    if (panel !== 'filters') return;
    let active = true;
    void sampleFilterPreview().then(image => {
      if (active) setFilterPreview(image);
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

  const tabButton = (label: string, Icon: LucideIcon, action: () => void, selected = false, disabled = false, smart = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected, disabled}} disabled={disabled} onPress={action} style={({pressed}) => [styles.tab, isIOS && styles.iosTab, isIOS && selected && styles.iosControlSelected, pressed && styles.pressedControl, disabled && styles.disabled]}>
      <View style={smart ? [styles.smartIconContainer, selected && styles.smartIconActive] : styles.tabIcon}>
      <Icon size={smart ? 20 : 21} color={selected ? colors.primary : colors.textSecondary} strokeWidth={1.8} />
      </View>
      <CameraControlLabel text={label} visible={selected} stacked />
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
    if (isIOS && adjustingOutline) setPanel(null);
  }, [adjustingOutline, isIOS]);
  const showHint = !props.cameraError && (!props.cameraReady ||
    (!props.smartCompositionActive && (!isIOS || toolsExpanded || adjustingOutline)));
  const smartDisabled = props.isCapturing || props.isDetecting ||
    (!props.cameraReady && !props.smartCompositionActive);

  const commonZoom = props.zoomOptions.filter(zoom => {
    const factor = zoom * props.zoomDisplayFactor;
    return Math.abs(factor - 1) < .01 || Math.abs(factor - 2) < .01;
  });
  const visibleZoomOptions = isIOS ? (commonZoom.length ? commonZoom : props.zoomOptions.slice(0, 1)) : props.zoomOptions;
  const hasZoomControls = Boolean(props.onToggleUltraWide) || visibleZoomOptions.length > 0;
  const zoomDisabled = !props.cameraReady || props.isCapturing;
  const closestZoom = visibleZoomOptions.reduce<number | undefined>((closest, option) =>
    closest === undefined || Math.abs(option - props.zoomLevel) < Math.abs(closest - props.zoomLevel)
      ? option : closest, undefined);
  const currentZoomLabel = Number((props.zoomLevel * props.zoomDisplayFactor).toFixed(1)).toString();
  const formatIOSZoom = (label: string) => label.replace(/^0\./, '.');

  useEffect(() => {
    if (landscapePhoto && !landscapeToolsVisible) {
      setPanel(null);
      setToolsExpanded(false);
    }
  }, [landscapePhoto, landscapeToolsVisible]);

  const zoomButtons = <>
    {props.onToggleUltraWide && <Pressable
      accessibilityRole="button"
      accessibilityLabel={isIOS ? '超廣角' : props.ultraWideActive ? '切換主鏡頭' : '切換超廣角'}
      accessibilityValue={isIOS && props.ultraWideActive ? {text: `${currentZoomLabel} 倍`} : undefined}
      accessibilityState={{selected: props.ultraWideActive, disabled: zoomDisabled}}
      disabled={zoomDisabled}
      onPress={props.onToggleUltraWide}
      style={isIOS ? [styles.floatingZoomTarget, zoomDisabled && styles.disabled]
        : [styles.zoomPreset, props.ultraWideActive && styles.zoomSelected]}>
      {isIOS ? <View style={[styles.floatingZoomCircle, props.ultraWideActive && styles.floatingZoomSelected]}>
        <Text style={[styles.floatingZoomText, props.ultraWideActive && styles.floatingZoomTextSelected]}>
          {props.ultraWideActive ? `${formatIOSZoom(currentZoomLabel)}×` : '.5'}
        </Text>
      </View> : <Text style={[styles.zoomPresetText, props.ultraWideActive && styles.zoomPresetTextActive]}>
        {props.ultraWideLabel ?? '超廣角'}
      </Text>}
    </Pressable>}
    {visibleZoomOptions.map(zoom => {
      const displayedZoom = zoom * props.zoomDisplayFactor;
      const label = Number.isInteger(displayedZoom) ? displayedZoom.toFixed(0) : displayedZoom.toFixed(1);
      const selected = isIOS ? !props.ultraWideActive && zoom === closestZoom : Math.abs(props.zoomLevel - zoom) < 0.08;
      return <Pressable key={zoom} accessibilityRole="button" accessibilityLabel={`${label} 倍`}
        accessibilityValue={isIOS && selected ? {text: `${currentZoomLabel} 倍`} : undefined}
        accessibilityState={{selected, disabled: zoomDisabled}} disabled={zoomDisabled}
        onPress={() => props.onZoom(zoom)}
        style={isIOS ? [styles.floatingZoomTarget, zoomDisabled && styles.disabled]
          : [styles.zoomPreset, selected && styles.zoomSelected]}>
        {isIOS ? <View style={[styles.floatingZoomCircle, selected && styles.floatingZoomSelected]}>
          <Text style={[styles.floatingZoomText, selected && styles.floatingZoomTextSelected]}>
            {selected ? `${formatIOSZoom(currentZoomLabel)}×` : formatIOSZoom(label)}
          </Text>
        </View> : <Text style={[styles.zoomPresetText, selected && styles.zoomPresetTextActive]}>
          {displayedZoom < 1 ? `${label}×` : label}
        </Text>}
      </Pressable>;
    })}
  </>;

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
    ['顯示', Eye, 'settings'],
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
            <CameraControlLabel text={smartLabel} visible={props.smartCompositionActive || props.isDetecting} />
          </Pressable>}
          {isIOS && <Pressable accessibilityRole="button" accessibilityLabel="濾鏡" accessibilityState={{expanded: panel === 'filters'}}
            onPress={() => setPanel(current => current === 'filters' ? null : 'filters')}
            style={({pressed}) => [styles.toolShortcut,
              panel === 'filters' && styles.iosControlSelected, pressed && styles.pressedControl]}>
            <SlidersHorizontal size={17} color={colors.primarySoft} />
            <CameraControlLabel text="濾鏡" visible={panel === 'filters'} width={30} />
          </Pressable>}
          <Pressable accessibilityRole="button" accessibilityState={{expanded: toolsExpanded}}
            accessibilityLabel={toolsExpanded ? '收合工具面板' : '展開工具面板'}
            style={({pressed}) => isIOS ? [styles.toolShortcut, styles.iosToolToggle, toolsExpanded && styles.iosControlSelected,
              pressed && styles.pressedControl] : styles.toolToggle} hitSlop={isIOS ? undefined : {top: 6, bottom: 6}}
            onPress={() => {setToolsExpanded(value => !value); setPanel(null);}}>
            {toolsExpanded ? <ChevronDown size={17} color={colors.textSecondary} />
              : <ChevronUp size={17} color={colors.textSecondary} />}
            {isIOS && <CameraControlLabel text="工具" visible={toolsExpanded} width={30} />}
          </Pressable>
        </View>}
        {panel && (landscapePhoto || toolsExpanded || (isIOS && panel === 'filters')) && <AdjustmentPanel {...(!landscapePhoto && {nestedScrollEnabled: true, style: {maxHeight: windowHeight * .42}})}>
        {panel === 'coaching' && <ScrollView style={{maxHeight: 260}}>
          {(() => {const current = poseCatalog.find(item => item.id === props.template.silhouette.variant);
            return current?.category === '人物' ? <PoseCoaching key={props.coachingKey} pose={current} checkPose={props.checkPose} onStop={props.stopPoseCheck} /> : <Text style={styles.filterNotice}>請先選擇人物姿勢，再開始姿勢教學。</Text>;
          })()}
        </ScrollView>}

        {/* 情境 */}
        {panel === 'scenario' && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={
              false
            }
            contentContainerStyle={
              styles.choices
            }>
            {scenarioPresets.map(
              scenario => (
                <Pressable
                  key={scenario.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${scenario.name}情境：${scenario.description}`}
                  accessibilityState={{
                    selected:
                      props.activeScenarioId ===
                      scenario.id,
                  }}
                  onPress={() =>
                    props.onApplyScenario(
                      scenario,
                    )
                  }
                  style={[
                    styles.scenarioCard,

                    props.activeScenarioId ===
                      scenario.id &&
                      styles.selected,
                  ]}>
                  <Text
                    style={
                      styles.scenarioName
                    }>
                    {scenario.name}
                  </Text>

                  <Text
                    numberOfLines={2}
                    style={
                      styles.scenarioDescription
                    }>
                    {
                      scenario.description
                    }
                  </Text>

                  <Text
                    style={
                      styles.scenarioMeta
                    }>
                    {
                      scenario.filterName
                    }{' '}
                    ·{' '}
                    {Math.round(
                      scenario.filterStrength *
                        100,
                    )}
                    %
                  </Text>
                </Pressable>
              ),
            )}
          </ScrollView>
        )}

        {/* 濾鏡 */}
        {panel === 'filters' && (
          <View>
            <View style={styles.filterPreviewRow}>
              <Text style={styles.filterNotice}>{filterPreview ? '取景縮圖' : '色票預覽'}</Text>
            </View>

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

            <FilterStrip
              category={filterCategory}
              image={filterPreview}
              disabled={props.isCapturing}
              selectedIndex={props.filterIndex}
              strength={props.filterStrength}
              onSelect={props.onSelectFilter}
            />

            {props.filterIndex !== 0 && (
              <View style={styles.filterStrengthRow}>
                <Text style={styles.label}>{filters[props.filterIndex].name} · {Math.round(props.filterStrength * 100)}%</Text>
                <View
                  accessible
                  accessibilityRole="adjustable"
                  accessibilityLabel="濾鏡強度"
                  accessibilityState={{disabled: props.isCapturing}}
                  accessibilityValue={{min: 0, max: 100, now: Math.round(props.filterStrength * 100)}}
                  accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
                  onAccessibilityAction={event => {
                    if (props.isCapturing) return;
                    const delta = event.nativeEvent.actionName === 'increment' ? .05 : -.05;
                    changeFilterStrength(props.filterStrength + delta);
                  }}
                  onLayout={event => {filterStrengthWidth.current = event.nativeEvent.layout.width;}}
                  onStartShouldSetResponder={() => !props.isCapturing}
                  onResponderGrant={event => changeFilterStrength(event.nativeEvent.locationX / filterStrengthWidth.current)}
                  onResponderMove={event => {
                    if (!props.isCapturing) changeFilterStrength(event.nativeEvent.locationX / filterStrengthWidth.current);
                  }}
                  style={styles.filterStrengthSlider}>
                  <View pointerEvents="none" style={styles.filterStrengthTrack}>
                    <View style={[styles.filterStrengthFill, {width: `${props.filterStrength * 100}%`}]} />
                    <View style={[styles.filterStrengthThumb, {left: `${props.filterStrength * 100}%`}]} />
                  </View>
                </View>
              </View>
            )}
          </View>
        )}

        {/* 構圖 */}
        {panel ===
          'composition' && (
          <View>
            {props.onMirrorComposition && <View style={styles.compositionOption}>
              <CameraFormOption label="左右反轉構圖" icon={FlipHorizontal2}
                value={props.compositionMirrored ? '已反轉' : '原方向'} checked={Boolean(props.compositionMirrored)}
                disabled={props.isCapturing || props.isDetecting} onPress={props.onMirrorComposition} />
            </View>}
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

                    <View
                      style={[
                        styles.miniPerson,

                        {
                          left: `${
                            (template.id === props.template.id ? props.template : template).silhouette.x *
                              100 -
                            14
                          }%`,

                          transform:
                            [
                              {
                                rotate: `${
                                  (template.id === props.template.id ? props.template : template).silhouette.rotation ??
                                  0
                                }deg`,
                              },
                              {scaleX: props.poseMirrored ? -1 : 1},
                            ],
                        },
                      ]}>
                      <PoseDrawing variant={props.template.silhouette.variant} />
                    </View>

                    <GuideRenderer
                      guides={template.id === props.template.id ? props.template.guides : template.guides}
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
          <CompositionPoseSuggestions templateId={props.template.id} onSelect={choosePose} />
          <ScrollView horizontal contentContainerStyle={styles.categoryTabs}>
            {guidedScenes.map(scene => <View key={scene.id}>{button(scene.title, () => setGuidedScene(guidedScene?.id === scene.id ? null : scene), guidedScene?.id === scene.id)}</View>)}
          </ScrollView>
          {guidedScene && <View>
            <Text style={{color: colors.textSecondary, paddingHorizontal: 12}}>{guidedScene.hint}</Text>
            <ScrollView horizontal contentContainerStyle={styles.categoryTabs}>
              {guidedSceneOptions(guidedScene).map(pose => <View key={pose.id}>{button(pose.name, () => props.onApplyGuidedScene(guidedScene, pose.id), false)}</View>)}
            </ScrollView>
          </View>}
          </View>
        )}

        {/* 輪廓 */}
        {panel === 'pose' && (
          <View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={
                false
              }
              contentContainerStyle={
                styles.categoryTabs
              }>
              {(['全部', '收藏', '最近', ...silhouetteCategories.filter(category => category !== '全部' && category !== '通用人物')] as Array<'全部' | '收藏' | '最近' | SilhouetteCategory>).map(
                category => (
                  <Pressable
                    key={category}
                    accessibilityRole="tab"
                    accessibilityLabel={`${category}輪廓`}
                    accessibilityState={{
                      selected:
                        silhouetteCategory ===
                        category,
                    }}
                    onPress={() => {
                      setSilhouetteCategory(
                        category,
                      );
                      setPoseScene(null);
                      setPoseGroup(null);
                    }}
                    style={[
                      styles.categoryTab,

                      silhouetteCategory ===
                        category &&
                        styles.activeCategoryTab,
                    ]}>
                    <Text
                      style={[
                        styles.categoryTabLabel,

                        silhouetteCategory ===
                          category &&
                          styles.activeCategoryTabLabel,
                      ]}>
                      {category}
                    </Text>
                  </Pressable>
                ),
              )}
            </ScrollView>

            {silhouetteCategory === '美食' && <FoodCompositionPicker value={props.foodComposition} detectedAngle={props.detectedFoodAngle} onChange={props.onFoodComposition} />}
            {groups.length > 0 && <ScrollView horizontal contentContainerStyle={styles.categoryTabs}>
              <View>{button('全部姿態', () => setPoseGroup(null), !poseGroup)}</View>
              {groups.map(group => <View key={group}>{button(group, () => setPoseGroup(group), poseGroup === group)}</View>)}
            </ScrollView>}
            {categorySilhouettes.some(item => item.category === '人物') && <ScrollView horizontal contentContainerStyle={styles.categoryTabs}>
              <View>{button('全部場景', () => setPoseScene(null), !poseScene)}</View>
              {poseScenes.map(scene => <View key={scene.id}>{button(`${scene.label} ${categorySilhouettes.filter(item => (!poseGroup || matchesSilhouettePoseGroup(item, poseGroup)) && poseSceneIds(item).includes(scene.id)).length}`, () => setPoseScene(scene.id), poseScene === scene.id)}</View>)}
            </ScrollView>}
            {(poseScene || poseGroup) && <View style={styles.settings}>{button('清除篩選', () => {setPoseScene(null); setPoseGroup(null);})}</View>}
            {!visibleSilhouettes.length && <Text accessibilityLiveRegion="polite" style={styles.filterNotice}>沒有符合條件的姿勢，請清除篩選或切換分類。</Text>}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={
                false
              }
              contentContainerStyle={
                styles.choices
              }>
              {visibleSilhouettes.map(
                pose => (
                  <Pressable
                    key={pose.id}
                    accessibilityRole="button"
                    accessibilityLabel={
                      pose.name
                    }
                    accessibilityState={{
                      selected:
                        props
                          .template
                          .silhouette
                          .variant ===
                        pose.id,
                    }}
                    onPress={() => {choosePose(pose.id); const next = [pose.id, ...recentPoseIds.filter(id => id !== pose.id)].slice(0, 12); setRecentPoseIds(next); AsyncStorage.setItem(RECENT_POSES_KEY, JSON.stringify(next)).catch(() => undefined);}}
                    onLongPress={() => {const next = favoritePoseIds.includes(pose.id) ? favoritePoseIds.filter(id => id !== pose.id) : [pose.id, ...favoritePoseIds]; setFavoritePoseIds(next); AsyncStorage.setItem(FAVORITE_POSES_KEY, JSON.stringify(next)).catch(() => undefined);}}
                    style={[
                      styles.card,

                      props
                        .template
                        .silhouette
                        .variant ===
                        pose.id &&
                        styles.selected,
                    ]}>
                    <Text style={styles.poseFavorite}>{favoritePoseIds.includes(pose.id) ? '★' : '☆'}</Text>
                    <View
                      style={
                        styles.thumbnail
                      }>
                      <PoseDrawing
                        variant={
                          pose.id
                        }
                      />
                    </View>

                    <Text
                      numberOfLines={
                        1
                      }
                      style={
                        styles.label
                      }>
                      {pose.name}
                    </Text>

                    <View
                      style={[
                        styles.selectionDot,

                        props
                          .template
                          .silhouette
                          .variant ===
                          pose.id &&
                          styles.activeDot,
                      ]}
                    />
                  </Pressable>
                ),
              )}
            </ScrollView>
          </View>
        )}

        {/* 顯示設定 */}
        {panel ===
          'settings' && (
          <>
          {landscapePhoto && props.landscapeHeader}
          <View style={[styles.settings, landscapePhoto && styles.landscapeSettings]}>
            {landscapePhoto && <CameraFormOption compact={landscapePhoto} label="相簿" icon={Images} onPress={props.onOpenLibrary}
              disabled={props.isCapturing || props.isDetecting} />}
            <CameraFormOption compact={landscapePhoto} label="倒數" icon={Timer} onPress={props.onCycleCaptureDelay}
              value={props.captureDelaySeconds ? `${props.captureDelaySeconds} 秒` : '關'} disabled={props.isCapturing} />
            <CameraFormOption compact={landscapePhoto} label="構圖線" icon={Grid3X3} onPress={props.onToggleGuide}
              checked={props.guideVisible} value={props.guideVisible ? '開' : '關'} />
            <CameraFormOption compact={landscapePhoto} label="姿勢輪廓" icon={PersonStanding} onPress={props.onToggleSilhouette}
              checked={props.silhouetteVisible} value={props.silhouetteVisible ? '開' : '關'} />
            <CameraFormOption compact={landscapePhoto} label="透明度" icon={Layers} onPress={props.onCycleOpacity}
              value={`${Math.round(props.overlayOpacity * 100)}%`} />
            {props.onShowOnboarding && <CameraFormOption compact={landscapePhoto} label="快速上手" icon={BookOpen} onPress={props.onShowOnboarding} />}
            {!isIOS && button('Pro 體驗與方案', props.onOpenPlans)}
          </View>
          </>
        )}

        </AdjustmentPanel>}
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
            '輪廓', PersonStanding,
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
            '顯示', Eye,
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
  const shutter = (
    <Animated.View style={{transform: [{scale: shutterScale}]}}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="拍照"
        accessibilityState={{disabled: shutterDisabled}}
        disabled={shutterDisabled}
        accessibilityHint={props.onLongPressShutter ? '短按拍照，長按錄影' : undefined}
        accessibilityActions={props.onLongPressShutter ? [{name: 'longpress', label: '錄影'}] : undefined}
        onAccessibilityAction={event => {
          if (event.nativeEvent.actionName === 'longpress') props.onLongPressShutter?.();
        }}
        onPress={props.onCapture}
        onLongPress={props.onLongPressShutter}
        onPressIn={() => animateShutter(0.9)}
        onPressOut={() => animateShutter(1)}
        style={[
          styles.shutterOuter,
          isIOS && styles.iosShutterOuter,
          props.smartCompositionReady && styles.shutterReady,
          shutterDisabled && styles.disabled,
        ]}>
        <View style={[styles.shutterInner, props.smartCompositionReady && styles.shutterInnerReady]} />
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
      {!!props.cameraError && <View style={{position: 'absolute', top: props.hintTop, left: insets.left + 14, right: insets.right + 14, padding: 14, backgroundColor: '#391f24', borderRadius: 16}}><Text style={{color: 'white'}}>{props.cameraError}</Text><Pressable accessibilityRole="button" onPress={props.onRetryCamera} style={{padding: 14}}><Text style={{color: '#ffe49a'}}>重新啟動相機</Text></Pressable></View>}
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
              : adjustingOutline
                ? '調整輪廓：拖曳移動 · 雙指改變大小'
                : props.template
                    .description}
        </Text>
      </View>}

      {isIOS && !landscapePhoto && hasZoomControls && props.dockHeight > 0 && !props.hideFloatingZoom && !panel && !props.cameraError &&
        <View pointerEvents="box-none" style={[styles.floatingZoomPosition, {
          bottom: props.dockHeight + 10, left: insets.left + 14, right: insets.right + 14,
        }]}>
          <View pointerEvents="box-none" style={styles.floatingZoomContent}>{zoomButtons}</View>
        </View>}

      {isIOS && !landscapePhoto && props.silhouetteVisible && !props.cameraError && coachingPose &&
        <View pointerEvents="box-none" style={[styles.floatingCoaching, {
          display: panel || props.hideFloatingZoom || adjustingOutline || props.dockHeight === 0 ? 'none' : 'flex',
          bottom: props.dockHeight + (hasZoomControls ? 64 : 14),
          left: insets.left + 14, right: insets.right + 14,
        }]}>
          <PoseCoaching key={props.coachingKey} pose={coachingPose} checkPose={props.checkPose} onStop={props.stopPoseCheck} collapsible />
        </View>}

      {landscapePhoto && landscapeToolsVisible && !adjustingOutline && <View pointerEvents="box-none"
        style={[styles.landscapeToolsPosition, props.landscapePanelFrame, panel && styles.landscapeToolsSurface]}>
        <Pressable accessibilityRole="button" accessibilityLabel="關閉調整面板"
          onPress={onDismissLandscapeTools} style={styles.landscapeClose}>
          <X size={18} color={colors.textSecondary} />
        </Pressable>
        <ScrollView key={panel ?? 'camera'} style={styles.landscapeTools} contentContainerStyle={styles.landscapeToolsContent}
          nestedScrollEnabled keyboardShouldPersistTaps="handled">
          {adjustmentTools}
        </ScrollView>
      </View>}

      {landscapePhoto ? <>
        {hasZoomControls && !props.cameraError && <View pointerEvents="box-none"
          style={[styles.floatingZoomPosition, {left: 0, right: 0, bottom: Math.max(insets.bottom, 12)}]}>
          <View pointerEvents="box-none" style={styles.floatingZoomContent}>{zoomButtons}</View>
        </View>}
        <View pointerEvents="box-none"
          style={[styles.landscapeEdgeControl, {[landscapeShutterEdge]: Math.max(insets[landscapeShutterEdge], 12)}]}>
          <View pointerEvents="box-none" style={styles.landscapeFlash}>{props.landscapeFlashControl}</View>
          {shutter}
          <View pointerEvents="box-none" style={styles.landscapeFlip}>
            {cameraAction('翻轉', SwitchCamera, props.onFlip, false, props.isCapturing || props.isDetecting)}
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
              <CameraControlLabel text={smartLabel} visible={props.smartCompositionActive || props.isDetecting} width={46} />
            </Pressable>
            {landscapeTabs.map(([label, Icon, tab]) => {
              const selected = Boolean(landscapeToolsVisible && panel === tab);
              return <Pressable key={tab} accessibilityRole="button" accessibilityLabel={label}
                accessibilityState={{selected, disabled: landscapeToolDisabled}} disabled={landscapeToolDisabled}
                onPress={() => {
                  if (selected) {
                    onDismissLandscapeTools?.();
                  } else {
                    setPanel(tab);
                    props.onOpenLandscapeTools?.();
                  }
                }}
                style={({pressed}) => [styles.landscapeShortcut, selected && styles.iosControlSelected,
                  pressed && styles.pressedControl, landscapeToolDisabled && styles.disabled]}>
                <Icon size={16} color={colors.primarySoft} />
                <CameraControlLabel text={label} visible={selected} width={46} />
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
          {isIOS ? cameraAction('相簿', Images, props.onOpenLibrary, false, props.isCapturing || props.isDetecting)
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

    filterPreviewRow: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14},
    filterNotice: {
      color: '#c8d0d6',
      fontSize: 12,

      paddingHorizontal: 14,
      paddingTop: 8,
    },


    filterStrengthRow: {paddingHorizontal: 24, alignItems: 'stretch'},
    filterStrengthSlider: {height: 44, justifyContent: 'center'},
    filterStrengthTrack: {height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, justifyContent: 'center'},
    filterStrengthFill: {height: 4, borderRadius: 2, backgroundColor: colors.primary},
    filterStrengthThumb: {position: 'absolute', width: 18, height: 18, marginLeft: -9, borderRadius: 9, backgroundColor: colors.primarySoft},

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
    toolToggle: {alignSelf: 'center', minWidth: 52, minHeight: 32, alignItems: 'center', justifyContent: 'center'},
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
      minWidth: 58,
      minHeight: 46,
      paddingHorizontal: 6,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },

    iosTabs: {flexGrow: 1, justifyContent: 'center', gap: 4, paddingTop: 6, paddingBottom: 4, paddingHorizontal: 10},
    iosTab: {flexGrow: 1, flexBasis: 0, minWidth: 51, maxWidth: 90, borderRadius: 12},
    tabIcon: {height: 24, alignItems: 'center', justifyContent: 'center'},
    tabLabelActive: {color: '#FFF0CF', fontWeight: '700'},
    activeIndicator: {position: 'absolute', bottom: 0, width: 18, height: 2, borderRadius: 2, backgroundColor: '#D7B978', shadowColor: '#D7B978', shadowOpacity: .65, shadowRadius: 4},
    poseFavorite: {position: 'absolute', zIndex: 4, top: 5, right: 7, color: colors.primarySoft, fontSize: 13},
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
    floatingZoomTarget: {minWidth: 46, minHeight: 46, alignItems: 'center', justifyContent: 'center'},
    floatingZoomCircle: {minWidth: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5},
    floatingZoomSelected: {backgroundColor: 'rgba(22,26,30,.76)', borderWidth: 1, borderColor: 'rgba(215,185,120,.4)'},
    floatingZoomText: {color: colors.text, fontSize: 16, fontWeight: '600', fontVariant: ['tabular-nums'], textShadowColor: 'rgba(0,0,0,.85)', textShadowRadius: 3},
    floatingZoomTextSelected: {color: colors.primarySoft, fontWeight: '700'},
    zoomPreset: {minWidth: 39, minHeight: 34, borderRadius: 17, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center'},
    zoomPresetText: {color: '#FFFFFF', fontSize: 13, fontWeight: '600', textShadowColor: 'rgba(0,0,0,.85)', textShadowRadius: 3},
    zoomSelected: {backgroundColor: '#E8CC94'},
    zoomPresetTextActive: {color: '#212019', fontWeight: '800', textShadowRadius: 0},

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

    scenarioCard: {
      width: 142,
      minHeight: 98,

      padding: 12,

      borderRadius: 16,

      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.08)',

      backgroundColor:
        'rgba(28,34,39,0.92)',

      justifyContent:
        'space-between',
    },

    scenarioName: {
      color: '#fff0cf',

      fontSize: 17,
      fontWeight: '700',
    },

    scenarioDescription: {
      color: '#d7dde2',

      fontSize: 12,
      lineHeight: 17,

      marginVertical: 5,
    },

    scenarioMeta: {
      color: '#9faab2',
      fontSize: 11,
    },

    thumbnail: {
      width: 66,
      height: 94,

      marginBottom: 8,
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

    miniPerson: {
      position: 'absolute',

      top: '16%',

      width: '28%',
      height: '70%',
    },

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

    shutterInner: {
      flex: 1,

      borderRadius: 34,

      backgroundColor: '#FFFFFF',
    },

    iosShutterOuter: {width: 70, height: 70, borderRadius: 35, shadowOpacity: .12},
    shutterReady: {borderColor: colors.primary, backgroundColor: colors.primaryMuted, shadowColor: colors.primary},
    shutterInnerReady: {backgroundColor: colors.primarySoft},

    disabled: {
      opacity: 0.5,
    },
  });
