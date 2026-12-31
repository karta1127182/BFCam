import {rankLineCompositions as rankExpoLines} from '../apps/BFCamExpo/src/utils/geometryComposition';
import {smartPosePlacement} from '../src/utils/posePlacement';
import {measureLineAlignment} from '../src/utils/compositionAlignment';
import * as androidBackground from '../src/utils/backgroundReference';
import * as expoBackground from '../apps/BFCamExpo/src/utils/backgroundReference';
import {rankLineCompositions, rankStraightLineCompositions} from '../src/utils/geometryComposition';
import {measureLineAlignment as measureExpoLineAlignment} from '../apps/BFCamExpo/src/utils/compositionAlignment';
import {extractDominantLines, recommendLineComposition, recommendSkeletonComposition, type GrayImage} from '../src/utils/geometryComposition';
import {buildSubjectRecommendations} from '../src/utils/subjectComposition';
import type {NormalizedPose, PoseLandmarkName} from '../src/utils/poseDetection';
import {compositionTemplates} from '../src/templates';
import {orientComposition} from '../src/utils/compositionMirror';
import {buildSubjectRecommendations as buildExpoRecommendations} from '../apps/BFCamExpo/src/utils/subjectComposition';
import {compositionTemplates as expoTemplates} from '../apps/BFCamExpo/src/templates';

function skeleton(changes: Partial<Record<PoseLandmarkName, [number, number]>> = {}): NormalizedPose {
  const points: Partial<Record<PoseLandmarkName, [number, number]>> = {
    leftShoulder: [.4, .2], rightShoulder: [.6, .2], leftHip: [.4, .5], rightHip: [.6, .5],
    leftElbow: [.39, .35], rightElbow: [.61, .35], leftWrist: [.4, .49], rightWrist: [.6, .49],
    leftKnee: [.4, .7], rightKnee: [.6, .7], leftAnkle: [.4, .9], rightAnkle: [.6, .9], ...changes,
  };
  return {landmarks: Object.entries(points).map(([name, [x, y]]) => ({name: name as PoseLandmarkName, x, y, confidence: .95, z: 0})), complete: true, score: 95, hint: ''};
}
const id = (d: {templateIndex: number} | null) => d && compositionTemplates[d.templateIndex].id;
function image(segments: number[][], width = 96, height = 96): GrayImage {
  const pixels = Array(width * height).fill(20);
  for (const [x1, y1, x2, y2] of segments) for (let i = 0; i <= 400; i++) {
    const x = Math.round((x1 + (x2 - x1) * i / 400) * (width - 1));
    const y = Math.round((y1 + (y2 - y1) * i / 400) * (height - 1));
    pixels[y * width + x] = 240;
  }
  return {width, height, pixels};
}

