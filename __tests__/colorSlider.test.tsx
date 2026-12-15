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
