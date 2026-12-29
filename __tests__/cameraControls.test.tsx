import {FilmRecommendation} from '../src/components/RecommendationPanel/FilmRecommendation';
import {filters} from '../src/filters';
import {VideoControls} from '../src/components/Camera/VideoControls';
import {PoseCatalogNavigation} from '../src/components/CameraControls/PoseCatalogNavigation';
import {OutlineOptions} from '../src/components/CameraControls/OutlineOptions';
import React from 'react';
import {RuntimeShader, type SkImage} from '@shopify/react-native-skia';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {AccessibilityInfo, Animated, BackHandler, FlatList, Platform, ScrollView, StyleSheet} from 'react-native';
import {ChevronDown, ChevronUp} from 'lucide-react-native';
import {Pressable, Text, View} from '../src/i18n/components';
import {ZoomStrip} from '../src/components/CameraControls/ZoomStrip';
import {CameraControls} from '../src/components/CameraControls/CameraControls';
import {CameraControlLabel} from '../src/components/CameraControls/CameraControlLabel';
import {PoseDrawing} from '../src/components/Silhouette/Silhouette';
import {PoseCatalogList} from '../src/components/CameraControls/PoseCatalogList';
import {browsePoses} from '../src/silhouettes/poseBrowser';
import {FilterStrip} from '../src/components/Filters/FilterStrip';
import {compositionTemplates, getCompositionTemplate} from '../src/templates';

jest.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 24, bottom: 16, left: 0, right: 0})}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn().mockResolvedValue(null),
  setItem: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('lucide-react-native', () => Object.fromEntries(['LayoutGrid', 'Aperture', 'ArrowLeft', 'ArrowRight', 'Coffee', 'Footprints', 'Moon', 'Mountain', 'Package', 'PawPrint', 'Square', 'UserRound', 'Utensils', 'BookOpen', 'Layers', 'Check', 'ChevronDown', 'ChevronUp', 'Ellipsis', 'Sun', 'Timer', 'FlipHorizontal2', 'Focus', 'Grid3X3', 'Images', 'PersonStanding', 'RotateCcw', 'RotateCw', 'SlidersHorizontal', 'Star', 'SwitchCamera', 'Undo2', 'Video', 'WandSparkles', 'Zap', 'ZapOff'].map(name => [name, () => null])));
jest.mock('../src/components/Silhouette/Silhouette', () => ({PoseDrawing: jest.fn(() => null)}));
jest.mock('../src/components/GuideRenderer/GuideRenderer', () => ({GuideRenderer: () => null}));
jest.mock('../src/components/FoodComposition/FoodCompositionPicker', () => ({FoodCompositionPicker: () => null}));
jest.mock('@shopify/react-native-skia', () => ({
  Canvas: ({children}: React.PropsWithChildren) => children,
  ColorMatrix: () => null,
  Group: ({children, layer}: React.PropsWithChildren<{layer?: React.ReactNode}>) => <>{layer}{children}</>,
  Paint: ({children}: React.PropsWithChildren) => children,
  RuntimeShader: () => null,
  Skia: {RuntimeEffect: {Make: () => ({})}},
  Image: ({children}: React.PropsWithChildren) => children,
}));

jest.setTimeout(45000);

test('keeps camera thumbnails stable during a strength drag', async () => {
  jest.useFakeTimers();
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  const props = {
    category: '全部', selectedIndex: 1, strength: 1,
    image: {} as SkImage, onSelect: jest.fn(),
  };
  let renderer: ReactTestRenderer | undefined;
  const uniforms = () => renderer!.root.findAllByType(RuntimeShader).map(node => node.props.uniforms);
  try {
    await act(async () => {renderer = create(<FilterStrip {...props} cameraCarousel />);});
    const initial = uniforms();
    expect(initial.length).toBeGreaterThan(1);
    for (const strength of [.8, .6, .4]) {
      await act(async () => renderer!.update(<FilterStrip {...props} strength={strength} cameraCarousel />));
      await act(async () => jest.advanceTimersByTimeAsync(40));
      uniforms().forEach((value, index) => expect(value).toBe(initial[index]));
    }
    await act(async () => jest.advanceTimersByTimeAsync(80));
    expect(uniforms().map(value => value.gradeParams[0])).toEqual(initial.map(() => .4));
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    jest.useRealTimers();
  }
});