for (const background of [androidBackground, expoBackground]) {
  test('the person mask removes body edges without creating a new outline', () => {
    const sample = image([[.5, .25, .5, .85], [.05, .1, .95, .1]]);
    const masked = background.backgroundFrame(sample, [], skeleton(), [])!;
    const lines = extractDominantLines(masked);
    expect(lines.length).toBeGreaterThan(0);
    expect(lines.every(line => Math.max(line.a.y, line.b.y) < .15)).toBe(true);
    expect(sample.pixels).not.toEqual(masked.pixels);
  });

  test('a sampled horizon moves the guides and pose while the original template stays fixed', () => {
    const sample = image([[.02, .42, .98, .42]]);
    const masked = background.backgroundFrame(sample, [], skeleton(), [])!;
    const fits = rankStraightLineCompositions(masked, extractDominantLines(masked));
    const thirds = compositionTemplates[0];
    const original = {...thirds, silhouette: {...thirds.silhouette, variant: 'full-body' as const}};
    const fitted = background.fitBackground(original, {uri: null, fits});
    expect(fitted.guides[2]).toMatchObject({startY: expect.closeTo(.42, 1)});
    expect(fitted.silhouette.y).toBeGreaterThan(original.silhouette.y);
    const pose = {id: 'full-body' as const, width: .28, height: .6};
    const placement = smartPosePlacement(pose, fitted.silhouette, fitted.subjectScale);
    expect(placement.y).toBe(fitted.silhouette.y);
    expect(background.fitBackground(original, {uri: null, fits: []})).toBe(original);
    expect(original.guides[2]).toMatchObject({startY: 1 / 3});
  });

  test('background recovers after drift independent of people and exposure', () => {
    const ref = image([[.12, 0, .12, 1], [.8, 0, .8, 1], [0, .5, 1, .5]]);
    const shifted = image([[.21, 0, .21, 1], [.89, 0, .89, 1], [0, .6, 1, .6]]);
    const changed = {...ref, pixels: ref.pixels.map((v, i) =>
      i % 96 > 35 && i % 96 < 62 ? 100 : v * .8 + 15)};
    expect(background.backgroundOffset(ref, changed)).toEqual({x: 0, y: 0});
    const offset = background.backgroundOffset(ref, shifted);
    expect(offset?.x).toBeCloseTo(.09, 1);
    expect(offset?.y).toBeCloseTo(.10, 1);
    expect(background.backgroundGuidance(offset).aligned).toBe(false);
    expect(background.backgroundOffset(ref, ref)).toEqual({x: 0, y: 0});
    expect(background.backgroundOffset(image([]), image([]))).toBeNull();
    expect(background.backgroundOffset({...ref, excluded: new Uint8Array(96*96).fill(1)}, ref)).toBeNull();
  });

  test('plain scenes use subject-only framing without treating failed captures as blank walls', () => {
    const wall = image([]);
    const white = {...wall, pixels: wall.pixels.map((_, i) => 246 + i % 6)};
    expect(background.isPlainBackground(white)).toBe(true);
    expect(background.isPlainBackground(image([[.08, .1, .08, .9], [.8, .1, .8, .9]]))).toBe(false);
    expect(background.isPlainBackground(null)).toBe(false);
    expect(background.isPlainBackground({...wall, excluded: new Uint8Array(96*96).fill(1)})).toBe(false);
    const portrait = image([[.45, .2, .45, .8], [.55, .2, .55, .8]]);
    const masked = background.backgroundFrame(portrait, [{x: .4, y: .15, width: .2, height: .2}], null, []);
    expect(background.isPlainBackground(masked)).toBe(true);
  });

  test('live people do not displace the background, but motion at the edges still matters', () => {
    const ref = {width: 96, height: 96, pixels: Array.from({length: 96 * 96}, (_, i) =>
      Math.round(128 + 110 * Math.sin(i * i * .007)))};
    const face = {x: .36, y: .1, width: .28, height: .2};
    for (const dx of [0, 8]) {
      const live = {...ref, pixels: ref.pixels.map((_, i) =>
        i % 96 > 20 && i % 96 < 76 ? ref.pixels[i + 12] : ref.pixels[Math.max(0, i - dx)])};
      const masked = background.backgroundFrame(live, [face], null, [])!;
      expect(background.backgroundOffset(ref, masked)).toEqual({x: dx / 96, y: 0});
    }
    const hidden = {...ref, excluded: new Uint8Array(96 * 96).fill(1)};
    expect(background.backgroundOffset(ref, hidden)).toBeNull();
  });

  test('background changes opacity without giving movement directions', () => {
    const guide = background.backgroundGuidance;
    expect(guide({x: .03, y: -.03})).toMatchObject({aligned: true, opacity: 0});
    const hold = guide({x: .06, y: 0});
    expect(hold).toMatchObject({aligned: false, withinTolerance: true});
    expect(hold.opacity).toBeCloseTo(.1);
    expect(hold).not.toHaveProperty('hint');
    expect(guide({x: 0, y: .061}).withinTolerance).toBe(false);
    expect(guide(null)).toMatchObject({aligned: false, withinTolerance: false, opacity: .3});
    const allowed = background.countdownBackgroundAllowed;
    expect(allowed(false, false, null, 1000)).toBe(false);
    expect(allowed(false, true, null, 1000)).toBe(true);
    expect(allowed(false, true, 1500, 1499)).toBe(true);
    expect(allowed(false, true, 1500, 1500)).toBe(false);
  });

  test('auto shutter rejects drift, missing subjects and stale samples even at the deadline', () => {
    const face = {direction: 'aligned'};
    expect(background.autoShutterAligned(face, 1000, 1200)).toBe(true);
    expect(background.autoShutterAligned(face, 0, 1300)).toBe(false);
    expect(background.autoShutterAligned({direction: 'closer'}, 1300, 1400)).toBe(false);
    expect(background.autoShutterAligned(null, 1500, 1500)).toBe(false);
    expect(background.autoShutterAligned(face, 1500, 2500)).toBe(false);
    expect(background.autoShutterAligned(face, 2600, 2500)).toBe(false);
    expect(background.autoShutterAligned(face, 2700, 2700)).toBe(true);
  });

  test('green frame needs both live subject and background, movement cues remain', () => {
    const ready = {direction: 'aligned'};
    expect(background.combinedAlignment(ready, true, true)).toBe(ready);
    expect(background.combinedAlignment(ready, false, true)).toBeNull();
    expect(background.combinedAlignment(ready, true, false)).toBeNull();
    expect(background.combinedAlignment({direction: 'left'}, false, false)).toEqual({direction: 'left'});
  });
}

