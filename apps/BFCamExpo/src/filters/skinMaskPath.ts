import {BlendMode, BlurStyle, ClipOp, PathOp, Skia, StrokeJoin, type SkCanvas, type SkPath} from '@shopify/react-native-skia';
import type {FaceRegion, RetouchPoint, SkinMask} from './index';

function contourPath(points: RetouchPoint[]) {
  const builder = Skia.PathBuilder.Make();
  try { return builder.addPoly(points, true).detach(); }
  finally { builder.dispose(); }
}

export function makeSkinMaskPath(mask: SkinMask, mapPoints = (points: RetouchPoint[]) => points) {
  let skin = contourPath(mapPoints(mask.outer));
  for (const points of mask.exclusions) {
    const exclusion = contourPath(mapPoints(points));
    const next = Skia.Path.MakeFromOp(skin, exclusion, PathOp.Difference);
    exclusion.dispose();
    skin.dispose();
    if (!next) return Skia.Path.Make();
    skin = next;
  }
  return skin;
}

export function featheredSkinMask(path: SkPath, faceWidth: number) {
  const sigma = Math.max(.01, faceWidth * .016);
  const edge = Skia.Path.Stroke(path, {width: sigma * 4, join: StrokeJoin.Round});
  if (!edge) return {sigma, inset: path.copy()};
  try {
    return {sigma, inset: Skia.Path.MakeFromOp(path, edge, PathOp.Difference) ?? path.copy()};
  } finally {
    edge.dispose();
  }
}

export function drawWithSkinFeather(canvas: SkCanvas, path: SkPath, faceWidth: number, draw: () => void) {
  const {sigma, inset} = featheredSkinMask(path, faceWidth);
  const mask = Skia.Paint();
  const blend = Skia.Paint();
  const blur = Skia.MaskFilter.MakeBlur(BlurStyle.Normal, sigma, true);
  try {
    mask.setAntiAlias(true);
    mask.setMaskFilter(blur);
    blend.setBlendMode(BlendMode.DstIn);
    canvas.save();
    try {
      canvas.clipPath(path, ClipOp.Intersect, true);
      const bounds = path.getBounds();
      canvas.saveLayer(undefined, bounds);
      try {
        draw();
        canvas.saveLayer(blend, bounds);
        try {
          canvas.drawPath(inset, mask);
        } finally {
          canvas.restore();
        }
      } finally {
        canvas.restore();
      }
    } finally {
      canvas.restore();
    }
  } finally {
    blur.dispose();
    blend.dispose();
    mask.dispose();
    inset.dispose();
  }
}

export function makeBrushProtectionPaths(
  faces: {region: FaceRegion; skinMask?: SkinMask}[],
  mapPoints = (points: RetouchPoint[]) => points,
) {
  return faces.flatMap(({region, skinMask}) => {
    if (!skinMask) return [];
    const {x, y, width, height} = region;
    const left = x - width * .08;
    const right = x + width * 1.08;
    const top = y - height * .14;
    const bottom = y + height * 1.08;
    const bounds = contourPath(mapPoints([
      {x: left, y: top}, {x: right, y: top}, {x: right, y: bottom}, {x: left, y: bottom},
    ]));
    const skin = makeSkinMaskPath(skinMask, mapPoints);
    const protectedArea = Skia.Path.MakeFromOp(bounds, skin, PathOp.Difference);
    skin.dispose();
    if (!protectedArea) return [bounds];
    bounds.dispose();
    return [protectedArea];
  });
}

export function makeEyeProtectionPaths(
  faces: {skinMask?: SkinMask}[],
  mapPoints = (points: RetouchPoint[]) => points,
) {
  return faces.flatMap(({skinMask}) => (skinMask?.eyeExclusions ?? []).map(points => contourPath(mapPoints(points))));
}

export function protectBrushPath(path: ReturnType<typeof Skia.Path.Make>, protectedAreas: ReturnType<typeof makeBrushProtectionPaths>) {
  for (const area of protectedAreas) {
    const next = Skia.Path.MakeFromOp(path, area, PathOp.Difference);
    path.dispose();
    if (!next) return Skia.Path.Make();
    path = next;
  }
  return path;
}

export function protectedRoundedPath(
  roundedRect: ReturnType<typeof Skia.RRectXY>,
  protectedAreas: ReturnType<typeof makeEyeProtectionPaths>,
) {
  const builder = Skia.PathBuilder.Make();
  try {
    builder.addRRect(roundedRect);
    return protectBrushPath(builder.detach(), protectedAreas);
  } finally {
    builder.dispose();
  }
}

export function makeBrushFeaturePath(
  faces: {skinMask?: SkinMask}[],
  feature: 'eyes' | 'teeth',
  mapPoints = (points: RetouchPoint[]) => points,
) {
  let combined: ReturnType<typeof Skia.Path.Make> | null = null;
  let closedMouthDetected = false;
  for (const {skinMask} of faces) {
    if (feature === 'teeth' && skinMask?.mouthInterior?.length === 0) closedMouthDetected = true;
    const contours = feature === 'eyes' ? skinMask?.eyeContours : [skinMask?.mouthInterior ?? []];
    for (const points of contours ?? []) {
      if (points.length < 3) continue;
      const nextPath = contourPath(mapPoints(points));
      if (!combined) {combined = nextPath; continue;}
      const merged = Skia.Path.MakeFromOp(combined, nextPath, PathOp.Union);
      nextPath.dispose();
      if (merged) {combined.dispose(); combined = merged;}
    }
  }
  return combined ?? (closedMouthDetected ? Skia.Path.Make() : null);
}

export function clipBrushToFeature(path: ReturnType<typeof Skia.Path.Make>, feature: ReturnType<typeof makeBrushFeaturePath>) {
  if (!feature) return path;
  const clipped = Skia.Path.MakeFromOp(path, feature, PathOp.Intersect);
  path.dispose();
  return clipped ?? Skia.Path.Make();
}
