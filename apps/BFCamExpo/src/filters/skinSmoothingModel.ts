export type SkinSmoothingUniformData = {radius: number; amount: number; toneEvening: number};

export const skinSmoothingUniforms = (radius: number, amount: number, toneEvening = 0): SkinSmoothingUniformData => ({
  radius: Math.max(.5, Number.isFinite(radius) ? radius : .5),
  toneEvening: Math.max(0, Math.min(1, Number.isFinite(toneEvening) ? toneEvening : 0)),
  amount: Math.max(0, Math.min(1, Number.isFinite(amount) ? amount : 0)),
});
