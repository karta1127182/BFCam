import React from 'react';
import {AppState} from 'react-native';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Pressable, Text, View} from '../src/i18n/components';
import {CompareHandle} from '../src/components/Filters/CompareHandle';
import {OriginalCompareButton} from '../src/components/Filters/OriginalCompareButton';

let tree: ReactTestRenderer;
const handle = () => tree.root.findAllByType(View).find(node => node.props.testID === 'comparison-handle');
const labels = () => tree.root.findAllByType(Text).map(node => node.props.children);
const finger = (pageX: number, count = 1) => ({nativeEvent: {pageX, touches: Array(count).fill({})}});
beforeEach(() => jest.useFakeTimers());
afterEach(async () => {
  await act(async () => tree?.unmount());
  jest.useRealTimers();
  jest.restoreAllMocks();
});

it('tracks the initial screen position across rerenders, snaps at center and keeps both sides visible', async () => {
  const onPosition = jest.fn();
  const render = (position: number) => <CompareHandle width={400} height={220} position={position} onPosition={onPosition} />;
  await act(async () => {tree = create(render(.25));});
  expect(labels()).toEqual(['原圖', '編輯後']);
  await act(async () => {jest.advanceTimersByTime(2200);});
  expect(labels()).toEqual([]);
  await act(async () => handle()!.props.onResponderGrant(finger(120)));
  expect(labels()).toEqual(['原圖', '編輯後']);
  handle()!.props.onResponderMove(finger(217));
  expect(onPosition).toHaveBeenLastCalledWith(.5);
  await act(async () => tree.update(render(.5)));
  handle()!.props.onResponderMove(finger(320));
  expect(onPosition).toHaveBeenLastCalledWith(.75);
  handle()!.props.onResponderMove(finger(600));
  expect(onPosition).toHaveBeenLastCalledWith(.95);
  handle()!.props.onResponderMove(finger(-60));
  expect(onPosition).toHaveBeenLastCalledWith(.05);
  await act(async () => handle()!.props.onResponderRelease());
  expect(labels()).toEqual([]);
  handle()!.props.onResponderMove(finger(130));
  expect(onPosition).toHaveBeenCalledTimes(4);
});

it('stops tracking on secondary touches, interruption, invalid coordinates and layout changes', async () => {
  const onPosition = jest.fn();
  const render = (width: number) => <CompareHandle width={width} height={180} position={.05} onPosition={onPosition} />;
  await act(async () => {tree = create(render(280));});
  expect(labels()).toEqual(['編輯後']);
  expect(handle()!.props.onStartShouldSetResponder(finger(10, 2))).toBe(false);
  for (const stop of [
    () => handle()!.props.onResponderStart(finger(70, 2)),
    () => handle()!.props.onResponderMove(finger(20, 2)),
    () => handle()!.props.onResponderMove(finger(NaN)),
    () => handle()!.props.onResponderTerminate(),
    () => tree.update(render(300)),
  ]) {
    await act(async () => handle()!.props.onResponderGrant(finger(10)));
    await act(async () => stop());
    handle()!.props.onResponderMove(finger(130));
  }
  expect(onPosition).not.toHaveBeenCalled();
  await act(async () => tree.update(render(74)));
  expect(handle()).toBeUndefined();
});

it('returns to edits on release or interruption, and supports both accessibility activation paths', async () => {
  const onChange = jest.fn();
  const remove = jest.fn();
  const listen = jest.spyOn(AppState, 'addEventListener').mockReturnValue({remove});
  const render = (comparing: boolean) => <OriginalCompareButton comparing={comparing} onChange={onChange} />;
  await act(async () => {tree = create(render(false));});
  const button = () => tree.root.findByType(Pressable).props;
  button().onPressIn();
  button().onPressOut();
  button().onAccessibilityTap();
  await act(async () => tree.update(render(true)));
  expect(button().accessibilityLabel).toBe('返回編輯預覽');
  button().onAccessibilityAction({nativeEvent: {actionName: 'activate'}});
  const change = listen.mock.calls.find(([event]) => event === 'change')![1] as (state: string) => void;
  change('active');
  change('inactive');
  expect(onChange.mock.calls).toEqual([[true], [false], [true], [false], [false]]);
  await act(async () => tree.update(render(false)));
  expect(remove).toHaveBeenCalledTimes(1);
});
