// The camera and template positions use normalized, upright image coordinates.
export const poseJointNames = [
  'nose', 'leftShoulder', 'rightShoulder', 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist',
  'leftHip', 'rightHip', 'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle',
] as const;
export type PoseJoint = typeof poseJointNames[number];
export type PoseStyle = 'any' | 'masculine' | 'feminine';
export type PoseClass = 'standing' | 'sitting' | 'unknown';
export type PoseMode = 'auto' | Exclude<PoseClass, 'unknown'>;
export type PoseFraming = 'full' | 'half' | 'close';
export type PoseScene = 'portrait' | 'selfie' | 'mirror';
type Point = {x: number; y: number};
type Landmark = Point & {name: PoseJoint; confidence: number};
type JointMap = Partial<Record<PoseJoint, Landmark>>;
type Size = {width: number; height: number};
type Placement = Size & Point;
type PoseImage = Size & {landmarks: readonly Landmark[]};
export type PoseObservation = PoseImage & {people: number | null; capturedAt: number; front: boolean};
export type ClassifiedPose = PoseImage & {
  capturedAt: number;
  framing: PoseFraming;
  poseClass: PoseClass;
  center: Point;
  span: number;
  front: boolean;
};
export type PoseCandidate<Id extends string = string> = {
  id: Id;
  style: Exclude<PoseStyle, 'any'> | 'neutral';
  poseClass?: Exclude<PoseClass, 'unknown'>;
  framing: readonly PoseFraming[];
  scenes: readonly PoseScene[];
  mirrorAllowed: boolean;
  artwork?: PoseImage;
  required: readonly PoseJoint[];
  placement: Placement;
  family?: string;
};
export type PoseRecommendation<Id extends string = string> = {
  id: Id;
  score: number;
  mirror: boolean;
  coverage: number;
  mode: 'geometry' | 'category';
  reason: '動作接近目前姿勢' | '符合目前取景';
};

const body: readonly (readonly PoseJoint[])[] = [
  ['leftShoulder', 'rightShoulder', 'leftHip', 'rightHip'],
  ['leftElbow', 'rightElbow', 'leftWrist', 'rightWrist'],
  ['leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle'],
  ['nose'],
];
const weights = [.3, .3, .3, .1];
const upper = new Set<PoseJoint>(body.flatMap((group, index) => index === 2 ? [] : group));
const known = new Set<PoseJoint>(poseJointNames);
const mirrorName = (name: PoseJoint): PoseJoint => {
  if (name === 'nose') return name;
  return (name.startsWith('left') ? name.replace('left', 'right') : name.replace('right', 'left')) as PoseJoint;
};
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const mid = (a: Point, b: Point): Point => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});
const clamp = (n: number, low = 0, high = 1) => Math.max(low, Math.min(high, n));

function validSize({width, height}: Size) {
  return Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0 && Number.isFinite(width / height) && width / height > 0;
}

function joints(image: PoseImage, mirror = false, rotation = 0): JointMap {
  if (!validSize(image)) return {};
  const aspect = image.width / image.height;
  const rad = rotation * Math.PI / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const points: JointMap = {};
  for (const point of image.landmarks) {
    if (!known.has(point.name) || !Number.isFinite(point.x) || !Number.isFinite(point.y) || !Number.isFinite(point.confidence) ||
      point.x < 0 || point.x > 1 || point.y < 0 || point.y > 1 || point.confidence < .6 || point.confidence > 1) continue;
    const name = mirror ? mirrorName(point.name) : point.name;
    if ((points[name]?.confidence ?? 0) < point.confidence) {
      const x = ((mirror ? 1 - point.x : point.x) - .5) * aspect;
      const y = point.y - .5;
      points[name] = {...point, name, x: x * cos - y * sin + aspect / 2, y: x * sin + y * cos + .5};
    }
  }
  return points;
}

export function jointAngle(a?: Point, b?: Point, c?: Point) {
  if (!a || !b || !c) return null;
  const denominator = distance(a, b) * distance(c, b);
  if (!Number.isFinite(denominator) || denominator <= 1e-8) return null;
  return Math.acos(clamp(((a.x - b.x) * (c.x - b.x) + (a.y - b.y) * (c.y - b.y)) / denominator, -1, 1)) * 180 / Math.PI;
}

function vertical(a: Point, b: Point) {
  return Math.atan2(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) * 180 / Math.PI;
}

