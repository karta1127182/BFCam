import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {ColorSlider} from '../src/components/Filters/ColorSlider';
import {View} from '../src/i18n/components';

test('previews signed color values and commits once after a completed drag', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  const onPreview = jest.fn();
  const onCommit = jest.fn();
  let renderer: ReactTestRenderer | undefined;
  try {
    await act(async () => {
      renderer = create(<ColorSlider label="曝光" min={-1} value={0} onPreview={onPreview} onCommit={onCommit} />);
    });
    const slider = renderer!.root.findAllByType(View).find(node => node.props.accessibilityRole === 'adjustable')!;
    slider.props.onLayout({nativeEvent: {layout: {width: 200}}});
    slider.props.onResponderGrant({nativeEvent: {locationX: 50, pageX: 70}});
    slider.props.onResponderMove({nativeEvent: {pageX: 170}});
    expect(onPreview.mock.calls).toEqual([[-.5], [.5]]);
    expect(onCommit).not.toHaveBeenCalled();
    slider.props.onResponderRelease();
    expect(onPreview).toHaveBeenLastCalledWith(null);
    expect(onCommit.mock.calls).toEqual([[.5]]);

    slider.props.onResponderGrant({nativeEvent: {locationX: 100, pageX: 120}});
    slider.props.onResponderTerminate();
    expect(onPreview).toHaveBeenLastCalledWith(null);
    expect(onCommit).toHaveBeenCalledTimes(1);

    slider.props.onResponderGrant({nativeEvent: {locationX: 150, pageX: 170}});
    expect(onPreview).toHaveBeenLastCalledWith(.5);
    slider.props.onLayout({nativeEvent: {layout: {width: 120}}});
    slider.props.onResponderMove({nativeEvent: {pageX: 120}});
    slider.props.onResponderRelease();
    expect(onPreview).toHaveBeenLastCalledWith(null);
    expect(onCommit).toHaveBeenCalledTimes(1);

    slider.props.onResponderGrant({nativeEvent: {locationX: 30, pageX: 50}});
    slider.props.onResponderRelease();
    expect(onCommit).toHaveBeenLastCalledWith(-.5);
    slider.props.onAccessibilityAction({nativeEvent: {actionName: 'decrement'}});
    expect(onCommit).toHaveBeenLastCalledWith(-.05);
  } finally {
    if (renderer) await act(async () => renderer!.unmount());
  }
});

test('a second finger cancels a slider drag without committing or leaving a live preview', async () => {
  const onPreview = jest.fn();
  const onCommit = jest.fn();
  let tree!: ReactTestRenderer;
  const render = (disabled = false) =>
    <ColorSlider label="濾鏡強度" value={.4} disabled={disabled} onPreview={onPreview} onCommit={onCommit} />;
  await act(async () => {tree = create(render());});
  try {
    const slider = () => tree.root.findAllByType(View).find(node => node.props.accessibilityRole === 'adjustable')!.props;
    slider().onLayout({nativeEvent: {layout: {width: 200}}});
    slider().onResponderGrant({nativeEvent: {locationX: 150, pageX: 160}});
    expect(onPreview).toHaveBeenLastCalledWith(.75);
    slider().onResponderMove({nativeEvent: {pageX: 40, touches: [{}, {}]}});
    expect(onPreview).toHaveBeenLastCalledWith(null);
    slider().onResponderRelease();
    expect(onCommit).not.toHaveBeenCalled();
    slider().onResponderGrant({nativeEvent: {locationX: 80, pageX: 90}});
    await act(async () => tree.update(render(true)));
    expect(onPreview).toHaveBeenLastCalledWith(null);
    slider().onResponderRelease();
    expect(onCommit).not.toHaveBeenCalled();
    await act(async () => tree.update(render()));
    slider().onResponderGrant({nativeEvent: {locationX: 100, pageX: 110}});
    slider().onResponderRelease();
    expect(onCommit.mock.calls).toEqual([[.5]]);
  } finally {
    await act(async () => tree.unmount());
  }
});
