import {useCallback, useEffect, useRef, useState} from 'react';
import type {SilhouetteCatalogItem} from '../silhouettes/catalog';
import {getReferencePose} from '../silhouettes/referencePoses';
import {coupleFaceTargets, hasOpenEdge, portraitFaceTarget} from '../utils/posePlacement';
import {spacePeople} from '../utils/spaceFraming';

type Face = {width: number; height: number};
type Box = Parameters<typeof portraitFaceTarget>[1];
export type Distance = 'closer' | 'back' | 'good';
export const distanceLabels = {closer: '靠近一點', back: '退後一點', good: '距離剛好'};

export function poseDistance(pose: SilhouetteCatalogItem, box: Box, faces: Face[]): Distance | undefined {
  if (!box || pose.category !== '人物' || faces.length !== spacePeople(pose) ||
    faces.some(f => ![f.width, f.height].every(n => n > 0 && n <= 1))) return;
  const area = faces.reduce((n, face) => n + face.width * face.height, 0) / faces.length;
  const pair = coupleFaceTargets(pose.id, box);
  const calibrated = pair ? (pair[0].expectedArea + pair[1].expectedArea) / 2
    : portraitFaceTarget(pose.id, box)?.expectedArea;
  const height = box.height * box.scale / box.viewport.height;
  const group = getReferencePose(pose.id)?.group;
  const seated = group === '坐姿' || group === '蹲姿' || group === '趴姿';
  // Estimate only the relative size in the current viewfinder, never metres.
  const coefficient = hasOpenEdge(pose.id) || group === '餐桌吃飯' ? .095 : seated ? .048 : .024;
  const target = calibrated ?? coefficient * height * height;
  if (!Number.isFinite(target) || target <= 0) return;
  const ratio = Math.sqrt(area / target);
  return ratio < .82 ? 'closer' : ratio > 1.2 ? 'back' : 'good';
}

export function usePoseDistance(active: boolean, pose: SilhouetteCatalogItem, zoom: number, read: React.RefObject<(() => Box) | null>) {
  const [dim, setDim] = useState(false);
  const [value, setValue] = useState<Distance>();
  const previous = useRef<Distance | undefined>(undefined);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    previous.current = undefined;
    setValue(undefined);
    setDim(false);
    return () => clearTimeout(timer.current);
  }, [active, pose, zoom]);
  const observe = useCallback((faces: Face[], light: number) => {
    if (!active) return;
    setDim(previousDim => light < (previousDim ? .36 : .28));
    const next = poseDistance(pose, read.current?.(), faces);
    if (!next || previous.current === next) setValue(next);
    previous.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {previous.current = undefined; setValue(undefined);}, 1200);
  }, [active, pose, read]);
  return {dim: active && dim, value: active ? value : undefined, observe};
}