const sides = ['left', 'right'] as const;
function classifySide(map: JointMap, side: typeof sides[number]): PoseClass | undefined {
  const shoulder = map[`${side}Shoulder`];
  const hip = map[`${side}Hip`];
  const knee = map[`${side}Knee`];
  const ankle = map[`${side}Ankle`];
  if (!shoulder || !hip || !knee || !ankle) return undefined;
  const hipAngle = jointAngle(shoulder, hip, knee);
  const kneeAngle = jointAngle(hip, knee, ankle);
  if (hipAngle === null || kneeAngle === null || shoulder.y >= hip.y || knee.y >= ankle.y) return 'unknown';
  if (kneeAngle >= 155 && hipAngle >= 145 && knee.y > hip.y && vertical(hip, knee) <= 35 && vertical(shoulder, hip) <= 35) return 'standing';
  if (hipAngle >= 55 && hipAngle <= 130 && kneeAngle >= 50 && kneeAngle <= 135 &&
    vertical(hip, knee) >= 50 && knee.y >= hip.y - .025) return 'sitting';
  return 'unknown';
}

export function classifyPose(observation: PoseObservation): ClassifiedPose | null {
  if (observation.people === 0 || (observation.people ?? 1) > 1 || !validSize(observation)) return null;
  const map = joints(observation);
  const {nose, leftShoulder, rightShoulder, leftHip, rightHip} = map;
  if (!nose || !leftShoulder || !rightShoulder) return null;
  const shoulder = mid(leftShoulder, rightShoulder);
  const hip = leftHip && rightHip ? mid(leftHip, rightHip) : leftHip ?? rightHip;
  const aspect = observation.width / observation.height;
  const span = distance(leftShoulder, rightShoulder);
  if (span < .012) return null;
  const legs = sides.map(side => classifySide(map, side)).filter(value => value !== undefined);
  const full = Boolean(hip && legs.length);
  const framing = full ? 'full' : hip ? 'half' : span / aspect >= .32 ? 'close' : null;
  if (!framing) return null;
  const poseClass = full && legs.every(value => value === legs[0]) ? legs[0] : 'unknown';
  return {...observation, framing, poseClass, center: {x: shoulder.x / aspect, y: shoulder.y}, span: span / aspect};
}

function canonical(live: JointMap, target: JointMap) {
  const both = (a: PoseJoint, b: PoseJoint) => live[a] && live[b] && target[a] && target[b];
  if (!both('leftShoulder', 'rightShoulder')) return null;
  const hips = Boolean(both('leftHip', 'rightHip'));
  return [live, target].map(points => {
    const shoulder = mid(points.leftShoulder!, points.rightShoulder!);
    const anchor = hips ? mid(points.leftHip!, points.rightHip!) : shoulder;
    return {anchor, scale: hips ? distance(shoulder, anchor) : distance(points.leftShoulder!, points.rightShoulder!)};
  });
}

const prepared = new WeakMap<PoseImage, [JointMap, JointMap]>();
function templateJoints(target: PoseImage, mirror: boolean) {
  let variants = prepared.get(target);
  if (!variants) {
    variants = [joints(target), joints(target, true)];
    prepared.set(target, variants);
  }
  return variants[Number(mirror)];
}

export function comparePose(live: PoseImage, target: PoseImage, framing: PoseFraming,
  required: readonly PoseJoint[], mirror = false, rotation = 0) {
  if (!Number.isFinite(rotation)) return null;
  return compareJoints(joints(live), rotation % 360 ? joints(target, mirror, rotation) : templateJoints(target, mirror),
    framing, required, mirror);
}

