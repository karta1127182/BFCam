import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {compositionTemplates} from '../src/templates';
import {poseCatalog} from '../src/silhouettes/catalog';
import {suggestedCompositionPoses, matchesRange} from '../src/templates/poseSuggestions';
import {suggestedCompositionPoses as expoSuggestions} from '../apps/BFCamExpo/src/templates/poseSuggestions';
import {orientComposition} from '../src/utils/compositionMirror';
import * as placement from '../src/utils/posePlacement';
import * as ios from '../apps/BFCamExpo/src/utils/posePlacement';
import {useZoomComposition} from '../src/hooks/useZoomComposition';
import {useZoomComposition as expoZoom} from '../apps/BFCamExpo/src/hooks/useZoomComposition';
import {PoseZoomProvider, usePoseZoom} from '../src/components/CameraControls/PoseZoom';

jest.mock('../apps/BFCamExpo/node_modules/react', () => jest.requireActual('react'));

test.each(compositionTemplates.map(t => t.id))('%s filters ranges and keeps framing across both platforms', id => {
  const template = compositionTemplates.find(t => t.id === id)!;
  for (const count of [1, 2]) {
    const full = suggestedCompositionPoses(id, count, 'full');
    const half = suggestedCompositionPoses(id, count, 'half');
    expect(full.length).toBe(3);
    expect(half.length).toBe(3);
    expect(full.every(p => matchesRange(p, 'full') && !matchesRange(p, 'half'))).toBe(true);
    expect(half.every(p => matchesRange(p, 'half') && !matchesRange(p, 'full'))).toBe(true);
    for (const range of ['wide', 'half', 'full'] as const) {
      const choices = suggestedCompositionPoses(id, count, range);
      expect(choices).toHaveLength(3);
      expect(choices.every(item => matchesRange(item, range))).toBe(true);
      expect(expoSuggestions(id, count, range).map(p => p.id)).toEqual(suggestedCompositionPoses(id, count, range).map(p => p.id));
    }
    for (const mirror of [false, true]) {
      const original = orientComposition(template, mirror);
      for (const pose of [...full, ...half]) {
        const scene = placement.compositionForPose(original, pose, true);
        const fixed = placement.smartPosePlacement(pose, scene.silhouette, scene.subjectScale);
        expect(ios.compositionForPose(original, pose, true)).toEqual(scene);
        expect(ios.smartPosePlacement(pose, scene.silhouette, scene.subjectScale)).toEqual(fixed);
        expect(fixed.x).toBeCloseTo(scene.silhouette.x);
        if (!placement.hasOpenEdge(pose.id) && !placement.smallPersonFrame(scene)) {
          expect(fixed.width / fixed.height).toBeCloseTo(pose.width / pose.height);
          expect(fixed.width).toBeGreaterThan(0);
          expect(fixed.height).toBeGreaterThan(0);
          expect(fixed.x - fixed.width / 2).toBeGreaterThanOrEqual(0);
          expect(fixed.x + fixed.width / 2).toBeLessThanOrEqual(1);
        }
      }
    }
  }
});

test('changing the template changes scale without replacing the pose', () => {
  const pose = poseCatalog.find(item => item.id === 'full-body')!;
  const get = (id: string) => placement.compositionForPose(compositionTemplates.find(t => t.id === id)!, pose, true);
  expect(get('low-angle').subjectScale).toBeGreaterThan(get('triangle').subjectScale!);
  expect(get('rule-of-thirds').silhouette.x).not.toEqual(get('centered').silhouette.x);
});

test('range recommendations respect available camera presets', () => {
  let zoom: number | undefined;
  function Read() {zoom = usePoseZoom('full-body'); return null;}
  function panel(range: 'wide' | 'full' | 'half', options: number[]) {
    return <PoseZoomProvider options={options} templateId="centered" range={range} factor={1} remote={false} ultraWide={false}><Read /></PoseZoomProvider>;
  }
  let tree!: ReactTestRenderer;
  act(() => {tree = create(panel('full', [1, 2]));});
  expect(zoom).toBe(1);
  act(() => tree.update(panel('wide', [.5, 1, 2])));
  expect(zoom).toBe(.5);
  act(() => tree.update(panel('half', [1, 2])));
  expect(zoom).toBe(2);
  act(() => tree.update(panel('half', [1])));
  expect(zoom).toBe(1);
  act(() => tree.unmount());
});

test.each([useZoomComposition, expoZoom])('zoom platform %# rejects stale frames and reanalyzes once', useZoom => {
  jest.useFakeTimers();
  const scan = jest.fn(() => [{templateIndex: 0, confidence: .8, title: '三分法', reason: ''}]);
  const apply = jest.fn();
  const image = {width: 1, height: 1, pixels: [0]};
  let state!: ReturnType<typeof useZoomComposition>;
  function Screen({lens, ready = true}: {lens: string; ready?: boolean}) {
    state = useZoom(true, lens, ready, null, scan, apply);
    return null;
  }
  let tree!: ReactTestRenderer;
  try {
    act(() => {tree = create(<Screen lens="1" />);});
    const old = state;
    act(() => state.observe(image, 1000));
    act(() => tree.update(<Screen lens="2" ready={false} />));
    act(() => state.observe(image, 1000));
    act(() => tree.update(<Screen lens="3" />));
    act(() => old.observe(image, 1000));
    act(() => state.observe(image, 399));
    expect(scan).not.toHaveBeenCalled();
    act(() => state.observe(image, 401));
    act(() => state.observe(image, 900));
    expect(scan).toHaveBeenCalledTimes(1);
    expect(apply).toHaveBeenCalledTimes(1);
    expect(state.reference?.fits[0].templateIndex).toBe(0);
    act(() => tree.update(<Screen lens="4" />));
    expect(state.reference).toBeNull();
    act(() => state.observe(image, 500, []));
    expect(apply).toHaveBeenCalledTimes(1);
    expect(state.reference?.fits).toEqual([]);
    act(() => tree.update(<Screen lens="5" />));
    act(() => state.keepTemplate());
    act(() => state.observe(image, 600));
    expect(scan).toHaveBeenCalledTimes(2);
    expect(apply).toHaveBeenCalledTimes(1);
  } finally {
    act(() => tree.unmount());
    jest.useRealTimers();
  }
});

test.each([3, 4])('group suggestions keep %i people in the selected range', count => {
  for (const range of ['wide', 'full', 'half'] as const) {
    const choices = suggestedCompositionPoses('centered', count, range);
    expect(choices.length).toBeGreaterThan(0);
    expect(choices.every(p => matchesRange(p, range))).toBe(true);
    expect(expoSuggestions('centered', count, range).map(p => p.id)).toEqual(choices.map(p => p.id));
  }
});
