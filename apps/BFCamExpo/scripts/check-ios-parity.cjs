const {performance} = require('node:perf_hooks');
const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const ts = require('typescript');
const Module = require('node:module');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(fs.readFileSync(filename, 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true}}).outputText, filename);
require.extensions['.png'] = (module, filename) => {module.exports = filename;};
const originalLoad = Module._load;
const storage = new Map();
Module._load = function(id, parent, main) {
  if (id === '@react-native-async-storage/async-storage') return {getItem: async key => storage.get(key) ?? null, setItem: async (key, value) => storage.set(key, value), removeItem: async key => storage.delete(key)};
  if (id === 'react-native') return {NativeModules: {}, Platform: {OS: 'ios'}};
  if (id === 'react-native-purchases') return {};
  if (id === 'expo') return {NativeModule: class {}, requireOptionalNativeModule: () => null};
  return originalLoad.call(this, id, parent, main);
};
const {poseCatalog, selectablePoseCatalog} = require('../src/silhouettes/catalog.ts');
const {referencePoses, retiredPoseIds} = require('../src/silhouettes/referencePoses.ts');
const {poseScenes, filterPoseCatalog} = require('../src/silhouettes/poseScenes.ts');
const {assessPoseReadiness} = require('../src/utils/poseReadiness.ts');
const {poseCoachingSteps} = require('../src/utils/poseCoaching.ts');
const {compositionPlacementForPose, outlineFrame, portraitFaceTarget} = require('../src/utils/posePlacement.ts');
const {chooseHumanOutline} = require('../src/utils/humanOutline.ts');
const {foodPlacements, normalizeFoodComposition} = require('../src/utils/foodComposition.ts');
const {parseCameraPreferences} = require('../src/store/cameraPreferences.ts');
const {parseEditorDraft} = require('../src/store/editorDraft.ts');
const {initialGeometry, initialAdjustments} = require('../src/filters/index.ts');
const trial = require('../src/store/premiumTrial.ts');
const {translate, resolveLanguage} = require('../src/i18n/index.ts');
const {scoreFaceComposition} = require('../src/utils/compositionScore.ts');
const {compositionTemplates} = require('../src/templates/index.ts');

const target = id => {const result = poseCatalog.find(item => item.id === id); assert.ok(result, id); return result;};
const sample = () => ({complete: true, score: 100, hint: '', landmarks: [
  ['nose', .5, .12], ['leftShoulder', .4, .25], ['rightShoulder', .6, .25],
  ['leftElbow', .35, .35], ['rightElbow', .65, .35], ['leftWrist', .35, .45], ['rightWrist', .65, .45],
  ['leftHip', .43, .5], ['rightHip', .57, .5], ['leftKnee', .43, .68], ['rightKnee', .57, .68],
  ['leftAnkle', .43, .87], ['rightAnkle', .57, .87],
].map(([name, x, y]) => ({name, x, y, z: 0, confidence: .95}))});

test('every reference pose has a unique ID, installed image and useful coaching', () => {
  assert.ok(referencePoses.length > 100);
  assert.equal(new Set(poseCatalog.map(pose => pose.id)).size, poseCatalog.length);
  for (const pose of referencePoses) {
    assert.ok(fs.existsSync(pose.source), pose.id);
    assert.equal(selectablePoseCatalog.some(item => item.id === pose.id), !retiredPoseIds.has(pose.id), pose.id);
    assert.ok(poseCoachingSteps(target(pose.id)).length >= 3);
  }
});

test('scene and posture filters intersect without mutating the selected pose or catalog', () => {
  const snapshot = JSON.stringify(selectablePoseCatalog);
  for (const scene of poseScenes) assert.ok(filterPoseCatalog(selectablePoseCatalog, '全部', null, scene.id).length, scene.id);
  const maleCafe = filterPoseCatalog(selectablePoseCatalog, '男', '坐姿', 'cafe');
  assert.ok(maleCafe.length);
  assert.ok(maleCafe.every(item => /男/.test(item.name)));
  assert.equal(filterPoseCatalog(selectablePoseCatalog, '商品', null, 'cafe').length, 0);
  assert.equal(JSON.stringify(selectablePoseCatalog), snapshot);
});

test('composition browsing preserves template indexes and classifies every extra guide', () => {
  const {compositionCategories, templatesForCategory} = require('../src/templates/categories.ts');
  for (const category of compositionCategories) {
    const filtered = templatesForCategory(category.id);
    assert.ok(filtered.length, category.id);
    for (const item of filtered) assert.equal(compositionTemplates[item.index], item.template);
  }
  for (const id of ['wide-scene-person', 'gaze-space', 'reflection', 'fill-frame', 'golden-ratio', 'golden-spiral', 'overhead-flatlay']) {
    assert.ok(compositionCategories.some(category => category.id !== 'all' && templatesForCategory(category.id).some(item => item.template.id === id)), id);
  }
});

