import {RangePicker, PoseZoom, PoseZoomProvider} from '../src/components/CameraControls/PoseZoom';
import {compositionTemplates} from '../src/templates';
import {compositionTemplates as iosTemplates} from '../apps/BFCamExpo/src/templates';
import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Pressable} from '../src/i18n/components';
import {ZoomStrip} from '../src/components/CameraControls/ZoomStrip';
import {selectablePoseCatalog} from '../src/silhouettes/catalog';
import {matchesRange} from '../src/templates/poseSuggestions';
import {poseRange, poseZoom, rangeZoom, rangeZoomAction, visibleZoomOptions} from '../src/silhouettes/poseZoom';
import {selectablePoseCatalog as iosCatalog} from '../apps/BFCamExpo/src/silhouettes/catalog';
import {poseZoom as iosZoom, rangeZoomAction as iosAction} from '../apps/BFCamExpo/src/silhouettes/poseZoom';

test('each Android and iOS pose has a matching zoom recommendation', () => {
  const ids = selectablePoseCatalog.map(item => item.id);
  expect(ids.length).toBeGreaterThan(300);
  expect(new Set(iosCatalog.map(item => item.id))).toEqual(new Set(ids));
  for (const id of ids) {
    expect([.5, 1, 2, 3]).toContain(poseZoom(id));
    expect(iosZoom(id)).toBe(poseZoom(id));
    expect([1, 2]).toContain(poseZoom(id, [1, 2]));
  }
});

test('framing, lens availability and display factors determine the suggested button', () => {
  expect(poseZoom('ref-travel-wave')).toBe(1);
  expect(poseZoom('ref-travel-wind')).toBe(2);
  expect(poseZoom('ref-acc-watch')).toBe(2);
  expect(poseZoom('ref-studio-glass-0')).toBe(2);
  expect(poseZoom('ref-studio-glass-2')).toBe(2);
  expect(poseZoom('ref-acc-watch', [1, 2, 5])).toBe(2);
  expect(poseZoom('ref-quartet-row', [.6, 1, 2])).toBe(.6);
  expect(poseZoom('ref-quartet-row', [1, 2])).toBe(1);
  expect(visibleZoomOptions([1, 2, 4], .5, true, false).displayed).toEqual([.5, 1, 2]);
});

test.each([false, true])('changing poses only moves the marker (remote %s)', async remoteControl => {
  const onZoom = jest.fn();
  const onToggleUltraWide = jest.fn();
  const render = (recommendedPose?: string) => <ZoomStrip {...{remoteControl, recommendedPose, onZoom, onToggleUltraWide}}
    zoomLevel={1} zoomOptions={[1, 2]} zoomDisplayFactor={1} cameraReady isCapturing={false} />;
  let tree: ReactTestRenderer;
  await act(async () => {tree = create(render('headshot'));});
  const buttons = () => tree.root.findAllByType(Pressable);
  const suggested = () => buttons().filter(node => node.props.accessibilityHint?.startsWith('推薦 '));
  expect(suggested().map(node => node.props.accessibilityLabel)).toEqual(['2 倍']);
  await act(async () => tree.update(React.cloneElement(render('headshot'), {zoomLevel: 1.8})));
  expect(suggested()[0].props.accessibilityHint).toBe('推薦 2×');
  expect(suggested()[0].props.accessibilityValue.text).toBe('1.8 倍');
  await act(async () => tree.update(render('ref-quartet-row')));
  expect(suggested().map(node => node.props.accessibilityLabel)).toEqual(['超廣角']);
  expect(buttons().find(node => node.props.accessibilityState.selected)?.props.accessibilityLabel).toBe('1 倍');
  expect(onZoom).not.toHaveBeenCalled();
  expect(onToggleUltraWide).not.toHaveBeenCalled();
  await act(async () => suggested()[0].props.onPress());
  expect(onToggleUltraWide).toHaveBeenCalledTimes(1);
  await act(async () => tree.update(render()));
  expect(suggested()).toHaveLength(0);
  await act(async () => tree.unmount());
});

test('all composition and pose pairs agree by template ID across platforms', () => {
  const templates = compositionTemplates.map(t => t.id);
  expect(new Set(templates)).toEqual(new Set(iosTemplates.map(t => t.id)));
  for (const template of templates) {
    const android = selectablePoseCatalog.map(p => poseZoom(p.id, undefined, template));
    expect(android).toEqual(selectablePoseCatalog.map(p => iosZoom(p.id, undefined, template)));
    expect(android.every(value => [.5, 1, 2, 3].includes(value))).toBe(true);
  }
});

test('a selected person keeps the same framing when the template changes', () => {
  expect(poseZoom('ref-male-a-01', undefined, 'wide-scene-person')).toBe(1);
  expect(poseZoom('ref-male-a-01', [1, 2, 3], 'wide-scene-person')).toBe(1);
  expect(poseZoom('ref-male-a-05', undefined, 'centered')).toBe(1);
  expect(poseZoom('ref-male-a-01', undefined, 'centered')).toBe(1);
  expect(poseZoom('ref-acc-watch', undefined, 'centered')).toBe(2);
  expect(poseZoom('ref-quartet-row', undefined, 'fill-frame')).toBe(.5);
  expect(poseZoom('ref-male-selfie-collar', undefined, 'fill-frame')).toBe(2);
  expect(poseZoom('ref-male-a-01', undefined, 'unknown')).toBe(1);
});

