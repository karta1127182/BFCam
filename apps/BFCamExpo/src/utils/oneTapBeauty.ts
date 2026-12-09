export type BeautyLevel = 'soft' | 'natural' | 'bright';
export function oneTapBeautyValues(level: BeautyLevel, features: {eyes: boolean; mouth: boolean; detailedSkin: boolean}) {
  const strength = level === 'soft' ? .6 : level === 'bright' ? 1.2 : 1;
  return {
    smoothing: features.detailedSkin ? .32 * strength : 0,
    whitening: features.detailedSkin ? .22 * strength : 0,
    rosy: 0,
    brightEyes: features.eyes ? .16 * strength : 0,
    teethWhitening: features.mouth ? .12 * strength : 0,
    darkCircle: features.eyes ? .2 * strength : 0,
  };
}
