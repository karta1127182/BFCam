import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Pressable, Text} from '../src/i18n/components';
import {FlatList, ScrollView, StyleSheet} from 'react-native';
import {OtherPoseBrowser} from '../src/components/RecommendationPanel/OtherPoseBrowser';
import {RecommendationPanel} from '../src/components/RecommendationPanel/RecommendationPanel';
import {suggestedCompositionPoses} from '../src/templates/poseSuggestions';

jest.mock('../src/components/Silhouette/Silhouette', () => ({PoseDrawing: () => null}));

test('offers selectable poses from the active template even without composition cards', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  const onSelectPose = jest.fn();
  const props = {
    recommendations: [],
    onApply: jest.fn(),
    onDismiss: jest.fn(),
    personCount: 0,
    templateId: 'negative-space',
    onSelectPose,
  };
  let renderer: ReactTestRenderer | undefined;
  const choices = () => renderer!.root.findAllByType(Pressable).filter(node =>
    node.props.accessibilityLabel !== '關閉構圖推薦');
  try {
    await act(async () => {renderer = create(<RecommendationPanel {...props} />);});
    const poses = suggestedCompositionPoses(props.templateId);
    expect(choices().map(node => node.props.accessibilityLabel)).toEqual(poses.map(pose => pose.name));
    await act(async () => {choices()[0].props.onPress();});
    expect(onSelectPose).toHaveBeenCalledWith(poses[0].id);
    await act(async () => {renderer!.update(<RecommendationPanel {...props} personCount={null} />);});
    expect(renderer!.toJSON()).toBeNull();
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
  }
});

test('landscape asks for a composition before offering a pose, including an empty frame', async () => {
  const onApply = jest.fn();
  const recommendation = {templateIndex: 2, title: '留白構圖', pose: 'full-body' as const, reason: '保留空間'};
  const props = {
    landscapeFrame: {top: 8, bottom: 80, left: 90, right: 90}, recommendations: [recommendation],
    onApply, onDismiss: jest.fn(), onSelectPose: jest.fn(),
    personCount: 0, templateId: 'negative-space',
  };
  let renderer: ReactTestRenderer | undefined;
  const button = (label: string) => renderer!.root.findAllByType(Pressable)
    .find(node => node.props.accessibilityLabel === label);
  try {
    await act(async () => {renderer = create(<RecommendationPanel {...props} />);});
    expect(StyleSheet.flatten(renderer!.root.findByType(ScrollView).props.style).flexGrow).toBe(1);
    const pose = suggestedCompositionPoses(props.templateId)[0];
    expect(button(pose.name)).toBeUndefined();
    const compositionCard = renderer!.root.findAllByType(Pressable)
      .find(node => node.props.accessibilityLabel !== '關閉構圖推薦');
    await act(async () => {compositionCard!.props.onPress();});
    expect(onApply).toHaveBeenCalledWith(recommendation);
    await act(async () => {renderer!.update(<RecommendationPanel {...props} recommendations={[]} />);});
    await act(async () => {button(pose.name)!.props.onPress();});
    expect(props.onSelectPose).toHaveBeenCalledWith(pose.id);
    expect(button('只用構圖線')).toBeUndefined();
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
  }
});

test('other poses resets accessory and dining filters when switching categories', async () => {
  let renderer: ReactTestRenderer | undefined;
  const tab = (label: string) => renderer!.root.findAllByType(Pressable).find(node =>
    node.findAllByType(Text).some(t => t.props.children === label));
  const press = async (label: string) => {
    await act(async () => {tab(label)!.props.onPress();});
  };
  const data = () => renderer!.root.findByType(FlatList).props.data;
  try {
    await act(async () => {renderer = create(<OtherPoseBrowser onSelect={jest.fn()} />);});
    expect(tab('配件')).toBeUndefined();
    await press('男');
    await press('配件');
    expect(data()).toHaveLength(52);
    await press('耳環');
    expect(data()).toHaveLength(2);
    await press('女');
    expect(tab('耳環')).toBeUndefined();
    await press('配件');
    expect(data()).toHaveLength(96);
    await press('耳環');
    expect(data()).toHaveLength(20);
    await press('餐桌吃飯');
    expect(tab('耳環')).toBeUndefined();
    expect(data()).toHaveLength(20);
    await press('多人');
    expect(tab('餐桌吃飯')).toBeUndefined();
    expect(tab('配件')).toBeUndefined();
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
  }
});