test('opens filters, preserves advanced outline controls, and dismisses panels with back', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  const platform = jest.replaceProperty(Platform, 'OS', 'android');
  const motion = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const animation = jest.spyOn(Animated, 'timing').mockImplementation(() => ({
    start: callback => callback?.({finished: true}),
    stop: jest.fn(),
    reset: jest.fn(),
  }));
  let back: (() => boolean) | undefined;
  const remove = jest.fn();
  const subscription = jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {back = handler as () => boolean; return {remove};});
  const noop = jest.fn();
  const disposeFilterPreview = jest.fn();
  const props: React.ComponentProps<typeof CameraControls> = {
    coaching: <Text testID="coaching">教學</Text>,
    sampleFilterPreview: async () => ({dispose: disposeFilterPreview}) as unknown as SkImage,
    lamp: {enabled: true, level: 1}, lampAdjustable: true, onLamp: jest.fn(), onFaceFill: jest.fn(), faceFill: {enabled: true, level: 2}, onToggleLighting: jest.fn(),
    foodComposition: null, onFoodComposition: noop, cameraReady: true, cameraError: '', activeScenarioId: null,
    filterIndex: 0, filterStrength: 1, onSelectFilter: noop, onFilterStrength: jest.fn(),
    canUseFlash: true, flashEnabled: false, guideVisible: true, isCapturing: false, isDetecting: false,
    overlayOpacity: .4, silhouetteLocked: true, silhouetteVisible: true, followZoom: false,
    zoomLevel: 1, zoomOptions: [1, 2], zoomDisplayFactor: 1, onZoom: noop,
    template: getCompositionTemplate('centered'), smartCompositionActive: false,
    onCapture: jest.fn(), onVideoMode: jest.fn(), onLongPressShutter: jest.fn(), onOpenLibrary: jest.fn(), onDetectComposition: noop, onClearComposition: jest.fn(), onSelectTemplate: jest.fn(),
    onSelectPose: jest.fn(), onApplyScenario: noop, onApplyGuidedScene: jest.fn(), onCycleOpacity: noop, onFlip: noop, onNextTemplate: noop,
    onMirrorComposition: jest.fn(), onMirrorPose: jest.fn(), onResetSilhouette: noop, onRotateSilhouette: noop, onToggleFlash: noop, onToggleGuide: noop,
    onToggleSilhouette: noop, onToggleSilhouetteLock: jest.fn(), onToggleFollowZoom: noop,
  };
  let renderer: ReactTestRenderer | undefined;
  const button = (label: string) => renderer!.root.findAllByType(Pressable).find(node => node.props.accessibilityLabel === label)!;
  const slider = () => renderer!.root.findAllByType(View).find(node => node.props.accessibilityLabel === '濾鏡強度');
  try {
    await act(async () => {renderer = create(<CameraControls {...props} />);});
    const coachingLayer = () => renderer!.root.findAllByType(View).find(node =>
      node.props.pointerEvents === 'box-none' && node.props.children === props.coaching,
    )!;
    expect(StyleSheet.flatten(coachingLayer().props.style).display).toBeUndefined();
    expect(button('展開工具面板').props.accessibilityState.expanded).toBe(false);
    expect(button('智慧構圖')).toBeDefined();
    expect(button('濾鏡').findByType(CameraControlLabel).props.visible).toBe(true);
    expect(button('1 倍')).toBeDefined();
    await act(async () => {button('相簿').props.onPress();});
    expect(props.onOpenLibrary).toHaveBeenCalledTimes(1);
    await act(async () => {button('展開工具面板').props.onPress();});
    for (const label of ['情境', '構圖', '姿勢', '拍攝']) {
      expect(StyleSheet.flatten(button(label).props.style({pressed: false}))).toMatchObject({flex: 1, minWidth: 0});
    }
    await act(async () => {button('光線').props.onPress();});
    expect(StyleSheet.flatten(coachingLayer().props.style).display).toBe('none');
    await act(async () => {button('高').props.onPress();});
    expect(props.onLamp).toHaveBeenCalledWith(3);
    await act(async () => {renderer!.update(<CameraControls {...props} lampTwoLevels />);});
    expect(button('中')).toBeUndefined();
    await act(async () => {button('高').props.onPress();});
    expect(props.onLamp).toHaveBeenLastCalledWith(2);
    await act(async () => {renderer!.update(<CameraControls {...props} lampAdjustable={false} />);});
    expect(button('低')).toBeUndefined();
    expect(button('高')).toBeUndefined();
    await act(async () => {button('自動補燈').props.onPress();});
    expect(props.onLamp).toHaveBeenCalledWith(0);
    expect(button('標準').props.accessibilityState.selected).toBe(true);
    await act(async () => {button('加強').props.onPress();});
    expect(props.onFaceFill).toHaveBeenCalledWith(3);
    await act(async () => {button('臉部自動曝光').props.onPress();});
    expect(props.onFaceFill).toHaveBeenCalledWith(0);
    expect(button('構圖線')).toBeUndefined();
    await act(async () => {button('構圖').props.onPress();});
    expect(button('構圖線')).toBeDefined();
    expect(button('臉部自動曝光')).toBeUndefined();
    expect(button('左右反轉構圖').props.accessibilityValue.text).toBe('原方向');
    await act(async () => {button('左右反轉構圖').props.onPress();});
    await act(async () => {renderer!.update(<CameraControls {...props} compositionMirrored />);});
    expect(button('左右反轉構圖').props.accessibilityValue.text).toBe('已反轉');
    expect(props.onMirrorComposition).toHaveBeenCalledTimes(1);
    // The outline affordance is always available in the camera header.
    expect(button('調整輪廓').findByType(Text).props.children).toBe('調整輪廓');
    await act(async () => {button('調整輪廓').props.onPress();});
    expect(props.onToggleSilhouetteLock).toHaveBeenCalledTimes(1);
    await act(async () => {renderer!.update(<CameraControls {...props} silhouetteLocked={false} />);});
    expect(button('完成調整')).toBeDefined();
    for (const label of ['完成調整', '左轉 15°', '右轉 15°', '左右反轉', '跟隨縮放', '重設輪廓']) {
      expect(button(label).findByType(Text).props.children).toBe(label);
      expect(StyleSheet.flatten(button(label).props.style({pressed: false}))).toMatchObject({minHeight: 44});
    }
    await act(async () => {button('左轉 15°').props.onPress();});
    expect(props.onRotateSilhouette).toHaveBeenCalledWith(-15);
    await act(async () => {button('左右反轉').props.onPress();});
    expect(props.onMirrorPose).toHaveBeenCalledTimes(1);
    expect(props.onMirrorComposition).toHaveBeenCalledTimes(1);
    await act(async () => {renderer!.update(<CameraControls {...props} />);});
    expect(button('左轉 15°')).toBeUndefined();
    await act(async () => {button('濾鏡').props.onPress();});
    expect(button('濾鏡').props.accessibilityState.selected).toBe(true);
    expect(button('濾鏡').findByType(CameraControlLabel).props.visible).toBe(true);
    expect(slider()).toBeUndefined();
    expect(button('重新取樣')).toBeUndefined();
    expect(button('原圖').props.accessibilityState.selected).toBe(true);
    await act(async () => {button('暖色').props.onPress();});
    expect(props.onSelectFilter).toHaveBeenCalledWith(2);
    await act(async () => {renderer!.update(<CameraControls {...props} filterIndex={2} />);});
    expect(slider()?.props.accessibilityValue).toMatchObject({min: 0, max: 100, now: 100});
    jest.useFakeTimers();
    try {
      await act(async () => {
        slider()!.props.onLayout({nativeEvent: {layout: {width: 100}}});
        slider()!.props.onResponderGrant({nativeEvent: {locationX: 0, pageX: 10}});
        slider()!.props.onResponderMove({nativeEvent: {pageX: 45}});
        slider()!.props.onResponderMove({nativeEvent: {pageX: 60}});
      });
      expect(props.onFilterStrength).not.toHaveBeenCalled();
      await act(async () => jest.advanceTimersByTimeAsync(16));
      expect(props.onFilterStrength).toHaveBeenCalledTimes(1);
      expect(props.onFilterStrength).toHaveBeenLastCalledWith(.5);

      await act(async () => {
        slider()!.props.onResponderMove({nativeEvent: {pageX: 85}});
        slider()!.props.onResponderMove({nativeEvent: {pageX: 100}});
        slider()!.props.onResponderRelease();
        await jest.advanceTimersByTimeAsync(32);
      });
      expect(props.onFilterStrength).toHaveBeenCalledTimes(2);
      expect(props.onFilterStrength).toHaveBeenLastCalledWith(.9);

      await act(async () => {renderer!.update(<CameraControls {...props} remoteControl filterIndex={2} />);});
      await act(async () => {
        slider()!.props.onLayout({nativeEvent: {layout: {width: 100}}});
        slider()!.props.onResponderGrant({nativeEvent: {locationX: 0, pageX: 10}});
        slider()!.props.onResponderMove({nativeEvent: {pageX: 40}});
        await jest.advanceTimersByTimeAsync(32);
      });
      expect(slider()!.props.accessibilityValue.now).toBe(30);
      expect(props.onFilterStrength).toHaveBeenCalledTimes(2);
      await act(async () => {
        slider()!.props.onResponderMove({nativeEvent: {pageX: 75}});
        slider()!.props.onResponderRelease();
      });
      expect(props.onFilterStrength).toHaveBeenCalledTimes(3);
      expect(props.onFilterStrength).toHaveBeenLastCalledWith(.65);
    } finally {
      jest.useRealTimers();
    }
    await act(async () => {renderer!.update(<CameraControls {...props} />);});
    const carousel = renderer!.root.findAllByType(FlatList).find(node => node.props.snapToInterval)!;
    await act(async () => {carousel.props.onLayout({nativeEvent: {layout: {width: 360}}});});
    expect(StyleSheet.flatten(carousel.props.contentContainerStyle).paddingHorizontal).toBeLessThan(12);
    const snap = {nativeEvent: {contentOffset: {x: carousel.props.snapToInterval * 4}}};
    await act(async () => {carousel.props.onMomentumScrollEnd(snap);});
    expect(props.onSelectFilter).toHaveBeenLastCalledWith(2);
    await act(async () => {
      carousel.props.onScrollBeginDrag();
      const countBeforeScroll = jest.mocked(props.onSelectFilter).mock.calls.length;
      carousel.props.onScroll({nativeEvent: {contentOffset: {x: carousel.props.snapToInterval * 3}}});
      carousel.props.onScroll(snap);
      expect(props.onSelectFilter).toHaveBeenCalledTimes(countBeforeScroll);
      carousel.props.onScrollEndDrag(snap);
      carousel.props.onMomentumScrollEnd(snap);
    });
    expect(props.onSelectFilter).toHaveBeenLastCalledWith(4);
    await act(async () => {
      carousel.props.onScrollBeginDrag();
      carousel.props.onScrollEndDrag({nativeEvent: {contentOffset: {x: carousel.props.snapToInterval * 3}}});
      await new Promise<void>(resolve => setTimeout(() => resolve(), 150));
    });
    expect(props.onSelectFilter).toHaveBeenLastCalledWith(3);
    const beforeResize = jest.mocked(props.onSelectFilter).mock.calls.length;
    await act(async () => {
      carousel.props.onScrollBeginDrag();
      carousel.props.onScrollEndDrag(snap);
      carousel.props.onLayout({nativeEvent: {layout: {width: 520}}});
      carousel.props.onMomentumScrollEnd(snap);
      await new Promise<void>(resolve => setTimeout(() => resolve(), 150));
    });
    expect(props.onSelectFilter).toHaveBeenCalledTimes(beforeResize);
    expect(disposeFilterPreview).not.toHaveBeenCalled();
    await act(async () => {button('收合面板').props.onPress();});
    expect(slider()).toBeUndefined();
    expect(disposeFilterPreview).toHaveBeenCalledTimes(1);
    await act(async () => {button('構圖').props.onPress();});
    expect(button('大景小人')).toBeDefined();
    await act(async () => {button('美食構圖分類').props.onPress();});
    expect(button('大景小人')).toBeUndefined();
    expect(button('填滿畫面')).toBeDefined();
    expect(props.onSelectTemplate).not.toHaveBeenCalled();
    await act(async () => {button('黃金分割').props.onPress();});
    expect(props.onSelectTemplate).toHaveBeenLastCalledWith(compositionTemplates.findIndex(t => t.id === 'golden-ratio'));
    await act(async () => {button('全部構圖構圖分類').props.onPress();});
    expect(button('大景小人')).toBeDefined();
    await act(async () => {button('姿勢').props.onPress();});
    expect(button('全部場景')).toBeUndefined();
    expect(renderer!.root.findByType(FlatList).props.data.length).toBeGreaterThan(0);
    await act(async () => {button('男輪廓').props.onPress();});
    expect(button('男輪廓')).toBeUndefined();
    expect(button('全部姿態').props.accessibilityState.selected).toBe(true);
    expect(renderer!.root.findByType(FlatList).props.data.length).toBeGreaterThan(0);
    await act(async () => {button('男 · 坐姿輪廓').props.onPress();});
    expect(button('全部姿態')).toBeUndefined();
    expect(button('咖啡廳')).toBeDefined();
    expect(button('輪廓設定').props.accessibilityState.expanded).toBe(true);
    const catalogBeforeCollapse = renderer!.root.findByType(FlatList).instance;
    await act(async () => {button('輪廓設定').props.onPress();});
    expect(button('透明度')).toBeUndefined();
    expect(button('輪廓設定').props.accessibilityState.expanded).toBe(false);
    expect(button('咖啡廳')).toBeDefined();
    await act(async () => {button('輪廓設定').props.onPress();});
    expect(button('透明度')).toBeDefined();
    expect(renderer!.root.findByType(FlatList).instance).toBe(catalogBeforeCollapse);
    expect(props.onSelectPose).not.toHaveBeenCalled();
    expect(renderer!.root.findByType(FlatList).props.data.length).toBeGreaterThan(0);
    await act(async () => {button('咖啡廳').props.onPress();});
    expect(button('咖啡廳')).toBeUndefined();
    expect(renderer!.root.findByType(FlatList).props.data.length).toBeGreaterThan(0);
    await act(async () => {button('返回上一層').props.onPress();});
    expect(button('全部場景').props.accessibilityState.selected).toBe(true);
    await act(async () => {button('返回上一層').props.onPress();});
    expect(button('全部姿態').props.accessibilityState.selected).toBe(true);
    await act(async () => {button('返回上一層').props.onPress();});
    expect(button('全部輪廓').props.accessibilityState.selected).toBe(true);
    expect(button('返回姿勢分類')).toBeUndefined();
    await act(async () => {button('男輪廓').props.onPress();});
    await act(async () => {button('男 · 坐姿輪廓').props.onPress();});
    await act(async () => {button('咖啡廳').props.onPress();});
    await act(async () => {button('返回姿勢分類').props.onPress();});
    expect(button('全部輪廓').props.accessibilityState.selected).toBe(true);
    expect(button('返回上一層')).toBeUndefined();
    await act(async () => {button('多人輪廓').props.onPress();});
    await act(async () => {button('多人 · 三人輪廓').props.onPress();});
    expect(button('三人貼近自拍')).toBeDefined();
    expect(button('自拍對鏡')).toBeDefined();
    await act(async () => {button('返回上一層').props.onPress();});
    for (const [label, count] of [
      ['多人 · 三人坐姿輪廓', 20], ['多人 · 三人站姿輪廓', 21],
      ['多人 · 四人坐姿輪廓', 20], ['多人 · 四人站姿輪廓', 21],
      ['多人 · 情侶半身輪廓', 24], ['多人 · 情侶坐姿輪廓', 20], ['多人 · 情侶站姿輪廓', 42],
      ['多人 · 女女合照輪廓', 42], ['多人 · 女女坐姿輪廓', 20], ['多人 · 女女站姿輪廓', 20],
      ['多人 · 男男合照輪廓', 46], ['多人 · 男男坐姿輪廓', 20], ['多人 · 男男站姿輪廓', 23],
    ] as const) {
      await act(async () => {button(label).props.onPress();});
      expect(renderer!.root.findByType(FlatList).props.data).toHaveLength(count);
      await act(async () => {button('返回上一層').props.onPress();});
    }
    await act(async () => {button('多人 · 四人輪廓').props.onPress();});
    expect(renderer!.root.findByType(FlatList).props.data).toHaveLength(47);
    await act(async () => {button('自拍對鏡').props.onPress();});
    expect(renderer!.root.findByType(FlatList).props.data.map((item: {id: string}) => item.id)).toEqual(['ref-quartet-selfie']);
    await act(async () => {button('四人貼近自拍').props.onPress();});
    expect(props.onSelectPose).toHaveBeenCalledWith('ref-quartet-selfie');
    jest.mocked(props.onSelectPose).mockClear();
    jest.mocked(AsyncStorage.setItem).mockClear();
    await act(async () => {button('返回上一層').props.onPress();});
    await act(async () => {button('返回上一層').props.onPress();});
    await act(async () => {button('返回上一層').props.onPress();});
    for (const name of ['餐桌吃飯', '背影', '配件']) expect(button(`${name}輪廓`)).toBeUndefined();
    for (const category of ['男', '女']) {
      await act(async () => {button(`${category}輪廓`).props.onPress();});
      for (const group of ['餐桌吃飯', '背影']) {
        await act(async () => {button(`${category} · ${group}輪廓`).props.onPress();});
        expect(button('全部場景')).toBeDefined();
        expect(renderer!.root.findByType(FlatList).props.data).toHaveLength(category === '女' && group === '背影' ? 21 : 20);
        await act(async () => {button('返回上一層').props.onPress();});
      }
      await act(async () => {button(`${category} · 配件輪廓`).props.onPress();});
      expect(renderer!.root.findByType(FlatList).props.data).toHaveLength(category === '男' ? 52 : 96);
      for (const group of ['耳環', '帽子', '包包', '眼鏡', '項鍊', '手錶', '圍巾']) {
        await act(async () => {button(`${category} · 配件 · ${group}輪廓`).props.onPress();});
        expect(button('全部場景')).toBeDefined();
        expect(renderer!.root.findByType(FlatList).props.data.length).toBeGreaterThan(0);
        await act(async () => {button('返回上一層').props.onPress();});
      }
      await act(async () => {button('返回上一層').props.onPress();});
      expect(button(`${category} · 配件輪廓`)).toBeDefined();
      await act(async () => {button('返回上一層').props.onPress();});
    }
    await act(async () => {button('美食輪廓').props.onPress();});
    expect(button('全部場景')).toBeUndefined();
    expect(props.onSelectPose).not.toHaveBeenCalled();
    await act(async () => {button('返回上一層').props.onPress();});
    await act(async () => {button('男輪廓').props.onPress();});
    const pose = renderer!.root.findByType(FlatList).props.data[0];
    await act(async () => {button(pose.name).props.onLongPress();});
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@bfcam/favorite-poses/v1', JSON.stringify([pose.id]));
    await act(async () => {button('返回上一層').props.onPress();});
    expect(button('收藏輪廓').props.accessibilityValue.text).toBe('1');
    await act(async () => {button('收藏輪廓').props.onPress();});
    expect(renderer!.root.findByType(FlatList).props.data.map((item: {id: string}) => item.id)).toEqual([pose.id]);
    await act(async () => {button('取消收藏').props.onPress();});
    expect(renderer!.root.findByType(FlatList).props.data).toEqual([]);
    await act(async () => {button('復原取消收藏').props.onPress();});
    expect(button('復原取消收藏')).toBeUndefined();
    expect(button(pose.name)).toBeDefined();
    expect(props.onSelectPose).not.toHaveBeenCalled();
    await act(async () => {button(pose.name).props.onPress();});
    expect(props.onSelectPose).toHaveBeenCalledWith(pose.id);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@bfcam/recent-poses/v1', JSON.stringify([pose.id, 'ref-quartet-selfie']));
    jest.mocked(props.onSelectPose).mockClear();
    await act(async () => {button('返回上一層').props.onPress();});
    await act(async () => {button('最近輪廓').props.onPress();});
    expect(renderer!.root.findByType(FlatList).props.data.map((item: {id: string}) => item.id)).toEqual([pose.id, 'ref-quartet-selfie']);
    await act(async () => {button(pose.name).props.onLongPress();});
    await act(async () => {button('返回上一層').props.onPress();});
    await act(async () => {button('收藏輪廓').props.onPress();});
    expect(renderer!.root.findByType(FlatList).props.data).toEqual([]);
    expect(button('透明度').props.accessibilityValue.text).toBe('40%');
    expect(button('姿勢輪廓')).toBeDefined();
    expect(button('流光動畫').props.accessibilityState).toMatchObject({disabled: true, checked: false});
    await act(async () => {button('選擇姿勢').props.onPress();});
    expect(button('全部輪廓').props.accessibilityState.selected).toBe(true);
    expect(button('最近輪廓').props.accessibilityValue.text).toBe('2');
    expect(props.onSelectPose).not.toHaveBeenCalled();
    await act(async () => {button('拍攝').props.onPress();});
    expect(button('透明度')).toBeUndefined();
    await act(async () => {expect(back!()).toBe(true);});
    expect(button('拍攝').props.accessibilityState.selected).toBe(false);
    expect(remove).toHaveBeenCalled();
    // Collapsing closes an open selector, keeps capture available and preserves the active settings.
    await act(async () => {button('濾鏡').props.onPress();});
    await act(async () => {button('收合工具面板').props.onPress();});
    expect(button('展開工具面板').props.accessibilityState.expanded).toBe(false);
    expect(button('展開工具面板').findByType(ChevronUp)).toBeDefined();
    expect(StyleSheet.flatten(button('展開工具面板').props.style)).toMatchObject({width: 78, minHeight: 44});
    expect(button('濾鏡').props.accessibilityState.selected).toBe(false);
    expect(button('濾鏡').findByType(CameraControlLabel).props.visible).toBe(true);
    expect(slider()).toBeUndefined();
    expect(button('關閉選單')).toBeUndefined();
    expect(button('調整輪廓')).toBeDefined();
    await act(async () => {button('濾鏡').props.onPress();});
    expect(button('收合面板')).toBeDefined();
    expect(button('情境')).toBeUndefined();
    expect(button('展開工具面板').props.accessibilityState.expanded).toBe(false);
    await act(async () => {button('收合面板').props.onPress();});
    await act(async () => {button('拍照').props.onPress();});
    expect(props.onCapture).toHaveBeenCalledTimes(1);
    expect(button('錄影')).toBeUndefined();
    await act(async () => {button('拍照').props.onLongPress();});
    expect(props.onLongPressShutter).toHaveBeenCalledTimes(1);
    await act(async () => {button('展開工具面板').props.onPress();});
    expect(button('收合工具面板').props.accessibilityState.expanded).toBe(true);
    expect(button('收合工具面板').findByType(ChevronDown)).toBeDefined();
    expect(button('濾鏡').props.accessibilityState.selected).toBe(false);
    expect(button('調整輪廓')).toBeDefined();
    await act(async () => {button('情境').props.onPress();});
    expect(button('人物')).toBeDefined();
    await act(async () => {button('樓梯').props.onPress();});
    expect(button('人物')).toBeUndefined();
    expect(props.onApplyGuidedScene).not.toHaveBeenCalled();
    await act(async () => {button('返回情境').props.onPress();});
    expect(button('人物')).toBeDefined();
    expect(button('女生樓梯側坐托臉')).toBeUndefined();
    await act(async () => {button('樓梯').props.onPress();});
    await act(async () => {button('女生樓梯側坐托臉').props.onPress();});
    expect(props.onApplyGuidedScene).toHaveBeenCalledWith(expect.objectContaining({templateId: 'leading-lines'}), 'ref-photo-stairs-side');
    expect(props.onSelectTemplate).toHaveBeenCalledTimes(1);
    expect(props.onSelectPose).not.toHaveBeenCalled();
    await act(async () => {renderer!.update(<CameraControls {...props} smartCompositionActive />);});
    expect(button('調整輪廓')).toBeDefined();
    await act(async () => {renderer!.update(<CameraControls {...props} smartCompositionActive />);});
    await act(async () => {button('調整輪廓').props.onPress();});
    expect(props.onToggleSilhouetteLock).toHaveBeenCalledTimes(2);
    expect(props.onClearComposition).not.toHaveBeenCalled();
    await act(async () => {renderer!.update(<CameraControls {...props} smartCompositionActive silhouetteLocked={false} />);});
    expect(button('完成調整')).toBeDefined();
    const toggleAutoCapture = jest.fn();
    const smartProps = {...props, smartCompositionActive: true, onToggleAutoCapture: toggleAutoCapture};
    await act(async () => {renderer!.update(<CameraControls {...smartProps} silhouetteLocked={false} />);});
    expect(button('自動快門').props.accessibilityRole).toBe('switch');
    expect(button('自動快門').props.accessibilityState.checked).toBe(false);
    expect(button('自動快門').findByType(Text).props.children).toBe('自動快門');
    await act(async () => {button('完成調整').props.onPress();});
    expect(toggleAutoCapture).not.toHaveBeenCalled();
    await act(async () => {renderer!.update(<CameraControls {...smartProps} />);});
    await act(async () => {button('拍照').props.onPress();});
    expect(props.onCapture).toHaveBeenCalledTimes(2);
    await act(async () => {button('自動快門').props.onPress();});
    expect(toggleAutoCapture).toHaveBeenCalledTimes(1);

    const landscape = {shutterEdge: 'left' as const, panelFrame: {top: 8, bottom: 60, left: 90, right: 90},
      toolsVisible: false, onOpenTools: jest.fn(), onCloseTools: jest.fn()};
    await act(async () => {renderer!.update(<CameraControls {...props} landscape={landscape} />);});
    for (const label of ['智慧構圖', '濾鏡', '構圖', '輪廓', '情境', '拍攝', '拍照', '閃光關', '1 倍']) {
      expect(button(label)).toBeDefined();
    }
    expect(button('收合工具面板')).toBeUndefined();
    expect(slider()).toBeUndefined();
    await act(async () => {button('濾鏡').props.onPress();});
    expect(landscape.onOpenTools).toHaveBeenCalledTimes(1);
    await act(async () => {renderer!.update(<CameraControls {...props} filterIndex={2} landscape={{...landscape, toolsVisible: true}} />);});
    expect(button('濾鏡').props.accessibilityState.selected).toBe(true);
    expect(slider()).toBeDefined();
    await act(async () => {button('濾鏡').props.onPress();});
    expect(landscape.onCloseTools).toHaveBeenCalledTimes(1);
    expect(button('調整輪廓')).toBeDefined();
    await act(async () => {renderer!.update(<CameraControls {...smartProps} landscape={landscape} />);});
    expect(button('自動快門').props.accessibilityRole).toBe('switch');
    await act(async () => {button('調整輪廓').props.onPress();});
    await act(async () => {renderer!.update(<CameraControls {...smartProps} silhouetteLocked={false} landscape={landscape} />);});
    expect(button('濾鏡')).toBeUndefined();
    expect(button('重設輪廓')).toBeDefined();
    await act(async () => {button('完成調整').props.onPress();});
    await act(async () => {renderer!.update(<CameraControls {...props} silhouetteVisible={false} landscape={landscape} />);});
    expect(button('濾鏡')).toBeDefined();
    expect(button('調整輪廓')).toBeDefined();
    expect(button('拍照').props.onLongPress).toBeUndefined();
    await act(async () => {button('拍攝').props.onPress();});
    await act(async () => {renderer!.update(<CameraControls {...props} landscape={{...landscape, toolsVisible: true}} />);});
    for (const label of ['左轉 15°', '右轉 15°', '重設輪廓', '跟隨縮放']) {
      expect(button(label)).toBeUndefined();
    }
    const onBurst = jest.fn();
    const onStopBurst = jest.fn();
    const onPrepareVideo = jest.fn();
    await act(async () => renderer!.update(<CameraControls {...props} onPrepareVideo={onPrepareVideo} onBurst={onBurst} onStopBurst={onStopBurst} />));
    if (!button('自動連拍')) await act(async () => button('拍攝').props.onPress());
    await act(async () => button('錄影').props.onPress());
    expect(onPrepareVideo).toHaveBeenCalledTimes(1);
    expect(button('自動連拍').props.accessibilityValue.text).toBe('關');
    await act(async () => button('自動連拍').props.onPress());
    expect(button('連拍間隔').props.accessibilityValue.text).toBe('2 秒');
    await act(async () => button('拍照').props.onPress());
    expect(onBurst).toHaveBeenCalledWith(3, 2);
    await act(async () => renderer!.update(<CameraControls {...props} remoteControl onBurst={onBurst}
      onStopBurst={onStopBurst} isCapturing burstProgress={{done: 1, total: 3}} />));
    expect(button('停止連拍').props.disabled).toBe(false);
    await act(async () => button('停止連拍').props.onPress());
    expect(onStopBurst).toHaveBeenCalledTimes(1);
    await act(async () => renderer!.update(<CameraControls {...props} remoteControl onBurst={onBurst} />));
    await act(async () => button('拍照').props.onLongPress());
    expect(onBurst).toHaveBeenCalledTimes(2);
    await act(async () => renderer!.update(<CameraControls {...props} remoteControl onBurst={onBurst}
      onStopBurst={onStopBurst} burstProgress={{done: 0, total: 3}} />));
    // React Native can deliver the release to the replacement stop handler.
    await act(async () => button('停止連拍').props.onPress());
    expect(onStopBurst).toHaveBeenCalledTimes(1);
    await act(async () => {
      button('停止連拍').props.onPressIn();
      button('停止連拍').props.onPress();
    });
    expect(onStopBurst).toHaveBeenCalledTimes(2);
    const onRemoteFilm = jest.fn();
    if (button('收合面板')) await act(async () => button('收合面板').props.onPress());
    await act(async () => renderer!.update(<CameraControls {...props} remoteControl
      suggestedFilms={['東京 400', '不支援', '巴黎 400']} onRemoteFilm={onRemoteFilm} />));
    const row = renderer!.root.findByType(FilmRecommendation);
    expect(row.props.films).toEqual([{name: '東京 400', strength: .7}, {name: '巴黎 400', strength: .7}]);
    const buttons = row.findAllByType(Pressable);
    await act(async () => buttons[0].props.onPress());
    expect(onRemoteFilm).not.toHaveBeenCalled();
    await act(async () => buttons[1].props.onPress());
    expect(onRemoteFilm).toHaveBeenCalledWith(filters.findIndex(filter => filter.name === '巴黎 400'));
    await act(async () => renderer!.update(<CameraControls {...props} remoteControl sceneFilmSuggestions
      suggestedFilms={['奶油 160', '東京 400']} onRemoteFilm={onRemoteFilm} />));
    const scene = renderer!.root.findByType(FilmRecommendation);
    expect(scene.props.poseBased).toBe(false);
    expect(onRemoteFilm).toHaveBeenCalledTimes(1);
    await act(async () => scene.findAllByType(Pressable)[1].props.onPress());
    expect(onRemoteFilm).toHaveBeenLastCalledWith(filters.findIndex(filter => filter.name === '奶油 160'));
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
    motion.mockRestore(); animation.mockRestore(); subscription.mockRestore();
    platform.restore();
  }
});

