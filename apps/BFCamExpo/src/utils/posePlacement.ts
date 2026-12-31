import {figureBounds} from '../silhouettes/figureBounds';
import {accessoryCrops} from '../silhouettes/accessoryCrops';
import type {CompositionTemplate, SilhouetteDefinition} from '../types/composition';
import {coupleHalf} from '../silhouettes/coupleHalf';
import {squatOutline} from '../silhouettes/squatOutlines';
import {matchesSilhouetteCategory, type SilhouetteCatalogItem} from '../silhouettes/catalog';

type Anchor = {x: number; y: number; eyeAnchor?: number};

const CENTERED_POSE = /^(couple|group|family)-|(?:floor|chair|seat|seated|sitting|kneel|crouch|prone|lounge|bed|bench|stool|block)/;
const PORTRAIT_POSE = /(?:half$|face-touch)/;

function clamp(value: number, minimum: number, maximum: number) {
  return Math.min(maximum, Math.max(minimum, value));
}

// Face boxes exclude hair and neck. eyeY and cutY are source pixels,
// measured at the eyes and the intended shoulder/waist crop respectively.
function cropMetrics(width: number, height: number, faceX: number, faceY: number,
  faceWidth: number, faceHeight: number, eyeY: number, cutY: number, eyeLine = 1 / 3) {
  return {width, height, faceX, faceY, faceWidth, faceHeight, eyeY, cutY, eyeLine};
}

const crops = {
  'ref-male-selfie-collar': cropMetrics(485, 640, 252, 170, 128, 156, 154, 596),
  'ref-male-selfie-window': cropMetrics(530, 640, 265, 161, 121, 150, 145, 595),
  'ref-female-selfie-sunglasses': cropMetrics(447, 640, 229, 185, 124, 148, 167, 593),
  'ref-female-selfie-prone': cropMetrics(934, 640, 352, 233, 165, 182, 215, 572, .49),
  'ref-male-selfie-04': cropMetrics(283, 367, 122, 76, 62, 80, 68, 337),
  'ref-pet-rabbit-cuddle': cropMetrics(384, 500, 174, 141, 114, 132, 128, 459, .38),
  'ref-acc-scarf-half-female-1': cropMetrics(616, 1137, 292, 231, 200, 246, 212, 1113),
  'ref-acc-scarf-half-female-2': cropMetrics(617, 1136, 292, 232, 203, 248, 223, 1112),
  'ref-acc-scarf-half-female-3': cropMetrics(579, 1118, 267, 255, 207, 249, 218, 1094),
  'ref-acc-scarf-half-female-4': cropMetrics(620, 1100, 261, 238, 204, 251, 220, 1076),
  'ref-acc-scarf-half-male-1': cropMetrics(481, 610, 203, 130, 115, 148, 118, 586),
  'ref-acc-scarf-half-male-2': cropMetrics(470, 614, 205, 136, 118, 150, 133, 590),
  'ref-acc-scarf-half-male-3': cropMetrics(512, 612, 240, 150, 115, 143, 138, 588),
  'ref-acc-scarf-half-male-4': cropMetrics(565, 615, 290, 117, 117, 141, 101, 591),
  headshot: cropMetrics(300, 349, 141, 164, 140, 176, 146, 337, .48),
  bust: cropMetrics(343, 343, 172, 100, 84, 108, 90, 331),
  'half-body': cropMetrics(229, 343, 111, 63, 49, 63, 52, 276),
  'male-pocket': cropMetrics(206, 370, 94, 55, 44, 60, 51, 280),
  'ref-final-05': cropMetrics(242, 368, 120, 71, 52, 68, 63, 316),
  'ref-final-20': cropMetrics(193, 365, 95, 59, 44, 60, 52, 304),
  'ref-final-45': cropMetrics(142, 369, 78, 56, 42, 54, 49, 247),
  'ref-male-selfie-02': cropMetrics(325, 360, 166, 84, 72, 84, 70, 340),
  'ref-final-42': cropMetrics(203, 368, 111, 84, 46, 60, 77, 315),
  selfie: cropMetrics(195, 360, 97, 57, 43, 58, 52, 294),
  'ref-male-selfie-06': cropMetrics(236, 370, 118, 60, 46, 60, 53, 297),
};