test('switching shot range refreshes cards without selecting a pose', () => {
  const select = jest.fn();
  function Panel() {
    const [range, change] = React.useState<'auto' | 'wide' | 'full' | 'half'>('auto');
    return <RecommendationPanel templateId="centered" recommendations={[]} personCount={1}
      onApply={jest.fn()} onDismiss={jest.fn()} onSelectPose={select} range={range} onRange={change} />;
  }
  let tree!: ReactTestRenderer;
  act(() => {tree = create(<Panel />);});
  try {
    for (const [label, range] of [['大景全身', 'wide'], ['半身特寫', 'half'], ['人景各半', 'full'], ['自動', 'auto']] as const) {
      const tab = tree.root.findAllByType(Pressable).find(node =>
        node.findAllByType(Text).some(text => text.props.children === label))!;
      act(() => tab.props.onPress());
      expect(tab.props.accessibilityState.selected).toBe(true);
      const names = tree.root.findAllByType(Pressable).map(node => node.props.accessibilityLabel).filter(Boolean);
      expect(names).toEqual(expect.arrayContaining(suggestedCompositionPoses('centered', 1, range).map(item => item.name)));
      expect(select).not.toHaveBeenCalled();
    }
  } finally {
    act(() => tree.unmount());
  }
});

test('previews choices separately from committing guides or opening optional poses', async () => {
  const items = ['三分法', '置中'].map((title, templateIndex) => ({
    title, templateIndex, reason: 'test', pose: 'full-body' as const,
  }));
  const actions = {preview: jest.fn(), next: jest.fn(), skip: jest.fn()};
  const props = {onApply: jest.fn(), onDismiss: jest.fn(), personCount: 1,
    templateId: 'centered', onSelectPose: jest.fn(), onBack: jest.fn()};
  let tree: ReactTestRenderer;
  const draw = (index: number, pose = false) => <RecommendationPanel {...props}
    recommendations={pose ? [] : items} step={pose ? 'pose' : undefined}
    actions={{...actions, current: items[index]}} />;
  await act(() => {tree = create(draw(0));});
  const press = (name: string) => act(() => {
    const button = tree.root.findAllByType(Pressable).find(node =>
      node.findAllByType(Text).some(label => label.props.children === name));
    button!.props.onPress();
  });
  await press('置中');
  expect(actions.preview).toHaveBeenCalledWith(items[1]);
  expect(props.onApply).not.toHaveBeenCalled();
  expect(actions.next).not.toHaveBeenCalled();
  await act(() => tree.update(draw(1)));
  await press('只用構圖');
  expect(actions.skip).toHaveBeenCalledWith(items[1]);
  await press('選擇姿勢');
  expect(actions.next).toHaveBeenCalledWith(items[1]);
  await act(() => tree.update(draw(1, true)));
  await press('上一步');
  expect(props.onBack).toHaveBeenCalled();
  await press('只用構圖');
  expect(actions.skip).toHaveBeenLastCalledWith();
  expect(props.onSelectPose).not.toHaveBeenCalled();
  await act(() => tree.unmount());
});

test.each(['wide', 'full', 'half'] as const)('only offers pose filters with results for %s', async range => {
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(<OtherPoseBrowser range={range} onSelect={jest.fn()} />);});
  const tabs = () => tree.root.findAllByType(Pressable).filter(p => p.props.accessibilityState?.selected !== undefined);
  for (const category of tabs().slice(0, 4)) {
    await act(async () => category.props.onPress());
    for (const tab of tabs().slice(4)) {
      await act(async () => tab.props.onPress());
      expect(tree.root.findByType(FlatList).props.data.length).toBeGreaterThan(0);
    }
  }
  await act(async () => tree.unmount());
});