test('bone geometry selects upright, leaning, triangular and seated compositions', () => {
  expect(id(recommendSkeletonComposition(skeleton(), 1000, 1000))).toBe('centered');
  expect(id(recommendSkeletonComposition(skeleton({leftShoulder: [.22, .2], rightShoulder: [.42, .2]}), 1000, 1000))).toBe('diagonal');
  expect(id(recommendSkeletonComposition(skeleton({leftAnkle: [.2, .9], rightAnkle: [.8, .9]}), 1000, 1000))).toBe('triangle');
  const seated = skeleton({leftKnee: [.6, .53], rightKnee: [.8, .53], leftAnkle: [.6, .9], rightAnkle: [.8, .9]});
  expect(recommendSkeletonComposition(seated, 1000, 1000)?.title).toContain('坐姿');
});

test('one-sided extension reserves space in display coordinates, including front camera', () => {
  const pose = skeleton({rightWrist: [.95, .3]});
  expect(id(recommendSkeletonComposition(pose, 1000, 1000))).toBe('negative-space');
  const flipped = recommendSkeletonComposition(pose, 1000, 1000, true);
  expect(id(flipped)).toBe('negative-space');
  expect(flipped?.mirrorComposition).toBe(true);
});

test('rejects unreliable bones and keeps angles independent of aspect ratio', () => {
  expect(recommendSkeletonComposition({...skeleton(), landmarks: skeleton().landmarks.map(p => ({...p, confidence: .2}))}, 1000, 1000)).toBeNull();
  expect(recommendSkeletonComposition(skeleton(), 0, 1000)).toBeNull();
  const pose = skeleton({leftShoulder: [.22, .2], rightShoulder: [.42, .2]});
  const wide = {...pose, landmarks: pose.landmarks.map(p => ({...p, x: p.x / 2}))};
  expect(id(recommendSkeletonComposition(wide, 2000, 1000))).toBe(id(recommendSkeletonComposition(pose, 1000, 1000)));
});

test.each([
  ['rule-of-thirds', [[.05, .4, .95, .4]]],
  ['diagonal', [[.1, .85, .9, .15]]],
  ['leading-lines', [[.1, .95, .5, .3], [.9, .95, .5, .3]]],
  ['symmetry', [[.2, .1, .2, .9], [.8, .1, .8, .9]]],
  ['frame', [[.2, .15, .2, .85], [.8, .15, .8, .85], [.2, .15, .8, .15], [.2, .85, .8, .85]]],
] as const)('extracts actual image edges for %s', (expected, segments) => {
  expect(id(recommendLineComposition(image(segments.map(s => [...s]))))).toBe(expected);
});

test('blank, tiny, invalid and short disconnected edges do not claim a strong composition', () => {
  expect(recommendLineComposition(image([]))).toBeNull();
  expect(extractDominantLines({width: 10000, height: 10000, pixels: []})).toEqual([]);
  expect(recommendLineComposition(image([[.1, .4, .15, .4], [.8, .4, .85, .4]]))).toBeNull();
});

test('a strong diagonal is recommended with or without a detected person', () => {
  const input = {faces: [], width: 1000, height: 1000, pose: skeleton(), labels: [{text: 'Mountain', confidence: .95}], objects: [], mirrored: false,
    geometryImage: image([[.1, .85, .9, .15]])};
  expect(id(buildSubjectRecommendations(input)[0])).toBe('diagonal');
  expect(id(buildSubjectRecommendations({...input, pose: null})[0])).toBe('diagonal');
  expect(buildSubjectRecommendations({...input, pose: null})[0].showSilhouette).toBe(false);
  expect(id(buildSubjectRecommendations({...input, pose: null, labels: [{text: 'Person', confidence: .95}]})[0])).toBe('diagonal');
});

