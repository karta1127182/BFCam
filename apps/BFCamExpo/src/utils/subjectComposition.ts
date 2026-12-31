import {calculateSmartSilhouette, normalizeFaceBounds, recommendFaceCompositions, type CompositionRecommendation, type FaceBounds, type SmartSilhouetteBounds} from './compositionRecommender';
import {chooseSceneComposition, chooseSceneSilhouette, classifyScene, type SceneKind} from './sceneComposition';
import type {ImageLabel, NormalizedPose, SceneObject} from './poseDetection';
import {orientComposition} from './compositionMirror';
import {compositionTemplates} from '../templates';
import {classifyHumanPosture} from './humanOutline';
import {isCenteredX, decision, extractDominantLines, hasDominantHorizon, hasQuietSideBackground, recommendCameraAngle, recommendSkeletonComposition, rankLineCompositions, recommendReflectionComposition, type GrayImage, type GeometryDecision} from './geometryComposition';

type Box = {x: number; y: number; width: number; height: number};
export type CompositionTarget = {
  scene: SceneKind;
  templateIndex: number;
  x: number;
  y: number;
  title: string;
  reason: string;
};
export type SubjectAnalysis = {
  personCount: number;
  pose: CompositionRecommendation['pose'];
  bounds: SmartSilhouetteBounds;
};
export function overlapArea(a: Box, b: Box) {
  return Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x))
    * Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y));
}
export const asRect = (box: SmartSilhouetteBounds): Box => ({...box, x: box.x - box.width / 2, y: box.y - box.height / 2});

// Only compare detected regions. No detection is not evidence that the whole background is empty.
export function avoidBackground(target: SmartSilhouetteBounds, obstacles: Box[]): SmartSilhouetteBounds {
  if (!obstacles.length) return target;
  const clampX = (x: number) => Math.max(target.width / 2 + .02, Math.min(1 - target.width / 2 - .02, x));
  const candidates = [target.x, 1 / 3, 2 / 3, .5].map(x => ({...target, x: clampX(x)}));
  const score = (candidate: SmartSilhouetteBounds) => obstacles.reduce((sum, obstacle) => sum + overlapArea(asRect(candidate), obstacle), 0)
    / Math.max(.001, candidate.width * candidate.height) + Math.abs(candidate.x - target.x) * .06;
  return candidates.reduce((best, candidate) => score(candidate) < score(best) ? candidate : best, candidates[0]);
}

export function findPet(objects: SceneObject[], faces: Box[]) {
  const pets = objects.filter(object => !faces.some(face => {
    const x = face.x + face.width / 2; const y = face.y + face.height / 2;
    return x >= object.x && x <= object.x + object.width && y >= object.y && y <= object.y + object.height;
  })).map(object => ({object, label: object.labels.filter(label => /\b(cat|dog)\b/i.test(label.text) && label.confidence >= .65)
    .sort((a, b) => b.confidence - a.confidence)[0]})).filter(item => item.label);
  return pets.sort((a, b) => b.object.width * b.object.height * b.label.confidence - a.object.width * a.object.height * a.label.confidence)[0];
}

/** Geometry owns the target; labels provide only a fallback when geometry is unavailable. */
export function buildCompositionTarget(labels: ImageLabel[], geometry?: GeometryDecision | null): CompositionTarget {
  const scene = chooseSceneComposition(labels, 0);
  const targetDecision = geometry ?? scene;
  const templateIndex = geometry ? geometry.templateIndex : scene.scene === 'unknown' ? 1 : scene.templateIndex;
  const anchor = orientComposition(compositionTemplates[templateIndex], geometry?.mirrorComposition).silhouette;
  return {scene: scene.scene, templateIndex, x: anchor.x, y: anchor.y, title: targetDecision.title, reason: targetDecision.reason};
}

/** Faces and pose choose only the person outline and its measured size. */
export function analyzeSubject(input: {
  faces: FaceBounds[]; width: number; height: number; pose: NormalizedPose | null; mirrored: boolean;
}): SubjectAnalysis | null {
  const smart = calculateSmartSilhouette(input.faces, input.width, input.height, input.pose, input.mirrored);
  if (!smart?.silhouette) return null;
  return {personCount: Math.max(1, input.faces.length), pose: smart.pose, bounds: smart.silhouette};
}