test('remote zoom keeps one half-scale action, preferring the dedicated lens when available', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  const onZoom = jest.fn();
  const onToggleUltraWide = jest.fn();
  const props = {
    remoteControl: true, zoomLevel: 1, zoomOptions: [.5, .51, .6, 1, 2],
    zoomDisplayFactor: 1, cameraReady: true, isCapturing: false, onZoom,
  };
  let tree: ReactTestRenderer | undefined;
  const buttons = () => tree!.root.findAllByType(Pressable);
  const labels = () => buttons().map(button => button.props.accessibilityLabel);
  try {
    await act(async () => {tree = create(<ZoomStrip {...props} onToggleUltraWide={onToggleUltraWide} />);});
    expect(labels()).toEqual(['超廣角', '0.6 倍', '1 倍', '2 倍']);
    buttons()[0].props.onPress();
    expect(onToggleUltraWide).toHaveBeenCalledTimes(1);
    expect(onZoom).not.toHaveBeenCalled();
    await act(async () => tree!.update(<ZoomStrip {...props} zoomLevel={.5} onToggleUltraWide={onToggleUltraWide} />));
    expect(buttons().filter(b => b.props.accessibilityState.selected)).toEqual([buttons()[0]]);
    buttons()[2].props.onPress();
    expect(onZoom).toHaveBeenCalledWith(1);
    await act(async () => tree!.update(<ZoomStrip {...props} />));
    expect(labels()).toEqual(['0.5 倍', '0.6 倍', '1 倍', '2 倍']);
    buttons()[0].props.onPress();
    expect(onZoom).toHaveBeenCalledWith(.5);
  } finally {
    await act(async () => tree?.unmount());
  }
});

