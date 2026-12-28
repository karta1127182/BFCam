import {getReferencePose} from '../src/silhouettes/referencePoses';
import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {parseBurst, useBurst} from '../src/hooks/useBurst';
import {useBurst as iosBurst} from '../apps/BFCamExpo/src/hooks/useBurst';
import {poseDistance} from '../src/hooks/usePoseDistance';
import {poseDistance as iosDistance} from '../apps/BFCamExpo/src/hooks/usePoseDistance';
import {selectablePoseCatalog} from '../src/silhouettes/catalog';
import {nextRemotePose} from '../src/components/RemoteCamera/remoteCameraControlProps';

jest.mock('../apps/BFCamExpo/node_modules/react', () => jest.requireActual('react'));
const advance = async (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });

describe.each([['Android', useBurst], ['iOS', iosBurst]] as const)('%s burst', (_, useSeries) => {
  const saved = {current: false};
  const capture = jest.fn(async (_direct: boolean, _burst: boolean, _share: boolean) => {saved.current = true;});
  const connected = jest.fn(async () => true);
  let handle: ReturnType<typeof useBurst>;
  let renderer: ReactTestRenderer;
  function Probe({enabled = true, delay = 0}) {
    handle = useSeries({enabled, delay, saved, capture, connected, prepare: jest.fn()});
    return null;
  }
  beforeEach(async () => {
    (globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;
    jest.useFakeTimers();
    jest.clearAllMocks();
    await act(async () => {renderer = create(<Probe />);});
  });
  afterEach(async () => {
    await act(async () => renderer.unmount());
    jest.useRealTimers();
  });

  test.each([3, 5, 10])('saves exactly %i local shots without publishing previews', async total => {
    await act(async () => {handle.start(total, 2, false); handle.start(10, 1, true);});
    await advance(1999);
    expect(capture).toHaveBeenCalledTimes(1);
    expect(handle.progress).toEqual({done: 1, total});
    await advance(total * 2000);
    expect(capture).toHaveBeenCalledTimes(total);
    expect(capture).toHaveBeenCalledWith(true, true, false);
    expect(connected).not.toHaveBeenCalled();
    expect(handle.progress).toBeUndefined();
  });
  test('a busy write cannot overlap or restart a cancelled burst', async () => {
    let release!: () => void;
    capture.mockImplementationOnce(() => new Promise<void>(resolve => {
      release = () => {saved.current = true; resolve();};
    }));
    await act(async () => handle.start(5, 1, true));
    await advance(5000);
    expect(capture).toHaveBeenCalledTimes(1);
    expect(capture).toHaveBeenCalledWith(true, true, true);
    await act(async () => {handle.stopRemote(); release();});
    await advance(20000);
    expect(capture).toHaveBeenCalledTimes(1);
  });
  test('stops before the next shot on disconnect or missing receipt', async () => {
    connected.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
    await act(async () => handle.start(3, 1, true));
    await advance(5000);
    expect(capture).toHaveBeenCalledTimes(1);
    capture.mockResolvedValueOnce(undefined);
    await act(async () => handle.start(5, 1, false));
    await advance(6000);
    expect(capture).toHaveBeenCalledTimes(2);
    expect(handle.progress).toBeUndefined();
  });
  test('backgrounding cancels the initial timer', async () => {
    await act(async () => renderer.update(<Probe delay={3} />));
    await act(async () => handle.start(3, 1, false));
    await advance(2999);
    await act(async () => renderer.update(<Probe enabled={false} />));
    await advance(8000);
    expect(capture).not.toHaveBeenCalled();
  });
});

test('only advertised combinations can start a burst', () => {
  for (const count of [3, 5, 10]) for (const gap of [1, 2, 3, 5]) {
    expect(parseBurst(`burst/${count}/${gap}`)).toEqual({total: count, gap});
  }
  for (const invalid of ['burst/10/0', 'burst/4/1', 'burst/3/4', 'burst/10/1/more', 'burst-stop']) {
    expect(parseBurst(invalid)).toBeNull();
  }
});

test('distance follows outline size and clears for missing or extra faces', () => {
  const pose = selectablePoseCatalog.find(p => p.id === 'ref-travel-wave')!;
  const box = {width: 360, height: 720, viewport: {width: 400, height: 800}, scale: 1, rotation: 0, centerX: 200, centerY: 400};
  const face = {width: .14, height: .14};
  for (const measure of [poseDistance, iosDistance]) {
    expect(measure(pose, box, [face])).toBe('good');
    expect(measure(pose, {...box, scale: 1.5}, [face])).toBe('closer');
    expect(measure(pose, {...box, scale: .5}, [face])).toBe('back');
    expect(measure(pose, box, [face, face])).toBeUndefined();
    expect(measure(pose, null, [face])).toBeUndefined();
  }
});

test('next remote pose stays in the current accessory group', () => {
  const next = nextRemotePose({pose: 'ref-acc-glasses', template: 'centered', templateIds: ['centered'],
    zoomOptions: [1, 2], zoom: 1, minZoom: 1, maxZoom: 2, facing: 'back', ultraWide: false});
  expect(next).toBeDefined();
  expect(next).not.toBe('ref-acc-glasses');
  expect(getReferencePose(next!)?.group).toBe('眼鏡');
});

test('distance resists threshold jitter and rejects contradictory group distances', () => {
  const pose = selectablePoseCatalog.find(p => p.id === 'ref-travel-wave')!;
  const box = {width: 360, height: 720, viewport: {width: 400, height: 800}, scale: 1, rotation: 0, centerX: 200, centerY: 400};
  const square = (side: number) => ({width: side, height: side});
  for (const measure of [poseDistance, iosDistance]) {
    expect(measure(pose, box, [square(.112)])).toBe('closer');
    expect(measure(pose, box, [square(.112)], 'good')).toBe('good');
    expect(measure(pose, box, [square(.17)])).toBe('back');
    expect(measure(pose, box, [square(.17)], 'good')).toBe('good');
    const group = {...pose, id: 'group-three' as const};
    expect(measure(group, box, [square(.14), square(.14), square(.14)])).toBe('good');
    expect(measure(group, box, [square(.08), square(.14), square(.18)])).toBeUndefined();
    expect(measure({...pose, id: 'ref-couple-bench-reading'}, box, [square(.2), square(.2)])).toBe('good');
  }
});
