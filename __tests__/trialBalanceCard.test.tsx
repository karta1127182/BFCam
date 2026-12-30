import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {TrialBalanceCard} from '../src/components/TrialBalanceCard';
import {Pressable, Text, View} from '../src/i18n/components';

jest.mock('@react-native-async-storage/async-storage', () => ({}));

test('the balance card distinguishes exhausted, pending and retry states without showing a stale number', async () => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  const retry = jest.fn();
  const render = (status: 'ready' | 'loading' | 'error', remaining = 16) =>
    <TrialBalanceCard status={status} remaining={remaining} onRetry={retry} />;
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(render('ready'));});
  const meter = () => tree.root.findAllByType(View).find(v => v.props.accessibilityRole === 'progressbar');
  const title = () => tree.root.findAllByType(Text).find(t => t.props.accessibilityRole === 'header')?.props.children;
  try {
    expect(meter()?.props.accessibilityValue).toEqual({min: 0, max: 20, now: 16});
    await act(async () => tree.update(render('ready', 0)));
    expect(title()).toBe('免費體驗額度已用完');
    expect(meter()?.props.accessibilityValue.now).toBe(0);
    expect(tree.root.findAllByType(Pressable)).toHaveLength(0);
    await act(async () => tree.update(render('error')));
    expect(title()).toBe('暫時無法核對體驗額度');
    expect(meter()).toBeUndefined();
    await act(async () => {tree.root.findByType(Pressable).props.onPress();});
    expect(retry).toHaveBeenCalledTimes(1);
    await act(async () => tree.update(render('loading')));
    expect(title()).toBe('正在讀取免費體驗…');
    expect(meter()).toBeUndefined();
    expect(tree.root.findAllByType(Pressable)).toHaveLength(0);
  } finally {
    await act(async () => tree.unmount());
  }
});