test('brings the selected pose back into view without changing the active pose', async () => {
  const poses = browsePoses('多人', '情侶坐姿', null);
  const onSelect = jest.fn();
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(<PoseCatalogList category="多人" poses={poses} selected={poses[16].id}
    favorites={[]} compact={false} onSelect={onSelect} />);});
  try {
    const list = tree.root.findByType(FlatList);
    await act(async () => list.props.onLayout({nativeEvent: {layout: {width: 320}}}));
    const jump = jest.spyOn(list.instance, 'scrollToIndex').mockImplementation(() => undefined);
    expect(list.props.getItemLayout(null, 16)).toMatchObject({offset: 14 + 16 * 134, length: 124});
    const button = tree.root.findAllByType(Pressable).find(node => node.props.accessibilityLabel === '回到所選姿勢');
    button!.props.onPress();
    expect(jump).toHaveBeenCalledWith({index: 16, viewPosition: .5, animated: false});
    expect(onSelect).not.toHaveBeenCalled();
  } finally {
    await act(async () => tree.unmount());
  }
});

test('keeps recent poses still while browsing, then shows the updated order on reopening', async () => {
  const poses = browsePoses('多人', '情侶坐姿', null).slice(0, 4);
  const next = [poses[2], poses[0], poses[1], poses[3]];
  let tree!: ReactTestRenderer;
  const render = (data: typeof poses, key: string) => <PoseCatalogList key={key}
    category="最近" poses={data} selected={data[0].id} favorites={[]} compact onSelect={jest.fn()} />;
  await act(async () => {tree = create(render(poses, 'first'));});
  try {
    const item = tree.root.findAllByType(Pressable).find(node => node.props.accessibilityLabel === poses[2].name);
    await act(async () => {item!.props.onPress();});
    await act(async () => tree.update(render(next, 'first')));
    expect(tree.root.findByType(FlatList).props.data).toBe(poses);
    await act(async () => tree.update(render(next, 'second')));
    expect(tree.root.findByType(FlatList).props.data).toBe(next);
  } finally {
    await act(async () => tree.unmount());
  }
});