test.each([true, false])('badges and stars follow the pose without switching lenses (remote %s)', async remote => {
  const onZoom = jest.fn(), onToggleUltraWide = jest.fn();
  const render = (templateId: string) => <PoseZoomProvider templateId={templateId}
    options={[1, 2, 3]} factor={1} ultraWide remote={remote}>
    <PoseZoom id="ref-male-a-01" badge />
    <PoseZoom id="ref-male-a-01" templateId="centered" />
    <ZoomStrip recommendedPose="ref-male-a-01" remoteControl={remote} zoomLevel={1} zoomOptions={[1, 2, 3]}
      zoomDisplayFactor={1} cameraReady isCapturing={false} onZoom={onZoom} onToggleUltraWide={onToggleUltraWide} />
  </PoseZoomProvider>;
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(render('wide-scene-person'));});
  try {
    for (const [templateId, zoom] of [['wide-scene-person', 1], ['fill-frame', 1]] as const) {
      await act(async () => tree.update(render(templateId)));
      const buttons = tree.root.findAllByType(Pressable);
      expect(buttons.filter(b => b.props.accessibilityHint).map(b => b.props.accessibilityHint)).toEqual([`推薦 ${zoom}×`]);
      expect(buttons.find(b => b.props.accessibilityState.selected)?.props.accessibilityLabel).toBe('1 倍');
      expect(tree.root.findAllByProps({accessibilityLabel: `推薦 ${zoom}×`}).length).toBeGreaterThan(0);
      expect(tree.root.findAllByProps({accessibilityLabel: '推薦 1×'}).length).toBeGreaterThan(0);
    }
    expect(onZoom).not.toHaveBeenCalled();
    expect(onToggleUltraWide).not.toHaveBeenCalled();
  } finally {
    await act(async () => tree.unmount());
  }
});

test('each person belongs to exactly one lens group across every composition', () => {
  const people = selectablePoseCatalog.filter(p => p.category === '人物');
  for (const item of people) {
    const groups = (['wide', 'full', 'half'] as const).filter(range => matchesRange(item, range));
    expect(groups).toEqual([poseRange(item.id)]);
    const expected = rangeZoom[groups[0]];
    expect(poseZoom(item.id)).toBe(expected);
    expect(compositionTemplates.every(t => poseZoom(item.id, undefined, t.id) === expected)).toBe(true);
  }
  expect(poseZoom('ref-back-walk')).toBe(.5);
  expect(poseZoom('full-body')).toBe(1);
  for (const id of ['headshot', 'bust', 'half-body']) expect(poseZoom(id)).toBe(2);
});

test('wide framing explains missing ultra-wide only while unavailable', async () => {
  const render = (ultraWide: boolean) => <PoseZoomProvider options={[1, 2]} factor={1} ultraWide={ultraWide} remote={false}>
    <RangePicker value="wide" onChange={jest.fn()} />
  </PoseZoomProvider>;
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(render(false));});
  expect(JSON.stringify(tree.toJSON())).toContain('此鏡頭沒有 0.5×');
  await act(async () => tree.update(render(true)));
  expect(JSON.stringify(tree.toJSON())).not.toContain('此鏡頭沒有');
  await act(async () => tree.unmount());
});

describe.each([['Android', rangeZoomAction], ['iPhone', iosAction]] as const)('%s framing taps', (_, resolve) => {
  test('auto keeps a manual zoom and unsupported wide uses the widest preset', () => {
    expect(resolve('auto', [1, 2], 1, false, false)).toBeNull();
    expect(resolve('wide', [1, 2], 1, false, false)).toEqual({kind: 'zoom', value: 1});
    expect(resolve('wide', [.6, 1, 2], 1, false, false)).toEqual({kind: 'zoom', value: .6});
    expect(resolve('half', [1], 1, false, false)).toEqual({kind: 'zoom', value: 1});
  });
  test('a separate wide lens can be entered, reset and left for the main camera', () => {
    expect(resolve('wide', [1, 2], 1, true, false)).toEqual({kind: 'openWide'});
    expect(resolve('wide', [1, 2, 4], .5, true, true)).toEqual({kind: 'resetWide'});
    expect(resolve('full', [1, 2, 4], .5, true, true)).toEqual({kind: 'zoom', value: 2});
    expect(resolve('half', [1, 2, 4], .5, true, true)).toEqual({kind: 'zoom', value: 4});
  });
  test('converts displayed presets into native zoom units', () => {
    for (const [range, value] of [['wide', 1], ['full', 2], ['half', 4]] as const) {
      expect(resolve(range, [1, 2, 4], .5, false, false)).toEqual({kind: 'zoom', value});
    }
  });
});
