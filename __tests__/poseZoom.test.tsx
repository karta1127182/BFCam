import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Pressable} from '../src/i18n/components';
import {ZoomStrip} from '../src/components/CameraControls/ZoomStrip';
import {selectablePoseCatalog} from '../src/silhouettes/catalog';
import {poseZoom, visibleZoomOptions} from '../src/silhouettes/poseZoom';
import {selectablePoseCatalog as iosCatalog} from '../apps/BFCamExpo/src/silhouettes/catalog';
import {poseZoom as iosZoom} from '../apps/BFCamExpo/src/silhouettes/poseZoom';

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
  expect(poseZoom('ref-acc-watch')).toBe(3);
  expect(poseZoom('ref-studio-glass-0')).toBe(3);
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