test('editor reveals offscreen filters without moving visible ones or applying a filter', async () => {
  const onSelect = jest.fn();
  const render = (selectedIndex: number) => <FilterStrip category="全部" selectedIndex={selectedIndex}
    strength={1} onSelect={onSelect} />;
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(render(8));});
  try {
    const list = tree.root.findByType(FlatList);
    const scroll = jest.spyOn(list.instance, 'scrollToOffset').mockImplementation(() => undefined);
    await act(async () => list.props.onLayout({nativeEvent: {layout: {width: 320}}}));
    expect(scroll).toHaveBeenCalledWith({offset: 630, animated: false});
    await act(async () => tree.update(render(9)));
    expect(scroll).toHaveBeenCalledTimes(1);
    await act(async () => tree.update(render(0)));
    expect(scroll).toHaveBeenLastCalledWith({offset: 0, animated: false});
    expect(onSelect).not.toHaveBeenCalled();
  } finally {
    await act(async () => tree.unmount());
  }
});

test('shows the jump action for three clipped cards and hides it when they fit', async () => {
  const poses = browsePoses('多人', '情侶坐姿', null).slice(0, 3);
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(<PoseCatalogList category="多人" poses={poses} selected={poses[2].id}
    favorites={[]} compact onSelect={jest.fn()} />);});
  try {
    const resize = (width: number) => act(async () =>
      tree.root.findByType(FlatList).props.onLayout({nativeEvent: {layout: {width}}}));
    const jump = () => tree.root.findAllByType(Pressable).filter(node => node.props.accessibilityLabel === '回到所選姿勢');
    await resize(320);
    expect(jump()).toHaveLength(1);
    await resize(636);
    expect(jump()).toHaveLength(0);
    await resize(635);
    expect(jump()).toHaveLength(1);
  } finally {
    await act(async () => tree.unmount());
  }
});

