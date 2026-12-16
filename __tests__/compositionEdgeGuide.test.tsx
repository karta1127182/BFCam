import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {AccessibilityInfo} from 'react-native';
import {CompositionEdgeGuide} from '../src/components/CompositionEdgeGuide/CompositionEdgeGuide';
import {alignmentFromFramingHint} from '../src/utils/compositionAlignment';
import {alignmentFromFramingHint as expoAlignment} from '../apps/BFCamExpo/src/utils/compositionAlignment';

test('distance cues use both sides and stable framing mounts the green frame with one haptic', async () => {
  const motion = jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
  const onAligned = jest.fn();
  const render = (hint: string) => {
    const alignment = alignmentFromFramingHint(hint);
    expect(expoAlignment(hint)).toEqual(alignment);
    return <CompositionEdgeGuide alignment={alignment} visible scanLines={[]} onAligned={onAligned}
      onLayout={() => {}} safeTop={24} brightness={{up: false, down: false, left: false, right: false}} />;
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
