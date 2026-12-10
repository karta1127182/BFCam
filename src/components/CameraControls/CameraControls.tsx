import {CameraFormOption} from './CameraFormOption';
import {CameraControlLabel} from './CameraControlLabel';
import {Pressable, Text, View} from '../../i18n/components';
import React, {useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, ActivityIndicator, Animated, BackHandler, FlatList, LayoutAnimation, Platform, ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Aperture, BookOpen, Layers, Check, ChevronDown, ChevronUp, Eye, FlipHorizontal2, Focus, Grid3X3, Images, PersonStanding, RotateCcw, RotateCw, SwitchCamera, Undo2, Video, WandSparkles, Zap, ZapOff, type LucideIcon} from 'lucide-react-native';
import {compositionCategories, templatesForCategory, type CompositionCategoryId} from '../../templates/categories';
import {guidedScenes, guidedSceneOptions, guidedSceneTemplateIndex, type GuidedScene} from '../../scenarios/guidedCapture';
import {compositionTemplates} from '../../templates';
import {GuideRenderer} from '../GuideRenderer/GuideRenderer';
import {PoseDrawing} from '../Silhouette/Silhouette';
import {
  poseCatalog,
  selectablePoseCatalog,
  silhouetteCategories,
  silhouettePoseGroups,
  type SilhouetteCategory,
  type SilhouettePoseGroup,
} from '../../silhouettes/catalog';
import {filterPoseCatalog, poseScenes, type PoseSceneId} from '../../silhouettes/poseScenes';
import {CompositionPoseSuggestions} from '../RecommendationPanel/CompositionPoseSuggestions';
import {FoodCompositionPicker} from '../FoodComposition/FoodCompositionPicker';
import type {FoodAngle, FoodComposition} from '../../utils/foodComposition';
import {filters} from '../../filters';
import {ColorSlider} from '../Filters/ColorSlider';
import type {SkImage} from '@shopify/react-native-skia';
import {FilterStrip} from '../Filters/FilterStrip';
import {
  scenarioPresets,
  type ScenarioPreset,
} from '../../scenarios';
import type {SilhouetteDefinition} from '../../types/composition';
import type {CompositionTemplate} from '../../types/composition';
import {colors} from '../../theme';