test('favorite changes reuse artwork and selection only redraws the two affected thumbnails', async () => {
  const poses = browsePoses('多人', '情侶坐姿', null).slice(0, 3);
  const draw = jest.mocked(PoseDrawing);
  const render = (index: number, favorite: boolean) => <PoseCatalogList category="多人" poses={poses}
    selected={poses[index].id} favorites={favorite ? [poses[0].id] : []} compact onSelect={jest.fn()} />;
  let tree!: ReactTestRenderer;
  draw.mockClear();
  await act(async () => {tree = create(render(0, false));});
  try {
    expect(draw).toHaveBeenCalledTimes(3);
    draw.mockClear();
    await act(async () => tree.update(render(0, true)));
    expect(draw).not.toHaveBeenCalled();
    expect(tree.root.findAllByType(Pressable).some(node => node.props.accessibilityHint === '長按取消收藏')).toBe(true);
    await act(async () => tree.update(render(1, true)));
    expect(draw).toHaveBeenCalledTimes(2);
  } finally {
    await act(async () => tree.unmount());
  }
});

test('flow motion toggles independently of opacity and remembers the last rapid tap', async () => {
  const motion = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
  const cycle = jest.fn();
  const visibility = jest.fn();
  let tree!: ReactTestRenderer;
  const mount = () => act(async () => {
    tree = create(<OutlineOptions silhouetteVisible overlayOpacity={.7}
      onCycleOpacity={cycle} onToggleSilhouette={visibility} />);
  });
  const flow = () => tree.root.findAllByType(Pressable).find(node => node.props.accessibilityLabel === '流光動畫')!;
  try {
    await mount();
    expect(flow().props.accessibilityState.checked).toBe(true);
    await act(async () => {await Promise.all([flow().props.onPress(), flow().props.onPress(), flow().props.onPress()]);});
    expect(AsyncStorage.setItem).toHaveBeenLastCalledWith('@bfcam/outline-motion/v1', 'off');
    expect(cycle).not.toHaveBeenCalled();
    expect(visibility).not.toHaveBeenCalled();
    await act(async () => tree.unmount());
    await mount();
    expect(flow().props.accessibilityState.checked).toBe(false);
    await act(async () => {await flow().props.onPress();});
    expect(flow().props.accessibilityState.checked).toBe(true);
  } finally {
    await act(async () => tree?.unmount());
    motion.mockRestore();
  }
});

