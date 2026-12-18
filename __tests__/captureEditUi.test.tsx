import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Pressable, View} from '../src/i18n/components';
import {EditorHeader} from '../src/components/Filters/EditorHeader';
import {CompareRow} from '../src/components/Filters/CompareRow';
import {ZoomStrip} from '../src/components/CameraControls/ZoomStrip';

jest.mock('lucide-react-native', () => ({ChevronLeft: () => null}));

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
  slider().props.onResponderMove({nativeEvent: {locationX: 20}});
  slider().props.onResponderMove({nativeEvent: {locationX: -50}});
  slider().props.onAccessibilityAction({nativeEvent: {actionName: 'increment'}});
  expect(onPosition.mock.calls).toEqual([[.2], [.05], [.95]]);
  tree.root.findByType(Pressable).props.onPress();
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
