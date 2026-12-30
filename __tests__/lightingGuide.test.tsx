import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {StyleSheet} from 'react-native';
import {Pressable, View} from '../src/i18n/components';
import {LightingGuide, LightingNotice, lightingSlot} from '../src/components/Camera/LightingGuide';

import {LightingGuide as IOSGuide} from '../apps/BFCamExpo/src/components/Camera/LightingGuide';

jest.mock('../apps/BFCamExpo/node_modules/react', () => jest.requireActual('react'));
jest.mock('../apps/BFCamExpo/node_modules/react-native', () => jest.requireActual('react-native'));
jest.mock('../apps/BFCamExpo/node_modules/lucide-react-native/dist/esm/lucide-react-native.mjs', () => ({Sun: () => null}));
jest.mock('../apps/BFCamExpo/src/i18n/components', () => jest.requireActual('../src/i18n/components'));
jest.mock('../apps/BFCamExpo/src/components/CameraControls/ZoomStrip', () => ({bottomAboveZoom: 64}));
jest.mock('lucide-react-native', () => ({Sun: () => null}));

let renderer: ReactTestRenderer;
beforeEach(() => {
  (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
  jest.useFakeTimers();
});
afterEach(async () => {
  await act(async () => renderer.unmount());
  jest.useRealTimers();
});

const advance = async (time: number) => {
  await act(async () => {jest.advanceTimersByTime(time);});
};

test('display only stable hints, remove expired hints, then report a prolonged interruption once', async () => {
  const unavailable = jest.fn();
  let timestamp = 0;
  let live = true;
  const sample = jest.fn(async (active: boolean) => {
    if (!active || !live) return null;
    // A black scene, with 400 samples in the first bin and 400 in the dark counter.
    const packet = Array(51).fill(0);
    packet[0] = 1;
    packet[4] = timestamp;
    packet[5] = 400;
    packet[26] = 400 * 65536;
    return packet;
  });
  await act(async () => {
    renderer = create(<LightingGuide top={12} sample={sample} onUnavailable={unavailable} />);
  });
  expect(renderer.root.findAllByType(LightingNotice)).toHaveLength(0);
  for (timestamp = 200; timestamp <= 1000; timestamp += 200) await advance(200);
  expect(renderer.root.findByType(LightingNotice).props.state).toBe('dark');
  live = false;
  await advance(750);
  expect(renderer.root.findAllByType(LightingNotice)).toHaveLength(0);
  await advance(2300);
  expect(unavailable).toHaveBeenCalledTimes(1);
});

test('unmount cancels a pending analysis and releases the native sampler', async () => {
  const unavailable = jest.fn();
  let reject!: (reason: Error) => void;
  const sample = jest.fn((active: boolean) => active
    ? new Promise<null>((_, fail) => {reject = fail;})
    : Promise.resolve(null));
  await act(async () => {
    renderer = create(<LightingGuide top={12} sample={sample} onUnavailable={unavailable} />);
  });
  await advance(600);
  expect(sample).toHaveBeenCalledTimes(1);
  await act(async () => {renderer.update(<></>);});
  expect(sample).toHaveBeenLastCalledWith(false, 180);
  await act(async () => reject(new Error('late camera error')));
  expect(unavailable).not.toHaveBeenCalled();
});

test('exposure-only mode omits confirmation but still reports clipping', async () => {
  let timestamp = 0;
  const sample = async () => {
    const packet = Array(51).fill(0);
    packet[0] = 1;
    packet[4] = timestamp;
    if (timestamp < 2000) {
      packet[15] = 400 * 4294967296;
      packet[27] = 200;
    } else {
      packet[5] = 400;
      packet[26] = 400 * 65536;
    }
    return packet;
  };
  await act(async () => {
    renderer = create(<LightingGuide top={12} exposureWarningsOnly sample={sample} onUnavailable={jest.fn()} />);
  });
  for (timestamp = 200; timestamp < 2000; timestamp += 200) await advance(200);
  expect(renderer.root.findAllByType(LightingNotice)).toHaveLength(0);
  for (; timestamp <= 3600; timestamp += 200) await advance(200);
  expect(renderer.root.findByType(LightingNotice).props.state).toBe('dark');
});

test('good light stays visible and translucent until the scene changes', async () => {
  let timestamp = 0;
  const sample = async () => {
    const packet = Array(51).fill(0);
    packet[0] = .70;
    packet[4] = timestamp;
    if (timestamp <= 10000) {
      packet[15] = 400 * 4294967296;
      packet[27] = 200;
    } else {
      packet[5] = 400;
      packet[26] = 400 * 65536;
    }
    return packet;
  };
  await act(async () => {
    renderer = create(<LightingGuide top={12} sample={sample} onUnavailable={jest.fn()} />);
  });
  for (timestamp = 200; timestamp <= 10000; timestamp += 200) await advance(200);
  const notice = renderer.root.findByType(LightingNotice);
  expect(notice.props.state).toBe('good');
  const badge = notice.findByType(View);
  expect(badge.props.pointerEvents).toBe('none');
  const style = StyleSheet.flatten(badge.props.style);
  expect(style.backgroundColor).toBe('#08151099');
  expect(style.opacity ?? 1).toBe(1);
  for (; timestamp <= 12000; timestamp += 200) await advance(200);
  expect(renderer.root.findByType(LightingNotice).props.state).toBe('dark');
  expect(renderer.root.findAllByType(Pressable)).toHaveLength(0);
});

test('keeps light advice between the score and zoom and hides it when text cannot fit', async () => {
  expect(lightingSlot(300, 100, 90, 0)).toBeNull();
  for (const h of [375, 460, 630, 740]) {
    const slot = lightingSlot(h, 70, 42, 12)!;
    expect(slot.top).toBe(118);
    expect(slot.top + slot.availableHeight).toBeLessThanOrEqual(Math.min(h * .48, h - 12 - 68 - 64));
  }
  const visible = jest.fn();
  await act(async () => {
    renderer = create(<LightingNotice onVisibilityChange={visible} top={118} availableHeight={40} state="lightLeft" />);
  });
  const badge = renderer.root.findByType(View);
  const measure = (height: number) => act(() => badge.props.onLayout({nativeEvent: {layout: {height}}}));
  await measure(36);
  expect(visible).toHaveBeenLastCalledWith(true);
  expect(badge.props.accessible).toBe(true);
  expect(badge.props.pointerEvents).toBe('none');
  await measure(58);
  expect(visible).toHaveBeenLastCalledWith(false);
  expect(StyleSheet.flatten(badge.props.style).opacity).toBe(0);
  expect(badge.props.accessibilityElementsHidden).toBe(true);
});

describe.each([['Android', LightingGuide], ['iOS', IOSGuide]] as const)('%s light recovery', (_, Guide) => {
  const packet = (heat = 0) => {
    const data = Array(51).fill(0);
    data[0] = 1;
    data[1] = heat;
    data[5] = 400;
    data[26] = 400 * 65536;
    return data;
  };
  const tick = (ms: number) => act(async () => {await jest.advanceTimersByTimeAsync(ms);});
  test('one failed poll is silent and the next valid frame reaches the distance meter', async () => {
    const notice = jest.fn();
    const faces = jest.fn();
    const sample = jest.fn().mockRejectedValueOnce(new Error('busy')).mockResolvedValue(packet());
    await act(async () => {
      renderer = create(<Guide top={0} sample={sample} onFaces={faces} onUnavailable={notice} />);
    });
    await tick(500);
    expect(faces).toHaveBeenCalledTimes(1);
    expect(notice).not.toHaveBeenCalled();
  });
  test.each([true, false])('one notice per outage only with hints enabled (%s)', async showHints => {
    const notice = jest.fn();
    const faces = jest.fn();
    const sample = jest.fn().mockResolvedValue(null);
    await act(async () => {
      renderer = create(<Guide top={0} sample={sample} showHints={showHints} onFaces={faces} onUnavailable={notice} />);
    });
    await tick(7500);
    expect(notice.mock.calls).toEqual(showHints ? [[true]] : []);
    sample.mockResolvedValue(packet());
    await tick(700);
    expect(faces).toHaveBeenCalled();
    expect(notice).toHaveBeenLastCalledWith(false);
  });
  test('a hung poll cannot block recovery or publish a late result', async () => {
    let finish!: (frame: number[]) => void;
    const pending = new Promise<number[]>(resolve => {finish = resolve;});
    const sample = jest.fn().mockReturnValueOnce(pending).mockResolvedValue(packet());
    const faces = jest.fn();
    const notice = jest.fn();
    await act(async () => {
      renderer = create(<Guide top={0} sample={sample} onFaces={faces} onUnavailable={notice} />);
    });
    await tick(4050);
    expect(notice.mock.calls).toEqual([[true], [false]]);
    expect(faces).toHaveBeenCalledTimes(1);
    await act(async () => finish(packet(4)));
    expect(faces).toHaveBeenCalledTimes(1);
    await tick(200);
    expect(faces).toHaveBeenCalledTimes(2);
  });
  test('critical heat releases the sampler and delays retry', async () => {
    const sample = jest.fn().mockResolvedValueOnce(packet(4)).mockResolvedValue(packet());
    const faces = jest.fn();
    await act(async () => {
      renderer = create(<Guide top={0} sample={sample} onFaces={faces} onUnavailable={jest.fn()} />);
    });
    expect(sample).toHaveBeenLastCalledWith(false, 180);
    await tick(9950);
    expect(faces).not.toHaveBeenCalled();
    await tick(50);
    expect(faces).toHaveBeenCalledTimes(1);
  });
});
