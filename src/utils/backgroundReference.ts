import type {CompositionTemplate, Guide} from '../types/composition';
import type {FaceBounds} from './compositionRecommender';
import type {GrayImage, LineComposition} from './geometryComposition';
import type {NormalizedPose, SceneObject} from './poseDetection';
import {compositionTemplates} from '../templates';

export type BackgroundReference = {uri: string | null; fits: LineComposition[]};

export function backgroundFrame(image: GrayImage | null, faces: FaceBounds[], pose: NormalizedPose | null, objects: SceneObject[]) {
  if (!image) return null;
  const boxes: FaceBounds[] = objects.filter(object =>
    object.labels.some(label => /^(person|people|man|woman|boy|girl)$/i.test(label.text)));
  const points = pose?.landmarks.filter(p => p.confidence >= .55) ?? [];
  if (points.length >= 3) {
    const x = Math.min(...points.map(p => p.x));
    const y = Math.min(...points.map(p => p.y));
    boxes.push({x: x - .05, y: y - .05, width: Math.max(...points.map(p => p.x)) - x + .1,
      height: Math.max(...points.map(p => p.y)) - y + .1});
  }
  for (const face of faces) {
    // When only a face is available, also exclude the likely torso below it.
    boxes.push({x: face.x - face.width * .65, y: face.y - face.height * .3,
      width: face.width * 2.3, height: face.height * 5});
  }
  if (!boxes.length) return image;
  const {width, height} = image;
  const excluded = new Uint8Array(width * height);
  const pixels = image.pixels.slice();
  for (const box of boxes) {
    const left = Math.max(0, Math.floor(box.x * width) - 2);
    const right = Math.min(width, Math.ceil((box.x + box.width) * width) + 2);
    const top = Math.max(0, Math.floor(box.y * height) - 2);
    const bottom = Math.min(height, Math.ceil((box.y + box.height) * height) + 2);
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const i = y * width + x;
        excluded[i] = 1;
        // Leave a one-pixel guard around the fill so Sobel never sees its border.
        if (x > left && x < right - 1 && y > top && y < bottom - 1) pixels[i] = 128;
      }
    }
  }
  return {...image, excluded, pixels};
}

const clamp = (value: number, margin = 0) => Math.max(margin, Math.min(1 - margin, value));

export function fitBackground(template: CompositionTemplate, reference?: BackgroundReference | null): CompositionTemplate {
  const fit = reference?.fits.find(item => compositionTemplates[item.templateIndex]?.id === template.id);
  if (!fit?.anchor) return template;
  const {x, y} = fit.anchor;
  const {id, silhouette} = template;
  const lines = fit.supportLines ?? [];
  const thirds = id === 'rule-of-thirds';
  const leading = id === 'leading-lines';
  const diagonal = id === 'diagonal';
  if (diagonal && (template.guides[0]?.type !== 'line' ||
      (template.guides[0].endX < template.guides[0].startX) !== Boolean(fit.mirrorComposition))) return template;
  const dx = thirds ? 0 : x - .5;
  const third = y < .5 ? 1 / 3 : 2 / 3;
  let dy = 0;
  if (thirds) dy = y - third;
  if (leading) dy = y - .28;
  if (diagonal || id === 'frame') dy = y - .5;
  let scale = 1;
  let guides: Guide[];
  if (id === 'frame' && lines.length === 4) {
    const [left, right, upper, lower] = lines;
    const width = Math.abs(right.a.x + right.b.x - left.a.x - left.b.x) / 2;
    const height = Math.abs(lower.a.y + lower.b.y - upper.a.y - upper.b.y) / 2;
    scale = Math.min(1, height / .84, width / .8);
    guides = template.guides.map(guide => guide.type === 'rect' ? {...guide,
      x: x - width * guide.width / 1.6, y: y - height * guide.height / 1.68,
      width: width * guide.width / .8, height: height * guide.height / .84} : guide);
  } else if (leading || diagonal) {
    guides = lines.map(({a, b}) => {
      const start = leading && b.y > a.y ? b : a;
      return {type: 'line', dashed: true, startX: start.x, startY: start.y,
        endX: leading ? x : b.x, endY: leading ? y : b.y};
    });
  } else {
    guides = template.guides.map(guide => {
      if (guide.type === 'rect') return {...guide, x: Math.min(1 - guide.width, clamp(guide.x + dx))};
      if (guide.type !== 'line') return guide;
      const line = lines[0];
      if (id === 'centered' && line) {
        const slope = (line.b.x - line.a.x) / (line.b.y - line.a.y);
        return {...guide, startX: clamp(x + (guide.startY - y) * slope), endX: clamp(x + (guide.endY - y) * slope)};
      }
      if (thirds && guide.startY === guide.endY && line) {
        const slope = (line.b.y - line.a.y) / (line.b.x - line.a.x);
        const center = guide.startY + dy;
        return {...guide, startY: clamp(center - x * slope), endY: clamp(center + (1 - x) * slope)};
      }
      return {...guide, startX: guide.startX + dx, endX: guide.endX + dx};
    });
  }
  const targetX = clamp(silhouette.x + dx, silhouette.width * scale / 2 + .025);
  const targetY = clamp(silhouette.y + dy, silhouette.height * scale / 2 + .025);
  return {...template, guides, subjectScale: (template.subjectScale ?? 1) * scale,
    silhouette: {...silhouette, x: targetX, y: targetY, width: silhouette.width * scale, height: silhouette.height * scale}};
}

type Outline = {
  viewport: {width: number; height: number};
  centerX: number; centerY: number; width: number; height: number; scale: number;
};

export function faceInsideOutline(faces: FaceBounds[], outline?: Outline | null) {
  if (!outline) return false;
  const {viewport, centerX, centerY, width, height, scale} = outline;
  return faces.some(face => {
    const x = (face.x + face.width / 2) * viewport.width;
    const y = (face.y + face.height / 2) * viewport.height;
    return Math.abs(x - centerX) < width * scale / 2 && Math.abs(y - centerY) < height * scale / 2;
  });
}
