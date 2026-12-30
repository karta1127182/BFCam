import type {CompositionRecommendation} from '../../utils/compositionRecommender';

export type RemoteRecommendations = {
  step: 'scene' | 'composition' | 'pose';
  analyzing: boolean;
  choices: CompositionRecommendation[];
  personCount: number | null;
  hint: string;
  revision: string;
};

export function recommendationRevision(choices: CompositionRecommendation[]): string {
  const text = JSON.stringify(choices);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index++) {
    // eslint-disable-next-line no-bitwise -- FNV-1a mixes each UTF-16 code unit with XOR, matching Android.
    hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  }
  // eslint-disable-next-line no-bitwise -- The remote protocol requires unsigned 32-bit hex.
  return (hash >>> 0).toString(16);
}