/** Combine a background target with a person outline without feeding person position back into composition selection. */
export function placeOutlineAtTarget(subject: SubjectAnalysis, target: CompositionTarget): SmartSilhouetteBounds {
  const {width, height} = subject.bounds;
  return {
    x: Math.max(width / 2, Math.min(1 - width / 2, target.x)),
    y: Math.max(height / 2, Math.min(1 - height / 2, target.y)),
    width,
    height,
  };
}

function recommendSceneDetail(scene: SceneKind, labels: ImageLabel[]): GeometryDecision | null {
  const confidence = (pattern: RegExp) => Math.max(0, ...labels.filter(label => pattern.test(label.text)).map(label => label.confidence));
  if (scene === 'food') {
    if (confidence(/^(coffee|dessert|drink|beverage)$/i) >= .55) {
      return decision('golden-spiral', '黃金螺旋', '咖啡、飲品或甜點可放在螺旋收束點。');
    }
    if (confidence(/^(tableware|meal|dinner|lunch)$/i) >= .55) {
      return decision('food-triangle', '三角餐盤', '讓主餐、飲料與配菜形成三角形。');
    }
    return decision('overhead-flatlay', '平鋪俯拍', '可從上方拍攝，讓餐盤留在安全框內。');
  }
  if (scene === 'landscape') {
    const land = confidence(/^(mountain|nature|forest|plant|field)$/i);
    const water = confidence(/^(water|sea|lake|beach|horizon)$/i);
    if (land >= .55 && land >= water) return decision('layered-landscape', '層次風景', '保留前景、中景和遠景。');
    if (water >= .55) return decision('horizon', '地平線', '可將水面基準線對齊水平三分線。');
  }
  return null;
}

function recommendObjectDetail(objects: SceneObject[], scene: SceneKind, faces: Box[]): GeometryDecision | null {
  const isDetailScene = scene === 'product' || scene === 'food';
  const isEnvironment = scene === 'landscape' || scene === 'architecture';
  if (!isDetailScene && !isEnvironment) return null;
  const candidates = objects.filter(object =>
    !faces.some(face => overlapArea(object, face) > 0) &&
    object.labels.some(label => label.confidence >= .75 && !/\b(person|people|man|woman|boy|girl|cat|dog)\b/i.test(label.text)));
  const foreground = isEnvironment ? candidates.filter(({x, y, width, height}) =>
    y + height >= .85 && (x <= .08 || x + width >= .92)
    && width * height >= .04 && width * height <= .23)
    .sort((a, b) => b.width * b.height - a.width * a.height)[0] : undefined;
  if (foreground) {
    return {...decision('foreground', '前景', '下緣一側有清楚的景物，可用它增加層次，並確認主體未被遮住。'),
      mirrorComposition: foreground.x + foreground.width / 2 > .5};
  }
  if (!isDetailScene || faces.length) return null;
  const main = candidates.filter(object => classifyScene(object.labels, 0) === scene)
    .sort((a, b) => b.width * b.height - a.width * a.height)[0];
  if (!main) return null;
  if (main.width >= .62 && main.height >= .48) {
    return decision('fill-frame', '填滿畫面', '主要物件已佔畫面較大區域，讓細節填滿畫面並保留必要邊界。');
  }
  const nearGolden = (coordinate: number) => Math.min(Math.abs(coordinate - .382), Math.abs(coordinate - .618)) <= .03;
  if (main.width * main.height >= .025 && main.width * main.height <= .2
    && nearGolden(main.x + main.width / 2) && nearGolden(main.y + main.height / 2)) {
    return decision('golden-ratio', '黃金分割', '主要物件的中心接近黃金分割交點，可將視覺焦點維持在附近。');
  }
  return null;
}