test('every template is reachable in smart recommendations', () => {
  const sample: Parameters<typeof buildSubjectRecommendations>[0] = {
    faces: [], width: 1000, height: 1000, pose: null, labels: [], objects: [], mirrored: false,
  };
  const face = {x: 300, y: 190, width: 140, height: 180};
  const landscape = [{text: 'Mountain', confidence: .95}];
  const bottle = [{text: 'Bottle', confidence: .95}];
  const curved = {width: 96, height: 96, pixels: Array.from({length: 96 * 96}, (_, i) => {
    const y = Math.floor(i / 96) / 96;
    return Math.abs(i % 96 - 96 * (.5 + .18 * Math.sin((y - .30) * Math.PI / .19))) < 1 ? 240 : 20;
  })};
  const reflection = {width: 96, height: 96, pixels: Array.from({length: 96 * 96}, (_, i) => {
    const distance = Math.abs(Math.floor(i / 96) - 48);
    return distance >= 6 && distance <= 35 && i % 96 > 20 + distance / 2 && i % 96 < 65 ? 220 : 20;
  })};
  const cases: Record<string, Partial<typeof sample>> = {
    'rule-of-thirds': {geometryImage: image([[.05, .4, .95, .4]])},
    centered: {pose: skeleton()},
    'negative-space': {pose: skeleton({rightWrist: [.95, .3]})},
    diagonal: {geometryImage: image([[.1, .85, .9, .15]])},
    frame: {geometryImage: image([[.2, .15, .2, .85], [.8, .15, .8, .85], [.2, .15, .8, .15], [.2, .85, .8, .85]])},
    'low-angle': {faces: [face], cameraGravityZ: -.5, geometryImage: image([[.36, .1, .18, .9], [.64, .1, .82, .9]])},
    'high-angle': {cameraGravityZ: .5, labels: [{text: 'Food', confidence: .95}]},
    triangle: {pose: skeleton({leftAnkle: [.2, .9], rightAnkle: [.8, .9]})},
    's-curve': {geometryImage: curved},
    'leading-lines': {geometryImage: image([[.1, .95, .5, .3], [.9, .95, .5, .3]])},
    symmetry: {geometryImage: image([[.2, .1, .2, .9], [.8, .1, .8, .9]])},
    foreground: {labels: landscape, objects: [{x: .01, y: .64, width: .25, height: .32, labels: [{text: 'Plant', confidence: .9}]}]},
    'wide-scene-person': {labels: landscape, faces: [{...face, width: 80, height: 100}]},
    'gaze-space': {faces: [face], faceAngles: {yaw: 32}},
    reflection: {labels: [{text: 'Lake', confidence: .9}], geometryImage: reflection},
    'fill-frame': {labels: bottle, objects: [{x: .14, y: .22, width: .72, height: .52, labels: bottle}]},
    'golden-ratio': {labels: bottle, objects: [{x: .518, y: .282, width: .20, height: .20, labels: bottle}]},
    'golden-spiral': {labels: [{text: 'Coffee', confidence: .95}]},
    'minimal-space': {geometryImage: image([]), objects: [{x: .1, y: .6, width: .16, height: .2, labels: [{text: 'Plant', confidence: .9}]}]},
    'layered-landscape': {labels: landscape},
    horizon: {labels: [{text: 'Lake', confidence: .95}]},
    'overhead-flatlay': {labels: [{text: 'Food', confidence: .95}]},
    'food-triangle': {labels: [{text: 'Dinner', confidence: .95}]},
    'high-low-subjects': {faces: [face], objects: [{x: .62, y: .55, width: .22, height: .24, labels: [{text: 'Dog', confidence: .92}]}]},
  };
  expect(Object.keys(cases).sort()).toEqual(compositionTemplates.map(template => template.id).sort());
  for (const [expected, override] of Object.entries(cases)) {
    const input = {...sample, ...override};
    const results = buildSubjectRecommendations(input).map(id);
    expect([expected, results]).toEqual([expected, expect.arrayContaining([expected])]);
    expect(buildExpoRecommendations(input).map(item => expoTemplates[item.templateIndex].id)).toEqual(results);
  }
  expect(id(buildSubjectRecommendations({...sample, labels: [{text: 'Lake', confidence: .9}], geometryImage: image([])})[0])).not.toBe('reflection');
});

