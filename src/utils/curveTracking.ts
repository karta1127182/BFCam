import type {GrayImage} from './geometryComposition';

// Follow a narrow band between two darker verges. The normal can change
// from horizontal to vertical as the road turns across the picture.
function traceCurve({width: w, height: h, pixels, excluded}: GrayImage) {
  if (w < 32 || h < 32) return;
  const size = w * h;
  const scores = new Float32Array(size);
  const parents = new Int16Array(size);
  const directions = [1, w, w - 1, w + 1];
  const step = Math.ceil(4 * w / h);
  const radius = Math.max(3, Math.round(Math.min(w, h) * .065));
  let end = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x;
    if (excluded?.[i]) continue;
    const reach = Math.min(radius, x, w - 1 - x, y, h - 1 - y);
    let contrast = 0;
    if (pixels[i] > 90) {
      for (let d = 2; d <= reach; d++) {
        for (const stride of directions) {
          const offset = d * stride;
          if (excluded?.[i - offset] || excluded?.[i + offset]) continue;
          contrast = Math.max(contrast, pixels[i] - Math.max(pixels[i - offset], pixels[i + offset]));
        }
      }
    }

    let best = 0;
    for (let dx = -Math.min(x - 1, step); dx <= Math.min(w - 2 - x, step); dx++) {
      const j = i - w + dx;
      const score = scores[j] - 2 * Math.abs(dx) - 6 * Math.abs(dx - parents[j]);
      if (score > best) {best = score; parents[i] = dx;}
    }
    scores[i] = Math.max(0, best + Math.min(100, contrast) - 32);
    if (scores[i] > scores[end]) end = i;
  }
  const path = [];
  for (let i = end; scores[i] > 0; i += parents[i] - w) {
    path.push({x: i % w / w, y: Math.floor(i / w) / h});
  }
  return path.reverse();
}

// Keep two separated reversals. Reject zigzags, single bends and noisy walks.
function bends(image: GrayImage, sideways = false) {
  const path = traceCurve(image);
  if (!path || path.length < image.height * .62) return;
  const radius = Math.max(1, Math.round(path.length / 32));
  const points = Array.from({length: 17}, (_, n) => {
    const i = Math.round(n * (path.length - 1) / 16);
    const span = Math.min(radius, i, path.length - 1 - i);
    const local = path.slice(i - span, i + span + 1);
    return {x: local.reduce((v, p) => v + p.x, 0) / local.length, y: path[i].y};
  });
  const xs = points.map(p => p.x);
  // A cross-frame road must stay clear of the upper and lower borders.
  // Otherwise a skyline or the perimeter of a large object can look like two bends.
  if (sideways && (Math.min(...xs) < .15 || Math.max(...xs) > .85 ||
      Math.max(...xs) - Math.min(...xs) > .5)) return;
  if (sideways && xs.some((_, i) => {
    if (i + 4 >= xs.length) return false;
    const span = xs.slice(i, i + 5);
    return Math.max(...span) - Math.min(...span) < .025;
  })) return;
  for (const sign of [1, -1]) {
    const a = xs.slice(2, 8).reduce((best, x, i) => (x - xs[best]) * sign < 0 ? i + 2 : best, 2);
    const b = xs.slice(a + 3, 15).reduce((best, x, i) => (x - xs[best]) * sign > 0 ? i + a + 3 : best, a + 3);
    if ((xs[a] - xs[0]) * sign > -.12 ||
        (xs[b] - xs[a]) * sign < (sideways ? .16 : .22) || (xs[16] - xs[b]) * sign > -.12) continue;
    // Both outer arms must still be moving away from the turning points.
    // Reject long flat tails that only graze a subject boundary.
    if (sideways && (Math.abs(xs[0] - xs[3]) < .025 || Math.abs(xs[16] - xs[13]) < .025)) continue;
    const smooth = [[0, a], [a, b], [b, 16]].every(([start, stop]) => {
      let variation = 0;
      for (let i = start; i < stop; i++) variation += Math.abs(xs[i + 1] - xs[i]);
      return variation <= Math.abs(xs[start] - xs[stop]) * 1.05 + .01;
    });
    if (smooth) return {points, mirrored: sign < 0};
  }
}

export function roadCurve(image: GrayImage) {
  const vertical = bends(image);
  const {width, height, pixels, excluded} = image;
  if (vertical || Math.min(width, height) < 32) return vertical;

  // Transpose both channels so an excluded subject cannot become a road.
  const across: GrayImage = {width: height, height: width, pixels: new Array(width * height),
    excluded: excluded && new Uint8Array(width * height)};
  for (const reverse of [false, true]) {
    for (let x = 0; x < width; x++) for (let y = 0; y < height; y++) {
      const from = y * width + (reverse ? width - 1 - x : x);
      const to = x * height + y;
      across.pixels[to] = pixels[from];
      if (across.excluded && excluded) across.excluded[to] = excluded[from];
    }
    const road = bends(across, true);
    if (!road) continue;
    const points = road.points.map(({x, y}) => ({x: reverse ? 1 - y - 1 / width : y, y: x}));
    if (points[0].y > points[points.length - 1].y) points.reverse();
    return {points, mirrored: points[0].x < .5};
  }
}