function cropFor(id: string) {
  const accessory = accessoryCrops[id];
  if (accessory) {
    const [w, h, top, cut, x, y, fw, fh] = accessory;
    const eyes = y - fh * .1;
    // Use the upper third unless that clips hair, hats or a raised hand.
    const eyeLine = Math.max(1 / 3, .09 + .92 * (eyes - top) / (cut - top));
    return cropMetrics(w, h, x, y, fw, fh, eyes, cut, eyeLine);
  }
  return Object.prototype.hasOwnProperty.call(crops, id) ? crops[id as keyof typeof crops] : undefined;
}

const relaxedSquat = {width: 1199, height: 1312, faceX: 483, faceY: 221, faceWidth: 184, faceHeight: 229, y: .5};

function portraitFor(id: string) {
  if (id === 'ref-squat-relaxed') return relaxedSquat;
  return cropFor(id) ?? squatOutline(id)?.target;
}

export function isPortraitCrop(id: string) {
  return !!portraitFor(id);
}

// Open lower edges without a single face target, including older group portraits.
const openEdges: Readonly<Partial<Record<string, readonly [number, number, number]>>> = {
  'ref-trio-selfie': [959, 640, 589],
  'ref-final-22': [230, 364, 335],
  'ref-final-23': [385, 344, 316],
  'ref-final-24': [216, 374, 344],
  'ref-final-40': [248, 368, 338],
  'ref-couple-guide-01': [237, 370, 340],
  'ref-couple-guide-02': [323, 370, 340],
  'ref-couple-guide-03': [249, 373, 343],
  'ref-couple-guide-04': [366, 367, 337],
  'ref-couple-guide-05': [299, 368, 338],
  'ref-couple-guide-06': [373, 370, 340],
  'ref-couple-guide-07': [287, 378, 348],
  'ref-couple-guide-08': [299, 371, 341],
  'ref-couple-guide-10': [328, 373, 343],
  'ref-couple-guide-11': [257, 376, 346],
  'ref-retry-02': [249, 451, 418],
  'ref-retry-08': [297, 369, 339],
  'ref-studio-neck-4': [362, 362, 334],
  'ref-studio-hat-3': [512, 512, 469],
};

export function hasOpenEdge(id: string) {
  return !!(cropFor(id) || coupleHalf(id) || openEdges[id]);
}

export function compositionForPose(template: CompositionTemplate, pose: SilhouetteCatalogItem, smart = false) {
  if (smart && pose.category === '人物' && !smallPersonFrame(template) && template.id !== 'reflection') {
    const {x, y, height} = template.silhouette;
    if (hasOpenEdge(pose.id)) {
      // A cropped portrait uses the guide's face axis and stays attached to the lower edge.
      const eyeAnchor = Math.max(.26, Math.min(.62, y - height * .28));
      return {...template, silhouette: {...template.silhouette, eyeAnchor}};
    }
    const scale = Math.min(template.subjectScale ?? height / .68,
      2 * (Math.min(x, 1 - x) - .025) / pose.width,
      2 * (Math.min(y, 1 - y) - .025) / pose.height);
    return {...template, subjectScale: scale};
  }
  const group = matchesSilhouetteCategory(pose, '多人');
  const close = hasOpenEdge(pose.id);
  const box = template.guides.find(g => g.type === 'rect');
  if (template.id === 'reflection' && close && box?.type === 'rect') {
    return {...template, silhouette: {...template.silhouette, reflectionBox: box}};
  }
  if (template.id !== 'wide-scene-person' && template.id !== 'minimal-space') {
    return group ? {...template, silhouette: {...template.silhouette, x: .5}} : template;
  }
  if (pose.category === '人物' && !close) return template;
  // Preserve the original guide centre after hiding the full-body box.
  const eyes = close && box?.type === 'rect' ? box : undefined;
  const silhouette = {...template.silhouette,
    eyeAnchor: eyes ? eyes.y + eyes.height / 2 : template.silhouette.eyeAnchor,
    x: eyes ? eyes.x + eyes.width / 2 : template.silhouette.x};
  return {...template, subjectScale: 1, silhouette, guides: template.guides.filter(g => g.type !== 'rect')};
}

