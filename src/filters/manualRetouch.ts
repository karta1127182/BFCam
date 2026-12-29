import type {ManualBrushStroke, ManualWarpStroke, RetouchPoint, FaceRegion, HealSpot} from './index';

export const isSkinBrush = (tool: ManualBrushStroke['tool']) =>
  tool === 'smoothing' || tool === 'whitening' || tool === 'rosy';

export const MAX_MANUAL_WARPS = 48;

export function batchManualWarps(strokes: ManualWarpStroke[], batchSize = MAX_MANUAL_WARPS) {
  const safeBatchSize = Math.max(1, Math.floor(Number.isFinite(batchSize) ? batchSize : MAX_MANUAL_WARPS));
  const batches: ManualWarpStroke[][] = [];
  for (let index = 0; index < strokes.length; index += safeBatchSize) batches.push(strokes.slice(index, index + safeBatchSize));
  return batches;
}

export const distance = (a: RetouchPoint, b: RetouchPoint) => Math.hypot(a.x - b.x, a.y - b.y);

// Several translucent passes make the edge fade without changing the tool's
// strength in the middle. Keep these passes identical in preview and export.
export const BRUSH_FEATHER_LAYERS = [
  {radius: 1, opacity: .14},
  {radius: .78, opacity: .25},
  {radius: .55, opacity: .55},
] as const;

// The center needs near-complete coverage to replace a blemish rather than
// merely tint it; the outer passes blend the sampled skin into its neighbor.
export function healBlendLayers(feather: number, strength: number, steps = 10) {
  const amount = Math.max(0, Math.min(1, Number.isFinite(feather) ? feather : 1));
  const targetStrength = Math.max(0, Math.min(1, Number.isFinite(strength) ? strength : 1));
  const count = Math.max(2, Math.min(20, Math.round(Number.isFinite(steps) ? steps : 10)));
  if (amount <= .001) return [{radius: 1, opacity: targetStrength}];
  const coreRadius = 1 - amount * .68;
  let compositeOpacity = 0;
  return Array.from({length: count}, (_, index) => {
    const progress = index / (count - 1);
    const smooth = progress * progress * (3 - 2 * progress);
    const desiredOpacity = targetStrength * (.025 + .975 * smooth);
    const opacity = Math.max(0, Math.min(1, (desiredOpacity - compositeOpacity) / Math.max(1e-6, 1 - compositeOpacity)));
    compositeOpacity = 1 - (1 - compositeOpacity) * (1 - opacity);
    return {radius: 1 - (1 - coreRadius) * progress, opacity};
  });
}

export const smoothingBlurRadius = (imageWidth: number, strength: number) => Math.max(1, imageWidth * .004 * Math.max(.375, Math.min(1, strength)));

export function addBrushDabs(path: {addCircle(x: number, y: number, radius: number): void}, points: RetouchPoint[], radius: number, scale = 1, offsetX = 0, offsetY = 0) {
  const dabRadius = Math.max(.5, radius * scale);
  const spacing = Math.max(.5, dabRadius * .32);
  points.forEach((point, index) => {
    const previous = points[index - 1];
    if (previous) {
      const length = distance(previous, point) * scale;
      const steps = Math.ceil(length / spacing);
      for (let step = 1; step < steps; step++) {
        const ratio = step / steps;
        path.addCircle(offsetX + (previous.x + (point.x - previous.x) * ratio) * scale, offsetY + (previous.y + (point.y - previous.y) * ratio) * scale, dabRadius);
      }
    }
    path.addCircle(offsetX + point.x * scale, offsetY + point.y * scale, dabRadius);
  });
}

// PanResponder's release location can refer to a different native target.
// Use the accumulated screen translation, not release locationX/locationY.
export function warpEndFromDrag(start: RetouchPoint, dx: number, dy: number, scale: number, zoom: number, rotation: number, mirrored: boolean): RetouchPoint {
  const divisor = Math.max(.0001, scale * zoom);
  const angle = -rotation * Math.PI / 180;
  const displayX = mirrored ? -dx : dx;
  const x = (displayX * Math.cos(angle) - dy * Math.sin(angle)) / divisor;
  const y = (displayX * Math.sin(angle) + dy * Math.cos(angle)) / divisor;
  return {x: start.x + x, y: start.y + y};
}

export function appendBrushPoint(stroke: ManualBrushStroke, point: RetouchPoint) {
  const previous = stroke.points[stroke.points.length - 1];
  if (previous && distance(previous, point) < Math.max(1, stroke.radius * .22)) return stroke;
  return {...stroke, points: [...stroke.points, point]};
}