test('one-tap beauty reduces skin effects when detailed contours are missing', () => {
  const {oneTapBeautyValues} = require('../src/utils/oneTapBeauty.ts');
  const detailed = oneTapBeautyValues('natural', {eyes: true, mouth: true, detailedSkin: true});
  const basic = oneTapBeautyValues('natural', {eyes: false, mouth: false, detailedSkin: false});
  assert.ok(basic.smoothing < detailed.smoothing);
  assert.equal(basic.brightEyes, 0);
  assert.equal(basic.teethWhitening, 0);
});

test('readiness rejects missing, low confidence and unsupported actions', () => {
  assert.equal(assessPoseReadiness(target('full-body'), null).status, 'waiting');
  const low = sample(); low.landmarks[0].confidence = .5;
  assert.equal(assessPoseReadiness(target('full-body'), low).status, 'waiting');
  for (const id of ['ref-final-06', 'ref-male-selfie-03', 'ref-male-selfie-06']) assert.equal(assessPoseReadiness(target(id), sample()).status, 'unsupported');
});

test('readiness checks actual raised wrists, legs and frame margins', () => {
  const pose = sample();
  assert.equal(assessPoseReadiness(target('full-body'), pose).status, 'ready');
  assert.equal(assessPoseReadiness(target('ref-final-41'), pose).status, 'adjust');
  pose.landmarks.find(item => item.name === 'leftWrist').y = .06;
  assert.equal(assessPoseReadiness(target('ref-final-41'), pose).status, 'ready');
  pose.landmarks.find(item => item.name === 'leftAnkle').y = .4;
  assert.equal(assessPoseReadiness(target('full-body'), pose).status, 'adjust');
  pose.landmarks[0].x = .01;
  assert.equal(assessPoseReadiness(target('full-body'), pose).status, 'adjust');
});

test('coaching keeps preview alive between checks, confirms twice and stops on cleanup', async () => {
  const vm = require('node:vm');
  let effect, stateIndex = 0, stopped = 0, calls = 0;
  const state = [0, undefined, true, null];
  const timers = new Map(); let timerId = 0;
  const react = {createElement: (type, props, ...children) => ({type, props, children}), useEffect: callback => {effect = callback;}, useState: initial => {
    const index = stateIndex++;
    if (state[index] === undefined) state[index] = initial;
    return [state[index], value => {state[index] = typeof value === 'function' ? value(state[index]) : value;}];
  }};
  const code = ts.transpileModule(fs.readFileSync('src/components/PoseCoaching/PoseCoaching.tsx', 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.React, esModuleInterop: true}}).outputText;
  const exports = {};
  vm.runInNewContext(code, {exports, require: id => {
    if (id === 'react') return react;
    if (id === 'react-native') return {StyleSheet: {create: value => value}};
    if (id === 'lucide-react-native') return {PersonStanding: 'PersonStanding', Minimize2: 'Minimize2'};
    if (id.includes('i18n/components')) return {Pressable: 'Pressable', Text: 'Text', View: 'View'};
    if (id.endsWith('poseCoaching')) return {poseCoachingSteps: () => ['step 1', 'step 2']};
    if (id.endsWith('poseReadiness')) return {assessPoseReadiness: (_, pose) => ({status: pose ? 'ready' : 'waiting', hint: 'check'})};
    if (id.endsWith('theme')) return {colors: {}, radii: {}};
    throw Error(id);
  }, setTimeout: callback => {const id = ++timerId; timers.set(id, callback); return id;}, clearTimeout: id => timers.delete(id)});
  const props = {pose: target('full-body'), checkPose: async () => {calls++; return sample();}, onStop: () => {stopped++;}, collapsible: true};
  const render = () => {stateIndex = 0; return exports.PoseCoaching(props);};
  const button = (node, label) => node?.props?.accessibilityLabel === label ? node
    : node?.children?.flat(Infinity).filter(Boolean).map(child => button(child, label)).find(Boolean);
  button(render(), '展開姿勢教學').props.onPress();
  button(render(), '下一步').props.onPress();
  button(render(), '縮小姿勢教學').props.onPress();
  const collapsed = render();
  assert.equal(collapsed.props.accessibilityLabel, '展開姿勢教學');
  assert.equal(collapsed.props.accessibilityHint, '姿勢判定持續進行中');
  collapsed.props.onPress();
  assert.ok(button(render(), '上一步'));
  const cleanup = effect();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(state[3].status, 'waiting');
  assert.equal(stopped, 0);
  const [id, tick] = timers.entries().next().value; timers.delete(id);
  await tick();
  assert.equal(calls, 2);
  assert.equal(state[3].status, 'ready');
  assert.equal(stopped, 0);
  cleanup();
  assert.equal(stopped, 1);
  assert.equal(timers.size, 0);
});

