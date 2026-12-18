import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {CompositionScoreBadge} from '../apps/BFCamExpo/src/components/CompositionScoreBadge/CompositionScoreBadge';
import {waitingForPerson as iosWaiting} from '../apps/BFCamExpo/src/utils/trackingDisplay';
import {waitingForPerson as androidWaiting} from '../src/utils/trackingDisplay';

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