// The guide already includes composition mirroring. A pose mirror only flips its contents.
export function smallPersonFrame(template: CompositionTemplate) {
  if (template.id !== 'wide-scene-person' && template.id !== 'minimal-space') return;
  const box = template.guides.find(g => g.type === 'rect');
  if (!box || box.type !== 'rect') return;
  return {x: box.x + box.width / 2, y: box.y + box.height / 2,
    width: box.width, height: box.height, fitGuide: true, wideScene: template.id === 'wide-scene-person'};
}

export function outlineFrame(
  definition: {variant: string} & Pick<SilhouetteDefinition,
    'fitGuide' | 'wideScene' | 'eyeAnchor' | 'reflectionBox' | 'mirrored' | 'x' | 'y' | 'width' | 'height'>,
  viewportWidth: number, viewportHeight: number,
) {
  const id = definition.variant;
  const centerX = viewportWidth * definition.x;
  const {reflectionBox, eyeAnchor} = definition;
  const bounds = figureBounds[id];
  if (reflectionBox && bounds) {
    const [w, h, bottom] = bounds;
    const unit = Math.min(viewportWidth * reflectionBox.width / w, viewportHeight * reflectionBox.height / bottom);
    return {centerX: viewportWidth * (reflectionBox.x + reflectionBox.width / 2),
      centerY: viewportHeight * (reflectionBox.y + reflectionBox.height) - (bottom - h / 2) * unit,
      width: w * unit, height: h * unit};
  }
  if (definition.fitGuide) {
    if (definition.wideScene && bounds) {
      // Fit the source at its natural aspect ratio, excluding transparent padding below the feet.
      const [w, h, bottom] = bounds;
      const unit = Math.min(viewportWidth * definition.width / w, viewportHeight * definition.height / bottom);
      const baseline = viewportHeight * (definition.y + definition.height / 2);
      return {centerX, centerY: baseline - (bottom - h / 2) * unit, width: w * unit, height: h * unit};
    }
    return {centerX, centerY: viewportHeight * definition.y,
      width: viewportWidth * definition.width, height: viewportHeight * definition.height};
  }
  const pair = coupleHalf(id);
  if (pair) {
    const [left, right] = pair.faces;
    const side = left.width;
    const cut = 'single' in pair ? 240 : 'columns' in pair ? 373 : 608;
    // Keep both faces inside the safety margin even with a wide dance pose.
    const span = right.faceX - left.faceX + Math.max(left.faceWidth, right.faceWidth);
    const eyes = (left.faceY + right.faceY - .1 * (left.faceHeight + right.faceHeight)) / 2;
    const unit = eyeAnchor === undefined
      ? Math.min(viewportHeight * .88 / side, viewportWidth * 1.6 / side, viewportWidth * .82 / span)
      : Math.min(viewportHeight * (1 - eyeAnchor) / (cut - eyes), Math.min(viewportWidth * .84, 2 * Math.max(.01, Math.min(centerX, viewportWidth - centerX) - viewportWidth * .08)) / span);
    const inset = Math.min(viewportWidth / 2, viewportWidth * .08 + span * unit / 2);
    const middle = eyeAnchor === undefined ? viewportWidth / 2 : clamp(centerX, inset, viewportWidth - inset);
    const offset = (side / 2 - (left.faceX + right.faceX) / 2) * unit;
    return {centerX: middle + (definition.mirrored ? -offset : offset),
      centerY: viewportHeight - (cut - side / 2) * unit, width: side * unit, height: side * unit};
  }
  const edge = openEdges[id];
  if (edge) {
    const [w, h, cut] = edge;
    const unit = eyeAnchor === undefined ? Math.min(viewportWidth * 1.06 / w, viewportHeight * .95 / h)
      : Math.min(viewportWidth * .94 / w, 2 * Math.min(centerX, viewportWidth - centerX) / w, viewportHeight * (1 - eyeAnchor) / (cut - .2 * h));
    const inset = unit * w / 2;
    return {centerX: eyeAnchor === undefined ? viewportWidth / 2 : clamp(centerX, inset, viewportWidth - inset),
      centerY: viewportHeight - (cut - h / 2) * unit,
      width: w * unit, height: h * unit};
  }
  const art = cropFor(id);
  if (!art) {
    return {centerX, centerY: viewportHeight * definition.y,
      width: viewportWidth * definition.width, height: viewportHeight * definition.height};
  }
  // Place the eyes and the lower cut together, keeping the original aspect ratio.
  const unit = viewportHeight * (1.01 - (eyeAnchor ?? art.eyeLine)) / (art.cutY - art.eyeY);
  const halfFace = Math.max(art.faceWidth, Math.sqrt(.8 * art.faceWidth * art.faceHeight)) * unit / 2;
  const inset = Math.min(viewportWidth / 2, halfFace + viewportWidth * .08);
  const faceCenter = clamp(centerX, inset, viewportWidth - inset);
  return {
    centerX: faceCenter + (art.width / 2 - art.faceX) * unit * (definition.mirrored ? -1 : 1),
    centerY: viewportHeight * 1.01 + (art.height / 2 - art.cutY) * unit,
    width: art.width * unit, height: art.height * unit,
  };
}