test('offers a distinct scene and a line-based alternative without duplicating a template', () => {
  const temple = image([[.1, .85, .9, .15]]);
  const recommendations = buildSubjectRecommendations({
    faces: [], width: 1000, height: 1000, pose: null, labels: [{text: 'Coffee', confidence: .9}],
    objects: [], mirrored: false, geometryImage: temple,
  }).map(id);
  expect(recommendations[0]).toBe('golden-spiral');
  expect(recommendations).toContain('diagonal');
  expect(new Set(recommendations).size).toBe(recommendations.length);
});

test('uses device direction, body scale, and a secondary reflection without requiring a face', () => {
  const smallPose = skeleton();
  smallPose.landmarks = smallPose.landmarks.map(point => ({...point, x: point.x * .4 + .1, y: point.y * .4 + .2}));
  const sample = {faces: [], width: 1000, height: 1000, objects: [], mirrored: false, pose: null, labels: []};
  const wide = buildSubjectRecommendations({...sample, pose: smallPose, labels: [{text: 'Mountain', confidence: .9}]});
  expect(id(wide[0])).toBe('wide-scene-person');
  const lines = image([[.38, .1, .19, .9], [.62, .1, .81, .9]]);
  const upward = {...sample, geometryImage: lines, labels: [{text: 'Building', confidence: .9}]};
  expect(buildSubjectRecommendations({...upward, cameraGravityZ: -.5}).map(id)).toContain('low-angle');
  expect(buildSubjectRecommendations({...upward, cameraGravityZ: .5, mirrored: true}).map(id)).toContain('low-angle');
  expect(buildSubjectRecommendations({...upward, cameraGravityZ: 0}).map(id)).not.toContain('low-angle');
  const horizon = buildSubjectRecommendations({...sample, geometryImage: image([[.05, .4, .95, .4]])});
  expect(id(horizon[0])).toBe('rule-of-thirds');
  expect(horizon.map(id)).toContain('reflection');
});

test('recommends mirrored gaze and minimal space from the right with platform parity', () => {
  for (const right of [false, true]) {
    const input = {faces: [{x: right ? 750 : 100, y: 560, width: 150, height: 180}],
      width: 1000, height: 1000, pose: null, objects: [], labels: [], mirrored: false, geometryImage: image([])};
    const items = buildSubjectRecommendations(input);
    const expoItems = buildExpoRecommendations(input);
    for (const templateId of ['gaze-space', 'minimal-space']) {
      const item = items.find(value => id(value) === templateId)!;
      expect(item.mirrorComposition).toBe(right);
      expect(expoItems.find(value => expoTemplates[value.templateIndex].id === templateId)?.mirrorComposition).toBe(right);
      const template = compositionTemplates[item.templateIndex];
      expect(orientComposition(template, item.mirrorComposition).silhouette.x).toBeCloseTo(right ? 1 - template.silhouette.x : template.silhouette.x);
    }
  }
});

test('flips the guide and anchor independently of the pose image', () => {
  const original = compositionTemplates.find(template => template.id === 'negative-space')!;
  const flipped = orientComposition(original, true);
  expect(flipped.guides[0]).toMatchObject({startX: .64, endX: .64});
  const box = flipped.guides[1];
  expect(box.type === 'rect' && box.x).toBeCloseTo(.64);
  expect(flipped.silhouette.x).toBeCloseTo(.78);
  expect(flipped.silhouette.variant).toBe(original.silhouette.variant);
  expect(orientComposition(original)).toBe(original);
});

