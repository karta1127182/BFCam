import {landscapeStructure, reflectionAxis} from './landscapeStructure';
import {roadCurve} from './curveTracking';
import type {NormalizedPose, PoseLandmarkName} from './poseDetection';
import {compositionTemplates} from '../templates';
import {classifyHumanPosture} from './humanOutline';

export type GeometryDecision = {templateIndex: number; title: string; reason: string; mirrorComposition?: boolean};
export type GrayImage = {width: number; height: number; pixels: number[]; warmth?: Uint8Array; excluded?: Uint8Array; filmLight?: import('../filters/filmRecommendation').FilmLight};
type Point = {x: number; y: number};
export type ImageLine = {a: Point; b: Point; strength: number};
export const decision = (id: string, title: string, reason: string): GeometryDecision => ({
  templateIndex: compositionTemplates.findIndex(t => t.id === id), title, reason,
});

export const isCenteredX = (x: number) => x >= .45 - 1e-9 && x <= .55 + 1e-9;

function validGrayImage({width, height, pixels}: GrayImage) {
  return Number.isInteger(width) && Number.isInteger(height)
    && width >= 16 && width <= 128 && height >= 16 && height <= 128
    && Array.isArray(pixels) && pixels.length === width * height
    && pixels.every(pixel => Number.isFinite(pixel) && pixel >= 0 && pixel <= 255);
}

export function recommendReflectionComposition(image: GrayImage): GeometryDecision | null {
  if (!validGrayImage(image)) return null;
  const {width, height, pixels} = image;
  for (const fraction of [.5, .46, .54]) {
    const axis = Math.round((height - 1) * fraction);
    let structure = 0;
    let matches = 0;
    let mirroredRowChanges = 0;
    for (let offset = 3; offset < Math.min(axis, height - axis - 1); offset += 2) {
      for (let x = 1; x < width - 1; x++) {
        const upper = (axis - offset) * width + x;
        const lower = (axis + offset) * width + x;
        const rowChange = pixels[upper + width] - pixels[upper - width];
        const mirroredChange = pixels[lower - width] - pixels[lower + width];
        if (Math.abs(rowChange) >= 48 && Math.abs(rowChange - mirroredChange) < 55) mirroredRowChanges++;
        const gradient = pixels[upper + 1] - pixels[upper - 1];
        if (Math.abs(gradient) < 48) continue;
        structure++;
        if (Math.abs(gradient - (pixels[lower + 1] - pixels[lower - 1])) < 55) matches++;
      }
    }
    if (structure >= Math.max(12, height / 2) && matches / structure >= .68
      && mirroredRowChanges >= Math.max(8, width * .15)) {
      return decision('reflection', '倒影構圖', '水面或反射場景出現上下相近的輪廓，可將反射分界對齊中線。');
    }
  }
  return null;
}

function recommendCurveComposition({width, height, pixels, excluded}: GrayImage): GeometryDecision | null {
  // Track one continuous narrow edge, including the two ends of the S guide.
  const centers = Array.from({length: height}, (_, y) => {
    let left = width;
    let right = -1;
    for (let x = 1; x < width - 1; x++) {
      const i = y * width + x;
      if (excluded?.[i] || excluded?.[i - 1] || excluded?.[i + 1]) continue;
      if (Math.abs(pixels[i + 1] - pixels[i - 1]) < 65) continue;
      left = Math.min(left, x);
      right = x;
    }
    return right > left && right - left <= width * .15 ? (left + right) / (2 * width) : NaN;
  });
  const mean = (from: number, to: number) => {
    const rows = centers.slice(Math.floor(height * from), Math.ceil(height * to));
    const valid = rows.filter(Number.isFinite);
    return valid.length >= rows.length * .7 ? valid.reduce((sum, x) => sum + x, 0) / valid.length : NaN;
  };
  const middle = centers.slice(Math.floor(height * .1), Math.ceil(height * .9));
  if (middle.filter(Number.isFinite).length < middle.length * .8 ||
      middle.some((x, i) => Math.abs(x - middle[i - 1]) > Math.max(.1, 3 / height))) return null;
  for (const bands of [
    [mean(.06, .16), mean(.23, .39), mean(.61, .77), mean(.84, .94)],
    [mean(.1, .3), mean(.3, .5), mean(.5, .7), mean(.7, .9)],
  ]) {
    const [first, second, third] = bands.slice(1).map((x, i) => x - bands[i]);
    if ([first, second, third].every(offset => Math.abs(offset) >= .085) && first * second < 0 && second * third < 0) {
      return {...decision('s-curve', 'S 型', '畫面有連續往復彎曲的邊線，可沿曲線安排視覺動線。'),
        mirrorComposition: first > 0};
    }
  }
  return null;
}