type Outline = {
  viewport: {width: number; height: number};
  width: number; height: number; centerX: number; centerY: number;
  scale: number; rotation: number; mirrored?: boolean;
};

export function portraitFaceTarget(id: string, outline?: Outline | null) {
  return projectFace(portraitFor(id), outline);
}

export function coupleFaceTargets(id: string, outline?: Outline | null) {
  const pair = coupleHalf(id);
  if (!pair) return;
  const left = projectFace(pair.faces[0], outline);
  const right = projectFace(pair.faces[1], outline);
  return left && right ? [left, right] : undefined;
}

function projectFace(art: Omit<typeof relaxedSquat, 'y'> | undefined, outline?: Outline | null) {
  if (!art || !outline) return undefined;
  const {viewport, width, height, centerX, centerY, scale, rotation, mirrored} = outline;
  if (![viewport.width, viewport.height, width, height, scale].every(n => Number.isFinite(n) && n > 0) ||
      ![centerX, centerY, rotation].every(Number.isFinite)) return undefined;
  // Match resizeMode="contain", then apply the same transforms as Silhouette.
  const unit = Math.min(width / art.width, height / art.height) * scale;
  const dx = (art.faceX - art.width / 2) * unit * (mirrored ? -1 : 1);
  const dy = (art.faceY - art.height / 2) * unit;
  const angle = rotation * Math.PI / 180;
  return {
    x: (centerX + dx * Math.cos(angle) - dy * Math.sin(angle)) / viewport.width,
    y: (centerY + dx * Math.sin(angle) + dy * Math.cos(angle)) / viewport.height,
    expectedArea: art.faceWidth * art.faceHeight * unit ** 2 / (viewport.width * viewport.height),
  };
}

// Close crops have their own framing. Preserve left/right intent up to the safe edge.
export function portraitPlacement(pose: {id: string; width: number; height: number}, anchor: Anchor) {
  if (!cropFor(pose.id) && !(anchor.eyeAnchor !== undefined && hasOpenEdge(pose.id))) return undefined;
  // Align the face with the selected vertical guide.
  // Apply the actual face margin in outlineFrame once the viewport is known.
  const y = pose.id === 'half-body' ? .535 : .5;
  return {x: anchor.x, y, width: pose.width, height: pose.height};
}