function compareJoints(a: JointMap, b: JointMap, framing: PoseFraming, required: readonly PoseJoint[], mirror: boolean) {
  const needed = mirror ? required.map(mirrorName) : required;
  if (needed.some(name => !a[name] || !b[name])) return null;
  const anchors = canonical(a, b);
  if (!anchors || anchors.some(value => value.scale < .012 || !Number.isFinite(value.scale))) return null;
  const groups = body.map(group => group.filter(name => framing === 'full' || upper.has(name)));
  let possible = 0;
  let available = 0;
  let position = 0;
  let positionWeight = 0;
  let count = 0;
  groups.forEach((group, index) => {
    if (!group.length) return;
    possible += weights[index];
    for (const name of group) {
      const from = a[name];
      const to = b[name];
      if (!from || !to) continue;
      const rawWeight = weights[index] / group.length;
      const w = rawWeight * Math.min(from.confidence, to.confidence);
      const delta = (p: Point, k: typeof anchors[number]) => ({x: (p.x - k.anchor.x) / k.scale, y: (p.y - k.anchor.y) / k.scale});
      position += w * clamp(distance(delta(from, anchors[0]), delta(to, anchors[1])) / 1.5);
      positionWeight += w;
      available += rawWeight;
      count++;
    }
  });
  const coverage = possible > 0 ? available / possible : 0;
  if (!positionWeight || coverage < .6 || count < (framing === 'full' ? 6 : 4)) return null;
  const chains = sides.flatMap(side => [
    [`${side}Shoulder`, `${side}Elbow`, `${side}Wrist`],
    ...(framing === 'full' ? [
      [`${side}Shoulder`, `${side}Hip`, `${side}Knee`],
      [`${side}Hip`, `${side}Knee`, `${side}Ankle`],
    ] : []),
  ]) as PoseJoint[][];
  const angleDifferences = chains.flatMap(([p, q, r]) => {
    const from = jointAngle(a[p], a[q], a[r]);
    const to = jointAngle(b[p], b[q], b[r]);
    return from === null || to === null ? [] : [clamp(Math.abs(from - to) / 90)];
  });
  const pos = position / positionWeight;
  const angle = angleDifferences.length ? angleDifferences.reduce((sum, n) => sum + n, 0) / angleDifferences.length : null;
  const difference = angle === null ? pos : .55 * pos + .45 * angle;
  return {similarity: 100 * (1 - difference) * (.7 + .3 * coverage), ease: 100 * (1 - (angle ?? pos)), coverage};
}

export function rankPoses<Id extends string>(
  current: ClassifiedPose,
  candidates: readonly PoseCandidate<Id>[],
  options: {style: PoseStyle; mode: PoseMode; mirrorScene: boolean; target: Point},
): PoseRecommendation<Id>[] {
  const scene = options.mirrorScene ? 'mirror' : current.front && current.framing !== 'full' ? 'selfie' : 'portrait';
  const posture = options.mode === 'auto' ? current.poseClass : options.mode;
  const skeleton = joints(current);
  const ranked = candidates.flatMap((candidate): PoseRecommendation<Id>[] => {
    if (!candidate.scenes.includes(scene) ||
      (options.style !== 'any' && candidate.style !== 'neutral' && options.style !== candidate.style) ||
      (candidate.poseClass && candidate.poseClass !== posture)) return [];
    const framingIndex = candidate.framing.indexOf(current.framing);
    const {x, y, width, height} = candidate.placement;
    if (framingIndex < 0 || ![x, y, width, height].every(Number.isFinite) || width <= 0 || height <= 0) return [];
    const margin = Math.min(x - width / 2, y - height / 2, 1 - x - width / 2, 1 - y - height / 2);
    if (margin < .015) return [];
    const fit = framingIndex === 0 ? 100 : 70;
    const space = 100 * clamp(margin / .055);
    const composition = 100 * (1 - clamp(Math.abs(x - options.target.x) / .5));
    const score = (match: ReturnType<typeof comparePose>) =>
      (20 * fit + 15 * space + 10 * composition + (match ? 35 * match.similarity + 15 * match.ease : 0)) / (match ? 95 : 45);
    const direct = candidate.artwork && compareJoints(skeleton, templateJoints(candidate.artwork, false), current.framing, candidate.required, false);
    const reflected = candidate.artwork && candidate.mirrorAllowed &&
      compareJoints(skeleton, templateJoints(candidate.artwork, true), current.framing, candidate.required, true);
    const mirror = Boolean(reflected && (!direct || score(reflected) > score(direct)));
    const match = (mirror ? reflected : direct) || null;
    const total = score(match);
    if (!Number.isFinite(total) || total < 60) return [];
    return [{id: candidate.id, score: total, mirror, coverage: match?.coverage ?? 0,
      mode: match ? 'geometry' : 'category', reason: match ? '動作接近目前姿勢' : '符合目前取景'}];
  });
  ranked.sort((a, b) => Number(b.mode === 'geometry') - Number(a.mode === 'geometry') ||
    b.score - a.score || (a.id < b.id ? -1 : Number(a.id !== b.id)));
  const families = new Map(candidates.map(candidate => [candidate.id, candidate.family ?? candidate.id]));
  const used = new Set<string>();
  return ranked.filter(result => {
    const family = families.get(result.id) ?? result.id;
    if (used.has(family)) return false;
    used.add(family);
    return true;
  });
}