test('manual human poses preserve composition and face safety, objects stay in frame', () => {
  for (const pose of selectablePoseCatalog) {
    const point = compositionPlacementForPose(pose, {x: .98, y: .1});
    const viewport = {width: 360, height: 640};
    const frame = outlineFrame({...pose, ...point, variant: pose.id}, viewport.width, viewport.height);
    const face = portraitFaceTarget(pose.id, {...frame, viewport, scale: 1, rotation: 0});
    if (face && !pose.id.startsWith('ref-squat-')) {
      // Close portraits may crop the shoulders. The face must stay safely in view.
      const halfWidth = Math.sqrt(face.expectedArea * .8 * viewport.height / viewport.width) / 2;
      assert.ok(face.x - halfWidth >= .07 && face.x + halfWidth <= .93, pose.id);
      assert.ok(face.y > .25 && face.y < .55, pose.id);
      continue;
    }
    if (pose.category === '人物') {
      assert.ok(point.x === .5 || point.x === .98, pose.id);
      assert.ok(point.y === .5 || point.y === .1, pose.id);
      continue;
    }
    assert.ok(point.x >= pose.width / 2 && point.x <= 1 - pose.width / 2, pose.id);
    assert.ok(point.y >= pose.height / 2 && point.y <= 1 - pose.height / 2, pose.id);
  }
});

test('automatic human guides exclude mirror selfies and match visible standing legs', () => {
  const input = {pose: sample(), width: 1000, height: 1600, personCount: 1, labels: []};
  const chosen = chooseHumanOutline(input, () => .5);
  assert.ok(chosen && !chosen.mirrorSelfie && !chosen.id.includes('selfie'));
  assert.equal(chosen.group, '站姿');
  assert.equal(chooseHumanOutline({...input, pose: null}), undefined);
  assert.equal(chooseHumanOutline({...input, personCount: 3}), undefined);
});

test('all food counts and arrangements fit the frame including cup handles', () => {
  for (let plates = 0; plates <= 4; plates++) for (let cups = 0; cups <= 4; cups++) {
    for (const arrangement of ['auto', 'diagonal', 'triangle', 'grid', 'circle']) {
      const config = normalizeFoodComposition({plates, cups, arrangement});
      const placements = foodPlacements(config);
      assert.equal(placements.length, config.plates + config.cups);
      for (const item of placements) {
        assert.ok(item.radius > 0);
        assert.ok(item.x - item.radius >= .029 && item.x + item.radius * (item.kind === 'cup' ? 1.8 : 1) <= .971);
      }
    }
  }
});

test('non-food object boxes cannot satisfy food readiness or appear as food targets', () => {
  const {foodSceneObjects, assessFoodComposition} = require('../src/utils/sceneDetection.ts');
  const box = {x: .3, y: .3, width: .4, height: .4, labels: [{text: 'Product', confidence: .95}]};
  assert.deepEqual(foodSceneObjects([box]), []);
  assert.equal(assessFoodComposition({scene: 'food', confidence: .95, hint: '', objects: [box]}).status, 'adjust');
});

test('old camera preferences survive and food preferences are normalized', () => {
  assert.equal(parseCameraPreferences({pose: 'ref-final-41'}).pose, 'ref-final-41');
  assert.equal(parseCameraPreferences({}).foodComposition, null);
  assert.deepEqual(parseCameraPreferences({foodComposition: {plates: 50, cups: -1, angle: 'invalid', arrangement: 'invalid'}}).foodComposition, {plates: 4, cups: 0, angle: 'overhead', arrangement: 'auto'});
});

test('recording resolution defaults to 1080p and restores an explicit 720p preference', () => {
  assert.equal(parseCameraPreferences({}).recordingResolution, '1080p');
  assert.equal(parseCameraPreferences({recordingResolution: '720p'}).recordingResolution, '720p');
  assert.equal(parseCameraPreferences({recordingResolution: 'invalid'}).recordingResolution, '1080p');
});

test('draft restoration preserves the premium photo identity across copied source paths', () => {
  const draft = parseEditorDraft({version: 3, path: '/new-source.jpg', photoId: '/original-source.jpg', usedSmartComposition: true,
    edit: {filterIndex: 0, strength: 1, geometry: initialGeometry, adjustments: initialAdjustments, healSpots: [], brushStrokes: [], warpStrokes: []}});
  assert.ok(draft);
  assert.equal(draft.photoId, '/original-source.jpg');
  assert.equal(draft.usedSmartComposition, true);
});

