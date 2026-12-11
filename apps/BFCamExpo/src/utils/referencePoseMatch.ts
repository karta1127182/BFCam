import {makeCoverProjection} from './smartSubjectGeometry';
import type {PoseLandmarkName, NormalizedPose} from './poseDetection';

export type ReferenceJoint = readonly [PoseLandmarkName, number, number];

type Point = {x: number; y: number};
type Size = {width: number; height: number};
type PoseArtwork = Size & {joints: readonly ReferenceJoint[]};

export type OutlinePlacement = {
  viewport: Size;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  scale: number;
  gestureScale?: number;
  rotation: number;
  mirrored?: boolean;
};

export type OutlinePlacementReader = () => OutlinePlacement;

function rotate(point: Point, radians: number): Point {
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return {x: point.x * cos - point.y * sin, y: point.x * sin + point.y * cos};
}

function normalize(points: Point[]) {
  const center = points.reduce((sum, p) => ({x: sum.x + p.x / points.length, y: sum.y + p.y / points.length}), {x: 0, y: 0});
  const scale = Math.sqrt(points.reduce((sum, p) => sum + (p.x - center.x) ** 2 + (p.y - center.y) ** 2, 0) / points.length);
  return scale > 0.001 ? points.map(p => ({x: (p.x - center.x) / scale, y: (p.y - center.y) / scale})) : null;
}

const opposite = (name: PoseLandmarkName) => name.replace(/^left|^right/, side => side === 'left' ? 'right' : 'left') as PoseLandmarkName;

const torso = new Set<PoseLandmarkName>(['leftShoulder', 'rightShoulder', 'leftHip', 'rightHip']);

function pairVisibleJoints(reference: readonly ReferenceJoint[], pose: NormalizedPose | null, mirrored: boolean) {
  const points = new Map(pose?.landmarks.filter(p => p.confidence >= .65 &&
    Number.isFinite(p.x) && Number.isFinite(p.y) && p.x > .025 && p.x < .975 && p.y > .025 && p.y < .975)
    .map(p => [p.name, p]));
  const pairs = reference.flatMap(joint => {
    const point = points.get(mirrored ? opposite(joint[0]) : joint[0]);
    return point ? [{joint, point}] : [];
  });
  const core = reference.filter(([name]) => torso.has(name));
  const torsoCount = pairs.filter(({joint}) => torso.has(joint[0])).length;
  // Cropped cards may show a shoulder line but no hips. In those cases the
  // annotated torso points still need to be visible for a stable match.
  const requiredTorso = Math.min(3, core.length);
  return requiredTorso >= 2 && pairs.length >= Math.max(5, Math.ceil(reference.length * .6)) &&
    torsoCount >= requiredTorso ? pairs : [];
}

export function matchReferencePoseDetails(reference: readonly ReferenceJoint[], pose: NormalizedPose | null, aspect = 1, rotation = 0, expectedMirrored?: boolean): {
  status: 'waiting' | 'adjust' | 'ready'; mirrored: boolean;
} {
  if (!Number.isFinite(aspect) || aspect <= 0) return {status: 'waiting', mirrored: false};
  const radians = -rotation * Math.PI / 180;
  let hasRequired = false;
  for (const mirrored of expectedMirrored === undefined ? [false, true] : [expectedMirrored]) {
    const pairs = pairVisibleJoints(reference, pose, mirrored);
    if (!pairs.length) continue;
    const target = normalize(pairs.map(({joint: [, x, y]}) => ({x, y})));
    const actual = normalize(pairs.map(({point}) => {
      const aligned = rotate({x: point.x * aspect, y: point.y}, radians);
      return {x: aligned.x * (mirrored ? -1 : 1), y: aligned.y};
    }));
    if (!target || !actual) continue;
    hasRequired = true;
    const error = target.map((p, index) => Math.hypot(p.x - actual[index].x, p.y - actual[index].y));
    if (error.every(value => value <= .52) &&
      Math.sqrt(error.reduce((sum, value) => sum + value ** 2, 0) / error.length) <= .30) return {status: 'ready', mirrored};
  }
  return {status: hasRequired ? 'adjust' : 'waiting', mirrored: false};
}

export function matchReferencePose(reference: readonly ReferenceJoint[], pose: NormalizedPose | null, aspect = 1, rotation = 0) {
  return matchReferencePoseDetails(reference, pose, aspect, rotation).status;
}

function outlineProjection(artwork: PoseArtwork, outline: OutlinePlacement) {
  const {viewport, width, height, centerX, centerY, rotation, scale} = outline;
  const dimensions = [viewport.width, viewport.height, width, height, artwork.width, artwork.height, scale];
  if (dimensions.some(value => !Number.isFinite(value) || value <= 0) ||
      ![centerX, centerY, rotation].every(Number.isFinite)) return null;
  const pixelsPerUnit = Math.min(width / artwork.width, height / artwork.height) * scale;
  const radians = rotation * Math.PI / 180;
  return ([, x, y]: ReferenceJoint, mirrored = false) => {
    const point = rotate({x: (x - artwork.width / 2) * pixelsPerUnit * (mirrored ? -1 : 1),
      y: (y - artwork.height / 2) * pixelsPerUnit}, radians);
    return {x: centerX + point.x, y: centerY + point.y};
  };
}