// Require local detail rather than overall brightness variation. A defocused
// frame can span the entire luminance range without any resolvable edges.
function hasBackgroundDetail({width, height, pixels, excluded}: GrayImage) {
  const minimum = Math.max(8, Math.ceil(Math.min(width, height) * .35));
  let count = 0;
  for (let y = 1; y < height; y++) for (let x = 1; x < width; x++) {
    const i = y * width + x;
    if (excluded?.[i] || excluded?.[i - 1] || excluded?.[i - width]) continue;
    if (Math.max(Math.abs(pixels[i] - pixels[i - 1]), Math.abs(pixels[i] - pixels[i - width])) >= 18 &&
        ++count >= minimum) return true;
  }
  return false;
}

export function buildSubjectRecommendations(input: {
  faces: FaceBounds[]; width: number; height: number; pose: NormalizedPose | null;
  labels: ImageLabel[]; objects: SceneObject[]; mirrored: boolean;
  geometryImage?: GrayImage | null;
  faceAngles?: {yaw?: number};
  cameraGravityZ?: number | null;
}): CompositionRecommendation[] {
  const {faces, width, height, pose, labels, mirrored} = input;
  const objects = input.objects.map(object => ({...object, x: mirrored ? 1 - object.x - object.width : object.x}));
  const sceneLabels = classifyScene(labels, 0) === 'unknown' ? [
    ...labels,
    ...objects.filter(object => object.width * object.height >= .06)
      .flatMap(object => object.labels.filter(label => label.confidence >= .8)),
  ] : labels;
  const normalizedFaces = normalizeFaceBounds(faces, width, height).map(face => ({...face, x: mirrored ? 1 - face.x - face.width : face.x}));
  const pet = findPet(objects, normalizedFaces);
  const subject = analyzeSubject({faces, width, height, pose, mirrored});
  const skeletonDecision = faces.length <= 1 ? recommendSkeletonComposition(pose, width, height, mirrored) : null;
  const personHint = labels.some(label => /^(person|people|man|woman|boy|girl)$/i.test(label.text) && label.confidence >= .7);
  const scene = classifyScene(sceneLabels, 0);
  const environment = scene === 'landscape' || scene === 'architecture';
  const frame = input.geometryImage;
  const sceneGeometry = frame && hasBackgroundDetail(frame) ? frame : null;
  // A masked wall is still usable when a person or a located subject is available.
  if (frame && !sceneGeometry && !subject && !personHint && !pet &&
      !objects.some(object => object.labels.some(label => label.confidence >= .75))) return [];
  const lines = sceneGeometry ? extractDominantLines(sceneGeometry) : [];
  const horizon = sceneGeometry && hasDominantHorizon(lines, sceneGeometry);
  const rankedLines = sceneGeometry ? rankLineCompositions(sceneGeometry, lines) : [];
  const [measuredLine] = rankedLines;
  const lineDecision = mirrored && measuredLine?.mirrorComposition !== undefined
    ? {...measuredLine, mirrorComposition: !measuredLine.mirrorComposition} : measuredLine;
  const reflection = sceneGeometry && !subject && !personHint &&
    sceneLabels.some(label => label.confidence >= .75 && /\b(water|lake|river|sea|pond|reflection|mirror)\b/i.test(label.text))
    ? recommendReflectionComposition(sceneGeometry) : null;
  const objectDecision = recommendObjectDetail(objects, scene, normalizedFaces);
  const sceneDetail = recommendSceneDetail(scene, sceneLabels);
  const cameraAngle = recommendCameraAngle(input.cameraGravityZ, mirrored, scene === 'food', lines, sceneGeometry);
  const face = normalizedFaces.length === 1 ? normalizedFaces[0] : undefined;
  const body = subject?.personCount === 1 ? asRect(subject.bounds) : null;
  const joints = pose?.landmarks.filter(point => point.confidence >= .7
    && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1) ?? [];
  const measuredPerson = joints.length >= 5 ? {
    x: Math.min(...joints.map(point => mirrored ? 1 - point.x : point.x)),
    y: Math.min(...joints.map(point => point.y)),
    width: Math.max(...joints.map(point => point.x)) - Math.min(...joints.map(point => point.x)),
    height: Math.max(...joints.map(point => point.y)) - Math.min(...joints.map(point => point.y)),
  } : null;
  const smallPerson = subject?.personCount === 1 && (measuredPerson
    ? measuredPerson.width <= .24 && measuredPerson.height <= .38
    : face && face.width <= .10 && face.height <= .12);
  const wide = environment && smallPerson
    ? decision('wide-scene-person', '大景小人', '人物在風景或建築中較小，可多保留環境。') : null;
  const closePortrait = face && (face.width >= .46 || face.height >= .48)
    ? decision('fill-frame', '填滿畫面', '臉部佔據較大區域，可用近距離構圖。') : null;
  const yaw = input.faceAngles?.yaw;
  const personArea = subject?.personCount === 1 ? measuredPerson ?? face ?? body : null;
  const gazeSubject = face ?? personArea;
  const personX = gazeSubject ? gazeSubject.x + gazeSubject.width / 2 : .5;
  const gaze = gazeSubject && !pet && ((yaw != null && Math.abs(yaw) >= 24 && Math.abs(yaw) <= 60) ||
    personX <= .34 || personX >= .66)
    ? {...decision('gaze-space', '視線留白', '可將人物安排在一側，並確認視線方向有留白。'),
      mirrorComposition: personX > .5} : null;
  const detailObjects = objects.filter(object => object.labels.some(label => label.confidence >= .75));
  const mainObject = detailObjects.reduce<SceneObject | undefined>((largest, object) =>
    !largest || object.width * object.height > largest.width * largest.height ? object : largest, undefined);
  const smallSubject = subject ? personArea : mainObject;
  const subjectOnRight = !!smallSubject && smallSubject.x >= .6;
  const reservedSideOccupied = (left: number, right: number) => subjectOnRight ? left < .6 : right > .4;
  const minimal = frame && smallSubject && !reservedSideOccupied(smallSubject.x, smallSubject.x + smallSubject.width)
    && smallSubject.y >= .52 && smallSubject.width * smallSubject.height <= .12
    && !detailObjects.some(object => object !== smallSubject && reservedSideOccupied(object.x, object.x + object.width)
      && object.width * object.height >= .025)
    && !lines.some(line => reservedSideOccupied(Math.min(line.a.x, line.b.x), Math.max(line.a.x, line.b.x)))
    && hasQuietSideBackground(frame, subjectOnRight)
    ? {...decision('minimal-space', '極簡留白', '主體在畫面一角，另一側可保留較大空間。'),
      mirrorComposition: subjectOnRight} : null;

  const mainSubject = subject?.personCount === 1 && !pet ? personArea
    : !subject && !personHint ? pet?.object ?? mainObject : null;
  const groupX = normalizedFaces.length > 1
    ? (Math.min(...normalizedFaces.map(f => f.x)) + Math.max(...normalizedFaces.map(f => f.x + f.width))) / 2
    : undefined;
  const measuredX = groupX ?? (mainSubject ? mainSubject.x + mainSubject.width / 2 : undefined);
  const subjectX = measuredX ?? .5;
  const canCenter = measuredX === undefined
    ? rankedLines.some(item => compositionTemplates[item.templateIndex].id === 'centered')
    : isCenteredX(measuredX);
  const subjectSide = subjectX <= .46 ? 'left' : subjectX >= .54 ? 'right' : null;
  const sidePortrait = !canCenter && measuredX !== undefined && !pet
    ? decision('rule-of-thirds', '人物・三分法', '依人物目前站位，推薦同一側的三分線。') : null;
  const bodyDecision = skeletonDecision && (canCenter || compositionTemplates[skeletonDecision.templateIndex].id !== 'centered')
    ? skeletonDecision : null;
  const personDecision = closePortrait ?? wide ?? bodyDecision ?? sidePortrait ?? {
    templateIndex: 1, title: '人物・基本置中', reason: '先以置中保留人物周圍空間。',
  };
  const sceneCandidate = scene === 'food' && normalizedFaces.length <= 1 && !closePortrait ? sceneDetail : null;
  // A landscape tag alone provides no evidence of a diagonal.
  const sceneFallback = scene !== 'unknown' && scene !== 'pet' && scene !== 'landscape' ? chooseSceneComposition(sceneLabels, 0) : null;
  const secondaryReflection = horizon && !reflection && !rankedLines.some(item =>
    ['layered-landscape', 'minimal-space', 's-curve'].includes(compositionTemplates[item.templateIndex].id))
    ? decision('reflection', '倒影構圖', '畫面有水平基準線；如果實景中有反射，可試用倒影構圖。') : null;
  const background = reflection ?? objectDecision ?? lineDecision ?? sceneDetail ?? minimal ?? sidePortrait ?? sceneFallback;
  const strongEnvironment = measuredLine?.anchor && measuredLine.confidence >= .82 &&
    (!subject || subject.personCount === 1) && (!subject || (() => {
      const anchorX = mirrored ? 1 - measuredLine.anchor.x : measuredLine.anchor.x;
      return Math.abs(subject.bounds.x - anchorX) <= .22;
    })());
  const personLine = strongEnvironment || lineDecision?.templateIndex === 3 ? lineDecision : null;
  const primary: GeometryDecision | null = sceneCandidate ?? (subject || personHint ? personLine ?? wide ?? cameraAngle ?? personDecision : background);
  const compositionTarget = buildCompositionTarget(sceneLabels, primary);
  if (subject) {
    if (subject.personCount === 1 && classifyHumanPosture(pose, width, height) === 'sitting') subject.pose = 'sitting';
  }
  let recommendations = recommendFaceCompositions(faces, width, height, pose, mirrored);
  const personCount = subject?.personCount ?? 0;
  if (!personCount && !personHint && pet) {
    const cat = /\bcat\b/i.test(pet.label.text);
    const box = pet.object;
    const scale = Math.min(1, .65 / box.height, .72 / box.width);
    recommendations = [{templateIndex: 0, pose: cat ? (box.width / box.height > 1.5 ? 'cat-resting' : 'cat') : 'dog',
      title: cat ? '貓咪三分法' : '狗狗三分法', reason: '請依構圖參考線調整取景',
      silhouette: {x: Math.min(2 / 3, 1 - box.width * scale / 2 - .03), y: Math.max(box.height * scale / 2 + .03, Math.min(1 - box.height * scale / 2 - .03, box.y + box.height / 2)), width: box.width * scale, height: box.height * scale}}];
  }
  if (!recommendations.length) {
    if (!primary && scene === 'landscape' && !cameraAngle) return [];
    if (!primary && !cameraAngle && scene === 'unknown' && !sceneGeometry) return [];
    if (!primary && scene === 'pet' && !sceneLabels.some(label => /\b(cat|dog)\b/i.test(label.text) && label.confidence >= .65)) return [];
    recommendations = [{...(primary ?? cameraAngle ?? chooseSceneComposition(sceneLabels, 0)), pose: chooseSceneSilhouette(scene, sceneLabels), showSilhouette: false}];
  }
  const personBounds = subject?.bounds;
  recommendations = recommendations.map((item, index) => {
    if (!subject) return item;
    if (index === 0 && sceneCandidate) {
      return {...sceneCandidate, pose: chooseSceneSilhouette(scene, sceneLabels), showSilhouette: false};
    }
    const target = index === 0 ? compositionTarget : (() => {
      const anchor = compositionTemplates[item.templateIndex].silhouette;
      return {...compositionTarget, templateIndex: item.templateIndex, x: anchor.x, y: anchor.y};
    })();
    return {...item,
      templateIndex: target.templateIndex,
      mirrorComposition: index === 0 ? primary?.mirrorComposition : item.mirrorComposition,
      pose: subject.pose,
      silhouette: placeOutlineAtTarget(subject, target),
      title: index === 0 ? target.title : item.title,
      reason: index === 0 ? target.reason : item.reason};
  });
  if (personCount === 1 && pet && personBounds && !sceneCandidate) {
    const person = asRect(personBounds); const animal = pet.object;
    const left = Math.min(person.x, animal.x); const right = Math.max(person.x + person.width, animal.x + animal.width);
    const top = Math.min(person.y, animal.y); const bottom = Math.max(person.y + person.height, animal.y + animal.height);
    const scale = Math.min(1, .88 / (right - left), .75 / (bottom - top));
    const cat = /\bcat\b/i.test(pet.label.text);
    const compositeWidth = (right - left) * scale; const compositeHeight = (bottom - top) * scale;
    const highLowIndex = compositionTemplates.findIndex(template => template.id === 'high-low-subjects');
    recommendations = recommendations.map((item, index) => {
      const templateIndex = index === 0 ? highLowIndex : item.templateIndex;
      const anchor = compositionTemplates[templateIndex].silhouette;
      return {
        ...item,
        templateIndex,
        mirrorComposition: index === 0
          ? personBounds.x > animal.x + animal.width / 2 : item.mirrorComposition,
        pose: cat ? 'person-with-cat' : 'person-with-dog',
        silhouette: {
          x: Math.max(compositeWidth / 2, Math.min(1 - compositeWidth / 2, anchor.x)),
          y: Math.max(compositeHeight / 2, Math.min(1 - compositeHeight / 2, anchor.y)),
          width: compositeWidth,
          height: compositeHeight,
        },
        title: cat ? '人物與貓咪合照' : '人物與狗狗合照',
        reason: '請依構圖參考線調整取景',
      };
    });
  }
  // Keep direct measurements visible ahead of secondary background guesses.
  const posture = bodyDecision && ['triangle', 'negative-space'].includes(compositionTemplates[bodyDecision.templateIndex].id)
    ? bodyDecision : null;
  const alternatives = [cameraAngle, posture, gaze, wide, closePortrait, objectDecision, sceneDetail, lineDecision,
    ...rankedLines.slice(1).map(item => mirrored && item.mirrorComposition !== undefined
    ? {...item, mirrorComposition: !item.mirrorComposition} : item), secondaryReflection, minimal];
  const [first, ...defaults] = recommendations;
  if (subject && !first.pose.startsWith('person-with-')) alternatives.push(personDecision);
  const ranked = [first, ...alternatives.flatMap(item => {
    if (!item) return [];
    const template = compositionTemplates[item.templateIndex];
    const silhouette = subject && (item === gaze || item === personDecision || item === cameraAngle || item === posture || item === wide || item === closePortrait)
      ? placeOutlineAtTarget(subject, buildCompositionTarget(sceneLabels, item)) : undefined;
    return [{...item, pose: silhouette ? subject!.pose : template.silhouette.variant,
      silhouette, showSilhouette: Boolean(silhouette)}];
  }), ...defaults];
  const seen = new Set<number>();
  recommendations = ranked.filter(item => {
    if (!canCenter && compositionTemplates[item.templateIndex].id === 'centered') return false;
    if (seen.has(item.templateIndex)) return false;
    seen.add(item.templateIndex);
    return true;
  });
  const subjectRegions: Box[] = [...(personBounds ? [asRect(personBounds)] : []), ...(pet ? [pet.object] : [])];
  const obstacles = objects.filter(object => object.width * object.height < .75
    && !subjectRegions.some(region => overlapArea(object, region) / Math.max(.001, Math.min(object.width * object.height, region.width * region.height)) > .45)
    && !normalizedFaces.some(bounds => overlapArea(object, bounds) / Math.max(.001, bounds.width * bounds.height) > .5));
  return recommendations.map(item => {
    const templateX = compositionTemplates[item.templateIndex].silhouette.x;
    if (item.mirrorComposition === undefined && subjectSide && templateX !== .5 && !item.pose.startsWith('person-with-')) {
      const mirrorComposition = (templateX < .5) !== (subjectSide === 'left');
      const silhouette = item.silhouette && mirrorComposition ? {...item.silhouette, x: 1 - item.silhouette.x} : item.silhouette;
      item = {...item, mirrorComposition, silhouette};
    }
    if (!item.silhouette) return item;
    // Person outlines keep the chosen guide anchor. Other subjects can avoid obstacles.
    const placed = personCount ? item.silhouette : avoidBackground(item.silhouette, obstacles);
    return {...item, silhouette: placed,
      reason: item.reason + (!personCount && obstacles.length ? ' 已比較偵測到的景物區域，選擇重疊較少的站位；請確認實際畫面。' : '')};
  });
}
