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
  for (let index = 0; index < text.length; index++) hash = Math.imul(hash ^ text.charCodeAt(index), 16777619);
  return (hash >>> 0).toString(16);
}