test('premium quota counts each photo once and retains access to already counted photos', () => {
  let usage = {photoIds: []};
  for (let index = 0; index < 20; index++) usage = trial.recordTrialPhoto(usage, `photo-${index}`);
  assert.equal(trial.remainingTrial(usage), 0);
  assert.equal(trial.canExportPremium(usage, 'photo-0'), true);
  assert.equal(trial.canExportPremium(usage, 'new'), false);
  assert.deepEqual(trial.recordTrialPhoto(usage, 'photo-0'), usage);
  assert.throws(() => trial.recordTrialPhoto(usage, 'new'), /exhausted/);
});

test('store access requires verified, active and unexpired entitlements', () => {
  const {resolveProAccess} = require('../src/services/billing.ts');
  const now = Date.parse('2026-11-17T00:00:00Z');
  const entitlement = {isActive: true, verification: 'VERIFIED', expirationDate: '2026-11-18T00:00:00Z', periodType: 'TRIAL', willRenew: true};
  const info = {entitlements: {verification: 'VERIFIED', active: {bfcam_pro: entitlement}}};
  assert.equal(resolveProAccess(info, now).active, true);
  assert.equal(resolveProAccess(info, now).trial, true);
  assert.equal(resolveProAccess({...info, entitlements: {...info.entitlements, verification: 'FAILED'}}, now).active, false);
  assert.equal(resolveProAccess({...info, entitlements: {...info.entitlements, active: {bfcam_pro: {...entitlement, expirationDate: '2026-11-16T00:00:00Z'}}}}, now).active, false);
});

test('Apple three-day trial labels require store eligibility and an actual free offer', () => {
  const {hasThreeDayTrial} = require('../src/services/billing.ts');
  const pkg = {packageType: 'MONTHLY', product: {introPrice: {price: 0, period: 'P3D', cycles: 1}}};
  assert.equal(hasThreeDayTrial(pkg, 'ios', true), true);
  assert.equal(hasThreeDayTrial(pkg, 'ios', false), false);
  assert.equal(hasThreeDayTrial({...pkg, packageType: 'LIFETIME'}, 'ios', true), false);
  assert.equal(hasThreeDayTrial({...pkg, product: {introPrice: {price: 1, period: 'P3D', cycles: 1}}}, 'ios', true), false);
});

test('iOS locale selection translates labels without changing unknown identifiers', () => {
  assert.equal(resolveLanguage('ja_JP'), 'ja');
  assert.equal(resolveLanguage('zh_TW'), 'zh-Hant');
  assert.notEqual(translate('調整輪廓', 'en'), '調整輪廓');
  assert.equal(translate('ref-final-41', 'en'), 'ref-final-41');
});

test('vertical framing errors give vertical guidance instead of a false horizontal cue', () => {
  const template = {...compositionTemplates[1], silhouette: {...compositionTemplates[1].silhouette, x: .5, y: .7, height: .6}};
  const score = scoreFaceComposition([{x: .4, y: .1, width: .2, height: .16}], template);
  assert.equal(score.hint, '人物往下一點。');
});

test('guided scenes apply existing templates and three selectable poses with unique IDs', () => {
  const {guidedScenes, guidedSceneOptions, guidedSceneTemplateIndex} = require('../src/scenarios/guidedCapture.ts');
  const {suggestedCompositionPoses} = require('../src/templates/poseSuggestions.ts');
  const {selectablePoseCatalog} = require('../src/silhouettes/catalog.ts');
  const ids = selectablePoseCatalog.map(pose => pose.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const [retired, replacement] of [
    ['male-stair-step', 'ref-photo-stairs-rail'],
    ['female-stair-step', 'ref-photo-stairs-side'],
  ]) {
    assert.ok(!poseCatalog.some(pose => pose.id === retired));
    assert.ok(ids.includes(replacement));
    assert.equal(parseCameraPreferences({pose: retired}).pose, replacement);
  }
  for (const scene of guidedScenes) {
    assert.ok(guidedSceneTemplateIndex(scene) >= 0);
    assert.equal(guidedSceneOptions(scene).length, 3);
    assert.equal(suggestedCompositionPoses(scene.templateId, 1).length, 3);
    assert.equal(suggestedCompositionPoses(scene.templateId, 2).length, 3);
  }
});

test('automatic food composition angle handles the front camera and preserves angle near a threshold', () => {
  const {foodAngleFromGravity} = require('../src/utils/foodComposition.ts');
  assert.equal(foodAngleFromGravity(.99, 'back'), 'overhead');
  assert.equal(foodAngleFromGravity(-.99, 'front'), 'overhead');
  assert.equal(foodAngleFromGravity(.9, 'back', 'overhead'), 'overhead');
  assert.equal(foodAngleFromGravity(.9, 'back'), 'angled');
  assert.equal(foodAngleFromGravity(.1, 'back'), 'level');
});

