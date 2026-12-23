import {matchesSilhouetteCategory, type SilhouetteCatalogItem} from '../silhouettes/catalog';
import {getReferencePose} from '../silhouettes/referencePoses';
import type {CompositionTemplate} from '../types/composition';
import {coupleFaceTargets, hasOpenEdge, portraitFaceTarget, smallPersonFrame} from './posePlacement';

type Outline = Parameters<typeof portraitFaceTarget>[1];
type FaceTarget = NonNullable<ReturnType<typeof portraitFaceTarget>>;
export type FramingTarget = FaceTarget & {
  kind?: 'full' | 'half' | 'headshot' | 'group';
  people?: number;
  boxWidth?: number;
  boxHeight?: number;
};

export function usesSpaceFraming(template: CompositionTemplate) {
  return template.id === 'wide-scene-person' || template.id === 'minimal-space';
}

export function spacePeople(pose: SilhouetteCatalogItem) {
  if (!matchesSilhouetteCategory(pose, '多人')) return 1;
  const group = getReferencePose(pose.id)?.group;
  if (group === '四人') return 4;
  if (group === '三人' || pose.id === 'group-three' || pose.id === 'family-three') return 3;
  return 2;
}

// The viewfinder and its mirrored guide share normalized coordinates. A group
// uses the centre of the outermost faces and the mean area of one face.
export function spaceTarget(template: CompositionTemplate, pose?: SilhouetteCatalogItem,
  outline?: Outline): FramingTarget | undefined {
  if (!usesSpaceFraming(template)) return;
  if (outline && ![outline.viewport.width, outline.viewport.height, outline.width, outline.height, outline.scale]
    .every(n => Number.isFinite(n) && n > 0)) return;
  const people = pose ? spacePeople(pose) : 1;
  if (pose && hasOpenEdge(pose.id)) {
    if (people === 1) {
      const face = portraitFaceTarget(pose.id, outline);
      if (!face) return;
      return {...face, kind: pose.id === 'headshot' ? 'headshot' : 'half', people};
    }
    const pair = coupleFaceTargets(pose.id, outline);
    if (pair) {
      const [a, b] = pair;
      return {kind: 'group', people, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2,
        expectedArea: (a.expectedArea + b.expectedArea) / 2};
    }
    if (!outline) return;
    // Earlier group crops only have a measured torso edge, no facial landmarks.
    const {viewport, centerX, centerY, height, scale} = outline;
    const h = height * scale / viewport.height;
    return {kind: 'group', people, x: centerX / viewport.width,
      y: centerY / viewport.height - .29 * h, expectedArea: .055 * h * h / people};
  }
  const box = smallPersonFrame(template);
  if (!box) return;
  const width = outline ? outline.width * outline.scale / outline.viewport.width : box.width;
  const height = outline ? outline.height * outline.scale / outline.viewport.height : box.height;
  const x = outline ? outline.centerX / outline.viewport.width : box.x;
  const y = outline ? outline.centerY / outline.viewport.height : box.y;
  // Preserve the calibrated standing face area at 24% height. Limit the
  // per-person estimate when several people share a narrow box.
  const area = .0014 * (height / .24) ** 2;
  const face = people === 1 && pose ? portraitFaceTarget(pose.id, outline) : undefined;
  const groupScale = Math.min(1, width / (people * Math.sqrt(area) * 1.5));
  return {kind: people > 1 ? 'group' : 'full', people, boxWidth: width, boxHeight: height,
    x: face?.x ?? x, y: face?.y ?? y - .39 * height * groupScale,
    expectedArea: face?.expectedArea ?? area * groupScale ** 2};
}
