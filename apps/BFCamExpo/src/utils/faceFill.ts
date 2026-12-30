export type FaceFill = {enabled: boolean; level: 1 | 2 | 3};
export const defaultFill: FaceFill = {enabled: false, level: 2};
export function validFill(value: unknown): value is FaceFill {
  const v = value as FaceFill | undefined;
  return typeof v?.enabled === 'boolean' && [1, 2, 3].includes(v.level);
}

export function changeFill(previous: FaceFill, level: number): FaceFill {
  if (level === 0) return {...previous, enabled: false};
  if (level === 1 || level === 2 || level === 3) return {enabled: true, level};
  return previous;
}

export function torchStrength(level: FaceFill['level'], max: number) {
  // CameraX uses integer steps. Reserve one distinct step per visible choice.
  const steps = Math.max(1, Math.floor(max));
  if (steps <= 3) return Math.min(level, steps);
  return Math.round(steps * [0, .2, .45, .75][level]);
}
