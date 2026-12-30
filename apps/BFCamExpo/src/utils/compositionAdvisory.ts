import {extractDominantLines, type GrayImage} from './geometryComposition';
import type {PoseLandmark} from './poseDetection';

type Face = {x: number; y: number; width: number; height: number};
type Point = {x: number; y: number};

export const darkFaceAdvisory = '臉有點暗，可以面向光源。';

export function compositionAdvisory({
  face, projectedFace, landmarks, projectPose, fullBody, image, backgroundLocked,
}: {
  face: Face;
  projectedFace: Face;
  landmarks: readonly PoseLandmark[];
  projectPose: (point: Point) => Point;
  fullBody: boolean;
  image: GrayImage | null;
  backgroundLocked?: boolean;
}): string {
  if (fullBody && landmarks.some(point => point.confidence >= .75 &&
      ((point.name.endsWith('Ankle') && projectPose(point).y >= .975) ||
       (point.name.endsWith('Knee') && projectPose(point).y >= .96 && projectPose(point).y <= 1.03)))) {
    return '退後一步，把腳留進畫面。';
  }

  if (projectedFace.x >= -.04 && projectedFace.x < .025 ||
      projectedFace.x + projectedFace.width > .975 && projectedFace.x + projectedFace.width <= 1.04 ||
      projectedFace.y >= -.04 && projectedFace.y < .025) {
    return '往畫面內移一點，給頭部留些空間。';
  }

  if (!image) return '';
  const xStart = Math.max(0, Math.floor((face.x + face.width * .25) * image.width));
  const xEnd = Math.min(image.width, Math.ceil((face.x + face.width * .75) * image.width));
  const yStart = Math.max(0, Math.floor((face.y + face.height * .25) * image.height));
  const yEnd = Math.min(image.height, Math.ceil((face.y + face.height * .75) * image.height));
  const area = (xEnd - xStart) * (yEnd - yStart);
  if (xEnd > xStart && yEnd > yStart && area >= 16) {
    let brightness = 0;
    for (let y = yStart; y < yEnd; y++) {
      for (let x = xStart; x < xEnd; x++) brightness += image.pixels[y * image.width + x];
    }
    const faceBrightness = brightness / area;
    const sceneBrightness = image.pixels.reduce((sum, value) => sum + value, 0) / image.pixels.length;
    if (faceBrightness < 50 && sceneBrightness - faceBrightness >= 35) {
      return darkFaceAdvisory;
    }
  }

  if (backgroundLocked) return '';
  const headCenterX = face.x + face.width / 2;
  if (extractDominantLines(image).some(({a, b}) => {
    const top = a.y < b.y ? a : b;
    const bottom = a.y < b.y ? b : a;
    const rise = bottom.y - top.y;
    if (rise < .25 || top.y > face.y - .08 || bottom.y < face.y + face.height * .15 ||
        Math.abs(bottom.x - top.x) > rise * .28) return false;
    const xAtHead = top.x + (bottom.x - top.x) * (face.y - top.y) / rise;
    return Math.abs(xAtHead - headCenterX) < face.width * .22;
  })) return '可以稍微換個角度，避開頭後的線條。';

  return '';
}