/** Coordinates are compared in pixels, independently of subject position and image aspect. */
export function recommendSkeletonComposition(pose: NormalizedPose | null, width: number, height: number, mirrored = false): GeometryDecision | null {
  if (!pose || !Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null;
  const points = new Map(pose.landmarks.filter(p => p.confidence >= .7 && Number.isFinite(p.x) && Number.isFinite(p.y)
    && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1).map(p => [p.name, {x: (mirrored ? 1 - p.x : p.x) * width, y: p.y * height}]));
  const get = (name: PoseLandmarkName) => points.get(name);
  const ls = get('leftShoulder'); const rs = get('rightShoulder');
  const lh = get('leftHip'); const rh = get('rightHip');
  if (!ls || !rs || !lh || !rh) return null;
  const shoulder = {x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2};
  const hip = {x: (lh.x + rh.x) / 2, y: (lh.y + rh.y) / 2};
  const torso = Math.hypot(hip.x - shoulder.x, hip.y - shoulder.y);
  if (torso < height * .08) return null;
  const lean = Math.abs(hip.x - shoulder.x) / torso;
  if (lean > .28) return decision('diagonal', '骨架・對角線構圖', '軀幹呈明顯斜向，建議沿身體延伸方向安排對角線；請依實際傾斜方向取景。');
  const lw = get('leftWrist'); const rw = get('rightWrist');
  const shoulderWidth = Math.abs(ls.x - rs.x);
  const extension = (p: Point | undefined) => p && Math.abs(p.x - shoulder.x) > Math.max(shoulderWidth, torso * .8);
  if (Boolean(extension(lw)) !== Boolean(extension(rw))) {
    const hand = extension(lw) ? lw! : rw!;
    return hand.x > shoulder.x
      ? {...decision('negative-space', '骨架・向右留白', '手臂向右延伸，建議人物靠左，右側保留動作空間。'), mirrorComposition: false}
      : {...decision('negative-space', '骨架・向左留白', '手臂向左延伸，建議人物靠右，左側保留動作空間。'), mirrorComposition: true};
  }
  const la = get('leftAnkle'); const ra = get('rightAnkle');
  const le = get('leftElbow'); const re = get('rightElbow');
  const handsOnHips = lw && rw && le && re
    && Math.hypot(lw.x - lh.x, lw.y - lh.y) < torso * .4
    && Math.hypot(rw.x - rh.x, rw.y - rh.y) < torso * .4
    && Math.abs(le.x - re.x) > shoulderWidth * 1.25;
  const spreadLegs = la && ra && Math.abs(la.x - ra.x) > Math.max(shoulderWidth * 1.35, torso * .65)
    && Math.min(la.y, ra.y) > hip.y + torso * .5;
  if (handsOnHips || spreadLegs) return decision('triangle', '骨架・三角構圖', '手肘外展或雙腿張開形成三角支撐，建議保留肢體兩側空間。');
  const torsoX = (shoulder.x + hip.x) / (2 * width);
  if (!isCenteredX(torsoX)) return {...decision('rule-of-thirds', '人物・三分法', '依人物目前站位，推薦同一側的三分線。'), mirrorComposition: torsoX < .5};
  if (classifyHumanPosture(pose, width, height) === 'sitting')
    return decision('centered', '骨架・坐姿置中', '骨架呈坐姿，建議置中安排並保留膝蓋與腳部空間。');
  return decision('centered', '骨架・置中構圖', '軀幹接近直立，以置中構圖保持人物視覺平衡。');
}

/** Small, upright grayscale image -> edge points -> Hough peaks -> supported segments. */
export function extractDominantLines(image: GrayImage): ImageLine[] {
  return structuralLines(image, true);
}

function structuralLines(image: GrayImage, retry: boolean): ImageLine[] {
  const {width: w, height: h, pixels} = image;
  if (!validGrayImage(image)) return [];
  const edges: Array<Point & {weight: number; nx: number; ny: number}> = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) {
    const i = y * w + x;
    if (image.excluded?.[i]) continue;
    const gx = -pixels[i - w - 1] + pixels[i - w + 1] - 2 * pixels[i - 1] + 2 * pixels[i + 1] - pixels[i + w - 1] + pixels[i + w + 1];
    const gy = -pixels[i - w - 1] - 2 * pixels[i - w] - pixels[i - w + 1] + pixels[i + w - 1] + 2 * pixels[i + w] + pixels[i + w + 1];
    const weight = Math.hypot(gx, gy);
    if (weight >= 100) edges.push({x, y, weight, nx: gx / weight, ny: gy / weight});
  }
  // Dense texture is not evidence of a dominant structural line.
  if (edges.length < 12) return [];
  if (edges.length > w * h * .45) {
    if (!retry) return [];
    // Suppress fine texture once. Masked pixels must not leak back into the background.
    const smooth = pixels.slice();
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      let sum = 0, count = 0;
      for (let row = i - w; row <= i + w; row += w) for (let j = row - 1; j <= row + 1; j++) {
        if (image.excluded?.[j]) continue;
        sum += pixels[j];
        count++;
      }
      if (count) smooth[i] = sum / count;
    }
    return structuralLines({...image, pixels: smooth}, false);
  }
  const radius = Math.ceil(Math.hypot(w, h)); const bins = radius * 2 + 1;
  const angles = Array.from({length: 60}, (_, i) => i * Math.PI / 60);
  const votes = new Uint16Array(60 * bins);
  // Vote only for lines whose normal agrees with the local gradient.
  const normals = angles.map(a => ({cos: Math.cos(a), sin: Math.sin(a)}));
  for (const p of edges) normals.forEach(({cos, sin}, i) => {
    if (Math.abs(p.nx * cos + p.ny * sin) >= .82) votes[i * bins + Math.round(p.x * cos + p.y * sin) + radius]++;
  });
  const peaks: Array<{angle: number; rho: number; votes: number}> = [];
  for (let a = 0; a < 60; a++) for (let r = 0; r < bins; r++) {
    const count = votes[a * bins + r];
    if (count >= Math.max(12, Math.min(w, h) * .3)) peaks.push({angle: a, rho: r - radius, votes: count});
  }
  peaks.sort((a, b) => b.votes - a.votes);
  const lines: ImageLine[] = [];
  for (const peak of peaks.slice(0, 120)) {
    const a = angles[peak.angle]; const cos = Math.cos(a); const sin = Math.sin(a);
    const support = edges.filter(p => Math.abs(p.nx * cos + p.ny * sin) >= .75 && Math.abs(p.x * cos + p.y * sin - peak.rho) < 1.3)
      .map(p => ({...p, t: -p.x * sin + p.y * cos})).sort((p, q) => p.t - q.t);
    // Split disconnected collinear fragments, retaining the longest contiguous support.
    let best = support.slice(0, 1); let run = support.slice(0, 1);
    for (let i = 1; i < support.length; i++) {
      const previous = support[i - 1];
      const current = support[i];
      const gap = current.t - previous.t;
      let connected = gap <= 4;
      // Allow an interrupted line only where a detected person occupies the gap.
      if (!connected && image.excluded && gap < Math.max(w, h) * .45) {
        connected = true;
        for (let step = 2; step < gap - 1; step++) {
          const x = Math.round(previous.x + (current.x - previous.x) * step / gap);
          const y = Math.round(previous.y + (current.y - previous.y) * step / gap);
          if (!image.excluded[y * w + x]) {
            connected = false;
            break;
          }
        }
      }
      if (!connected) run = [];
      run.push(current);
      if (run.length && run[run.length - 1].t - run[0].t > best[best.length - 1].t - best[0].t) best = run;
    }
    if (best.length < 12) continue;
    const first = best[0]; const last = best[best.length - 1];
    const length = last.t - first.t;
    if (length < Math.min(w, h) * .35 || best.length / Math.max(1, length) < .55) continue;
    const start = {x: (peak.rho * cos - first.t * sin) / w, y: (peak.rho * sin + first.t * cos) / h};
    const end = {x: (peak.rho * cos - last.t * sin) / w, y: (peak.rho * sin + last.t * cos) / h};
    if (lines.some(line => Math.min(Math.hypot(line.a.x - start.x, line.a.y - start.y) + Math.hypot(line.b.x - end.x, line.b.y - end.y),
      Math.hypot(line.b.x - start.x, line.b.y - start.y) + Math.hypot(line.a.x - end.x, line.a.y - end.y)) < .18)) continue;
    lines.push({a: start, b: end, strength: length * Math.min(1, best.reduce((s, p) => s + p.weight, 0) / best.length / 500)});
    if (lines.length >= 14) break;
  }
  return lines.sort((a, b) => b.strength - a.strength);
}

