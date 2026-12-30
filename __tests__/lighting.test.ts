import {classify, createGuide, createLightingRate, createLightingTracker, decodeLighting, histogram} from '../src/utils/lighting';

function region(...values: number[]) {
  const bins = Array(67).fill(0);
  for (const value of values) {
    bins[Math.min(63, Math.floor(value * 64))] += 400;
    if (value <= .08) bins[64] += 400;
    if (value >= .96) bins[65] += 400;
    bins[66] += value * 400;
  }
  return bins;
}
const scene = (value: number) => [...region(value), ...Array(201).fill(0)];
test('scene clipping and contrast', () => {
  expect(histogram(region(.08,.96)).mean).toBeCloseTo(.52);
  expect(classify(scene(.05))).toBe('dark');
  expect(classify(scene(.98))).toBe('bright');
  expect(classify([...region(.01,.99), ...Array(201).fill(0)])).toBe('contrast');
  expect(classify(scene(.5))).toBe('good');
  expect(classify([])).toBe('unknown');
});
test('face loss and background evidence are both required', () => {
  const face = (background: number, left: number, right: number) =>
    classify([...region(.5), ...region(background), ...region(left), ...region(right)]);
  expect(face(.95,.05,.05)).toBe('backlight');
  expect(face(.95,.35,.35)).toBe('good');
  expect(face(.5,.05,.05)).toBe('unknown');
  expect(face(.5,.1,.45)).toBe('uneven');
});
test('warmup, persistence, cooldown and stale reset', () => {
  const sample = createGuide();
  for (const time of [0,200]) expect(sample(scene(.01), time)).toBe('unknown');
  expect(sample(scene(.01),400)).toBe('dark');
  expect(sample(scene(.99),600)).toBe('dark');
  expect(sample(scene(.99),800)).toBe('dark');
  expect(sample(scene(.99),1000)).toBe('dark');
  expect(sample(scene(.99),1200)).toBe('bright');
  expect(sample(scene(.99),2000)).toBe('unknown');
});

test('insufficient samples, uncertain range and truncated input stay quiet', () => {
  expect(classify(Array(268).fill(0))).toBe('unknown');
  expect(classify(scene(.01), 'unknown', .5)).toBe('unknown');
  expect(classify(scene(.5).slice(1))).toBe('unknown');
  const tiny = region(.01).map(n => n / 10);
  expect(classify([...region(.5), ...region(.99), ...tiny, ...tiny])).toBe('unknown');
});

test('face movement resets history and reverse timestamps cannot change a hint', () => {
  const guide = createGuide();
  const frame = [...region(.5), ...region(.96), ...region(.05), ...region(.05)];
  for (let time = 0; time < 1000; time += 200) guide(frame, time, 1, .25, .5);
  expect(guide(frame, 1000, 1, .25, .5)).toBe('backlight');
  expect(guide(scene(.99), 800)).toBe('backlight');
  expect(guide(frame, 1200, 1, .7, .5)).toBe('unknown');
});

test('both platforms agree on portrait and mirrored fixtures', () => {
  const ios = require('../apps/BFCamExpo/src/utils/lighting') as typeof import('../src/utils/lighting');
  for (const [a,b] of [[.05,.05],[.1,.5],[.5,.1],[.3,.3],[.97,.97]]) {
    const frame = [...region(.5), ...region(.95), ...region(a), ...region(b)];
    expect(ios.classify(frame)).toBe(classify(frame));
    expect(ios.histogram(frame, 134)).toEqual(histogram(region(a)));
  }
});

function pack(...values: number[]) {
  const data = region(...values);
  const result = [];
  for (let i=0; i<66; i+=3) result.push(data[i] + 65536 * data[i+1] + 4294967296 * data[i+2]);
  return [...result, data[66]];
}

const portrait = (x: number, a: number, b: number) => [x,.5,.25,.35,...pack(a),...pack(b),a,a,b,b];
const samplePacket = (...people: number[][]) =>
  [.95,0,12,20,100,...pack(.5),...pack(.95),...people.flat()];

test('packed native histograms preserve clipping, crop coordinates and stale rejection', () => {
  const packet = samplePacket(portrait(.3,.05,.99));
  const frame = decodeLighting(packet, true)!;
  expect(frame.faces[0].x).toBeCloseTo(.7);
  expect(frame.faces[0].cheeks).toEqual([...region(.05), ...region(.99)]);
  expect(decodeLighting(packet.slice(1), false)).toBeNull();
  packet[3] = 701;
  expect(decodeLighting(packet, false)).toBeNull();
});

