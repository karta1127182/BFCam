import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Pressable} from '../src/i18n/components';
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
