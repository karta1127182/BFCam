import type {GrayImage, ImageLine} from './geometryComposition';

// Match large shapes across a waterline. Subtract each row's mean so
// exposure changes in the reflection do not overwhelm the comparison.
export function reflectionAxis({width, height, pixels, excluded}: GrayImage) {
  if (width < 40 || height < 40 || excluded?.some(Boolean)) return;
  const bands = 20;
  const rows = new Float32Array(height * bands);
  for (let y = 0; y < height; y++) {
    let mean = 0;
    for (let b = 0; b < bands; b++) {
      const start = Math.floor(b * width / bands), end = Math.floor((b + 1) * width / bands);
      let sum = 0;
      for (let x = start; x < end; x++) sum += pixels[y * width + x];
      rows[y * bands + b] = sum / (end - start);
      mean += sum / (end - start);
    }
    for (let b = 0; b < bands; b++) rows[y * bands + b] -= mean / bands;
  }
  const depth = Math.floor(height * .18);
  let best = .84, axis;
  for (let y = Math.ceil(height * .22); y < height * .78; y++) {
    let aa = 0, bb = 0, ab = 0, changes = 0;
    for (let x = 0; x < bands; x++) {
      let sumA = 0, sumB = 0;
      for (let d = 1; d <= depth; d++) {
        const a = rows[(y - d) * bands + x], b = rows[(y + d) * bands + x];
        aa += a * a; bb += b * b; ab += a * b;
        sumA += a; sumB += b;
      }
      changes += sumA * sumA + sumB * sumB;
    }
    // Vertical pillars and smooth sky gradients repeat without turning over.
    if (Math.min(aa, bb) < depth * bands * 144 || changes > .8 * depth * (aa + bb)) continue;
    const correlation = ab / Math.sqrt(aa * bb);
    if (correlation > best) {best = correlation; axis = y / height;}
  }
  return axis;
}

export function landscapeStructure(image: GrayImage, lines: ImageLine[]) {
  const {width, height, pixels, excluded} = image;
  if (width < 40 || height < 40 || excluded?.some(Boolean)) return;
  const horizontal = lines.find(({a, b}) => Math.abs(a.x - b.x) > .76 && Math.abs(a.y - b.y) < .045);
  if (!horizontal) return;
  const base = (horizontal.a.y + horizontal.b.y) / 2;
  if (base < .25 || base > .92) return;
  const zones = Array.from({length: 8}, (_, i) => {
    let sum = 0, squares = 0, count = 0;
    const end = Math.floor((i + 1) * height / 8) * width;
    for (let j = Math.floor(i * height / 8) * width; j < end; j++) {
      sum += pixels[j]; squares += pixels[j] ** 2; count++;
    }
    const mean = sum / count;
    return {mean, deviation: Math.sqrt(Math.max(0, squares / count - mean * mean))};
  });
  // A compact, isolated subject below an uninterrupted expanse.
  if (base > .7 && zones.slice(0, 4).every(z => z.deviation < 12)) {
    const sky = zones[3].mean;
    let left = width, right = 0, count = 0;
    for (let y = Math.floor(height / 2); y < base * height - 3; y++) {
      for (let x = 0; x < width; x++) if (Math.abs(pixels[y * width + x] - sky) > 60) {
        left = Math.min(x, left); right = Math.max(x, right); count++;
      }
    }
    if (count > width * height * .008 && right - left < width * .4 && Math.abs(left + right - width) > width * .18)
      return {kind: 'minimal', mirror: left + right > width};
  }
  // Several receding tonal planes plus a sloping ridge, not a single step.
  if (zones[0].deviation < 18 && zones[7].deviation < 18 &&
      zones.slice(1).filter((z, i) => zones[i].mean - z.mean > 12).length >= 4 &&
      lines.some(({a, b}) => Math.abs(a.x - b.x) > .4 && Math.abs(a.y - b.y) > .13))
    return {kind: 'layers'};
  if (base > .75 && zones.slice(0, 5).every(z => z.deviation < 45) &&
      Math.abs(zones[5].mean - zones[7].mean) > 40) return {kind: 'horizon'};
}