test('selected face takes precedence over central face on mirrored preview', () => {
  const packet = samplePacket(portrait(.2,.15,.45), portrait(.55,.4,.4));
  const frame = decodeLighting(packet, true)!;
  const guide = createLightingTracker({x:.8, y:.5});
  const automatic = createLightingTracker();
  for (let t=0; t<1000; t+=200) {
    guide({...frame,timestamp:t});
    automatic({...frame,timestamp:t});
  }
  expect(guide({...frame,timestamp:1000})).toBe('lightLeft');
  expect(automatic({...frame,timestamp:1000})).toBe('good');
});

test('group disagreement suppresses individual exposure instructions', () => {
  const frame = decodeLighting(samplePacket(portrait(.2,.04,.04), portrait(.6,.42,.42)), false)!;
  const guide = createLightingTracker();
  for (let t=0; t<1000; t+=200) guide({...frame,timestamp:t});
  expect(guide({...frame,timestamp:1000})).toBe('group');
});

test('temporary change of dominant face leaves the current person selected', () => {
  const guide = createLightingTracker();
  const original = decodeLighting(samplePacket(portrait(.25,.15,.42)), false)!;
  const group = decodeLighting(samplePacket(portrait(.25,.15,.42), portrait(.55,.4,.4)), false)!;
  for (let t=0; t<=1000; t+=200) guide({...original,timestamp:t});
  expect(guide({...group,timestamp:1200})).toBe('lightRight');
  expect(guide({...group,timestamp:1600})).toBe('lightRight');
  expect(guide({...group,timestamp:1800})).toBe('unknown');
});

test('rate follows sustained load, recovers gradually and stops under critical heat', () => {
  const rate = createLightingRate();
  expect(rate(100,120,0)).toBe(200);
  expect(rate(2100,130,0)).toBe(350);
  expect(rate(4100,130,0)).toBe(1000);
  expect(rate(4300,20,0)).toBe(1000);
  expect(rate(9400,20,0)).toBe(350);
  expect(rate(14500,20,0)).toBe(200);
  expect(rate(14600,20,3)).toBe(1000);
  expect(rate(14700,20,4)).toBe(0);
});

test('matching shadows across both cheeks are stable in both apps', () => {
  const ios = require('../apps/BFCamExpo/src/utils/lighting') as typeof import('../src/utils/lighting');
  const packet = samplePacket([.5,.5,.3,.3,...pack(.15,.5),...pack(.15,.5),.15,.5,.15,.5]);
  const frame = decodeLighting(packet, false)!;
  expect(ios.decodeLighting(packet, false)).toEqual(frame);
  const androidGuide = createLightingTracker();
  const iosGuide = ios.createLightingTracker();
  for (let timestamp = 0; timestamp <= 30000; timestamp += 200) {
    const input = {...frame, timestamp};
    const result = androidGuide(input);
    expect(iosGuide(input)).toBe(result);
    if (timestamp >= 1000) expect(result).toBe('upperShadow');
  }
});

test('mixed or occluded cheek regions fall back to the scene', () => {
  const obscured = [.5,.5,.3,.3,...pack(.01,.95),...pack(.3),.01,.95,.3,.3];
  expect(decodeLighting(samplePacket(obscured), false)?.faces).toHaveLength(0);
});

test('distinguishes gentle exposure advice, clipping and facial highlights', () => {
  const empty = Array(201).fill(0);
  expect(classify([...region(.12,.22,.38), ...empty])).toBe('dim');
  expect(classify([...region(.58,.78,.92), ...empty])).toBe('glare');
  expect(classify([...region(.5), ...region(.65), ...region(.05), ...region(.05)])).toBe('faceDark');
  expect(classify([...region(.5), ...region(.65), ...region(.98), ...region(.98)])).toBe('faceBright');
  expect(classify([...region(.5), ...region(.65), ...region(.25), ...region(.25)])).toBe('good');
});

test('shadows below the nose have a separate correction from shadows over the eyes', () => {
  const frame = decodeLighting(samplePacket([.5,.5,.3,.3,...pack(.15,.5),...pack(.15,.5),.5,.15,.5,.15]), false)!;
  const guide = createLightingTracker();
  for (let timestamp = 0; timestamp < 1000; timestamp += 200) guide({...frame, timestamp});
  expect(guide({...frame, timestamp:1000})).toBe('lowerShadow');
});

