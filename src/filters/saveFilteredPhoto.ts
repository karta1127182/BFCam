import {renderFilm} from './filmRender';
import {perspectiveMatrix} from '../utils/perspective';
import {mapSkinMask} from './skinMask';
import {renderVerticalStretch} from './verticalStretch';
import {clipBrushToFeature, drawWithSkinFeather, makeBrushFeaturePath, makeBrushProtectionPaths, makeEyeProtectionPaths, makeSkinMaskPath, protectBrushPath, protectedRoundedPath} from './skinMaskPath';
import {AlphaType, ColorType, ClipOp, FilterMode, ImageFormat, MipmapMode, Skia, type SkImage} from '@shopify/react-native-skia';
import {Images} from 'react-native-nitro-image';
import type {Photo} from 'react-native-vision-camera';
import {darkCircleMatrix, orientedCropRect, localizedBrightnessMatrix, localizedRosyMatrix, outputDimensions, straightenCoverScale, type FaceRegion, type PhotoGeometry, type RetouchSettings} from './index';
import {makeFaceReshapeLayers} from './faceReshape';
import {isSkinBrush, addBrushDabs, clipRetouchRegion, darkCircleLayers, BRUSH_FEATHER_LAYERS, featherLayerOpacity, healBlendLayers, smoothingBlurRadius} from './manualRetouch';
import {automaticSmoothingParameters, makeSkinSmoothingShader} from './skinSmoothing';

export async function saveFilteredPhoto(photo: Photo, matrix: number[]) {
  // Decode through Photo first so the camera's EXIF orientation is applied.
  const oriented = await photo.toImageAsync();
  let encoded: Awaited<ReturnType<typeof oriented.toEncodedImageDataAsync>>;
  try { encoded = await oriented.toEncodedImageDataAsync('png'); }
  finally { oriented.dispose(); }
  const data = Skia.Data.fromBytes(new Uint8Array(encoded.buffer));
  const image = Skia.Image.MakeImageFromEncoded(data);
  try {
    if (!image) throw new Error('無法解碼照片');
    const surface = Skia.Surface.MakeOffscreen(image.width(), image.height());
    if (!surface) throw new Error('無法建立濾鏡影像');
    const paint = Skia.Paint();
    const colorFilter = Skia.ColorFilter.MakeMatrix(matrix);
    try {
      paint.setColorFilter(colorFilter);
      surface.getCanvas().drawImage(image, 0, 0, paint);
      surface.flush();
      const snapshot = surface.makeImageSnapshot();
      try {
        const bytes = snapshot.encodeToBytes(ImageFormat.PNG, 100);
        const result = await Images.loadFromEncodedImageDataAsync({buffer: new Uint8Array(bytes).buffer, width: image.width(), height: image.height(), imageFormat: 'png'});
        try { return await result.saveToTemporaryFileAsync('jpg', 100); }
        finally { result.dispose(); }
      } finally { snapshot.dispose(); }
    } finally { paint.dispose(); colorFilter.dispose(); surface.dispose(); }
  } finally { image?.dispose(); data.dispose(); }
}

export type PhotoExportOptions = {
  preserveMetadata?: boolean;
  includeLocation?: boolean;
  checkpoint?: (progress: number) => Promise<void>;
  remoteFilmOnly?: boolean;
  film?: import('./film').Film;
  quality: 85 | 95 | 100;
  maxDimension: 2048 | 4096 | null;
};

function resizeForExport(image: SkImage, maxDimension: PhotoExportOptions['maxDimension']) {
  const width = image.width();
  const height = image.height();
  const target = outputDimensions(width, height, maxDimension);
  if (target.width === width && target.height === height) return image;

  const surface = Skia.Surface.MakeOffscreen(target.width, target.height);
  if (!surface) throw new Error('無法建立指定尺寸的照片');
  try {
    surface.getCanvas().drawImageRectOptions(
      image, Skia.XYWHRect(0, 0, width, height),
      Skia.XYWHRect(0, 0, target.width, target.height), FilterMode.Linear, MipmapMode.None,
    );
    surface.flush();
    return surface.makeImageSnapshot();
  } finally {
    surface.dispose();
  }
}