test('both platforms recommend the subject side and offer one optional gaze composition', () => {
  const face = {x: 100, y: 560, width: 150, height: 180};
  for (const mirrored of [false, true]) {
    const input = {faces: [face], width: 1000, height: 1000,
      pose: null, labels: [], objects: [], mirrored};
    const results = buildExpoRecommendations(input);
    expect(buildSubjectRecommendations(input).map(item => [id(item), item.mirrorComposition]))
      .toEqual(results.map(item => [expoTemplates[item.templateIndex].id, item.mirrorComposition]));
    const first = results[0];
    expect(expoTemplates[first.templateIndex].id).toBe('rule-of-thirds');
    expect(first.mirrorComposition).toBe(!mirrored);
    expect(first.silhouette?.x).toBeCloseTo(mirrored ? 2 / 3 : 1 / 3);
    const gazeOptions = results.filter(item => expoTemplates[item.templateIndex].id === 'gaze-space');
    expect(gazeOptions.map(item => item.mirrorComposition)).toEqual([mirrored]);
    expect(gazeOptions[0].silhouette!.x > .5).toBe(mirrored);
  }
});

test('preserves diagonal slope and reverses the high-low pair when the person is on the right', () => {
  const sample = {faces: [], width: 1000, height: 1000, objects: [], mirrored: false, pose: null, labels: []};
  expect(recommendLineComposition(image([]), [{a: {x: .1, y: .15}, b: {x: .9, y: .85}, strength: 80}]))
    .toMatchObject({templateIndex: 3, mirrorComposition: true});
  for (const mirrored of [false, true]) {
    const input = {...sample, mirrored, geometryImage: image([[.1, .85, .9, .15]])};
    expect(buildSubjectRecommendations(input)[0]).toMatchObject({templateIndex: 3, mirrorComposition: mirrored});
    expect(buildExpoRecommendations(input)[0]).toMatchObject({templateIndex: 3, mirrorComposition: mirrored});
    const opposite = {...input, geometryImage: image([[.1, .15, .9, .85]])};
    expect(buildSubjectRecommendations(opposite)[0]).toMatchObject({templateIndex: 3, mirrorComposition: !mirrored});
    expect(buildExpoRecommendations(opposite)[0]).toMatchObject({templateIndex: 3, mirrorComposition: !mirrored});
  }
  const pair = {...sample, faces: [{x: 660, y: 240, width: 120, height: 140}],
    objects: [{x: .13, y: .55, width: .21, height: .22, labels: [{text: 'Dog', confidence: .9}]}]};
  for (const build of [buildSubjectRecommendations, buildExpoRecommendations]) {
    expect(build(pair)[0].pose).toBe('person-with-dog');
    expect(build(pair)[0].mirrorComposition).toBe(true);
    expect(build({...pair, mirrored: true})[0].mirrorComposition).toBe(false);
  }
});

test('orients the golden-ratio anchor at the detected intersection on either side', () => {
  const labels = [{text: 'Bottle', confidence: .95}];
  for (const x of [.282, .518]) {
    const input = {faces: [], width: 1000, height: 1000, pose: null, labels, mirrored: false,
      objects: [{x, y: .282, width: .2, height: .2, labels}]};
    for (const [build, templates] of [[buildSubjectRecommendations, compositionTemplates], [buildExpoRecommendations, expoTemplates]] as const) {
      const first = build(input)[0];
      expect(templates[first.templateIndex].id).toBe('golden-ratio');
      expect(first.mirrorComposition).toBe(x < .5);
    }
  }
});

test('a strong vanishing point can guide a single-person portrait without removing its outline', () => {
  const frame = image([[.15, .95, .5, .28], [.85, .95, .5, .28]]);
  const input = {faces: [{x: 430, y: 230, width: 140, height: 180}], width: 1000, height: 1000,
    pose: skeleton(), labels: [], objects: [], mirrored: false, geometryImage: frame};
  for (const recommend of [buildSubjectRecommendations, buildExpoRecommendations]) {
    const result = recommend(input)[0];
    expect(id(result)).toBe('leading-lines');
    expect(result.silhouette).toBeDefined();
  }
});

test('line coaching gives camera movement directions and follows the visible mirror', () => {
  const viewport = {width: 96, height: 96};
  const thirds = compositionTemplates.findIndex(template => template.id === 'rule-of-thirds');
  const centered = compositionTemplates.findIndex(template => template.id === 'centered');
  for (const measure of [measureLineAlignment, measureExpoLineAlignment]) {
    expect(measure(image([[.05, .43, .95, .43]]), thirds, viewport)?.direction).toBe('down');
    expect(measure(image([[.05, .33, .95, .33]]), thirds, viewport)?.direction).toBe('aligned');
    expect(measure(image([]), thirds, viewport)).toBeNull();
    expect(measure(image([[.7, .1, .7, .9]]), centered, viewport)?.direction).toBe('right');
    expect(measure(image([[.7, .1, .7, .9]]), centered, viewport, true)?.direction).toBe('left');
  }
});

