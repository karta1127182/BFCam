import * as android from '../src/utils/faceFill';
import * as ios from '../apps/BFCamExpo/src/utils/faceFill';
import * as androidLighting from '../src/utils/lighting';
import * as iosLighting from '../apps/BFCamExpo/src/utils/lighting';

function cheeks(bin: number) {
  const data = Array(134).fill(0);
  data[bin] = data[67 + bin] = 500;
  return data;
}

describe.each([['Android', android, androidLighting], ['iOS', ios, iosLighting]] as const)('%s face metering', (_, api, lighting) => {
  it('remembers intensity when disabled and rejects invalid commands', () => {
    const off = api.changeFill(api.changeFill(api.defaultFill, 3), 0);
    expect(off).toEqual({enabled: false, level: 3});
    expect(api.changeFill(off, off.level)).toEqual({enabled: true, level: 3});
    expect(api.changeFill(off, 4)).toBe(off);
    expect([api.torchStrength(1, 5), api.torchStrength(2, 5), api.torchStrength(3, 5)]).toEqual([1, 2, 4]);
  });
  it('lights first, waits for metering, applies compensation, then resets on face loss', () => {
    const events: number[] = [];
    const tracker = lighting.createFaceExposure(n => events.push(n), 2, on => events.push(on));
    for (let t = 0; t <= 1200; t += 200) tracker.observe(cheeks(10), t, 1);
    expect(events).toEqual([1]);
    for (let t = 1400; t <= 3200; t += 200) tracker.observe(cheeks(10), t, 1);
    expect(events).toEqual([1, 1, 2]);
    tracker.observe(undefined, 4000, 1);
    expect(events).toEqual([1, 1, 2, 0, 0]);
  });
  it('turns the lamp off before correcting highlights and avoids cycling it back on', () => {
    const ev = jest.fn(), lamp = jest.fn();
    const tracker = lighting.createFaceExposure(ev, 1, lamp);
    for (let t = 0; t <= 400; t += 200) tracker.observe(cheeks(10), t, 1);
    for (let t = 600; t <= 1400; t += 200) tracker.observe(cheeks(58), t, 1);
    expect(lamp.mock.calls.flat()).toEqual([1, 0]);
    expect(ev).not.toHaveBeenCalled();
    for (let t = 1600; t <= 3400; t += 200) tracker.observe(cheeks(58), t, 1);
    expect(ev.mock.calls.flat()).toEqual([-1]);
    for (let t = 3600; t <= 5000; t += 200) tracker.observe(cheeks(10), t, 1);
    expect(lamp).toHaveBeenCalledTimes(2);
  });
  it('uses distinct hardware levels, including two- and three-step Android lights', () => {
    for (let max = 1; max <= 100; max++) {
      const values = ([1, 2, 3] as const).slice(0, max).map(level => api.torchStrength(level, max));
      expect(values.every((v, i) => v > (values[i - 1] ?? 0) && v <= max)).toBe(true);
    }
  });
  it('starts at the selected intensity and switches in place without an off pulse', () => {
    const lamp = jest.fn();
    const tracker = lighting.createFaceExposure(jest.fn(), 0, lamp);
    tracker.setLampLevel(3);
    for (const t of [0, 200]) tracker.observe(cheeks(9), t, 1);
    expect(lamp).not.toHaveBeenCalled();
    tracker.observe(cheeks(9), 400, 1);
    tracker.setLampLevel(1);
    tracker.setLampLevel(2);
    tracker.setLampLevel(2);
    expect(lamp.mock.calls.flat()).toEqual([3, 1, 2]);
    tracker.observe(undefined, 1200, 1);
    tracker.setLampLevel(3);
    expect(lamp.mock.calls.flat()).toEqual([3, 1, 2, 0]);
  });
  it('waits for the LED to settle before EV and steps down on clipping', () => {
    const ev = jest.fn(), lamp = jest.fn();
    const tracker = lighting.createFaceExposure(ev, 1, lamp, 3);
    for (let t = 0; t <= 1200; t += 200) tracker.observe(cheeks(9), t, 1);
    expect(lamp.mock.calls.flat()).toEqual([3]);
    expect(ev).not.toHaveBeenCalled();
    tracker.observe(cheeks(9), 1400, 1);
    expect(ev.mock.calls.flat()).toEqual([1]);
    for (let t = 1600; t <= 4400; t += 200) tracker.observe(cheeks(58), t, 1);
    expect(lamp.mock.calls.flat()).toEqual([3, 2, 1, 0]);
    expect(ev.mock.calls.flat()).toEqual([1, 0]);
  });
  it('supports torch alone and ignores unreliable or brief shadows', () => {
    const ev = jest.fn(), lamp = jest.fn();
    const tracker = lighting.createFaceExposure(ev, 0, lamp);
    for (let t = 0; t <= 600; t += 200) tracker.observe(cheeks(9), t, .4);
    tracker.observe(cheeks(8), 800, 1);
    tracker.observe(cheeks(30), 1000, 1);
    expect(lamp).not.toHaveBeenCalled();
    for (let t = 1200; t <= 4000; t += 200) tracker.observe(cheeks(8), t, 1);
    expect(lamp).toHaveBeenCalledWith(1);
    expect(ev).not.toHaveBeenCalled();
    tracker.reset();
    expect(lamp).toHaveBeenLastCalledWith(0);
  });
});
