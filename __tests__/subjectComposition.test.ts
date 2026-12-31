import {analyzeSubject, avoidBackground, buildCompositionTarget, buildSubjectRecommendations, placeOutlineAtTarget} from '../src/utils/subjectComposition';
import {normalizeSceneObjects, type SceneObject} from '../src/utils/poseDetection';
import {compositionTemplates} from '../src/templates';
import {getReferencePose} from '../src/silhouettes/referencePoses';

const person = {x: 100, y: 200, width: 140, height: 180};
const cat: SceneObject = {x: .6, y: .55, width: .25, height: .25, labels: [{text: 'Cat', confidence: .9}]};
const input = {faces: [person], width: 1000, height: 1000, pose: null, labels: [], objects: [], mirrored: false};

test('moves a proposed subject away from a detected background region and stays inside the frame', () => {
  const planned = avoidBackground({x: 2 / 3, y: .5, width: .25, height: .5}, [{x: .52, y: .1, width: .4, height: .8}]);
  expect(planned.x).toBeCloseTo(1 / 3);
  expect(planned.x - planned.width / 2).toBeGreaterThanOrEqual(0);
  expect(planned.x + planned.width / 2).toBeLessThanOrEqual(1);
});

test('a face off-center uses the matching thirds guide without implying a posture', () => {
  const recommendations = buildSubjectRecommendations({...input, labels: [{text: 'Mountain', confidence: .9}],
    objects: [{x: .55, y: .1, width: .35, height: .8, labels: [{text: 'Tree', confidence: .9}]}]});
  expect(recommendations.every(item => !getReferencePose(item.pose))).toBe(true);
  expect(recommendations[0].templateIndex).toBe(0);
  expect(recommendations[0].silhouette!.x).toBeCloseTo(1 / 3);
});

test('double portraits use the group midpoint without choosing a reference pose', () => {
  const recommendations = buildSubjectRecommendations({...input, faces: [person, {...person, x: 400}], labels: [{text: 'Mountain', confidence: .9}]});
  expect(recommendations.map(item => item.templateIndex)).not.toContain(1);
  const centered = buildSubjectRecommendations({...input, faces: [person, {...person, x: 760}]});
  expect(centered[0].templateIndex).toBe(1);
  expect(recommendations.every(item => !getReferencePose(item.pose))).toBe(true);
});

test('distinguishes a distant face in scenery from an unlocalized person', () => {
  const frame = {...input, width: 1080, height: 1920};
  const distant = buildSubjectRecommendations({
    ...frame, faces: [{x: 500, y: 400, width: 100, height: 150}],
    labels: [{text: 'mountain', confidence: .95}],
  })[0];
  const unlocalized = buildSubjectRecommendations({
    ...frame, faces: [], labels: [{text: 'person', confidence: .9}],
  });
  expect(compositionTemplates[distant.templateIndex].id).toBe('wide-scene-person');
  expect(unlocalized).toEqual([]);
});

test('composition target never depends on the detected person position', () => {
  const target = buildCompositionTarget([{text: 'Building', confidence: .9}]);
  const left = analyzeSubject({...input, mirrored: false})!;
  const right = analyzeSubject({...input, faces: [{...person, x: 700}], mirrored: false})!;
  expect(target.templateIndex).toBe(10);
  expect(placeOutlineAtTarget(left, target).x).toBe(placeOutlineAtTarget(right, target).x);
  expect(placeOutlineAtTarget(left, target).width).toBeCloseTo(placeOutlineAtTarget(right, target).width);
});

test('uses detected cat geometry and retains a new human outline for person plus cat', () => {
  const pet = buildSubjectRecommendations({...input, faces: [], objects: [cat]})[0];
  expect(pet.pose).toBe('cat');
  expect(pet.silhouette?.width).toBeCloseTo(.25);
  const combined = buildSubjectRecommendations({...input, objects: [cat]});
  expect(combined.every(item => item.pose === 'person-with-cat')).toBe(true);
  expect(compositionTemplates[combined[0].templateIndex].id).toBe('high-low-subjects');
  expect(combined[0].silhouette).toBeDefined();
});

test('a crop containing a human face is not mistaken for a separate pet', () => {
  const recommendations = buildSubjectRecommendations({...input, objects: [{x: 0, y: 0, width: 1, height: 1, labels: cat.labels}]});
  expect(recommendations[0].pose).not.toBe('person-with-cat');
  expect(recommendations[0].pose).not.toBe('person-with-dog');
});

test('supports mirror symmetry for background avoidance', () => {
  const original = {x: 2 / 3, y: .5, width: .25, height: .5};
  const obstacle = {x: .52, y: .1, width: .4, height: .8};
  const a = avoidBackground(original, [obstacle]);
  const b = avoidBackground({...original, x: 1 - original.x}, [{...obstacle, x: 1 - obstacle.x - obstacle.width}]);
  expect(b.x).toBeCloseTo(1 - a.x);
});

test('normalizes object boxes and discards malformed native output', () => {
  const result = normalizeSceneObjects([{x: -.1, y: .3, width: .4, height: 2, labels: cat.labels}, {x: NaN, y: 0, width: 1, height: 1}]);
  expect(result).toHaveLength(1);
  expect(result[0]).toMatchObject({x: 0, y: .3, height: .7});
  expect(result[0].width).toBeCloseTo(.3);
  expect(normalizeSceneObjects(null)).toEqual([]);
});

test('does not call an unidentified animal a dog', () => {
  expect(buildSubjectRecommendations({...input, faces: [], labels: [{text: 'Animal', confidence: .95}]})).toEqual([]);
});

test('alternative guides retain measured silhouette size and explicit targets for direction hints', () => {
  const recommendations = buildSubjectRecommendations(input);
  expect(new Set(recommendations.map(item => item.templateIndex)).size).toBe(recommendations.length);
  recommendations.forEach(item => {
    expect(item.silhouette).toBeDefined();
    expect(item.silhouette!.height).toBeCloseTo(recommendations[0].silhouette!.height);
    expect(item.silhouette!.x - item.silhouette!.width / 2).toBeGreaterThanOrEqual(0);
    expect(item.silhouette!.x + item.silhouette!.width / 2).toBeLessThanOrEqual(1);
  });
});
