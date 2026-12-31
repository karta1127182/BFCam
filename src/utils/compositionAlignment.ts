import {compositionTemplates} from '../templates';
import {extractDominantLines, rankStraightLineCompositions, type GrayImage, type ImageLine} from './geometryComposition';
import {makeCoverProjection} from './smartSubjectGeometry';

export type Alignment = {direction: 'left' | 'right' | 'up' | 'down' | 'rotate-left' | 'rotate-right' | 'aligned'; strength: number};

export function supportsLineAlignment(templateIndex: number) {
  const id = compositionTemplates[templateIndex]?.id;
  return id === 'rule-of-thirds' || id === 'leading-lines' || id === 'symmetry' ||
    id === 'frame' || id === 'centered';
}

export function measureLineAlignment(
  image: GrayImage, templateIndex: number, viewport: {width: number; height: number}, mirrored = false,
): Alignment | null {
  const id = compositionTemplates[templateIndex]?.id;
  if (!supportsLineAlignment(templateIndex) || !viewport.width || !viewport.height) return null;
  const lines = projectCompositionLines(image, viewport, mirrored);
  const fit = rankStraightLineCompositions(viewport, lines, 'align')
    .find(candidate => candidate.templateIndex === templateIndex);
  if (!fit?.anchor) return null;

  const x = fit.anchor.x;
  const y = fit.anchor.y;
  const angle = fit.angle ?? 0;
  if (Math.abs(angle) >= .055) return {direction: angle > 0 ? 'rotate-right' : 'rotate-left', strength: Math.abs(angle) / .15};
  const dx = id === 'rule-of-thirds' ? 0 : x - .5;
  const dy = id === 'rule-of-thirds' ? y - (y <= .5 ? 1 / 3 : 2 / 3)
    : id === 'leading-lines' ? y - .28 : id === 'frame' ? y - .5 : 0;
  const error = Math.max(Math.abs(dx), Math.abs(dy));
  if (error <= .038) return {direction: 'aligned', strength: 0};
  return {
    direction: Math.abs(dx) > Math.abs(dy) ? dx > 0 ? 'right' : 'left' : dy > 0 ? 'down' : 'up',
    strength: Math.min(1, error / .18),
  };
}


export function projectCompositionLines(
  image: GrayImage, viewport: {width: number; height: number}, mirrored: boolean,
): ImageLine[] {
  const project = makeCoverProjection(image, viewport);
  return extractDominantLines(image).flatMap(line => {
    const a = project(line.a);
    const b = project(line.b);
    let start = 0;
    let end = 1;
    for (const axis of ['x', 'y'] as const) {
      const delta = b[axis] - a[axis];
      if (!delta) {
        if (a[axis] < 0 || a[axis] > 1) return [];
        continue;
      }
      const atStart = -a[axis] / delta;
      const atEnd = (1 - a[axis]) / delta;
      start = Math.max(start, Math.min(atStart, atEnd));
      end = Math.min(end, Math.max(atStart, atEnd));
    }
    if (end - start < .35) return [];
    const pointAt = (t: number) => {
      const x = a.x + t * (b.x - a.x);
      return {x: mirrored ? 1 - x : x, y: a.y + t * (b.y - a.y)};
    };
    return [{a: pointAt(start), b: pointAt(end), strength: line.strength * (end - start)}];
  }).sort((a, b) => b.strength - a.strength);
}

export type FramingAlignment = Alignment | {direction: 'closer' | 'farther'; strength: number};

// The framing score describes the subject's movement. Panning the phone
// produces the opposite motion in the viewfinder.
// Presentation only. A matching face size alone cannot confirm smart composition.
export function poseDistanceAlignment(distance?: import('../hooks/usePoseDistance').Distance, smart = false): FramingAlignment | null {
  if (distance === 'closer') return {direction: 'closer', strength: .8};
  if (distance === 'back') return {direction: 'farther', strength: .8};
  if (distance === 'good' && !smart) return {direction: 'aligned', strength: 0};
  return null;
}

export function withoutDistanceHint(hint: string) {
  const direction = alignmentFromFramingHint(hint)?.direction;
  return direction === 'closer' || direction === 'farther' || hint === '距離剛好' ? '' : hint;
}

export function alignmentFromFramingHint(hint?: string): FramingAlignment | null {
  if (hint === '構圖穩定，可以拍攝。') return {direction: 'aligned', strength: 0};
  if (hint === '再靠近人物一點。' || hint === '靠近一點') return {direction: 'closer', strength: .8};
  if (hint === '稍微拉遠一點。' || hint === '退後一點') return {direction: 'farther', strength: .8};
  const directions = [
    ['人物往右', 'left'], ['人物往左', 'right'], ['人物往下', 'up'], ['人物往上', 'down'],
  ] as const;
  const match = directions.find(([text]) => hint?.includes(text));
  return match ? {direction: match[1], strength: .65} : null;
}
