import {iPhoneAutoCaptureCompositionMinimum as autoCaptureCompositionMinimum} from './smartCaptureTiming';
import {spaceTarget, type FramingTarget} from './spaceFraming';
import type {CompositionTemplate} from '../types/composition';
import type {NormalizedFaceBounds} from './compositionRecommender';

export type CompositionScore = {
  total: number;
  position: number;
  size: number;
  safety: number;
  hint: string;
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function scoreFaceComposition(
  faces: NormalizedFaceBounds[],
  template: CompositionTemplate,
  target?: FramingTarget,
  previousHint = '',
): CompositionScore | null {
  if (!faces.length) return null;
  if (faces.some(face => !Number.isFinite(face.x) || !Number.isFinite(face.y) ||
    !Number.isFinite(face.width) || !Number.isFinite(face.height) || face.width <= 0 || face.height <= 0)) return null;
  const left = Math.min(...faces.map(face => face.x));
  const top = Math.min(...faces.map(face => face.y));
  const right = Math.max(...faces.map(face => face.x + face.width));
  const bottom = Math.max(...faces.map(face => face.y + face.height));
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  target = target ?? spaceTarget(template);
  if (target && (![target.x, target.y, target.expectedArea].every(Number.isFinite) || target.expectedArea <= 0)) return null;
  if (target?.people && faces.length !== target.people) return null;
  const targetX = target?.x ?? template.silhouette.x;
  const targetY = target?.y ?? clamp(template.silhouette.y - template.silhouette.height * .3, .12, .6);
  const offsetX = centerX - targetX;
  const offsetY = centerY - targetY;
  const distance = target?.boxWidth && target.boxHeight
    ? Math.hypot(offsetX * .4 / target.boxWidth, offsetY * .4 / target.boxHeight)
    : Math.hypot(offsetX, offsetY);
  // A 10% offset costs 22 points, even with perfect size and margins.
  const position = Math.round(clamp(50 - distance * 220, 0, 50));

  const area = target?.kind === 'group'
    ? faces.reduce((sum, face) => sum + face.width * face.height, 0) / faces.length
    : (right - left) * (bottom - top);
  const expectedArea = target?.expectedArea ?? (template.silhouette.variant === 'half-body' ? .12 : .07);
  // Penalize small faces proportionally and keep a linear penalty for oversizing.
  const ratio = area / expectedArea;
  const sizeDifference = ratio < 1 ? -Math.log(ratio) : ratio - 1;
  const size = Math.round(clamp(25 - sizeDifference * 18, 0, 25));

  const minimumMargin = Math.min(left, top, 1 - right, 1 - bottom);
  const safety = Math.round(clamp(minimumMargin / .08, 0, 1) * 25);
  const raw = position + size + safety;
  // A safety hint and an automatic shutter must never be active together.
  const total = target?.kind && safety < 15 ? Math.min(raw, autoCaptureCompositionMinimum - 1) : raw;

  const horizontal = offsetX < 0 ? '人物往右一點。' : '人物往左一點。';
  const vertical = offsetY < 0 ? '人物往下一點。' : '人物往上一點。';
  let hint = '構圖穩定，可以拍攝。';
  if (safety < 15) {
    const margins = [left, 1 - right, top, 1 - bottom];
    const directions = [
      '左側安全空間不足，人物往右一點。',
      '右側安全空間不足，人物往左一點。',
      '頭頂安全空間不足，人物往下一點。',
      '下方安全空間不足，人物往上一點。',
    ];
    // Opposing edges need more room on both sides, not a lateral move.
    const crowded = margins.map(margin => Math.round(margin / .08 * 25) < 15);
    if ((crowded[0] && crowded[1]) || (crowded[2] && crowded[3])) {
      hint = '稍微拉遠一點。';
    } else {
      const last = directions.indexOf(previousHint);
      const keepEdge = crowded[last] && margins[last] <= minimumMargin + .01;
      hint = directions[keepEdge ? last : margins.indexOf(minimumMargin)];
    }
  } else if (total < autoCaptureCompositionMinimum && 50 - position >= 25 - size) {
    // Keep the previous axis within 2% of the frame, but never keep a reversed direction.
    const difference = Math.abs(offsetY) - Math.abs(offsetX);
    const keepAxis = Math.abs(difference) <= .02 && (previousHint === horizontal || previousHint === vertical);
    hint = keepAxis ? previousHint : difference > 1e-6 ? vertical : horizontal;
  } else if (total < autoCaptureCompositionMinimum) {
    hint = area < expectedArea ? '再靠近人物一點。' : '稍微拉遠一點。';
  }

  return {total, position, size, safety, hint};
}

// Detector ordering can change from frame to frame. Match both possible pairings
// and show the lower score so one well-placed face cannot hide a missing partner.
export function scoreCoupleComposition(
  faces: NormalizedFaceBounds[], template: CompositionTemplate,
  targets?: {x: number; y: number; expectedArea: number}[],
): CompositionScore | null {
  if (faces.length !== 2 || targets?.length !== 2) return null;
  const distance = (i: number, j: number) => Math.hypot(
    faces[i].x + faces[i].width / 2 - targets[j].x,
    faces[i].y + faces[i].height / 2 - targets[j].y,
  );
  const first = distance(0, 0) + distance(1, 1) <= distance(0, 1) + distance(1, 0) ? 0 : 1;
  const a = scoreFaceComposition([faces[first]], template, targets[0]);
  const b = scoreFaceComposition([faces[1 - first]], template, targets[1]);
  if (!a || !b) return null;
  return a.total <= b.total ? a : b;
}