describe.each([
  ['Android', {createLightingTracker, decodeLighting}],
  ['iOS', require('../apps/BFCamExpo/src/utils/lighting') as typeof import('../src/utils/lighting')],
] as const)('%s portrait lighting', (_, api) => {
  function track(person: number[], mirrored = false, bg = .45) {
    const tracker = api.createLightingTracker();
    const frame = api.decodeLighting([.95,0,12,20,100,...pack(.5),...pack(bg),...person], mirrored)!;
    for (let t = 0; t < 1000; t += 200) tracker({...frame, timestamp:t});
    return tracker({...frame, timestamp:1000});
  }
  it('points to the bright side in preview coordinates only with matching patches', () => {
    expect(track(portrait(.5,.61,.32))).toBe('lightLeft');
    expect(track(portrait(.5,.61,.32), true)).toBe('lightRight');
    expect(track(portrait(.5,.32,.61))).toBe('lightRight');
    const mixed = portrait(.5,.15,.45);
    mixed[mixed.length - 1] = .12;
    expect(track(mixed)).toBe('uneven');
  });
  it('distinguishes even facial light, bright backgrounds and loss of detail', () => {
    expect(track(portrait(.5,.5,.53))).toBe('frontLight');
    expect(track(portrait(.5,.5,.53), false,.95)).toBe('good');
    expect(track(portrait(.5,.04,.04), false,.95)).toBe('backlight');
    expect(track(portrait(.5,.98,.98))).toBe('faceBright');
  });
  it('withdraws a stale direction immediately and waits for a stable reversal', () => {
    const tracker = api.createLightingTracker();
    const read = (t: number, a: number, b: number) =>
      tracker({...api.decodeLighting(samplePacket(portrait(.5,a,b)), false)!,timestamp:t});
    for (let t = 0; t < 1000; t += 200) read(t,.5,.2);
    expect(read(1000,.5,.2)).toBe('lightLeft');
    expect(read(1200,.2,.5)).toBe('unknown');
    expect(read(1400,.2,.5)).toBe('unknown');
    expect(read(1600,.2,.5)).toBe('lightRight');
  });
});

describe.each([
  ['Android', require('../src/utils/lighting') as typeof import('../src/utils/lighting')],
  ['iOS', require('../apps/BFCamExpo/src/utils/lighting') as typeof import('../src/utils/lighting')],
] as const)('%s face exposure compensation', (_, api) => {
  test.each([[.12, 1], [.93, -1]])('corrects persistent cheek brightness %p gradually and returns to neutral', (value, direction) => {
    const change = jest.fn();
    const control = api.createFaceExposure(change);
    const guide = api.createLightingTracker(undefined, control);
    const frame = api.decodeLighting(samplePacket(portrait(.5, value, value)), false)!;
    guide(frame);
    guide(frame);
    expect(change).not.toHaveBeenCalled();
    for (let time = 300; time <= 3500; time += 200) guide({...frame, timestamp: time});
    expect(change.mock.calls.flat()).toEqual([direction, direction * 2, direction * 3]);
    guide({...frame, timestamp: 3900, faces: []});
    expect(change).toHaveBeenCalledTimes(3);
    guide({...frame, timestamp: 4300, faces: []});
    expect(change).toHaveBeenLastCalledWith(0);
  });

  it('leaves normal light alone and meters the tapped face even with another face in the centre', () => {
    const change = jest.fn();
    const control = api.createFaceExposure(change);
    const guide = api.createLightingTracker({x:.2, y:.5}, control);
    for (const timestamp of [100,300,500]) {
      const frame = api.decodeLighting(samplePacket(portrait(.2,.50,.51), portrait(.5,.9,.9)), false)!;
      guide({...frame, timestamp});
    }
    expect(change).not.toHaveBeenCalled();
    for (const timestamp of [700,900]) {
      const frame = api.decodeLighting(samplePacket(portrait(.2,.14,.1), portrait(.5,.9,.9)), false)!;
      guide({...frame, timestamp});
    }
    expect(change).toHaveBeenCalledWith(1);
    control.reset();
    expect(change).toHaveBeenLastCalledWith(0);
  });
});