const midpoint = ({a, b}: ImageLine) => ({x: (a.x + b.x) / 2, y: (a.y + b.y) / 2});

function signedAngle({a, b}: ImageLine, image: Pick<GrayImage, 'width' | 'height'>) {
  return Math.atan((b.y - a.y) * image.height / ((b.x - a.x) * image.width));
}

export type LineComposition = GeometryDecision & {
  confidence: number;
  anchor?: Point;
  angle?: number;
  supportLines?: ImageLine[];
  curvePoints?: Point[];
};

export function rankLineCompositions(image: GrayImage, lines = extractDominantLines(image)): LineComposition[] {
  if (!validGrayImage(image)) return [];
  const candidates = rankStraightLineCompositions(image, lines);
  return rankImageFeatures(image, candidates, lines);
}

export function rankImageFeatures(image: GrayImage, candidates: LineComposition[], lines: ImageLine[], mirrored = false) {
  const landscape = landscapeStructure(image, lines);
  if (landscape?.kind === 'minimal') {
    candidates.push({...decision('minimal-space', '極簡留白', '主體在畫面一角，另一側可保留較大空間。'),
      mirrorComposition: Boolean(landscape.mirror) !== mirrored, confidence: .82});
  } else if (landscape?.kind === 'layers') {
    candidates.push({...decision('layered-landscape', '層次風景', '保留前景、中景和遠景。'), confidence: .81});
  } else if (landscape?.kind === 'horizon') {
    candidates.push({...decision('horizon', '地平線', '可將水面基準線對齊水平三分線。'), confidence: .8});
  } else if (reflectionAxis(image) !== undefined) {
    candidates.push({...decision('reflection', '倒影構圖', '水面或反射場景出現上下相近的輪廓，可將反射分界對齊中線。'), confidence: .83});
  }
  const simple = recommendCurveComposition(image);
  const road = simple ? undefined : roadCurve(image);
  if (simple || road) {
    const curve = simple ?? decision('s-curve', 'S 型', '畫面有連續往復彎曲的邊線，可沿曲線安排視覺動線。');
    candidates.push({...curve, confidence: road ? .88 : .78, curvePoints: road?.points,
      mirrorComposition: (road?.mirrored ?? Boolean(simple?.mirrorComposition)) !== mirrored});
  }
  return candidates.sort((a, b) => b.confidence - a.confidence);
}