function sGuideImage(flipped: boolean, width = 96, height = 96) {
  const guide = compositionTemplates.find(t => t.id === 's-curve')!.guides[0];
  if (guide.type !== 'path') throw new Error('Missing S guide');
  const frame = image([], width, height);
  let x = guide.startX;
  let y = guide.startY;
  for (const curve of guide.curves) {
    for (let i = 0; i <= 500; i++) {
      const t = i / 500;
      const u = 1 - t;
      const at = (a: number, b: number, c: number, d: number) =>
        u ** 3 * a + 3 * u * u * t * b + 3 * u * t * t * c + t ** 3 * d;
      const px = at(x, curve.control1X, curve.control2X, curve.endX);
      const py = at(y, curve.control1Y, curve.control2Y, curve.endY);
      frame.pixels[Math.round(py * (height - 1)) * width + Math.round((flipped ? 1 - px : px) * (width - 1))] = 240;
    }
    x = curve.endX;
    y = curve.endY;
  }
  return frame;
}

for (const build of [buildSubjectRecommendations, buildExpoRecommendations]) {
  const base = {width: 1000, height: 1000, faces: [], pose: null, labels: [], objects: [], mirrored: false};
  test.each([false, true])('recognizes the actual S guide, flipped=%s', flipped => {
    for (const mirrored of [false, true]) {
      const choices = build({...base, geometryImage: sGuideImage(flipped), mirrored});
      expect(id(choices[0])).toBe('s-curve');
      expect(choices.find(c => id(c) === 's-curve')?.mirrorComposition).toBe(flipped !== mirrored);
    }
  });
  test.each([[72, 128], [96, 128], [128, 96]])('S guide at %d × %d', (width, height) => {
    const choices = build({...base, width, height, geometryImage: sGuideImage(false, width, height)});
    expect(id(choices[0])).toBe('s-curve');
  });
  test('a single bend is not an S', () => {
    const frame = image([]);
    for (let y = 0; y < 96; y++) frame.pixels[y * 96 + Math.round(60 - 30 * Math.sin(y * Math.PI / 96))] = 240;
    expect(build({...base, geometryImage: frame}).map(id)).not.toContain('s-curve');
  });
  test.each([.25, .449, .45, .5, .55, .551, .75])('center eligibility at %s', x => {
    for (const mirrored of [true, false]) {
      const faces = [{x: x * 1000 - 50, y: 210, width: 100, height: 140}];
      const choices = build({...base, faces, mirrored});
      expect(choices.map(id).includes('centered')).toBe(x >= .45 && x <= .55);
      if (x < .45 || x > .55) {
        expect(id(choices[0])).toBe('rule-of-thirds');
        expect(choices[0].mirrorComposition).toBe((x < .5) !== mirrored);
      }
    }
  });
  test('no false center or S on side edges or empty scenes', () => {
    expect(build({...base, geometryImage: image([])})).toEqual([]);
    for (const x of [.25, .75]) {
      const choices = build({...base, geometryImage: image([[x, .05, x, .95]])});
      expect(choices.map(id)).not.toContain('centered');
      expect(choices.map(id)).not.toContain('s-curve');
      expect(id(choices[0])).toBe('rule-of-thirds');
      expect(choices[0].mirrorComposition).toBe(x < .5);
    }
  });
}