/**
 * Fits a newly selected pose to a useful composition position while preserving
 * the horizontal intent of the active template whenever the pose allows it.
 */
export function compositionPlacementForPose(
  pose: Pick<SilhouetteCatalogItem, 'id' | 'width' | 'height' | 'centerInFrame'> & Partial<Pick<SilhouetteCatalogItem, 'category'>>,
  templateAnchor: Anchor,
): Anchor {
  const portrait = portraitPlacement(pose, templateAnchor);
  if (portrait) return {x: portrait.x, y: portrait.y};
  if (pose.category === '人物') {
    if (hasOpenEdge(pose.id)) return {x: .5, y: .5};
    return {x: matchesSilhouetteCategory(pose as SilhouetteCatalogItem, '多人') ? .5 : templateAnchor.x, y: templateAnchor.y};
  }
  if (pose.centerInFrame) return {x: .5, y: .5};

  const horizontalMargin = .035;
  const halfWidth = pose.width / 2;
  const halfHeight = pose.height / 2;
  const centered = pose.width >= .58 || CENTERED_POSE.test(pose.id);

  const x = pose.width + horizontalMargin * 2 >= 1
    ? .5
    : clamp(
        centered ? .5 : templateAnchor.x,
        halfWidth + horizontalMargin,
        1 - halfWidth - horizontalMargin,
      );

  if (PORTRAIT_POSE.test(pose.id)) {
    return {x, y: clamp(.1 + halfHeight, halfHeight + .03, 1 - halfHeight - .03)};
  }

  // Put standing feet or a seated base on the lower safe line. This avoids
  // inheriting a previous pose's center and visibly floating above the floor.
  const lowerSafeLine = pose.height <= .58 ? .88 : .92;
  const y = clamp(
    lowerSafeLine - halfHeight,
    halfHeight + .03,
    1 - halfHeight - .03,
  );

  return {x, y};
}

// Keep the template scale for people. Only objects need a full bounding-box fit.
export function smartPosePlacement(
  pose: {id: string; width: number; height: number; category?: SilhouetteCatalogItem['category']},
  anchor: Anchor,
  subjectScale = 1,
) {
  const {x, y} = anchor;
  const crop = portraitPlacement(pose, anchor);
  if (crop) return crop;
  if (pose.category === '人物') {
    return {x, y, width: pose.width * subjectScale, height: pose.height * subjectScale};
  }
  const inset = .025;
  const scale = Math.min(
    subjectScale,
    2 * (Math.min(x, 1 - x) - inset) / pose.width,
    2 * (Math.min(y, 1 - y) - inset) / pose.height,
  );
  return {x, y, width: pose.width * scale, height: pose.height * scale};
}

// Use the thumbnail's own aspect ratio, with the same crop and mirror rules as the camera.
export function compositionThumbnail(template: CompositionTemplate, pose: SilhouetteCatalogItem,
  mirrored: boolean, width: number, height: number, smart = false) {
  const scene = compositionForPose(template, pose, smart);
  const definition = {
    ...smartPosePlacement(pose, scene.silhouette, scene.subjectScale),
    eyeAnchor: scene.silhouette.eyeAnchor, reflectionBox: scene.silhouette.reflectionBox,
    ...smallPersonFrame(scene), variant: pose.id, mirrored,
  };
  const frame = outlineFrame(definition, width, height);
  return {
    guides: scene.guides,
    style: {
      left: frame.centerX - frame.width / 2, top: frame.centerY - frame.height / 2,
      width: frame.width, height: frame.height,
      transform: [{rotate: (scene.silhouette.rotation ?? 0) + 'deg'}, {scaleX: mirrored ? -1 : 1}],
    },
  };
}