// Remote captures have already been normalized to upright JPEGs by CameraScreen.
// Avoid the editor's two full-resolution PNG round trips for a film-only export.
async function renderRemoteFilm(path: string, film: import('./film').Film, quality: number) {
  const data = await Skia.Data.fromURI(path.startsWith('file://') ? path : `file://${path}`);
  try {
    const image = Skia.Image.MakeImageFromEncoded(data);
    if (!image) return;
    try {
      const width = image.width(), height = image.height();
      const output = renderFilm(image, film);
      try {
        const pixels = output.readPixels(0, 0, {
          width, height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Opaque,
        });
        if (!(pixels instanceof Uint8Array) || pixels.byteOffset !== 0 ||
            pixels.buffer.byteLength !== width * height * 4 || !(pixels.buffer instanceof ArrayBuffer)) return;
        const result = await Images.loadFromRawPixelDataAsync({buffer: pixels.buffer, width, height, pixelFormat: 'RGBA'});
        try { return await result.saveToTemporaryFileAsync('jpg', quality); }
        finally { result.dispose(); }
      } finally { output.dispose(); }
    } finally { image.dispose(); }
  } finally { data.dispose(); }
}

export async function saveEditedPhoto(sourcePath: string, matrix: number[], geometry: PhotoGeometry, retouch: RetouchSettings, options: PhotoExportOptions) {
  if (options.remoteFilmOnly && options.film) {
    const path = await renderRemoteFilm(sourcePath, options.film, options.quality).catch(() => undefined);
    if (path) return path;
  }
  const source = await Images.loadFromFileAsync(sourcePath);
  const owned: Array<typeof source> = [];
  try {
    await options.checkpoint?.(.1);
    let transformed = source;
    let faces = retouch.faces.map(face => ({...face, region: {...face.region}, eyes: face.eyes.map(region => ({...region})), nose: face.nose ? {...face.nose} : undefined, mouth: face.mouth ? {...face.mouth} : undefined, skinMask: mapSkinMask(face.skinMask, point => ({...point})), underEyes: face.underEyes.map(region => ({...region}))}));
    let healSpots = retouch.healSpots.map(spot => ({...spot}));
    let brushStrokes = retouch.brushStrokes.map(stroke => ({...stroke, points: stroke.points.map(point => ({...point}))}));
    let warpStrokes = retouch.warpStrokes.map(stroke => ({...stroke}));
    let regionWidth = source.width;
    let regionHeight = source.height;
    if (geometry.rotation !== 0) {
      transformed = source.rotate(geometry.rotation, false);
      owned.push(transformed);
      const rotateRegion = (region: FaceRegion) => {
        if (geometry.rotation === 90) return {x: regionHeight - region.y - region.height, y: region.x, width: region.height, height: region.width};
        if (geometry.rotation === 180) return {x: regionWidth - region.x - region.width, y: regionHeight - region.y - region.height, width: region.width, height: region.height};
        return {x: region.y, y: regionWidth - region.x - region.width, width: region.height, height: region.width};
      };
      const rotatePoint = (point: {x: number; y: number}) => geometry.rotation === 90 ? {x: regionHeight - point.y, y: point.x} : geometry.rotation === 180 ? {x: regionWidth - point.x, y: regionHeight - point.y} : {x: point.y, y: regionWidth - point.x};
      faces = faces.map(face => ({...face, region: rotateRegion(face.region), eyes: face.eyes.map(rotateRegion), nose: face.nose ? rotateRegion(face.nose) : undefined, mouth: face.mouth ? rotateRegion(face.mouth) : undefined, underEyes: face.underEyes.map(rotateRegion), skinMask: mapSkinMask(face.skinMask, rotatePoint)}));
      healSpots = healSpots.map(spot => {const target = rotatePoint(spot); const sourcePoint = rotatePoint({x: spot.sourceX, y: spot.sourceY}); return {...spot, ...target, sourceX: sourcePoint.x, sourceY: sourcePoint.y};});
      brushStrokes = brushStrokes.map(stroke => ({...stroke, points: stroke.points.map(rotatePoint)}));
      warpStrokes = warpStrokes.map(stroke => {const point = rotatePoint(stroke); const vector = geometry.rotation === 90 ? {dx: -stroke.dy, dy: stroke.dx} : geometry.rotation === 180 ? {dx: -stroke.dx, dy: -stroke.dy} : {dx: stroke.dy, dy: -stroke.dx}; return {...stroke, ...point, ...vector};});
      if (geometry.rotation === 90 || geometry.rotation === 270) [regionWidth, regionHeight] = [regionHeight, regionWidth];
    }
    if (geometry.mirrored) {
      transformed = transformed.mirrorHorizontally();
      owned.push(transformed);
      const mirrorRegion = (region: FaceRegion) => ({...region, x: regionWidth - region.x - region.width});
      faces = faces.map(face => ({...face, region: mirrorRegion(face.region), eyes: face.eyes.map(mirrorRegion), nose: face.nose ? mirrorRegion(face.nose) : undefined, mouth: face.mouth ? mirrorRegion(face.mouth) : undefined, underEyes: face.underEyes.map(mirrorRegion), skinMask: mapSkinMask(face.skinMask, point => ({x: regionWidth - point.x, y: point.y}))}));
      healSpots = healSpots.map(spot => ({...spot, x: regionWidth - spot.x, sourceX: regionWidth - spot.sourceX}));
      brushStrokes = brushStrokes.map(stroke => ({...stroke, points: stroke.points.map(point => ({x: regionWidth - point.x, y: point.y}))}));
      warpStrokes = warpStrokes.map(stroke => ({...stroke, x: regionWidth - stroke.x, dx: -stroke.dx}));
    }
    // Keep pixels outside the final crop available to heal, smoothing and reshape.
    const crop = orientedCropRect(source.width, source.height, geometry);
    await options.checkpoint?.(.25);
    const inputPng = await transformed.toEncodedImageDataAsync('png');
    const data = Skia.Data.fromBytes(new Uint8Array(inputPng.buffer));
    const image = Skia.Image.MakeImageFromEncoded(data);
    try {
      if (!image) throw new Error('無法解碼照片');
      const surface = Skia.Surface.MakeOffscreen(image.width(), image.height());
      if (!surface) throw new Error('無法建立修圖影像');
      const paint = Skia.Paint();
      const colorFilter = Skia.ColorFilter.MakeMatrix(matrix);
      let reshapeLayers: ReturnType<typeof makeFaceReshapeLayers> = [];
      try {
        paint.setColorFilter(colorFilter);
        const canvas = surface.getCanvas();
        reshapeLayers = makeFaceReshapeLayers(faces, warpStrokes);
        reshapeLayers.forEach(layer => canvas.saveLayer(layer.paint));
        canvas.drawImage(image, 0, 0, paint);
        for (const face of faces) {
          const region = face.region;
          const clipped = clipRetouchRegion(region, regionWidth, regionHeight);
          if (clipped.width <= 0 || clipped.height <= 0) continue;
          const smoothing = Math.max(0, Math.min(1, face.smoothing));
          const whitening = Math.max(0, Math.min(1, face.whitening));
          const rosy = Math.max(0, Math.min(1, face.rosy));
          if (smoothing > 0 || whitening > 0 || rosy > 0) {
            const draw = () => {
              if (smoothing > 0) {
                const blurPaint = Skia.Paint();
                const blurColorFilter = Skia.ColorFilter.MakeMatrix(matrix);
                const smoothingShader = makeSkinSmoothingShader(image, ...automaticSmoothingParameters(smoothingBlurRadius(source.width, smoothing), smoothing));
                try {
                  blurPaint.setColorFilter(blurColorFilter);
                  if (smoothingShader) blurPaint.setShader(smoothingShader);
                  if (smoothingShader) {canvas.drawRect(Skia.XYWHRect(0, 0, regionWidth, regionHeight), blurPaint);}
                } finally {
                  blurPaint.dispose(); blurColorFilter.dispose(); smoothingShader?.dispose();
                }
              }
              if (whitening > 0) {
                const whiteningPaint = Skia.Paint();
                const whiteningColorFilter = Skia.ColorFilter.MakeMatrix(localizedBrightnessMatrix(matrix, whitening * .72));
                try {
                  whiteningPaint.setColorFilter(whiteningColorFilter);
                  whiteningPaint.setAlphaf(Math.min(.65, whitening * .65));
                  canvas.drawImage(image, 0, 0, whiteningPaint);
                } finally {
                  whiteningPaint.dispose(); whiteningColorFilter.dispose();
                }
              }
              if (rosy > 0) {
                const rosyPaint = Skia.Paint(); const rosyFilter = Skia.ColorFilter.MakeMatrix(localizedRosyMatrix(matrix, rosy));
                try { rosyPaint.setColorFilter(rosyFilter); rosyPaint.setAlphaf(Math.min(.62, rosy * .62)); canvas.drawImage(image, 0, 0, rosyPaint); }
                finally { rosyPaint.dispose(); rosyFilter.dispose(); }
              }
            };
            if (face.skinMask?.outer.length) {
              const skin = makeSkinMaskPath(face.skinMask);
              try {
                drawWithSkinFeather(canvas, skin, region.width, draw);
              } finally {
                skin.dispose();
              }
            } else {
              canvas.save();
              try {
                const rect = Skia.XYWHRect(clipped.x, clipped.y, clipped.width, clipped.height);
                canvas.clipRRect(Skia.RRectXY(rect, clipped.width * .45, clipped.height * .45), ClipOp.Intersect, true);
                draw();
              } finally {
                canvas.restore();
              }
            }
          }
          const applyBrightening = (feature: 'eyes' | 'teeth', amount: number, opacity: number) => {
            if (amount <= 0) return;
            const clip = makeBrushFeaturePath([face], feature);
            if (!clip) return;
            const localPaint = Skia.Paint(); const localFilter = Skia.ColorFilter.MakeMatrix(localizedBrightnessMatrix(matrix, amount));
            try {
              localPaint.setColorFilter(localFilter); localPaint.setAlphaf(opacity);
              canvas.save();
              try {
                canvas.clipPath(clip, ClipOp.Intersect, true);
                canvas.drawImage(image, 0, 0, localPaint);
              } finally {
                canvas.restore();
              }
            } finally { localPaint.dispose(); localFilter.dispose(); clip.dispose(); }
          };
          const darkCircle = Math.max(0, Math.min(1, face.darkCircle));
          if (darkCircle > 0) {
            const eyePaint = Skia.Paint();
            const eyeColorFilter = Skia.ColorFilter.MakeMatrix(darkCircleMatrix(matrix, darkCircle));
            const protectedEyes = makeEyeProtectionPaths([face]);
            try {
              eyePaint.setColorFilter(eyeColorFilter);
              for (const {region: eyeClip, opacity} of face.underEyes.flatMap(darkCircleLayers)) {
                const oval = Skia.RRectXY(Skia.XYWHRect(eyeClip.x, eyeClip.y, eyeClip.width, eyeClip.height), eyeClip.width * .5, eyeClip.height * .5);
                const clip = protectedRoundedPath(oval, protectedEyes);
                eyePaint.setAlphaf(opacity);
                canvas.save();
                try {
                  canvas.clipPath(clip, ClipOp.Intersect, true);
                  canvas.drawImage(image, 0, 0, eyePaint);
                } finally {
                  canvas.restore();
                  clip.dispose();
                }
              }
            } finally {
              eyePaint.dispose();
              eyeColorFilter.dispose();
              protectedEyes.forEach(path => path.dispose());
            }
          }
          const brightEyes = Math.max(0, Math.min(1, face.brightEyes));
          applyBrightening('eyes', brightEyes * .7, Math.min(.7, brightEyes * .7));
          const teethWhitening = Math.max(0, Math.min(1, face.teethWhitening));
          applyBrightening('teeth', teethWhitening * .85, Math.min(.55, teethWhitening * .55));
        }
        for (const stroke of brushStrokes) {
          if (!stroke.points.length) continue;
          const strokePaint = Skia.Paint();
          const strokeMatrix = stroke.tool === 'darkCircle' ? darkCircleMatrix(matrix, stroke.strength) : stroke.tool === 'rosy' ? localizedRosyMatrix(matrix, stroke.strength) : localizedBrightnessMatrix(matrix, stroke.tool === 'whitening' ? stroke.strength * .72 : stroke.tool === 'teethWhitening' ? stroke.strength * .85 : stroke.tool === 'brightEyes' ? stroke.strength * .7 : 0);
          const strokeColorFilter = Skia.ColorFilter.MakeMatrix(stroke.tool === 'smoothing' ? matrix : strokeMatrix);
          const strokeSmoothing = stroke.tool === 'smoothing' ? makeSkinSmoothingShader(image, smoothingBlurRadius(source.width, stroke.strength), stroke.strength) : null;
          const protectedAreas = isSkinBrush(stroke.tool) ? makeBrushProtectionPaths(faces)
            : stroke.tool === 'darkCircle' ? makeEyeProtectionPaths(faces) : [];
          const feature = stroke.tool === 'brightEyes' ? makeBrushFeaturePath(faces, 'eyes')
            : stroke.tool === 'teethWhitening' ? makeBrushFeaturePath(faces, 'teeth') : null;
          try {
            strokePaint.setColorFilter(strokeColorFilter); if (strokeSmoothing) strokePaint.setShader(strokeSmoothing);
            for (const [layerIndex, layer] of BRUSH_FEATHER_LAYERS.entries()) {
              let strokePath = Skia.Path.Make();
              try {
                addBrushDabs(strokePath, stroke.points, stroke.radius * layer.radius);
                strokePath = clipBrushToFeature(protectBrushPath(strokePath, protectedAreas), feature);
                strokePaint.setAlphaf((strokeSmoothing ? 1 : Math.min(.78, stroke.strength * .78)) * featherLayerOpacity(layer.opacity, layerIndex, BRUSH_FEATHER_LAYERS.length, retouch.feather ?? 1));
                canvas.save();
                canvas.clipPath(strokePath, ClipOp.Intersect, true);
                if (strokeSmoothing) canvas.drawRect(Skia.XYWHRect(0, 0, regionWidth, regionHeight), strokePaint);
                else canvas.drawImage(image, 0, 0, strokePaint);
                canvas.restore();
              } finally {strokePath.dispose();}
            }
          } finally {feature?.dispose(); protectedAreas.forEach(path => path.dispose()); strokePaint.dispose(); strokeColorFilter.dispose(); strokeSmoothing?.dispose();}
        }
        for (const spot of healSpots) {
          if (spot.x + spot.radius < 0 || spot.y + spot.radius < 0 || spot.x - spot.radius > regionWidth || spot.y - spot.radius > regionHeight) continue;
          const healPaint = Skia.Paint();
          const healColorFilter = Skia.ColorFilter.MakeMatrix(matrix);
          try {
            healPaint.setColorFilter(healColorFilter);
            for (const layer of healBlendLayers(retouch.feather ?? 1, spot.strength)) {
              const radius = spot.radius * layer.radius;
              healPaint.setAlphaf(layer.opacity);
              canvas.save();
              canvas.clipRRect(Skia.RRectXY(Skia.XYWHRect(spot.x - radius, spot.y - radius, radius * 2, radius * 2), radius, radius), ClipOp.Intersect, true);
              canvas.drawImage(image, spot.x - spot.sourceX, spot.y - spot.sourceY, healPaint);
              canvas.restore();
            }
          } finally { healPaint.dispose(); healColorFilter.dispose(); }
        }
        reshapeLayers.forEach(() => canvas.restore());
        reshapeLayers.forEach(layer => {layer.paint.dispose(); layer.filter.dispose();});
        reshapeLayers = [];
        surface.flush();
        const cropWidth = crop.endX - crop.startX;
        const cropHeight = crop.endY - crop.startY;
        const degrees = geometry.straighten ?? 0;
        const vertical = geometry.perspectiveVertical ?? 0;
        const horizontal = geometry.perspectiveHorizontal ?? 0;
        const hasPerspective = Math.abs(vertical) >= 1e-6 || Math.abs(horizontal) >= 1e-6;
        const snapshot = (() => {
          if (degrees === 0 && !hasPerspective) return surface.makeImageSnapshot(Skia.XYWHRect(crop.startX, crop.startY, cropWidth, cropHeight));
          const edited = surface.makeImageSnapshot();
          try {
            const target = Skia.Surface.MakeOffscreen(Math.max(1, Math.round(cropWidth)), Math.max(1, Math.round(cropHeight)));
            if (!target) throw new Error('無法建立校正後的照片');
            try {
              const targetCanvas = target.getCanvas();
              targetCanvas.translate(target.width() / 2, target.height() / 2);
              const scale = straightenCoverScale(cropWidth, cropHeight, degrees);
              targetCanvas.scale(scale * target.width() / cropWidth, scale * target.height() / cropHeight);
              targetCanvas.rotate(geometry.mirrored ? -degrees : degrees, 0, 0);
              if (hasPerspective) {
                const rotated = geometry.rotation === 90 || geometry.rotation === 270;
                const sourceWidth = rotated ? cropHeight : cropWidth;
                const sourceHeight = rotated ? cropWidth : cropHeight;
                // Evaluate perspective in the original photo axes, before rotation and mirroring.
                if (geometry.mirrored) targetCanvas.scale(-1, 1);
                targetCanvas.rotate(geometry.rotation, 0, 0);
                targetCanvas.translate(-sourceWidth / 2, -sourceHeight / 2);
                targetCanvas.concat(perspectiveMatrix(sourceWidth, sourceHeight, vertical, horizontal));
                targetCanvas.translate(sourceWidth / 2, sourceHeight / 2);
                targetCanvas.rotate(-geometry.rotation, 0, 0);
                if (geometry.mirrored) targetCanvas.scale(-1, 1);
              }
              targetCanvas.translate(-(crop.startX + cropWidth / 2), -(crop.startY + cropHeight / 2));
              targetCanvas.drawImageOptions(edited, 0, 0, FilterMode.Linear, MipmapMode.None);
              target.flush();
              return target.makeImageSnapshot();
            } finally {
              target.dispose();
            }
          } finally {
            edited.dispose();
          }
        })();
        let stretched = snapshot;
        let resized = snapshot;
        let finished = snapshot;
        let encoded: {buffer: ArrayBuffer; width: number; height: number; imageFormat: 'png'};
        try {
          stretched = renderVerticalStretch(snapshot, geometry.verticalStretch);
          resized = resizeForExport(stretched, options.maxDimension);
          finished = renderFilm(resized, options.film);
          encoded = {
            buffer: new Uint8Array(finished.encodeToBytes(ImageFormat.PNG, 100)).buffer,
            width: resized.width(), height: resized.height(), imageFormat: 'png',
          };
        } finally {
          if (finished !== snapshot && finished !== resized) finished.dispose();
          if (resized !== snapshot && resized !== stretched) resized.dispose();
          if (stretched !== snapshot) stretched.dispose();
          snapshot.dispose();
        }
        await options.checkpoint?.(.75);
        const result = await Images.loadFromEncodedImageDataAsync(encoded);
        try { return await result.saveToTemporaryFileAsync('jpg', options.quality); }
        finally { result.dispose(); }
      } finally {
        reshapeLayers.forEach(layer => {layer.paint.dispose(); layer.filter.dispose();});
        paint.dispose(); colorFilter.dispose(); surface.dispose();
      }
    } finally {
      image?.dispose();
      data.dispose();
    }
  } finally {
    for (let index = owned.length - 1; index >= 0; index--) owned[index].dispose();
    source.dispose();
  }
}