export function rankStraightLineCompositions(
  image: Pick<GrayImage, 'width' | 'height'>, lines: ImageLine[], mode: 'detect' | 'align' = 'detect',
): LineComposition[] {
  const candidates: LineComposition[] = [];
  if (!lines.length) return candidates;
  const angle = (l: ImageLine) => Math.atan2(Math.abs((l.b.y - l.a.y) * image.height), Math.abs((l.b.x - l.a.x) * image.width));
  const horizontals = lines.filter(l => angle(l) < .15 && Math.abs(l.b.x - l.a.x) > .5);
  const jambs = lines.filter(l => angle(l) > 1.42 && Math.abs(l.b.y - l.a.y) > .24);
  const verticals = jambs.filter(l => Math.abs(l.b.y - l.a.y) > .45);
  const support = (...members: ImageLine[]) => Math.min(1, members.reduce((total, line) =>
    total + line.strength / Math.max(.001, lines[0].strength), 0) / members.length);
  // A frame requires two horizontal and two vertical supports with matching endpoints.
  const near = (a: number, b: number) => Math.abs(a - b) < .12;
  for (const left of jambs) for (const right of jambs) {
    const x1 = (left.a.x + left.b.x) / 2; const x2 = (right.a.x + right.b.x) / 2;
    if (x2 - x1 < .35) continue;
    const spans = (l: ImageLine) => near(Math.min(l.a.x, l.b.x), x1) && near(Math.max(l.a.x, l.b.x), x2);
    const rails = horizontals.filter(spans);
    if (rails.length < 2) continue;
    const opposite = rails.find(l => Math.abs(midpoint(l).y - midpoint(rails[0]).y) >= .25);
    if (!opposite) continue;
    const [upper, lower] = [rails[0], opposite].sort((a, b) => midpoint(a).y - midpoint(b).y);
    const top = midpoint(upper).y, bottom = midpoint(lower).y;
    if (bottom - top < .25) continue;
    // Allow a partially occluded jamb when both crossbars span the opening.
    const coverage = (line: ImageLine) => (Math.min(bottom, Math.max(line.a.y, line.b.y)) -
      Math.max(top, Math.min(line.a.y, line.b.y))) / (bottom - top);
    const short = Math.min(coverage(left), coverage(right));
    const long = Math.max(coverage(left), coverage(right));
    const corners = [upper, lower].every(l => Math.abs(Math.min(l.a.x, l.b.x) - x1) < .075 &&
      Math.abs(Math.max(l.a.x, l.b.x) - x2) < .075);
    if ((short >= .55 && long >= .9) || (corners && short >= .25 && long >= .75))
      candidates.push({...decision('frame', '線條・框架構圖', '主要線條形成近似四邊框，建議以內框集中視覺重心；不代表已辨識門窗。'),
        confidence: .65 + .34 * support(left, right, upper, lower), supportLines: [left, right, upper, lower], anchor: {x: (x1 + x2) / 2, y: (top + bottom) / 2}});
  }
  for (const a of verticals) for (const b of verticals) if ( a !== b && (a.a.x + a.b.x) / 2 < .4 && (b.a.x + b.b.x) / 2 > .6
    && Math.abs((a.a.x + a.b.x + b.a.x + b.b.x) / 2 - 1) < .1
    && Math.abs(Math.min(a.a.y, a.b.y) - Math.min(b.a.y, b.b.y)) < .12
    && Math.abs(Math.max(a.a.y, a.b.y) - Math.max(b.a.y, b.b.y)) < .12) {
    candidates.push({...decision('symmetry', '線條・對稱構圖', '左右有接近對稱的主要直線，建議對齊中央軸；仍請確認實際結構。'),
      confidence: .52 + .34 * support(a, b), anchor: {x: (midpoint(a).x + midpoint(b).x) / 2, y: .5}});
  }
  const diagonal = lines.filter(l => angle(l) > .2 && angle(l) < 1.38 && l.strength >= lines[0].strength * .35);
  for (let i = 0; i < diagonal.length; i++) for (let j = i + 1; j < diagonal.length; j++) {
    const a = diagonal[i]; const b = diagonal[j];
    const ax = a.b.x - a.a.x; const ay = a.b.y - a.a.y; const bx = b.b.x - b.a.x; const by = b.b.y - b.a.y;
    const cross = ax * by - ay * bx;
    if (Math.abs(cross) < .08 || Math.abs(cross) / (Math.hypot(ax, ay) * Math.hypot(bx, by)) < .35) continue;
    const t = ((b.a.x - a.a.x) * by - (b.a.y - a.a.y) * bx) / cross;
    const x = a.a.x + t * ax; const y = a.a.y + t * ay;
    if (x > .15 && x < .85 && y > .1 && y < .85
      && Math.max(a.a.y, a.b.y) > y + .2 && Math.max(b.a.y, b.b.y) > y + .2
      && (midpoint(a).x - x) * (midpoint(b).x - x) < -.006)
      candidates.push({...decision('leading-lines', '線條・引導線構圖', '多條斜線向畫面內匯聚，建議沿線條引導視線至交會區域。'),
        confidence: .62 + .32 * support(a, b), supportLines: [a, b], anchor: {x, y}});
  }
  if (horizontals.length && horizontals[0].strength >= lines[0].strength * .65)
    candidates.push({...decision('rule-of-thirds', '線條・水平三分構圖', '偵測到主要水平線，建議將它安排在上方或下方三分線；不一定是地平線。'), confidence: .47 + .27 * support(horizontals[0]),
      supportLines: [horizontals[0]], anchor: midpoint(horizontals[0]), angle: signedAngle(horizontals[0], image)});
  // Long, steep cables can sit in the gap between diagonal and vertical.
  const dominantDiagonal = diagonal[0] ?? lines.find(l => angle(l) >= 1.38 && angle(l) <= 1.42 &&
    Math.abs(l.b.x - l.a.x) > .2 && Math.abs(l.b.y - l.a.y) > .65);
  if (dominantDiagonal && dominantDiagonal.strength >= lines[0].strength * .65) {
    const {a, b} = dominantDiagonal;
    candidates.push({...decision('diagonal', '線條・對角線構圖', '主要線條呈斜向，建議依斜線方向安排畫面。'),
      mirrorComposition: (b.x - a.x) * (b.y - a.y) > 0, confidence: .46 + .26 * support(dominantDiagonal), supportLines: [dominantDiagonal], anchor: midpoint(dominantDiagonal)});
  }
  const axis = verticals[0] && midpoint(verticals[0]);
  if (axis && !isCenteredX(axis.x) && mode === 'detect') {
    candidates.push({...decision('rule-of-thirds', '三分法', '請依構圖參考線調整取景'),
      mirrorComposition: axis.x < .5, confidence: .40 + .26 * support(verticals[0])});
  } else if (axis) candidates.push({...decision('centered', '線條・垂直置中', '主要直線呈垂直方向，建議保持相機水平並平衡左右空間。'),
    confidence: .40 + .26 * support(verticals[0]), supportLines: [verticals[0]], anchor: midpoint(verticals[0])});
  const ordered = candidates.sort((a, b) => b.confidence - a.confidence);
  return ordered.filter((item, index) =>
    ordered.findIndex(candidate => candidate.templateIndex === item.templateIndex) === index);
}

