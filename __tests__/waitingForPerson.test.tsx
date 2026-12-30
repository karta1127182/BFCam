import React from 'react';
import {View} from 'react-native';
import {CompositionScoreBadge as AndroidBadge} from '../src/components/CompositionScoreBadge/CompositionScoreBadge';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {CompositionScoreBadge} from '../apps/BFCamExpo/src/components/CompositionScoreBadge/CompositionScoreBadge';
import {waitingForPerson as iosWaiting} from '../apps/BFCamExpo/src/utils/trackingDisplay';
import {waitingForPerson as androidWaiting} from '../src/utils/trackingDisplay';

jest.mock('../apps/BFCamExpo/node_modules/expo-glass-effect', () => ({
  isGlassEffectAPIAvailable: () => true,
  isLiquidGlassAvailable: () => true,
  GlassView: jest.requireActual('react-native').View,
}));
jest.mock('../apps/BFCamExpo/node_modules/react-native-svg', () => jest.requireActual('react-native-svg'));
jest.mock('../apps/BFCamExpo/node_modules/react', () => jest.requireActual('react'));
jest.mock('../apps/BFCamExpo/node_modules/react-native', () => jest.requireActual('react-native'));
jest.mock('../apps/BFCamExpo/src/i18n/components', () => jest.requireActual('react-native'));

it('keeps the pending score badge identical between empty frames and guidance expiry', async () => {
  expect(androidWaiting).toBe(iosWaiting);
  const badge = (hint: string) => <CompositionScoreBadge score={null} showPending trackingHint={hint} />;
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(badge(''));});
  const rendered = () => JSON.stringify(tree.toJSON());
  const pending = rendered();
  expect(pending).toContain('等待人物入鏡');
  for (const hint of [iosWaiting, '', iosWaiting, '']) {
    await act(async () => tree.update(badge(hint)));
    expect(rendered()).toBe(pending);
  }
  await act(async () => tree.update(badge('調整輪廓中，自動快門暫停。')));
  expect(rendered()).toContain('調整輪廓中，自動快門暫停。');
  await act(async () => tree.unmount());
});

for (const Badge of [AndroidBadge, CompositionScoreBadge]) {
  test('score card shows independent live indicators even without auto shutter', async () => {
    const badge = (person: boolean, background?: boolean) =>
      <Badge score={null} showPending alignmentStatus={{person, background}} />;
    let tree!: ReactTestRenderer;
    await act(async () => {tree = create(badge(false));});
    const states = () => tree.root.findAllByType(View)
      .filter(node => node.props.accessibilityValue?.text)
      .map(node => [node.props.accessibilityLabel, node.props.accessibilityValue.text]);
    expect(states()).toEqual([['人物', '尚未對齊']]);
    for (const person of [false, true]) for (const background of [false, true]) {
      await act(async () => tree.update(badge(person, background)));
      expect(states()).toEqual([['人物', person ? '已對齊' : '尚未對齊'], ['背景', background ? '已對齊' : '尚未對齊']]);
    }
    await act(async () => tree.unmount());
  });
}
