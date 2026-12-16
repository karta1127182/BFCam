import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {AccessibilityInfo} from 'react-native';
import {CompositionEdgeGuide, edgeFlow, sampleEdgeTones} from '../src/components/CompositionEdgeGuide/CompositionEdgeGuide';
import {alignmentFromFramingHint} from '../src/utils/compositionAlignment';
import {alignmentFromFramingHint as expoAlignment} from '../apps/BFCamExpo/src/utils/compositionAlignment';

test('distance cues use both sides and stable framing mounts the green frame with one haptic', async () => {
  const motion = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const onAligned = jest.fn();
  const render = (hint: string) => {
    const alignment = alignmentFromFramingHint(hint);
    expect(expoAlignment(hint)).toEqual(alignment);
    return <CompositionEdgeGuide alignment={alignment} visible scanLines={[]} onAligned={onAligned}
      onLayout={() => {}} safeTop={24} brightness={{up: 'dark', down: 'dark', left: 'dark', right: 'dark'}} />;
  };
  let tree!: ReactTestRenderer;
  try {
    await act(async () => {tree = create(render('再靠近人物一點。'));});
    await act(async () => {
      tree.root.find(node => node.props.pointerEvents === 'none' && !!node.props.onLayout)
        .props.onLayout({nativeEvent: {layout: {width: 360, height: 640}}});
    });
    for (const [hint, distance] of [['再靠近人物一點。', 'closer'], ['稍微拉遠一點。', 'farther']]) {
      await act(async () => {tree.update(render(hint));});
      expect(tree.root.findAllByProps({distance}).map(node => node.props.direction)).toEqual(['left', 'right']);
    }
    expect(onAligned).not.toHaveBeenCalled();
    await act(async () => {tree.update(render('構圖穩定，可以拍攝。'));});
    expect(JSON.stringify(tree.toJSON())).toContain('#75FFCD');
    await act(async () => {tree.update(render('構圖穩定，可以拍攝。'));});
    expect(onAligned).toHaveBeenCalledTimes(1);
  } finally {
    await act(async () => tree?.unmount());
    motion.mockRestore();
  }
});


test('amber contrast uses warm, bright and dark palettes per edge and respects mirroring', () => {
  const previous = {up: 'dark', down: 'dark', left: 'dark', right: 'dark'} as const;
  const width = 32;
  const height = 32;
  const pixels = Array.from({length: width * height}, (_, i) => i % width < 16 ? 88 : 218);
  const warmth = Uint8Array.from(pixels, value => value > 200 ? 1 : 0);
  expect(sampleEdgeTones({width, height, pixels, warmth}, {width, height}, previous, false))
    .toMatchObject({left: 'dark', right: 'warm'});
  expect(sampleEdgeTones({width, height, pixels, warmth}, {width, height}, previous, true))
    .toMatchObject({left: 'warm', right: 'dark'});
  expect(sampleEdgeTones({width, height, pixels}, {width, height}, previous, false))
    .toMatchObject({left: 'dark', right: 'bright'});
});

test.each([true, false])('distance wave follows the arrow (inward=%s)', inward => {
  const {wave, arrow} = edgeFlow(inward, 90);
  const sign = inward ? 1 : -1;
  expect(Math.sign(wave[1] - wave[0])).toBe(sign);
  expect(Math.sign(arrow[1] - arrow[0])).toBe(sign);
});