test('positions once, respects manual browsing and steps through the active category without wrapping', async () => {
  const poses = browsePoses('多人', '情侶坐姿', null);
  const onSelect = jest.fn();
  const render = (index: number) => <PoseCatalogList category="多人" poses={poses}
    selected={poses[index].id} favorites={[]} compact={false} onSelect={onSelect} />;
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(render(16));});
  try {
    const list = tree.root.findByType(FlatList);
    const jump = jest.spyOn(list.instance, 'scrollToIndex').mockImplementation(() => undefined);
    const button = (label: string) => tree.root.findAllByType(Pressable).find(node => node.props.accessibilityLabel === label)!;
    await act(async () => list.props.onLayout({nativeEvent: {layout: {width: 320}}}));
    list.props.onContentSizeChange();
    expect(jump).toHaveBeenCalledWith({index: 16, viewPosition: .5, animated: false});
    list.props.onScrollBeginDrag();
    list.props.onContentSizeChange();
    expect(jump).toHaveBeenCalledTimes(1);
    expect(onSelect).not.toHaveBeenCalled();
    await act(async () => button('下一個姿勢').props.onPress());
    expect(onSelect).toHaveBeenLastCalledWith(poses[17].id);
    expect(jump).toHaveBeenLastCalledWith({index: 17, viewPosition: .5, animated: false});
    await act(async () => tree.update(render(17)));
    await act(async () => button('上一個姿勢').props.onPress());
    expect(onSelect).toHaveBeenLastCalledWith(poses[16].id);
    await act(async () => tree.update(render(0)));
    expect(button('上一個姿勢').props.disabled).toBe(true);
    await act(async () => tree.update(render(poses.length - 1)));
    expect(button('下一個姿勢').props.disabled).toBe(true);
    jump.mockClear();
    await act(async () => tree.update(<PoseCatalogList category="多人" poses={poses}
      selected={poses[16].id} favorites={[]} compact onSelect={onSelect} />));
    list.props.onContentSizeChange();
    list.props.onContentSizeChange();
    expect(jump).toHaveBeenCalledTimes(1);
    expect(jump).toHaveBeenLastCalledWith({index: 16, viewPosition: .5, animated: false});
    expect(list.props.getItemLayout(null, 16)).toMatchObject({offset: 14 + 16 * 206, length: 196});
  } finally {
    await act(async () => tree.unmount());
  }
});