test('video composition hints require repeated stable face observations', () => {
  const {createLiveComposition, updateLiveComposition} = require('../src/utils/liveComposition.ts');
  const state = createLiveComposition();
  const face = {x: .6, y: .22, width: .14, height: .2};
  const target = {x: .4, y: .42, width: .2, height: .4};
  assert.equal(updateLiveComposition(state, [face], 1000, target).hint, '');
  for (const time of [1300, 1600, 1900, 2200]) updateLiveComposition(state, [face], time, target);
  assert.ok(state.hint);
  assert.equal(updateLiveComposition(state, [], 3500, target).hint, '');
});

test('smart composition uses clear skeleton geometry before scene labels', () => {
  const {recommendSkeletonComposition} = require('../src/utils/geometryComposition.ts');
  const {buildCompositionTarget} = require('../src/utils/subjectComposition.ts');
  const pose = {landmarks: [
    {name: 'leftShoulder', x: .24, y: .24, confidence: .95},
    {name: 'rightShoulder', x: .40, y: .24, confidence: .95},
    {name: 'leftHip', x: .48, y: .60, confidence: .95},
    {name: 'rightHip', x: .64, y: .60, confidence: .95},
  ]};
  const decision = recommendSkeletonComposition(pose, 900, 1600);
  assert.equal(compositionTemplates[decision.templateIndex].id, 'diagonal');
  assert.equal(buildCompositionTarget([{text: 'building', confidence: .95}], decision).templateIndex, decision.templateIndex);
  assert.equal(recommendSkeletonComposition(pose, 0, 1600), null);
});

test('guided scene selections round trip through camera preferences', () => {
  const {guidedScenes} = require('../src/scenarios/guidedCapture.ts');
  for (const scene of guidedScenes) {
    const saved = parseCameraPreferences({
      activeScenarioId: scene.id,
      templateId: scene.templateId,
      pose: scene.poseIds[0],
    });
    assert.equal(saved.activeScenarioId, scene.id);
    assert.equal(saved.templateId, scene.templateId);
    assert.equal(saved.pose, scene.poseIds[0]);
    assert.deepEqual(parseCameraPreferences(JSON.parse(JSON.stringify(saved))), saved);
  }
  assert.equal(parseCameraPreferences({activeScenarioId: 'unknown'}).activeScenarioId, null);
});

test('smart composition distinguishes a distant face in scenery from an unlocalized person', () => {
  const {buildSubjectRecommendations} = require('../src/utils/subjectComposition.ts');
  const common = {width: 1080, height: 1920, pose: null, objects: [], mirrored: false};
  const face = {x: 500, y: 400, width: 100, height: 150};
  const portrait = buildSubjectRecommendations({...common, faces: [face], labels: [{text: 'mountain', confidence: .95}]});
  assert.equal(compositionTemplates[portrait[0].templateIndex].id, 'wide-scene-person');
  const person = buildSubjectRecommendations({...common, faces: [], labels: [{text: 'person', confidence: .9}]});
  assert.equal(compositionTemplates[person[0].templateIndex].id, 'centered');
  assert.equal(person[0].showSilhouette, false);
});

test('reference joint matching tolerates cropped limbs but requires reliable torso coverage', () => {
  const {referenceJoints} = require('../src/silhouettes/referenceJoints.ts');
  const {matchReferencePose} = require('../src/utils/referencePoseMatch.ts');
  const standing = referenceJoints('ref-final-01');
  assert.ok(standing);
  const landmarks = standing.map(([name, x, y]) => ({name, x: .3 + x / 500, y: .1 + y / 500, confidence: .95}));
  const shifted = landmarks.map(point => /Elbow|Wrist|Knee|Ankle/.test(point.name) ? {...point, x: .85 - point.x, y: .85 - point.y} : point);
  assert.equal(matchReferencePose(standing, {landmarks}, 1), 'ready');
  assert.equal(matchReferencePose(standing, {landmarks: shifted}, 1), 'adjust');
  assert.equal(matchReferencePose(standing, {landmarks: landmarks.slice(0, -1)}, 1), 'ready');
  assert.equal(matchReferencePose(standing, {landmarks: landmarks.filter(point => !/Wrist|Ankle/.test(point.name))}, 1), 'ready');
  assert.equal(matchReferencePose(standing, {landmarks: landmarks.filter(point => !/Shoulder/.test(point.name))}, 1), 'waiting');
  assert.equal(matchReferencePose(standing, {landmarks: landmarks.slice(0, 7)}, 1), 'waiting');
  assert.equal(matchReferencePose(standing, {landmarks: landmarks.map(point => ({...point, confidence: .4}))}, 1), 'waiting');
  assert.equal(referenceJoints('couple-side-by-side'), undefined);
});

