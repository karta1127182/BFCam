import React from 'react';
import {ScrollView, View as NativeView} from 'react-native';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Pressable, View} from '../src/i18n/components';
import {EditorHeader} from '../src/components/Filters/EditorHeader';
import {CompareRow} from '../src/components/Filters/CompareRow';
import {ZoomStrip} from '../src/components/CameraControls/ZoomStrip';

jest.mock('lucide-react-native', () => ({RotateCcw: () => null, Share2: () => null, Download: () => null, ChevronLeft: () => null}));

let tree: ReactTestRenderer;
afterEach(async () => {await act(async () => tree?.unmount());});

it('keeps share and save separate and blocks both during export', async () => {
  const onSave = jest.fn();
  const onShare = jest.fn();
  const props = {saveLabel: '另存副本', backLabel: '返回相機', saving: false, sharing: false,
    disabled: false, onBack: jest.fn(), onSave, onShare};
  await act(async () => {tree = create(<EditorHeader {...props} />);});
  const buttons = () => tree.root.findAllByType(Pressable);
  expect(buttons().map(item => item.props.accessibilityLabel)).toEqual(['返回相機', '分享', '另存副本']);
  buttons()[2].props.onPress();
  expect(onSave).toHaveBeenCalledTimes(1);
  expect(onShare).not.toHaveBeenCalled();
  await act(async () => tree.update(<EditorHeader {...props} saving />));
  expect(buttons().every(item => item.props.disabled)).toBe(true);
});

it('preserves native zoom values while showing the current display factor', async () => {
  const onZoom = jest.fn();
  await act(async () => {tree = create(<ZoomStrip zoomOptions={[2, 4]} zoomDisplayFactor={0.5}
    zoomLevel={2.2} cameraReady isCapturing={false} onZoom={onZoom} />);});
  const [first, second] = tree.root.findAllByType(Pressable);
  expect(first.props.accessibilityValue.text).toBe('1.1 倍');
  expect(second.props.accessibilityLabel).toBe('2 倍');
  second.props.onPress();
  expect(onZoom).toHaveBeenCalledWith(4);
});

it('keeps the divider inside the preview for dragging and screen readers', async () => {
  const onPosition = jest.fn();
  const onToggle = jest.fn();
  await act(async () => {tree = create(<CompareRow enabled position={.95} strength={1} name="原圖"
    onToggle={onToggle} onPosition={onPosition} />);});
  const slider = () => tree.root.findAllByType(View).find(item => item.props.accessibilityRole === 'adjustable')!;
  await act(async () => slider().props.onLayout({nativeEvent: {layout: {width: 100}}}));
  const touch = (locationX: number, count = 1) => ({nativeEvent: {locationX, touches: Array(count).fill({})}});
  slider().props.onResponderGrant(touch(20));
  slider().props.onResponderMove(touch(-50));
  slider().props.onResponderStart(touch(30, 2));
  slider().props.onResponderMove(touch(90));
  slider().props.onResponderRelease();
  slider().props.onAccessibilityAction({nativeEvent: {actionName: 'increment'}});
  expect(onPosition.mock.calls).toEqual([[.2], [.05], [.95]]);
  const buttons = tree.root.findAllByType(Pressable);
  buttons.find(item => item.props.accessibilityLabel === '分割線置中')!.props.onPress();
  expect(onPosition).toHaveBeenLastCalledWith(.5);
  buttons.find(item => item.props.accessibilityLabel === '分割比較')!.props.onPress();
  expect(onToggle).toHaveBeenCalledTimes(1);
});

it('shows one ultra-wide shortcut and routes 5× to its native zoom', async () => {
  const onZoom = jest.fn();
  await act(async () => {tree = create(<ZoomStrip zoomOptions={[1, 1.2, 2, 4, 6, 10, 20]}
    zoomDisplayFactor={.5} zoomLevel={1} cameraReady ultraWideActive isCapturing={false}
    onToggleUltraWide={jest.fn()} onZoom={onZoom} />);});
  const buttons = tree.root.findAllByType(Pressable);
  expect(buttons.map(button => button.props.accessibilityLabel))
    .toEqual(['超廣角', '1 倍', '2 倍', '3 倍', '5 倍', '10 倍']);
  buttons[4].props.onPress();
  expect(onZoom).toHaveBeenCalledWith(10);
});

it('reveals the active zoom after a pinch and clamps the strip at either end', async () => {
  const scrollTo = jest.fn();
  const spy = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(scrollTo);
  const renderZoom = (level: number) => <ZoomStrip zoomOptions={[1, 2, 3, 4, 5]} zoomDisplayFactor={1}
    zoomLevel={level} cameraReady isCapturing={false} onZoom={jest.fn()} />;
  try {
    await act(async () => {tree = create(renderZoom(1));});
    const strip = tree.root.findByType(ScrollView);
    strip.props.onLayout({nativeEvent: {layout: {width: 120}}});
    strip.props.onContentSizeChange(232);
    tree.root.findAllByType(Pressable).forEach((item, i) =>
      item.props.onLayout({nativeEvent: {layout: {width: 44, x: 2 + i * 46}}}));
    expect(scrollTo).not.toHaveBeenCalled();
    await act(async () => tree.update(renderZoom(3)));
    // Third preset ends at 138 plus two points of edge padding.
    expect(scrollTo).toHaveBeenLastCalledWith({x: 20, animated: false});
    await act(async () => tree.update(renderZoom(5)));
    expect(scrollTo).toHaveBeenLastCalledWith({x: 112, animated: false});
    await act(async () => tree.update(renderZoom(1)));
    expect(scrollTo).toHaveBeenLastCalledWith({x: 0, animated: false});
  } finally {
    spy.mockRestore();
  }
});

it('keeps both export actions in a narrow editor pane on a wide screen', async () => {
  const props = {saveLabel: '另存副本', backLabel: '返回相機', saving: false, sharing: false,
    disabled: false, onBack: jest.fn(), onSave: jest.fn(), onShare: jest.fn()};
  await act(async () => {tree = create(<EditorHeader {...props} />);});
  const row = tree.root.findAllByType(NativeView).find(node => node.props.onLayout)!;
  await act(async () => row.props.onLayout({nativeEvent: {layout: {width: 295}}}));
  expect(tree.root.findAll(node => node.props.accessibilityRole === 'header')).toHaveLength(0);
  expect(tree.root.findAllByType(Pressable).map(item => item.props.accessibilityLabel))
    .toEqual(['返回相機', '分享', '另存副本']);
});