export function outlineFaceTarget(artwork: PoseArtwork, outline: OutlinePlacement, mirrored = outline.mirrored ?? false) {
  const project = outlineProjection(artwork, outline);
  const nose = artwork.joints.find(([name]) => name === 'nose');
  if (!project || !nose) return undefined;
  const point = project(nose, mirrored);
  const body = bounds(artwork.joints.map(joint => project(joint, mirrored)));
  const faceSize = Math.hypot(body.width, body.height) * .17;
  return {x: point.x / outline.viewport.width, y: point.y / outline.viewport.height,
    expectedArea: Math.max(.001, .8 * faceSize ** 2 / (outline.viewport.width * outline.viewport.height))};
}

function bounds(points: Point[]) {
  const xs = points.map(point => point.x);
  const ys = points.map(point => point.y);
  const left = Math.min(...xs), right = Math.max(...xs);
  const top = Math.min(...ys), bottom = Math.max(...ys);
  return {x: (left + right) / 2, y: (top + bottom) / 2, width: right - left, height: bottom - top};
}

// Use the same thumbnail fit as the reference drawing and the same preview
// crop as the live joint overlay. Both bounds are measured in preview points.
export function assessOutlinePlacement(
  artwork: PoseArtwork,
  pose: NormalizedPose | null,
  frame: Size,
  outline: OutlinePlacement | null | undefined,
  mirrored = outline?.mirrored ?? false,
): 'waiting' | 'ready' | 'left' | 'right' | 'up' | 'down' | 'closer' | 'farther' {
  if (!outline || !Number.isFinite(frame.width) || !Number.isFinite(frame.height) ||
      frame.width <= 0 || frame.height <= 0) return 'waiting';
  const projectOutline = outlineProjection(artwork, outline);
  const pairs = pairVisibleJoints(artwork.joints, pose, mirrored);
  if (!projectOutline || !pairs.length) return 'waiting';
  const {viewport} = outline;
  const project = makeCoverProjection(frame, viewport);
  const observed = pairs.map(({point}) => {
    const p = project(point);
    return {x: p.x * viewport.width, y: p.y * viewport.height};
  });
  const target = bounds(pairs.map(({joint}) => projectOutline(joint, mirrored)));
  const actual = bounds(observed);
  const xOffset = (actual.x - target.x) / Math.max(viewport.width * .13, target.width * .35);
  const yOffset = (actual.y - target.y) / Math.max(viewport.height * .11, target.height * .23);
  if (Math.abs(xOffset) > 1 || Math.abs(yOffset) > 1) {
    return Math.abs(xOffset) >= Math.abs(yOffset) ? (xOffset > 0 ? 'left' : 'right') : (yOffset > 0 ? 'up' : 'down');
  }

  const sizeRatio = Math.hypot(actual.width, actual.height) / Math.hypot(target.width, target.height);
  if (!Number.isFinite(sizeRatio)) return 'waiting';
  if (sizeRatio < .60) return 'closer';
  if (sizeRatio > 1.60) return 'farther';
  return 'ready';
}


export type GroupPoseArtwork = Size & {people: readonly (readonly ReferenceJoint[])[]};

// Two camera observations must both satisfy a different reference in the same
// frame. Observation order is not guaranteed by Vision.
export function matchOutlineGroup(
  artwork: GroupPoseArtwork,
  poses: readonly NormalizedPose[],
  frame: Size,
  outline: OutlinePlacement | null | undefined,
) {
  if (artwork.people.length !== 2 || poses.length !== 2 || !outline) return false;
  return [[poses[0], poses[1]], [poses[1], poses[0]]].some(order =>
    artwork.people.every((joints, index) => {
      const pose = order[index];
      const result = matchReferencePoseDetails(joints, pose, frame.width / frame.height, outline.rotation, outline.mirrored || undefined);
      // Per-person mirroring would move one subject to the other side of the
      // group image. Keep the guide as drawn for group placement.
      return result.status === 'ready' &&
        assessOutlinePlacement({...artwork, joints}, pose, frame, outline) === 'ready';
    }));
}


export function groupFaceTarget(artwork: GroupPoseArtwork, outline: OutlinePlacement, faceCount: number, faceX?: number) {
  const targets = artwork.people.flatMap(joints => {
    const target = outlineFaceTarget({...artwork, joints}, outline);
    return target ? [target] : [];
  });
  if (!targets.length) return undefined;
  if (faceCount === 1 && faceX !== undefined) {
    return targets.reduce((closest, target) => Math.abs(target.x - faceX) < Math.abs(closest.x - faceX) ? target : closest);
  }
  const extents = bounds(targets.flatMap(target => {
    const half = Math.sqrt(target.expectedArea) / 2;
    return [{x: target.x - half, y: target.y - half}, {x: target.x + half, y: target.y + half}];
  }));
  return {x: extents.x, y: extents.y, expectedArea: extents.width * extents.height};
}