test('new reference joints fit their original outline artwork and can provide alignment guidance', () => {
  const {referenceJointArtwork, autoCaptureReferenceJoints} = require('../src/silhouettes/referenceJoints.ts');
  const ids = ['ref-final-01', 'ref-final-05', 'ref-final-34'];
  assert.equal(referenceJointArtwork('full-body'), undefined);
  for (const id of ids) {
    const artwork = referenceJointArtwork(id);
    const source = referencePoses.find(pose => pose.id === id).source;
    const png = fs.readFileSync(source);
    assert.equal(artwork.width, png.readUInt32BE(16), id);
    assert.equal(artwork.height, png.readUInt32BE(20), id);
    assert.equal(new Set(artwork.joints.map(([name]) => name)).size, artwork.joints.length, id);
    assert.ok(artwork.joints.every(([, x, y]) => x >= 0 && x < artwork.width && y >= 0 && y < artwork.height), id);
    assert.deepEqual(autoCaptureReferenceJoints(id), artwork.joints, id);
  }
});

test('auto shutter requires fresh consecutive matches and waits for a busy frame at the countdown deadline', () => {
  const {hasFreshCompositionMatch, shutterAtDeadline} = require('../src/utils/smartCaptureTiming.ts');
  assert.equal(hasFreshCompositionMatch(1, 4000, 5000), false);
  assert.equal(hasFreshCompositionMatch(2, 4000, 5000), true);
  assert.equal(hasFreshCompositionMatch(2, 4000, 7000), false);
  assert.equal(hasFreshCompositionMatch(2, 4000, 3000), false);
  const current = {automatic: true, cameraReady: true, cameraBusy: true, freshCompositionMatch: true, elapsedSinceDeadline: 0};
  assert.equal(shutterAtDeadline(current), 'wait');
  assert.equal(shutterAtDeadline({...current, cameraBusy: false}), 'capture');
  assert.equal(shutterAtDeadline({...current, freshCompositionMatch: false}), 'cancel');
  assert.equal(shutterAtDeadline({...current, elapsedSinceDeadline: 3000}), 'cancel');
  assert.equal(shutterAtDeadline({...current, cameraReady: false}), 'cancel');
  assert.equal(shutterAtDeadline({...current, automatic: false, cameraBusy: false, freshCompositionMatch: false}), 'capture');
});

test('joint score varies with in-frame coverage and confidence even when an ankle is cropped', () => {
  const {normalizePose} = require('../src/utils/poseDetection.ts');
  const full = sample().landmarks.map(point => ({...point, x: point.x * 100, y: point.y * 200}));
  const frame = landmarks => normalizePose({width: 100, height: 200, landmarks});
  const cropped = full.map(point => point.name === 'leftAnkle' ? {...point, y: 220} : point);
  const lowConfidence = cropped.map(point => point.name === 'leftWrist' ? {...point, confidence: .5} : point);
  const clear = frame(full);
  const partial = frame(cropped);
  const occluded = frame(lowConfidence);
  assert.ok(clear.score > partial.score);
  assert.ok(partial.score > occluded.score);
  assert.equal(partial.complete, false);
  assert.equal(partial.hint, '腳部接近或超出畫面，請稍微拉遠。');
  assert.equal(frame([cropped.find(point => point.name === 'leftAnkle')]), null);
});

test('outline placement allows modest movement and scale changes while rejecting clear framing errors', () => {
  const {autoCaptureReferenceArtwork} = require('../src/silhouettes/referenceJoints.ts');
  const {assessOutlinePlacement, matchReferencePose} = require('../src/utils/referencePoseMatch.ts');
  const artwork = autoCaptureReferenceArtwork('ref-final-01');
  const outline = {viewport: {width: 400, height: 800}, width: 120, height: 400, centerX: 190, centerY: 420, scale: 1.15, rotation: 15};
  const frame = {width: 800, height: 800};
  const poseAt = (placement, dx = 0, dy = 0, size = 1) => {
    const angle = placement.rotation * Math.PI / 180;
    const scale = Math.min(placement.width / artwork.width, placement.height / artwork.height) * placement.scale * size;
    return {landmarks: artwork.joints.map(([name, x, y]) => {
      const rx = (x - artwork.width / 2) * scale;
      const ry = (y - artwork.height / 2) * scale;
      const previewX = placement.centerX + dx + rx * Math.cos(angle) - ry * Math.sin(angle);
      const previewY = placement.centerY + dy + rx * Math.sin(angle) + ry * Math.cos(angle);
      return {name, x: (previewX + 200) / 800, y: previewY / 800, confidence: .95};
    })};
  };
  const atTarget = poseAt(outline);
  assert.equal(matchReferencePose(artwork.joints, atTarget, 1, outline.rotation), 'ready');
  assert.equal(assessOutlinePlacement(artwork, atTarget, frame, outline), 'ready');
  const partial = {landmarks: atTarget.landmarks.filter(point => !/Wrist|Ankle/.test(point.name))};
  assert.equal(assessOutlinePlacement(artwork, partial, frame, outline), 'ready');
  assert.equal(assessOutlinePlacement(artwork, poseAt(outline, 40, 50, 1.25), frame, outline), 'ready');
  assert.equal(assessOutlinePlacement(artwork, poseAt(outline, 95), frame, outline), 'left');
  assert.equal(assessOutlinePlacement(artwork, poseAt(outline, 0, -125), frame, outline), 'down');
  assert.equal(assessOutlinePlacement(artwork, poseAt(outline, 0, 0, .5), frame, outline), 'closer');
  assert.equal(assessOutlinePlacement(artwork, poseAt(outline, 0, 0, 1.65), frame, outline), 'farther');
  assert.equal(assessOutlinePlacement(artwork, atTarget, frame, null), 'waiting');
  const moved = {...outline, centerX: outline.centerX + 125, scale: 1.5, rotation: 30};
  assert.equal(assessOutlinePlacement(artwork, atTarget, frame, moved), 'right');
  assert.equal(assessOutlinePlacement(artwork, poseAt(moved), frame, moved), 'ready');
});


