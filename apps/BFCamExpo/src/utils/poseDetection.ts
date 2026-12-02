import BFCamPoseDetector, {isGroupPoseAvailable} from '../../modules/bfcam-pose-detector';
import type {
  NativePoseResult,
  PoseLandmarkName,
} from '../../modules/bfcam-pose-detector';

export type {PoseLandmarkName};
export {isGroupPoseAvailable};
export type ImageLabel = {text: string; confidence: number; index?: number};
export type SceneObject = {x: number; y: number; width: number; height: number; labels: ImageLabel[]};
export type PoseLandmark = {name: PoseLandmarkName; x: number; y: number; z: number; confidence: number};
export type NormalizedPose = {landmarks: PoseLandmark[]; complete: boolean; score: number; hint: string};

const required: PoseLandmarkName[] = ['nose', 'leftShoulder', 'rightShoulder', 'leftHip', 'rightHip', 'leftKnee', 'rightKnee', 'leftAnkle', 'rightAnkle'];
const supported = new Set<PoseLandmarkName>([...required, 'leftElbow', 'rightElbow', 'leftWrist', 'rightWrist']);
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const frameMargin = ({x, y}: PoseLandmark) => Math.min(x, y, 1 - x, 1 - y);

export function normalizePose(result: NativePoseResult): NormalizedPose | null {
  if (!result || !Number.isFinite(result.width) || !Number.isFinite(result.height) ||
      result.width <= 0 || result.height <= 0 || !Array.isArray(result.landmarks)) return null;

  const inFrame = new Map<PoseLandmarkName, PoseLandmark>();
  for (const point of result.landmarks) {
    if (!point || !supported.has(point.name) || !Number.isFinite(point.x) || !Number.isFinite(point.y) ||
        !Number.isFinite(point.confidence) || point.confidence < 0 || point.confidence > 1) continue;
    const normalized = {...point, x: point.x / result.width, y: point.y / result.height};
    if (frameMargin(normalized) < 0 || (inFrame.get(point.name)?.confidence ?? -1) >= point.confidence) continue;
    inFrame.set(point.name, normalized);
  }

  const landmarks = [...inFrame.values()];
  const confident = landmarks.filter(point => point.confidence >= .55);
  if (!confident.length) return null;
  const visible = new Set(confident.map(point => point.name));
  const complete = required.every(name => visible.has(name));
  const margin = Math.min(...confident.map(frameMargin));
  // Missing points contribute zero. A single point near the edge lowers only its own contribution.
  const quality = confident.reduce((sum, point) => sum + point.confidence * .8 + clamp(frameMargin(point) / .08) * .2, 0);
  const score = Math.round(100 * quality / supported.size);
  let hint = '姿勢完整，請依輪廓安排站位後拍攝。';
  if (!visible.has('nose')) hint = '請讓臉部清楚入鏡。';
  else if (!visible.has('leftAnkle') || !visible.has('rightAnkle')) hint = '腳部接近或超出畫面，請稍微拉遠。';
  else if (!complete) hint = '部分身體關節未完整入鏡，請調整站位。';
  else if (margin < .05) hint = '人物太靠近畫面邊緣，請多留安全空間。';
  return {landmarks, complete, score, hint};
}

export async function detectPose(uri: string) {
  return (await detectPoseFrame(uri)).pose;
}

export async function detectPoseFrame(uri: string) {
  const frame = await BFCamPoseDetector.detect(uri);
  return {pose: normalizePose(frame), width: frame?.width ?? 0, height: frame?.height ?? 0};
}

export async function detectGroupPoseFrame(uri: string) {
  if (!BFCamPoseDetector.detectPeople) return null;
  const {width, height, people} = await BFCamPoseDetector.detectPeople(uri);
  const poses = people.flatMap(landmarks => {
    const pose = normalizePose({width, height, landmarks});
    return pose ? [pose] : [];
  });
  return {width, height, poses};
}
