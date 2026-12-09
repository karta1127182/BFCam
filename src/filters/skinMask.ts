import type {RetouchPoint, SkinMask} from './index';

function bounds(points: RetouchPoint[]) {
  const xs = points.map(point => point.x);
  const ys = points.map(point => point.y);
  return {left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys)};
}

function scaleContour(points: RetouchPoint[], xScale: number, yScale: number) {
  const box = bounds(points);
  const x = (box.left + box.right) / 2;
  const y = (box.top + box.bottom) / 2;
  return points.map(point => ({x: x + (point.x - x) * xScale, y: y + (point.y - y) * yScale}));
}

export function protectSkinMask(outer: RetouchPoint[], features: RetouchPoint[][], yawAngle?: number): SkinMask | null {
  if (outer.length < 3) return null;
  const steepProfile = yawAngle !== undefined && Math.abs(yawAngle) >= 65;
  const exclusions = features.flatMap((points, index) => {
    if (points.length < 3) return [];
    if (index !== 4) return [scaleContour(points, 1.24, 1.45)];
    // Lip arcs can disagree about the order of points at a mouth corner.
    const {left, right, top, bottom} = bounds(points);
    const xPad = (right - left) * .36;
    const yPad = (bottom - top) * .38;
    return [[
      {x: left - xPad, y: top - yPad},
      {x: right + xPad, y: top - yPad},
      {x: right + xPad, y: bottom + yPad},
      {x: left - xPad, y: bottom + yPad},
    ]];
  });
  // At steep angles retain individual protection for brushes, but do not
  // qualify this outline for automatic smoothing as a complete face mask.
  if (!steepProfile && features.length === 5 && exclusions.length === features.length) {
    // Preserve the area around both eyes, including glasses and lashes.
    const eyeArea = bounds(exclusions.slice(0, 4).flat());
    const padding = (eyeArea.right - eyeArea.left) * .08;
    const {left, right, top, bottom} = eyeArea;
    exclusions.push([
      {x: left - padding, y: top - padding},
      {x: right + padding, y: top - padding},
      {x: right + padding, y: bottom + padding},
      {x: left - padding, y: bottom + padding},
    ]);
  }
  const eyeContours = features.slice(0, 2).filter(points => points.length >= 3);
  const eyeExclusions = eyeContours.map(points => scaleContour(points, 1.15, 1.25));
  return {outer: scaleContour(outer, .92, .88), exclusions, eyeExclusions, eyeContours};
}

export function mapSkinMask(mask: SkinMask | undefined, map: (point: RetouchPoint) => RetouchPoint): SkinMask | undefined {
  if (!mask) return undefined;
  return {
    outer: mask.outer.map(map),
    exclusions: mask.exclusions.map(points => points.map(map)),
    eyeExclusions: mask.eyeExclusions?.map(points => points.map(map)),
    eyeContours: mask.eyeContours?.map(points => points.map(map)),
    mouthInterior: mask.mouthInterior?.map(map),
  };
}

export function innerMouthContour(top?: RetouchPoint[], bottom?: RetouchPoint[]): RetouchPoint[] | undefined {
  if (!top || top.length < 2 || !bottom || bottom.length < 2) return undefined;
  const gap = (a: RetouchPoint, b: RetouchPoint) => Math.hypot(a.x - b.x, a.y - b.y);
  const first = top[0], last = top[top.length - 1];
  const bottomFirst = bottom[0], bottomLast = bottom[bottom.length - 1];
  const clockwise = gap(last, bottomFirst) + gap(first, bottomLast)
    <= gap(last, bottomLast) + gap(first, bottomFirst);
  const points = [...top, ...(clockwise ? bottom : [...bottom].reverse())];
  const twiceArea = points.reduce((sum, point, index) => {
    const next = points[(index + 1) % points.length];
    return sum + point.x * next.y - next.x * point.y;
  }, 0);
  return Math.abs(twiceArea) > 2 ? points : [];
}