test('composition threshold follows the moved outline and tolerates ordinary face size variation', () => {
  const {autoCaptureReferenceArtwork} = require('../src/silhouettes/referenceJoints.ts');
  const {outlineFaceTarget} = require('../src/utils/referencePoseMatch.ts');
  const {autoCaptureCompositionMinimum} = require('../src/utils/smartCaptureTiming.ts');
  const outline = {viewport: {width: 400, height: 800}, width: 160, height: 400, centerX: 280, centerY: 480, scale: 1.1, rotation: 0};
  const target = outlineFaceTarget(autoCaptureReferenceArtwork('ref-final-01'), outline);
  const face = (x, y, scale) => {
    const side = Math.sqrt(target.expectedArea) * scale;
    return {x: x - side / 2, y: y - side / 2, width: side, height: side};
  };
  const template = compositionTemplates[0];
  const score = (faces) => scoreFaceComposition(faces, template, target);
  assert.ok(score([face(target.x, target.y, 1.4)]).total >= autoCaptureCompositionMinimum);
  assert.ok(score([face(target.x - .08, target.y + .05, .75)]).total >= autoCaptureCompositionMinimum);
  assert.ok(score([face(.06, target.y, 1)]).total < autoCaptureCompositionMinimum);
  assert.equal(score([]), null);
});


test('composition auto shutter works without pose evidence and waits for a usable face composition', () => {
  const {compositionMeetsAutoCapture, autoCaptureCompositionMinimum: minimum} = require('../src/utils/smartCaptureTiming.ts');
  assert.equal(compositionMeetsAutoCapture(minimum, 1, false), true);
  assert.equal(compositionMeetsAutoCapture(minimum - 1, 1, false), false);
  assert.equal(compositionMeetsAutoCapture(undefined, 0, false), false);
  assert.equal(compositionMeetsAutoCapture(100, 0, true), false);
  assert.equal(compositionMeetsAutoCapture(100, 2, false), false);
  assert.equal(compositionMeetsAutoCapture(minimum, 2, true), true);
});

test('iPhone uses the 80-point single-face threshold', () => {
  const {compositionMeetsAutoCapture, iPhoneAutoCaptureCompositionMinimum: minimum} = require('../src/utils/smartCaptureTiming.ts');
  assert.equal(minimum, 80);
  assert.equal(compositionMeetsAutoCapture(79, 1, false, minimum), false);
  assert.equal(compositionMeetsAutoCapture(80, 1, false, minimum), true);
  assert.equal(compositionMeetsAutoCapture(100, 2, false, minimum), false);
});

test('installed redrawn joint guides fit the bundled images', () => {
  const {redrawnReferenceJoints} = require('../src/silhouettes/redrawnReferenceJoints.ts');
  const supportedRasters = referencePoses.filter(pose => redrawnReferenceJoints[pose.id]);
  assert.ok(supportedRasters.length > 0);
  for (const {id, source} of supportedRasters) {
    const artwork = redrawnReferenceJoints[id];
    const png = fs.readFileSync(source);
    assert.equal(artwork.width, png.readUInt32BE(16), id);
    assert.equal(artwork.height, png.readUInt32BE(20), id);
    assert.equal(new Set(artwork.joints.map(([name]) => name)).size, artwork.joints.length, id);
    assert.ok(artwork.joints.every(([, x, y]) => x >= 0 && x < artwork.width && y >= 0 && y < artwork.height), id);
  }
});