export function eraseManualRetouch(
  input: {brushStrokes: ManualBrushStroke[]; healSpots: HealSpot[]; warpStrokes: ManualWarpStroke[]},
  path: RetouchPoint[],
  radius: number,
) {
  const safeRadius = Math.max(1, Number.isFinite(radius) ? radius : 1);
  const touches = (point: RetouchPoint, padding: number) => path.some((end, index) => {
    const start = path[index - 1] ?? end;
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const lengthSquared = dx * dx + dy * dy;
    const progress = lengthSquared > 0
      ? Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared))
      : 0;
    return Math.hypot(point.x - start.x - dx * progress, point.y - start.y - dy * progress) <= safeRadius + padding;
  });

  let brushChanged = false;
  const brushStrokes = input.brushStrokes.flatMap(stroke => {
    const runs: ManualBrushStroke[] = [];
    let points: RetouchPoint[] = [];
    let changed = false;
    const flush = () => {
      if (points.length) runs.push({...stroke, points});
      points = [];
    };
    addBrushDabs({
      addCircle(x, y) {
        const sample = {x, y};
        if (touches(sample, stroke.radius * .45)) {
          changed = true;
          flush();
        } else {
          points.push(sample);
        }
      },
    }, stroke.points, stroke.radius);
    if (!changed) return [stroke];
    brushChanged = true;
    flush();
    return runs;
  });
  const healSpots = input.healSpots.filter(spot => !touches(spot, spot.radius * .45));
  const warpStrokes = input.warpStrokes.filter(stroke => !touches(stroke, stroke.radius * .35));
  if (!brushChanged && healSpots.length === input.healSpots.length && warpStrokes.length === input.warpStrokes.length) return input;
  return {brushStrokes, healSpots, warpStrokes};
}

export function makeWarpStroke(tool: ManualWarpStroke['tool'], start: RetouchPoint, end: RetouchPoint, radius: number, strength: number): ManualWarpStroke {
  const safeRadius = Math.max(1, Number.isFinite(radius) ? radius : 1);
  const amount = Math.max(0, Math.min(1, Number.isFinite(strength) ? strength : 0));
  if (tool === 'largeEyes' || tool === 'smallNose') return {tool, x: start.x, y: start.y, dx: 0, dy: 0, radius: safeRadius, strength: amount};
  const maxShift = safeRadius * .65;
  const dx = Math.max(-maxShift, Math.min(maxShift, end.x - start.x));
  const dy = Math.max(-maxShift, Math.min(maxShift, end.y - start.y));
  return {tool, x: start.x, y: start.y, dx, dy, radius: safeRadius, strength: amount};
}

export function manualWarpUniforms(strokes: ManualWarpStroke[]) {
  // Preserve earlier edits if an old project exceeds the runtime limit.
  // New strokes are blocked in the editor until a history entry is removed.
  const active = strokes.slice(0, MAX_MANUAL_WARPS);
  const pad = (values: number[][]) => [...values, ...Array.from({length: MAX_MANUAL_WARPS - values.length}, () => [0, 0, 0, 0])];
  const toolCode = (tool: ManualWarpStroke['tool']) => tool === 'slimFace' ? 1 : tool === 'chin' ? 2 : tool === 'largeEyes' ? 3 : 4;
  return {
    manualWarpCount: active.length,
    manualWarpPoints: pad(active.map(stroke => [stroke.x, stroke.y, stroke.radius, toolCode(stroke.tool)])),
    manualWarpVectors: pad(active.map(stroke => [stroke.dx, stroke.dy, stroke.strength, 0])),
  };
}

// Fine feathering retains texture rather than blurring the eye area.
export function darkCircleLayers(region: FaceRegion) {
  // Each pass needs enough opacity to survive 8-bit compositing at low strength.
  return [
    {radius: 1, opacity: .10},
    {radius: .83, opacity: .17},
    {radius: .66, opacity: .22},
    {radius: .49, opacity: .25},
  ].map(({radius, opacity}) => ({
    opacity,
    region: {
      x: region.x + region.width * (1 - radius) / 2,
      y: region.y + region.height * (1 - radius) / 2,
      width: region.width * radius,
      height: region.height * radius,
    },
  }));
}

// Intersect with the output after crop/rotation; retain only actual face pixels.
export function clipRetouchRegion(region: FaceRegion, width: number, height: number): FaceRegion {
  const x = Math.max(0, region.x);
  const y = Math.max(0, region.y);
  return {x, y, width: Math.max(0, Math.min(width, region.x + region.width) - x),
    height: Math.max(0, Math.min(height, region.y + region.height) - y)};
}

export function featherLayerOpacity(opacity: number, layerIndex: number, layerCount: number, feather: number) {
  const amount = Math.max(0, Math.min(1, Number.isFinite(feather) ? feather : 1));
  return layerIndex === layerCount - 1 ? opacity : opacity * amount;
}