export function recommendLineComposition(image: GrayImage, lines = extractDominantLines(image)) {
  return rankLineCompositions(image, lines)[0] ?? null;
}

export function hasDominantHorizon(lines: ImageLine[], image: GrayImage): boolean {
  return lines.some(({a, b, strength}) =>
    Math.abs(a.x - b.x) >= .6 && Math.abs(a.y - b.y) * image.height <= Math.abs(a.x - b.x) * image.width * .12
    && (a.y + b.y) / 2 >= .25 && (a.y + b.y) / 2 <= .75 && strength >= lines[0].strength * .65);
}

export function recommendCameraAngle(
  gravityZ: number | null | undefined, mirrored: boolean, tabletop: boolean, lines: ImageLine[], image?: GrayImage | null,
): GeometryDecision | null {
  if (gravityZ == null || !Number.isFinite(gravityZ) || Math.abs(gravityZ) > 1) return null;
  const downward = mirrored ? -gravityZ : gravityZ;
  if (Math.abs(downward) < Math.sin(Math.PI / 10)) return null;

  // Compare the width between two long upright edges over their shared height.
  const uprights = image ? lines.flatMap(({a, b}) => {
    const [top, bottom] = a.y < b.y ? [a, b] : [b, a];
    return bottom.y - top.y >= .4 && Math.abs(bottom.x - top.x) * image.width <= (bottom.y - top.y) * image.height * .45
      ? [{top, bottom}] : [];
  }) : [];
  const converges = uprights.some((left, index) => uprights.slice(index + 1).some(right => {
    const start = Math.max(left.top.y, right.top.y);
    const end = Math.min(left.bottom.y, right.bottom.y);
    if (end - start < .35) return false;
    const xAt = ({top, bottom}: typeof left, y: number) => top.x + (bottom.x - top.x) * (y - top.y) / (bottom.y - top.y);
    const topWidth = xAt(right, start) - xAt(left, start);
    const bottomWidth = xAt(right, end) - xAt(left, end);
    return topWidth * bottomWidth > 0 && Math.max(Math.abs(topWidth), Math.abs(bottomWidth)) >= .25
      && (Math.abs(topWidth) - Math.abs(bottomWidth)) * Math.sign(downward) >= .07;
  }));
  if (downward > 0 && (tabletop || converges)) {
    return decision('high-angle', '高角度', '手機向下傾斜，可從較高的位置取景並保留場景空間。');
  }
  if (downward < 0 && converges) {
    return decision('low-angle', '低角度', '手機向上傾斜，可從較低的位置取景並利用向上匯聚的線條。');
  }
  return null;
}

export function hasQuietSideBackground(image: GrayImage, left: boolean): boolean {
  if (!validGrayImage(image)) return false;
  const {width, height, pixels} = image;
  let edges = 0;
  let samples = 0;
  const start = left ? 1 : Math.ceil(width * .4);
  const end = left ? Math.floor(width * .6) : width - 1;
  for (let y = 1; y < height - 1; y++) {
    for (let x = start; x < end; x++) {
      const i = y * width + x;
      if (Math.abs(pixels[i + 1] - pixels[i - 1]) + Math.abs(pixels[i + width] - pixels[i - width]) >= 50) edges++;
      samples++;
    }
  }
  return samples > 0 && edges / samples <= .06;
}