test('edge guidance moves inward and backs up for opposite edges', () => {
  const template = compositionTemplates[0];
  const face = (x, y, width = .2) => ({x, y, width, height: .2});
  const hint = (bounds) => scoreFaceComposition([bounds], template).hint;
  assert.equal(hint(face(.01, .3)), '左側安全空間不足，人物往右一點。');
  assert.equal(hint(face(.79, .3)), '右側安全空間不足，人物往左一點。');
  assert.equal(hint(face(.4, .01)), '頭頂安全空間不足，人物往下一點。');
  assert.equal(hint(face(.4, .79)), '下方安全空間不足，人物往上一點。');
  assert.equal(hint(face(.01, .3, .98)), '稍微拉遠一點。');
});

test('small diagonal jitter retains the direction until the dominant axis changes', () => {
  const base = compositionTemplates[0];
  const template = {...base, silhouette: {...base.silhouette, x: .5, y: .704, height: .68}};
  const score = (y, previous = '') => scoreFaceComposition([{x: .6, y, width: .2, height: .2}], template, undefined, previous);
  assert.equal(score(.61, '人物往左一點。').hint, '人物往左一點。');
  assert.equal(score(.65, '人物往左一點。').hint, '人物往上一點。');
  assert.equal(score(.61).hint, '人物往上一點。');
  assert.equal(score(.61).total, score(.61, '人物往左一點。').total);
});

const {createTrackingDisplay} = require('../src/utils/trackingDisplay.ts');
const {createGuidanceExpiry} = require('../src/utils/compositionAnalysis.ts');
const {alignmentFromFramingHint} = require('../src/utils/compositionAlignment.ts');

test('iOS keeps the score and frame through a delayed sample without extending shutter eligibility', t => {
  t.mock.timers.enable({apis: ['setTimeout', 'Date'], now: 1200});
  t.mock.method(performance, 'now', () => Date.now());
  let shown = null;
  const display = createTrackingDisplay(score => {shown = score;});
  const shutter = createGuidanceExpiry(() => {});
  const aligned = {total: 91, hint: '構圖穩定，可以拍攝。'};
  display.observe(aligned, 1000);
  assert.equal(shutter.refresh(1000), true);
  t.mock.timers.tick(300);
  assert.equal(shutter.isFresh(), false);
  display.observe(null, 1400);
  t.mock.timers.tick(100);
  assert.equal(shown.total, 91);
  assert.equal(alignmentFromFramingHint(shown.hint).direction, 'aligned');
  display.observe({total: 67, hint: '再靠近人物一點。'}, 1400);
  assert.equal(alignmentFromFramingHint(shown.hint).direction, 'closer');
  t.mock.timers.tick(900);
  assert.equal(shown.total, 67);
  display.observe(aligned, 1900);
  display.observe(null, 2450);
  t.mock.timers.tick(399);
  assert.equal(shown.total, 67);
  t.mock.timers.tick(1);
  assert.equal(shown, null);
});

test('iOS rejects late or duplicate scores and drops the display on a camera change', t => {
  t.mock.timers.enable({apis: ['setTimeout', 'Date'], now: 1200});
  t.mock.method(performance, 'now', () => Date.now());
  const scores = [];
  const display = createTrackingDisplay(score => scores.push(score?.total ?? null));
  display.observe({total: 86}, 1000);
  for (const stamp of [900, 1000, NaN, 1201]) display.observe({total: 99}, stamp);
  display.clear();
  t.mock.timers.tick(2000);
  assert.deepEqual(scores, [86, null]);
});

test('comparison, stretching and focusing prompts are localized', () => {
  for (const language of ['en', 'ja', 'ko']) {
    for (const key of ['編輯後', '分割線置中', '返回編輯預覽', '顯示原圖', '拉長', '上緣', '下緣',
      '拉長幅度', '重設拉長幅度', '拉長範圍上緣', '拉長範圍下緣', '保留框外比例，上下邊緣會微裁',
      '對焦中…', 'AE/AF 鎖定 · 點一下解除', '無法鎖定對焦與曝光。']) {
      assert.notEqual(translate(key, language), key, language + ' ' + key);
    }
  }
});

test('camera save confirmation reserves the original-photo notice for imports', () => {
  const camera = fs.readFileSync(require.resolve('../src/screens/CameraScreen/CameraScreen.tsx'), 'utf8');
  const confirmation = camera.match(/Alert\.alert\('已儲存',\s*sourceKind === 'library'\s*\? '([^']+)'\s*: '([^']+)'\)/);
  assert.ok(confirmation);
  const [, imported, captured] = confirmation;
  assert.match(imported, /原始相簿照片保持不變/);
  assert.equal(captured, '已儲存至 BFCam 相簿');
  for (const language of ['en', 'ja', 'ko']) {
    for (const key of ['已儲存', imported, captured]) assert.notEqual(translate(key, language), key);
  }
});
