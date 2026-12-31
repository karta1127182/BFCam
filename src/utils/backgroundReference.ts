import type {CompositionTemplate, Guide} from '../types/composition';
import type {FaceBounds} from './compositionRecommender';
import type {GrayImage, LineComposition} from './geometryComposition';
import type {NormalizedPose, SceneObject} from './poseDetection';
import {compositionTemplates} from '../templates';

export type BackgroundReference = {uri: string | null; image?: GrayImage | null; fits: LineComposition[]};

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
  if (template.id === 's-curve' && fit?.curvePoints && fit.curvePoints.length > 2) {
    const points = fit.curvePoints;
    const guide = template.guides[0];
    if (guide?.type !== 'path' || (guide.startX < .5) !== Boolean(fit.mirrorComposition)) return template;
    const curves = points.slice(1).map((end, i) => {
      const start = points[i], before = points[i - 1] ?? start, after = points[i + 2] ?? end;
      return {control1X: start.x + (end.x - before.x) / 6, control1Y: start.y + (end.y - before.y) / 6,
        control2X: end.x - (after.x - start.x) / 6, control2Y: end.y - (after.y - start.y) / 6,
        endX: end.x, endY: end.y};
    });
    return {...template, guides: [{...guide, startX: points[0].x, startY: points[0].y, curves}]};
  }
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

const minimumFeatures = 10;

function referenceFeatures(ref: GrayImage) {
  const {width: w, height: h, pixels: a, excluded} = ref;
  const features: {x: number; y: number; gx: number; gy: number; power: number; weight: number}[] = [];
  for (let top = 2; top < h - 2; top += 6) {
    for (let left = 2; left < w - 2; left += 6) {
      let best = null;
      for (let y = top; y < Math.min(top + 6, h - 2); y++) {
        for (let x = left; x < Math.min(left + 6, w - 2); x++) {
          const i = y * w + x;
          if (excluded?.[i] || excluded?.[i - 2] || excluded?.[i + 2] ||
              excluded?.[i - 2 * w] || excluded?.[i + 2 * w]) continue;
          const gx = a[i + 2] + 2 * (a[i + 1] - a[i - 1]) - a[i - 2];
          const gy = a[i + 2 * w] + 2 * (a[i + w] - a[i - w]) - a[i - 2 * w];
          const power = gx * gx + gy * gy;
          if (power > (best?.power ?? 3600)) best = {x, y, gx, gy, power};
        }
      }
      if (best) {
        const edge = Math.min(best.x / w, 1 - best.x / w, best.y / h, 1 - best.y / h);
        features.push({...best, weight: edge < .2 ? 2 : 1});
      }
    }
  }
  return features;
}

// Only classify the initial sample. A missing frame or complete occlusion is
// not evidence of a blank wall.
export function isPlainBackground(ref?: GrayImage | null) {
  if (!ref || Math.min(ref.width, ref.height) < 16 || ref.pixels.length !== ref.width * ref.height) return false;
  if (ref.excluded && ref.excluded.every(value => value !== 0)) return false;
  return referenceFeatures(ref).length < minimumFeatures;
}

// Match signed gradients, with one strong feature per cell to limit the
// influence of a moving subject. Both input thumbnails have a 128px long edge.
export function backgroundOffset(ref: GrayImage, live: GrayImage) {
  const {width: w, height: h} = ref;
  if (Math.min(w, h, live.width, live.height) < 16) return null;
  const scale = Math.min(live.width / w, live.height / h);
  const b = new Uint8Array(w * h);
  const mask = live.excluded ? new Uint8Array(w * h) : null;
  for (let y = 0; y < h; y++) {
    const row = Math.floor((y + .5 - h / 2) * scale + live.height / 2) * live.width;
    for (let x = 0; x < w; x++) {
      const source = row + Math.floor((x + .5 - w / 2) * scale + live.width / 2);
      b[y * w + x] = live.pixels[source];
      if (mask && live.excluded) mask[y * w + x] = live.excluded[source];
    }
  }
  const features = referenceFeatures(ref);
  if (features.length < minimumFeatures) return null;
  // Require support relative to the visible background, even for a close portrait.
  // A feature needs all five pixels across each axis, including at zero offset.
  const blocked = mask && new Uint8Array(w * h);
  if (mask && blocked) {
    for (let i = 2 * w; i < w * (h - 2); i++) {
      blocked[i] = mask[i] || mask[i - 1] || mask[i + 1] || mask[i - 2] || mask[i + 2] ||
        mask[i - w] || mask[i + w] || mask[i - 2 * w] || mask[i + 2 * w];
    }
  }
  const visible = features.filter(f => !blocked?.[f.y * w + f.x]).length;
  if (visible < minimumFeatures) return null;
  const rx = Math.ceil(w * .15), ry = Math.ceil(h * .15);
  let peak = .46, offset = null;
  for (let dy = -ry; dy <= ry; dy++) {
    for (let dx = -rx; dx <= rx; dx++) {
      let sum = 0, count = 0, weight = 0;
      for (let n = 0; n < features.length; n++) {
        const f = features[n], x = f.x + dx, y = f.y + dy;
        if (x < 2 || x >= w - 2 || y < 2 || y >= h - 2) continue;
        const i = y * w + x;
        // Test the live mask at the shifted position, including the gradient stencil.
        if (blocked?.[i]) continue;
        const gx = b[i + 2] + 2 * (b[i + 1] - b[i - 1]) - b[i - 2];
        const gy = b[i + 2 * w] + 2 * (b[i + w] - b[i - w]) - b[i - 2 * w];
        weight += f.weight;
        sum += f.weight * 2 * (gx * f.gx + gy * f.gy) / (f.power + gx * gx + gy * gy);
        count++;
      }
      if (count < Math.max(minimumFeatures, visible * (blocked ? .45 : .6))) continue;
      const x = dx / w, y = dy / h;
      // Prefer the smallest correction when a line is uniform along one axis.
      const score = sum / weight - .15 * (Math.abs(x) + Math.abs(y));
      if (score > peak) {
        peak = score;
        offset = {x, y};
      }
    }
  }
  return offset;
}

export function backgroundGuidance(offset: {x: number; y: number} | null) {
  const distance = offset ? Math.max(Math.abs(offset.x), Math.abs(offset.y)) : Infinity;
  return {aligned: distance <= .03, withinTolerance: distance <= .06,
    opacity: .3 * clamp((distance - .03) / .09)};
}

export function countdownBackgroundAllowed(aligned: boolean, running: boolean, cancelAt: number | null, now: number) {
  return aligned || (running && (cancelAt === null || now < cancelAt));
}

export function combinedAlignment<T extends {direction: string}>(
  hint: T | null, backgroundReady: boolean, currentPersonReady: boolean,
) {
  return hint?.direction === 'aligned' && !(backgroundReady && currentPersonReady) ? null : hint;
}

// The automatic shutter requires a live match, never the retained display score.
export function autoShutterAligned(person: {direction: string} | null, backgroundAt: number, now: number) {
  return person?.direction === 'aligned' && backgroundAt > 0 && backgroundAt <= now && now - backgroundAt < 1000;
}