type Props = {
  landscape?: {
    shutterEdge: 'left' | 'right';
    panelFrame: {top: number; bottom: number; left: number; right: number};
    toolsVisible: boolean;
    onOpenTools: () => void;
    onCloseTools: () => void;
    onResumeRecommendations?: () => void;
  };
  onDockHeight?: (height: number) => void;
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
  onToggleUltraWide?: () => void;

  template: CompositionTemplate;

  /**
   * 智慧構圖目前是否啟用
   */
  smartCompositionActive: boolean;
  autoCaptureEnabled?: boolean;
  autoCaptureStatus?: string;
  onToggleAutoCapture?: () => void;

  onCapture: () => void;
  onVideoMode?: () => void;
  onLongPressShutter?: () => void;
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
  const [panel, updatePanel] =
    useState<
      | 'scenario'
      | 'composition'
      | 'pose'
      | 'settings'
      | 'filters'
      | null
    >(null);

  const {height: windowHeight, width: windowWidth} = useWindowDimensions();
  const useAndroidCameraLayout = isAndroid && Boolean(props.onOpenLibrary);
  const smartLabel = props.isDetecting ? '偵測中…' : props.smartCompositionActive && !landscape?.onResumeRecommendations ? '清除構圖' : '智慧構圖';
  const smartDisabled = props.isCapturing || props.isDetecting || (!props.cameraReady && !props.smartCompositionActive);
  const panelProgress = useRef(new Animated.Value(1)).current;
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
      else if (retryOnFailure) retry = setTimeout(() => void sample(false), 250);
    };
    void sample(true);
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
  const setPanel = (next: typeof panel) => {
    if (next && next !== panel) {
      panelProgress.setValue(reduceMotion.current ? 1 : 0);
      Animated.timing(panelProgress, {toValue: 1, duration: 180, useNativeDriver: true}).start();
    }
    updatePanel(next);
  };
  const animateShutter = (pressed: boolean) => Animated.timing(shutterScale, {
    toValue: pressed && !reduceMotion.current ? .92 : 1, duration: 100, useNativeDriver: true,
  }).start();
  const panelTitles = {scenario: '拍攝情境', composition: '構圖指南', pose: '姿勢圖鑑', settings: '顯示', filters: '色彩與濾鏡'};

  const [
    silhouetteCategory,
    setSilhouetteCategory,
  ] =
    useState<
      | '全部'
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

  const [guidedScene, setGuidedScene] = useState<GuidedScene | null>(null);
  const [poseScene, setPoseScene] = useState<PoseSceneId | null>(null);
  const sceneFiltersVisible = ['全部', '男', '女', '多人'].includes(silhouetteCategory);

  const insets = useSafeAreaInsets();
  const dockWidth = windowWidth - insets.left - insets.right;
  const tabWidth = Math.max(48, (dockWidth - 24) / (isAndroid ? 4 : 6));

  const visibleSilhouettes = filterPoseCatalog(selectablePoseCatalog, silhouetteCategory, silhouettePoseGroup, poseScene);
  const clearPoseFilters = () => {
    setSilhouetteCategory('全部');
    setSilhouettePoseGroup(null);
    setPoseScene(null);
  };

  const visiblePoseGroups = silhouetteCategory === '男' || silhouetteCategory === '女' || silhouetteCategory === '多人'
    ? silhouettePoseGroups[silhouetteCategory]
    : [];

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

  const tabButton = (label: string, Icon: LucideIcon, action: () => void, selected = false, disabled = false, smart = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected, disabled}} disabled={disabled} onPress={action} style={({pressed}) => [styles.tab, {width: tabWidth}, selected && styles.cameraShortcutSelected, pressed && styles.pressed, disabled && styles.disabled]}>
      <View style={smart ? [styles.smartIconContainer, selected && styles.smartIconActive] : styles.tabIcon}>
      <Icon size={smart ? 20 : 21} color={selected ? colors.primary : colors.textSecondary} strokeWidth={1.8} />
      </View>
      <CameraControlLabel text={label} visible={selected} stacked />
      {selected && <View style={styles.activeIndicator} />}
    </Pressable>
  );

  const cameraShortcut = (label: string, Icon: LucideIcon, action: () => void, selected: boolean, disabled = false) => (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected, disabled}}
      disabled={disabled} onPress={action}
      style={({pressed}) => [styles.cameraShortcut, landscapePhoto && styles.landscapeShortcut, selected && styles.cameraShortcutSelected,
        pressed && styles.pressed, disabled && styles.disabled]}>
      <Icon size={17} color={selected ? colors.primarySoft : colors.textSecondary} />
      <CameraControlLabel text={label} visible={selected || (props.isDetecting && label === smartLabel)} width={48} />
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
        {filters[props.filterIndex].name} · 強度 {Math.round(props.filterStrength * 100)}%
      </Text>
      <ColorSlider
        label="濾鏡強度"
        value={props.filterStrength}
        disabled={props.isCapturing}
        onPreview={value => {
          if (value !== null && !props.isCapturing) props.onFilterStrength(value);
        }}
        onCommit={value => {
          if (!props.isCapturing) props.onFilterStrength(value);
        }}
      />
    </View>
  );

  const toolPanel = panel && (landscapePhoto || !toolsCollapsed || (isAndroid && panel === 'filters')) && <Animated.View style={[landscapePhoto && styles.landscapePanelBody, {opacity: panelProgress, transform: [{translateY: panelProgress.interpolate({inputRange: [0, 1], outputRange: [12, 0]})}]}]}>
          <View style={[styles.panelHeader, panel === 'filters' && styles.compactFilterHeader]}>
            {panel === 'filters'
              ? <View style={styles.filterHeading}><Text style={styles.filterTitle}>濾鏡</Text>
                {filterPreview && <Text style={styles.label}>取景縮圖</Text>}
              </View>
              : <View>{!landscapePhoto && <Text style={styles.panelEyebrow}>BFCAM STUDIO</Text>}<Text style={styles.panelTitle}>{panelTitles[panel]}</Text></View>}
            <Pressable accessibilityRole="button" accessibilityLabel="收合面板" onPress={() => {setPanel(null); closeLandscapeTools?.();}} hitSlop={8} style={styles.closePanel}><ChevronDown size={21} color={colors.textSecondary} /></Pressable>
          </View>
          <ScrollView style={landscapePhoto ? styles.landscapePanelBody : {maxHeight: Math.max(120, Math.min(360, windowHeight * .38))}} nestedScrollEnabled showsVerticalScrollIndicator={false}>
        {panel === 'scenario' && props.onApplyGuidedScene && <>
          <View style={styles.guidedSceneRow}>
            {guidedScenes.map(scene => <React.Fragment key={scene.id}>
              {button(scene.title, () => setGuidedScene(scene), guidedScene?.id === scene.id)}
            </React.Fragment>)}
          </View>
          {guidedScene && <View style={styles.guidedSceneContent}>
            <Text style={styles.catalogMeta}>{compositionTemplates[guidedSceneTemplateIndex(guidedScene)]?.name} · {guidedScene.hint}</Text>
            <View style={styles.guidedSceneRow}>{guidedSceneOptions(guidedScene).map(pose =>
              <Pressable key={pose.id} accessibilityRole="button" accessibilityLabel={pose.name}
                style={styles.guidedPose} onPress={() => {
                  props.onApplyGuidedScene?.(guidedScene, pose.id);
                  setPanel(null);
                }}>
                <View style={styles.guidedPoseThumbnail}><PoseDrawing variant={pose.id} /></View>
                <Text style={[styles.label, styles.guidedPoseLabel]} numberOfLines={2}>{pose.name}</Text>
              </Pressable>)}
            </View>
          </View>}
        </>}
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
                  onPress={() => {
                      props.onApplyScenario(scenario);
                      if (scenario.id === 'food' || scenario.id === 'restaurant') {
                        setPanel('pose');
                        setSilhouetteCategory('美食');
                        setSilhouettePoseGroup(null);
                        props.onFoodComposition({plates: scenario.id === 'restaurant' ? 3 : 1, cups: 1, arrangement: 'auto'});
                      }
                    }}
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

            <FilterStrip cameraCarousel category={filterCategory} image={filterPreview} selectedIndex={props.filterIndex}
              strength={props.filterStrength} disabled={props.isCapturing} onSelect={index => {
                if (index !== 0 && index !== props.filterIndex && props.filterStrength === 0) props.onFilterStrength(1);
                props.onSelectFilter(index);
              }} />

            {!landscapePhoto && filterStrengthControl}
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
                      <PoseDrawing
                        variant={props.template.silhouette.variant}
                      />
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
            <Text style={styles.catalogMeta}>{props.template.description}</Text>
            {!props.foodComposition &&
              <CompositionPoseSuggestions templateId={props.template.id} onSelect={props.onSelectPose} />}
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
              {silhouetteCategories.map(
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
                      setSilhouetteCategory(category);
                      setSilhouettePoseGroup(null);
                      setPoseScene(null);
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

            {visiblePoseGroups.length > 0 && (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.poseGroupTabs}>
                <Pressable accessibilityRole="tab" accessibilityLabel="全部姿態" accessibilityState={{selected: silhouettePoseGroup === null}} onPress={() => setSilhouettePoseGroup(null)} style={[styles.poseGroupTab, silhouettePoseGroup === null && styles.activePoseGroup]}><Text style={styles.categoryTabLabel}>全部姿態</Text></Pressable>
                {visiblePoseGroups.map(group => (
                  <Pressable
                    key={group}
                    accessibilityRole="tab"
                    accessibilityLabel={`${silhouetteCategory} · ${group}輪廓`}
                    accessibilityState={{selected: silhouettePoseGroup === group}}
                    onPress={() => {
                      setSilhouettePoseGroup(group);
                      if (poseScene && !filterPoseCatalog(selectablePoseCatalog, silhouetteCategory, group, poseScene).length) {
                        setPoseScene(null);
                      }
                    }}
                    style={[styles.poseGroupTab, silhouettePoseGroup === group && styles.activePoseGroup]}>
                    <Text style={[styles.categoryTabLabel, silhouettePoseGroup === group && styles.activeCategoryTabLabel]}>
                      {group}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            )}

            {sceneFiltersVisible && <View>
              <Text style={styles.catalogMeta}>適合場景</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.poseSceneTabs}>
                <Pressable accessibilityRole="tab" accessibilityLabel="全部場景" accessibilityState={{selected: poseScene === null}} onPress={() => setPoseScene(null)} style={[styles.categoryTab, poseScene === null && styles.activeCategoryTab]}><Text style={styles.categoryTabLabel}>全部場景</Text></Pressable>
                {poseScenes.map(scene => {
                  const count = filterPoseCatalog(selectablePoseCatalog, silhouetteCategory, silhouettePoseGroup, scene.id).length;
                  if (!count) return null;
                  return <Pressable key={scene.id} accessibilityRole="tab" accessibilityLabel={scene.label} accessibilityState={{selected: poseScene === scene.id}} onPress={() => setPoseScene(scene.id)} style={[styles.categoryTab, poseScene === scene.id && styles.activeCategoryTab]}><Text style={[styles.categoryTabLabel, poseScene === scene.id && styles.activeCategoryTabLabel]}>{scene.label} · {count}</Text></Pressable>;
                })}
              </ScrollView>
            </View>}
            {(poseScene !== null || silhouettePoseGroup !== null) && <Pressable accessibilityRole="button" accessibilityLabel="清除姿勢篩選" onPress={clearPoseFilters} style={styles.clearPoseFilters}><Text style={styles.actionText}>清除姿勢篩選</Text></Pressable>}
            {(poseScene === 'wall' || poseScene === 'stairs') && button('查看適合的構圖', () => {
              setCompositionCategory(poseScene);
              setPanel('composition');
            })}
            {silhouetteCategory === '美食' && <FoodCompositionPicker value={props.foodComposition} detectedAngle={props.detectedFoodAngle} onChange={props.onFoodComposition} />}
            {silhouetteCategory !== '美食' && <Text style={styles.catalogMeta}>{visibleSilhouettes.length} 款姿勢 · 左右滑動選擇</Text>}
            {silhouetteCategory !== '美食' && <FlatList
              key={`${silhouetteCategory}:${silhouettePoseGroup ?? 'all'}:${poseScene ?? 'all'}`}
              horizontal
              data={visibleSilhouettes}
              ListEmptyComponent={<Text style={styles.emptyPoses}>沒有符合的姿勢，請切換場景或清除篩選。</Text>}
              extraData={props.template.silhouette.variant}
              keyExtractor={pose => pose.id}
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.choices}
              initialNumToRender={6}
              maxToRenderPerBatch={6}
              windowSize={3}
              removeClippedSubviews={false}
              renderItem={({item: pose}) => (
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
                    onPress={() =>
                      props.onSelectPose(
                        pose.id,
                      )
                    }
                    style={[
                      styles.card,

                      props
                        .template
                        .silhouette
                        .variant ===
                        pose.id &&
                        styles.selected,
                    ]}>
                    {props.template.silhouette.variant === pose.id && <View style={styles.poseCheck}><Check size={12} color={colors.background} strokeWidth={3} /></View>}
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
              )}
            />}
          </View>
        )}

        {/* 顯示設定 */}
        {panel ===
          'settings' && (
          <View
            style={
              [styles.settings, landscapePhoto && styles.landscapeSettings]
            }>
            {landscapePhoto && props.onOpenLibrary && <CameraFormOption compact={landscapePhoto} label="相簿" icon={Images} onPress={props.onOpenLibrary} />}
            {landscapePhoto && props.onVideoMode && <CameraFormOption compact={landscapePhoto} label="錄影" icon={Video} onPress={props.onVideoMode} disabled={smartDisabled} />}
            <CameraFormOption compact={landscapePhoto} label="構圖線" icon={Grid3X3} onPress={props.onToggleGuide}
              checked={props.guideVisible} value={props.guideVisible ? '開' : '關'} />
            <CameraFormOption compact={landscapePhoto} label="姿勢輪廓" icon={PersonStanding} onPress={props.onToggleSilhouette}
              checked={props.silhouetteVisible} value={props.silhouetteVisible ? '開' : '關'} />
            <CameraFormOption compact={landscapePhoto} label="透明度" icon={Layers} onPress={props.onCycleOpacity}
              value={`${Math.round(props.overlayOpacity * 100)}%`} />
            {props.onShowOnboarding && <CameraFormOption compact={landscapePhoto} label="快速上手" icon={BookOpen} onPress={props.onShowOnboarding} />}
          </View>
        )}

          </ScrollView>
          {landscapePhoto && filterStrengthControl}
        </Animated.View>;
  const adjustingOutline = props.silhouetteVisible && !props.silhouetteLocked;
  const landscapeAdjustingOutline = landscapePhoto && adjustingOutline;
  const outlineDisabled = props.isCapturing || props.isDetecting || Boolean(props.outlineMenuBlocked);
  const toggleOutlineLock = () => {
    if (!reduceMotion.current) {
      LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    }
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
      <CameraControlLabel text={landscapePhoto && compactLabel ? compactLabel : label}
        visible={Boolean(selected || outlineFeedback === label)} width={landscapePhoto ? 66 : 58} stacked={landscapePhoto} />
    </Pressable>
  ));
  const outlineLabel = adjustingOutline ? '完成調整' : '調整輪廓';
  const outlineControl = <View pointerEvents="box-none">
    <Pressable accessibilityRole="button" accessibilityLabel={outlineLabel}
      accessibilityState={{expanded: adjustingOutline, disabled: outlineDisabled}}
      disabled={outlineDisabled} onPress={toggleOutlineLock}
      style={({pressed}) => [styles.outlineToggle, adjustingOutline && styles.outlineDone,
        pressed && styles.pressed, outlineDisabled && styles.disabled]}>
      {adjustingOutline ? <Check size={16} color="#17130E" strokeWidth={2.5} /> : <Focus size={18} color={colors.textSecondary} />}
      <Text numberOfLines={1} style={[styles.outlineToggleLabel, adjustingOutline && styles.outlineDoneLabel]}>{outlineLabel}</Text>
    </Pressable>
    {!landscapePhoto && adjustingOutline && <View style={styles.portraitOutlineMenu}>{outlineActions}</View>}
  </View>;
  const zoomControls = (
    <View style={styles.zoomControls}>
        <Text
          accessibilityLabel={`Zoom ${(props.zoomLevel * props.zoomDisplayFactor).toFixed(1)}x`}
          style={styles.currentZoom}>
          {(props.zoomLevel * props.zoomDisplayFactor).toFixed(1)}x
        </Text>
        <View style={styles.zoomRow}>
          {props.onToggleUltraWide && (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"\u8d85\u5ee3\u89d2"}
                accessibilityState={{selected: props.ultraWideActive, disabled: !props.cameraReady || props.isCapturing}}
                disabled={!props.cameraReady || props.isCapturing}
                onPress={props.onToggleUltraWide}
                style={({pressed}) => [styles.zoomPreset, pressed && styles.pressed]}>
                <Text style={[styles.zoomPresetText, props.ultraWideActive && styles.zoomPresetTextActive]}>{'\u8d85\u5ee3\u89d2'}</Text>
              </Pressable>
              <Text style={styles.zoomSeparator}>•••</Text>
            </>
          )}
          {props.zoomOptions.map((zoom, index) => {
            const displayedZoom = zoom * props.zoomDisplayFactor;
            const label = Number.isInteger(displayedZoom) ? displayedZoom.toFixed(0) : displayedZoom.toFixed(1);
            const selected = !props.ultraWideActive && Math.abs(props.zoomLevel - zoom) < 0.08;
            return (
              <React.Fragment key={`zoom-${zoom}`}>
                {index > 0 && <Text style={styles.zoomSeparator}>•••</Text>}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${label} 倍`}
                  accessibilityState={{selected, disabled: !props.cameraReady || props.isCapturing}}
                  disabled={!props.cameraReady || props.isCapturing}
                  onPress={() => props.onZoom(zoom)}
                  style={styles.zoomPreset}>
                  <Text style={[styles.zoomPresetText, selected && styles.zoomPresetTextActive]}>{displayedZoom < 1 ? `${label}×` : label}</Text>
                </Pressable>
              </React.Fragment>
            );
          })}
        </View>

        </View>
  );
  const shutter = (
    <Animated.View style={{transform: [{scale: shutterScale}]}}>
          <Pressable
            onPressIn={() => animateShutter(true)}
            onPressOut={() => animateShutter(false)}
            accessibilityRole="button"
            accessibilityLabel="拍照"
            accessibilityHint={!landscapePhoto && props.onLongPressShutter ? '短按拍照，長按錄影' : undefined}
            onLongPress={landscapePhoto ? undefined : props.onLongPressShutter}
            accessibilityActions={!landscapePhoto && props.onLongPressShutter ? [{name: 'longpress', label: '錄影'}] : undefined}
            onAccessibilityAction={event => {
              if (!landscapePhoto && event.nativeEvent.actionName === 'longpress') props.onLongPressShutter?.();
            }}
            accessibilityState={{
              disabled:
                props.isCapturing ||
                !props.cameraReady,
            }}
            disabled={
              props.isCapturing ||
              !props.cameraReady
            }
            onPress={
              props.onCapture
            }
            style={[
              styles.shutterOuter,

              (props.isCapturing ||
                !props.cameraReady) &&
                styles.disabled,
            ]}>
            <View style={styles.shutterInner}>{props.isCapturing && <ActivityIndicator color={colors.background} />}</View>
          </Pressable>
          </Animated.View>
  );
  const autoCaptureSwitch = props.onToggleAutoCapture && <Pressable
          accessibilityRole="switch"
          accessibilityLabel="自動快門"
          accessibilityState={{checked: Boolean(props.autoCaptureEnabled), disabled: props.isCapturing}}
          disabled={props.isCapturing}
          onPress={props.onToggleAutoCapture}
          style={({pressed}) => [styles.autoCaptureSwitch, props.autoCaptureEnabled && styles.cameraShortcutSelected, pressed && styles.pressed]}>
          <Text numberOfLines={1} style={[styles.label, props.autoCaptureEnabled && styles.autoCaptureLabelActive]}>自動快門</Text>
          <View pointerEvents="none" style={[styles.autoCaptureTrack, props.autoCaptureEnabled && styles.autoCaptureTrackOn]}>
            <View style={styles.autoCaptureThumb} />
          </View>
        </Pressable>;
  const landscapeTabs = [
    ['濾鏡', WandSparkles, 'filters'],
    ['構圖', Grid3X3, 'composition'],
    ['輪廓', PersonStanding, 'pose'],
    ['情境', Images, 'scenario'],
    ['顯示', Eye, 'settings'],
  ] as const;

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
          onPress={() => {setPanel(null); closeLandscapeTools?.();}}
          style={StyleSheet.absoluteFill}
        />
      )}
      {!landscapePhoto && useAndroidCameraLayout && <View pointerEvents="box-none" style={[styles.captureHeader, {
        top: insets.top + 12 + (props.noticeOffset ?? 0), left: insets.left + 14, right: insets.right + 14,
      }]}>
        <View pointerEvents="box-none" style={styles.portraitCaptureActions}>
          {autoCaptureSwitch}
          {outlineControl}
        </View>
        {cameraAction(props.flashEnabled ? '閃光開' : '閃光關', props.flashEnabled ? Zap : ZapOff,
          props.onToggleFlash, props.flashEnabled, !props.canUseFlash, true)}
      </View>}
      {/* 上方提示 */}
      {(!landscapePhoto && adjustingOutline || !!props.cameraError || !props.cameraReady) && <View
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
            : !props.cameraReady
              ? '相機準備中…'
              : '調整輪廓：拖曳移動 · 雙指改變大小'}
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
            {cameraAction(props.flashEnabled ? '閃光開' : '閃光關', props.flashEnabled ? Zap : ZapOff,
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
            {landscapeAdjustingOutline ? <View key="outline" collapsable={false} style={styles.landscapeRailButtons}>
              {outlineActions}
            </View> : <View key="camera" collapsable={false} style={styles.landscapeRailButtons}>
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
            </View>}
          </ScrollView>
        </View>
      </> : <View
        onLayout={event => props.onDockHeight?.(event.nativeEvent.layout.height)}
        style={[
          styles.dock,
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
            {cameraShortcut('濾鏡', WandSparkles, () => setPanel(panel === 'filters' ? null : 'filters'), panel === 'filters')}
          </>}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={toolsCollapsed ? '展開工具面板' : '收合工具面板'}
          accessibilityState={{expanded: !toolsCollapsed}}
          onPress={() => {setPanel(null); setToolsCollapsed(value => !value);}}
          style={[styles.toolsToggle, isAndroid && styles.androidToolsToggle, !toolsCollapsed && styles.cameraShortcutSelected]}>
          {toolsCollapsed
            ? <ChevronUp size={24} color={colors.primarySoft} strokeWidth={2.6} />
            : <ChevronDown size={24} color={colors.primarySoft} strokeWidth={2.6} />}
          <CameraControlLabel text="工具" visible={!toolsCollapsed} width={30} stacked />
        </Pressable>

        </View>
        {toolPanel}

        {!useAndroidCameraLayout && outlineControl}

        {/* 主選單 */}
        {!toolsCollapsed && <ScrollView
          horizontal
          showsHorizontalScrollIndicator={
            false
          }
          contentContainerStyle={
            styles.tabs
          }>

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
          {tabButton('顯示', Eye, () => setPanel(panel === 'settings' ? null : 'settings'), panel === 'settings')}
        </ScrollView>}

        {(isAndroid || !toolsCollapsed) && zoomControls}

        {props.onToggleAutoCapture && props.autoCaptureStatus &&
          <Text style={styles.autoCaptureStatus}>{props.autoCaptureStatus}</Text>}
        {/* 快門 */}
        <View
          style={
            styles.shutterRow
          }>
          {useAndroidCameraLayout && props.onOpenLibrary ? cameraAction('相簿', Images, props.onOpenLibrary, false, props.isCapturing || props.isDetecting, true) : cameraAction(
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
          {!useAndroidCameraLayout && props.onVideoMode && cameraAction('錄影', Video, props.onVideoMode, false, props.isCapturing || props.isDetecting || !props.cameraReady)}
        </View>
      </View>}
    </View>
  );
}

const styles =
  StyleSheet.create({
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

    guidedSceneRow: {flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingVertical: 6},
    guidedSceneContent: {paddingBottom: 8},
    guidedPose: {flex: 1, minWidth: 0, minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 8, padding: 8, borderRadius: 12, backgroundColor: colors.card},
    guidedPoseThumbnail: {width: 24, height: 38},
    guidedPoseLabel: {flex: 1},
    poseSceneTabs: {gap: 8, paddingHorizontal: 18, paddingTop: 8, paddingBottom: 4},
    clearPoseFilters: {minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start', paddingHorizontal: 20},
    actionText: {color: colors.primarySoft, fontSize: 12},
    emptyPoses: {color: colors.textSecondary, padding: 12, fontSize: 13},


    toolsToggle: {alignSelf: 'center', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 18},
    captureHeader: {position: 'absolute', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', zIndex: 5},
    portraitCaptureActions: {flexDirection: 'row', alignItems: 'center', gap: 6},
    portraitOutlineMenu: {position: 'absolute', top: '100%', right: 0, marginTop: 6, width: 116,
      padding: 4, gap: 2, borderRadius: 14, backgroundColor: 'rgba(17,19,22,.97)', borderWidth: 1,
      borderColor: 'rgba(255,255,255,.18)', elevation: 8},
    outlineToggle: {minWidth: 44, minHeight: 44, justifyContent: 'center', paddingHorizontal: 8, borderRadius: 18, flexDirection: 'row',
      alignItems: 'center', gap: 5, backgroundColor: 'rgba(17,19,22,.94)'},
    outlineAction: {minHeight: 44, paddingHorizontal: 9, borderRadius: 10, flexDirection: 'row',
      alignItems: 'center', justifyContent: 'center', gap: 5, backgroundColor: 'rgba(17,19,22,.9)'},
    landscapeOutlineAction: {paddingHorizontal: 4, gap: 2, flexDirection: 'column', justifyContent: 'center',
      borderWidth: 1, borderColor: 'rgba(255,255,255,.18)'},
    outlineActionSelected: {backgroundColor: '#47351F', borderColor: '#A5804A'},
    outlineDone: {backgroundColor: '#E8CC94'},
    outlineToggleLabel: {color: '#E5E7EA', fontSize: 13, fontWeight: '600'},
    outlineDoneLabel: {color: '#17130E'},
    cameraIconAction: {width: 48, minWidth: 48, height: 48, borderRadius: 24, backgroundColor: colors.overlay},
    cameraShortcuts: {alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 4,
      paddingHorizontal: 4, borderRadius: 24, backgroundColor: colors.card},
    cameraShortcut: {minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, borderRadius: 22},
    cameraShortcutSelected: {backgroundColor: colors.primaryMuted},
    androidToolsToggle: {width: 48, justifyContent: 'center', paddingHorizontal: 0},
    autoCaptureSwitch: {alignSelf: 'center', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8, borderRadius: 18, backgroundColor: 'rgba(17,19,22,.94)'},
    autoCaptureLabelActive: {color: '#FFF0CF'},
    autoCaptureTrack: {width: 34, height: 20, borderRadius: 10, justifyContent: 'center', paddingHorizontal: 3, backgroundColor: colors.borderStrong},
    autoCaptureTrackOn: {alignItems: 'flex-end', backgroundColor: colors.primary},
    autoCaptureThumb: {width: 14, height: 14, borderRadius: 7, backgroundColor: colors.text},
    autoCaptureStatus: {color: colors.textSecondary, textAlign: 'center', fontSize: 12, paddingHorizontal: 10},
    panelHeader: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 12},
    panelEyebrow: {color: colors.textMuted, fontSize: 12, letterSpacing: 1.5, fontWeight: '600'},
    panelTitle: {color: colors.text, fontSize: 20, fontWeight: '700', marginTop: 4},
    closePanel: {width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.card},
    pressed: {opacity: .65},
    zoomControls: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 3, gap: 8},
    catalogMeta: {fontSize: 12, color: colors.textMuted, paddingHorizontal: 20, paddingTop: 12},
    poseGroupTabs: {paddingHorizontal: 18, paddingTop: 10, gap: 8},
    poseGroupTab: {minHeight: 36, paddingHorizontal: 13, justifyContent: 'center', borderBottomWidth: 2, borderColor: 'transparent'},
    activePoseGroup: {borderColor: colors.primary},
    poseCheck: {position: 'absolute', top: 10, right: 10, zIndex: 1, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center'},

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

    compactFilterHeader: {paddingHorizontal: 14, paddingTop: 0, paddingBottom: 0},
    filterHeading: {flexDirection: 'row', alignItems: 'center', gap: 8},
    filterTitle: {color: colors.text, fontSize: 15, fontWeight: '700'},
    filterStrengthControls: {gap: 4, paddingVertical: 6, paddingHorizontal: 12},

    tabs: {
      flexDirection: 'row',
      paddingHorizontal: 12,
      paddingVertical: 6,
      gap: 0,
    },

    tab: {
      width: 58,
      height: 54,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 3,
    },

    tabIcon: {height: 24, alignItems: 'center', justifyContent: 'center'},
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

    cameraAction: {width: 70, flexShrink: 1, alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 8},

    currentZoom: {alignSelf: 'center', color: colors.primarySoft, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'], backgroundColor: 'rgba(0,0,0,.48)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4, marginBottom: 4},

    zoomRow: {
      minHeight: 36,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      alignSelf: 'center',
      paddingHorizontal: 14,
      paddingVertical: 5,
      borderRadius: 18,
      backgroundColor: 'rgba(0,0,0,.48)',
    },

    zoomPreset: {minWidth: 34, minHeight: 44, alignItems: 'center', justifyContent: 'center'},
    zoomPresetText: {color: '#FFFFFF', fontSize: 13, fontWeight: '600', textShadowColor: 'rgba(0,0,0,.85)', textShadowRadius: 3},
    zoomPresetTextActive: {color: colors.primarySoft, fontWeight: '800'},
    zoomSeparator: {color: 'rgba(255,255,255,.48)', fontSize: 8, letterSpacing: 3, marginHorizontal: 4},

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

    scenarioCard: {
      width: 142,
      minHeight: 98,

      padding: 12,

      borderRadius: 16,

      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.08)',

      backgroundColor:
        colors.surfaceElevated,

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
      fontSize: 12,
    },

    thumbnail: {
      width: 86,
      height: 110,
      padding: 8,
      borderRadius: 12,
      backgroundColor: colors.background,

      marginBottom: 8,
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
      shadowOpacity: .08,
      shadowRadius: 9,
      elevation: 2,
    },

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