test('back restores the correct pose menu without moving it during renders or sharing offsets', async () => {
  const motion = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const render = (step: 'group' | 'scene', label: string) => <PoseCatalogNavigation step={step}
    summary="" options={[{label, onPress: jest.fn()}]} onBack={jest.fn()} onReset={jest.fn()} />;
  let tree!: ReactTestRenderer;
  try {
    await act(async () => {tree = create(render('group', '多人'));});
    const strip = () => tree.root.findByType(ScrollView);
    const scroll = (x: number) => strip().props.onScroll({nativeEvent: {
      contentOffset: {x}, contentSize: {width: 655}, layoutMeasurement: {width: 320},
    }});
    scroll(438);
    await act(async () => tree.update(render('group', '多人')));
    expect(strip().props.contentOffset.x).toBe(0);
    await act(async () => tree.update(render('scene', '全部場景')));
    expect(strip().props.contentOffset.x).toBe(0);
    scroll(95);
    await act(async () => tree.update(render('group', '多人')));
    expect(strip().props.contentOffset.x).toBe(335);
    await act(async () => tree.update(render('group', '男')));
    expect(strip().props.contentOffset.x).toBe(0);
  } finally {
    await act(async () => tree?.unmount());
    motion.mockRestore();
  }
});

test('zoom keeps visible presets still, reveals clipped ones and merges identical labels', async () => {
  const onZoom = jest.fn();
  const render = (zoomLevel: number) => <ZoomStrip zoomLevel={zoomLevel} zoomDisplayFactor={1}
    cameraReady isCapturing={false} onZoom={onZoom} zoomOptions={[1, 1.03, 2, 3, 5, 10]} />;
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(render(2));});
  try {
    const strip = tree.root.findByType(ScrollView);
    const buttons = tree.root.findAllByType(Pressable);
    expect(buttons.map(node => node.props.accessibilityLabel)).toEqual(['1 倍', '2 倍', '3 倍', '5 倍', '10 倍']);
    const scroll = jest.spyOn(strip.instance, 'scrollTo').mockClear().mockImplementation(() => undefined);
    strip.props.onLayout({nativeEvent: {layout: {width: 150}}});
    strip.props.onContentSizeChange(232);
    buttons.forEach((node, index) => node.props.onLayout({nativeEvent: {layout: {x: 2 + index * 46, width: 44}}}));
    await act(async () => tree.update(render(3)));
    expect(scroll).not.toHaveBeenCalled();
    await act(async () => tree.update(render(10)));
    expect(scroll).toHaveBeenLastCalledWith({x: 82, animated: false});
    strip.props.onScroll({nativeEvent: {contentOffset: {x: 75}}});
    await act(async () => tree.update(render(2)));
    expect(scroll).toHaveBeenLastCalledWith({x: 46, animated: false});
    expect(onZoom).not.toHaveBeenCalled();
  } finally {
    await act(async () => tree.unmount());
  }
});

test('video audio is opt-in before capture and locked while recording or requesting permission', async () => {
  const props = {
    state: 'idle' as const, ready: true, audio: false, resolution: '1080p' as const,
    guides: true, error: '', cameraError: false, bottom: 0,
    onToggleAudio: jest.fn(), onChooseResolution: jest.fn(), onLayout: jest.fn(), onCapture: jest.fn(),
    onPhoto: jest.fn(), onToggleGuides: jest.fn(), onRetryCamera: jest.fn(), onFlip: jest.fn(),
  };
  let renderer!: ReactTestRenderer;
  await act(async () => {renderer = create(<VideoControls {...props} />);});
  const control = (label: string) => renderer.root.findAllByType(Pressable).find(item => item.props.accessibilityLabel === label)!.props;
  try {
    expect(control('麥克風').accessibilityState.checked).toBe(false);
    await act(async () => control('麥克風').onPress());
    expect(props.onToggleAudio).toHaveBeenCalledTimes(1);
    await act(async () => renderer.update(<VideoControls {...props} changingMicrophone />));
    expect(control('開始錄影').disabled).toBe(true);
    expect(control('錄影解析度 1080p').disabled).toBe(true);
    await act(async () => renderer.update(<VideoControls {...props} audio state="recording" />));
    expect(control('麥克風').disabled).toBe(true);
    expect(control('麥克風').accessibilityState.checked).toBe(true);
    expect(control('停止錄影').disabled).toBe(false);
  } finally {
    await act(async () => renderer.unmount());
  }
});