describe('CMP-011 textured road tracing', () => {
  function road(mirror: boolean, bend = true): GrayImage {
    const width = 128, height = 85;
    let state = 31;
    const pixels = Array.from({length: width * height}, (_, i) => {
      const y = Math.floor(i / width) / height;
      const x = (mirror ? width - 1 - i % width : i % width) / width;
      const center = .57 - .23 * Math.sin(y * Math.PI * (bend ? 2 : 1));
      state = state * 16807 % 2147483647;
      return Math.abs(x - center) < .018 + y * .016 ? 205 : 38 + state % 95;
    });
    return {width, height, pixels};
  }
  for (const [rank, fit] of [
    [rankLineCompositions, androidBackground.fitBackground],
    [rankExpoLines, expoBackground.fitBackground],
  ] as const) {
    test.each([false, true])('follows both bends and fits the visible guide, mirror=%s', mirror => {
      const fits = rank(road(mirror));
      expect(id(fits[0])).toBe('s-curve');
      expect(fits[0].mirrorComposition).toBe(mirror);
      const source = orientComposition(compositionTemplates[fits[0].templateIndex], mirror);
      const fitted = fit(source, {uri: null, fits});
      const path = fitted.guides[0];
      if (path.type !== 'path') throw new Error('missing fitted path');
      expect(path.curves.length).toBeGreaterThan(2);
      for (const point of path.curves) {
        const expected = .57 - .23 * Math.sin(point.endY * Math.PI * 2);
        expect(Math.abs(point.endX - (mirror ? 1 - expected : expected))).toBeLessThan(.09);
      }
      expect(source.guides[0]).not.toBe(path);
    });
    test('tracks cross-frame curves and transposes the exclusion mask', () => {
      const original = road(false);
      const width = original.height, height = original.width;
      const pixels = original.pixels.map((_, i) => original.pixels[i % width * height + Math.floor(i / width)]);
      const fits = rank({width, height, pixels});
      const curve = fits.find(item => id(item) === 's-curve');
      expect(curve?.curvePoints).toHaveLength(17);
      for (const point of curve!.curvePoints!) {
        expect(Math.abs(point.y - (.57 - .23 * Math.sin(point.x * Math.PI * 2)))).toBeLessThan(.09);
      }
      const excluded = new Uint8Array(pixels.map(value => Number(value === 205)));
      expect(rank({width, height, pixels, excluded}).map(id)).not.toContain('s-curve');
    });
    test('does not bridge a fully hidden road or turn a single bend into an S', () => {
      const img = road(false);
      const excluded = new Uint8Array(img.pixels.length).fill(1);
      expect(rank({...img, excluded}).map(id)).not.toContain('s-curve');
      expect(rank(road(false, false)).map(id)).not.toContain('s-curve');
    });
  }
});

test('keeps measured subject and tilt options in the first two choices against strong background lines', () => {
  const base: Parameters<typeof buildSubjectRecommendations>[0] = {
    faces: [], width: 1000, height: 1000, labels: [], pose: null, objects: [], mirrored: false,
    geometryImage: image([[.1, .95, .5, .3], [.9, .95, .5, .3]]),
  };
  const cases: Record<string, Partial<typeof base>> = {
    'gaze-space': {faces: [{x: 430, y: 190, width: 140, height: 180}], faceAngles: {yaw: 32}},
    'high-angle': {cameraGravityZ: .5, labels: [{text: 'Food', confidence: .95}]},
    triangle: {pose: skeleton({leftAnkle: [.2, .9], rightAnkle: [.8, .9]})},
    'negative-space': {pose: skeleton({rightWrist: [.95, .3]})},
  };
  for (const [target, signals] of Object.entries(cases)) {
    const input = {...base, ...signals};
    const choices = buildSubjectRecommendations(input).map(id);
    expect(choices.slice(0, 2)).toContain(target);
    expect(buildExpoRecommendations(input).map(x => expoTemplates[x.templateIndex].id)).toEqual(choices);
  }
});

test('a blurred sky cannot fabricate a diagonal and a plain wall still allows portraits', () => {
  const blurred = image([]);
  blurred.pixels = blurred.pixels.map((_, i) => Math.floor(i / blurred.width) * 2 + i % blurred.width / 2);
  const base = {faces: [], pose: null, width: 1000, height: 1000, objects: [], mirrored: false,
    labels: [{text: 'Sky', confidence: .96}], geometryImage: blurred};
  for (const [build, templates] of [[buildSubjectRecommendations, compositionTemplates],
    [buildExpoRecommendations, expoTemplates]] as const) {
    expect(build(base)).toEqual([]);
    expect(build({...base, geometryImage: null})).toEqual([]);
    expect(build({...base, geometryImage: image([[.1, .85, .9, .15]])})
      .map(item => templates[item.templateIndex].id)).toContain('diagonal');
    const portrait = build({...base, geometryImage: image([]), faces: [{x: 430, y: 180, width: 140, height: 180}]});
    expect(portrait.some(item => item.silhouette)).toBe(true);
  }
});
