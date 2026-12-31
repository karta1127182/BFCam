import {getReferencePose} from '../silhouettes/referencePoses';
import {poseRange, type PoseRange} from '../silhouettes/poseZoom';
import {matchesSilhouetteCategory, selectablePoseCatalog, type SilhouetteCatalogItem} from '../silhouettes/catalog';

const suggestions: Record<string, readonly string[]> = {
  'rule-of-thirds': ['ref-male-a-01', 'ref-female-c-01', 'ref-final-11'],
  centered: ['ref-male-a-01', 'ref-female-c-01', 'ref-final-25'],
  'negative-space': ['male-wall-shoulder', 'female-wall-shoulder', 'ref-mixed-11'],
  diagonal: ['ref-photo-stairs-rail', 'ref-photo-stairs-side', 'ref-female-c-04'],
  frame: ['male-wall-shoulder', 'female-wall-shoulder', 'ref-female-c-02'],
  'low-angle': ['ref-photo-stairs-rail', 'ref-photo-stairs-side', 'ref-male-a-03'],
  'high-angle': ['ref-male-a-05', 'ref-female-c-03', 'ref-final-16'],
  triangle: ['ref-male-a-05', 'ref-female-c-03', 'ref-male-a-07'],
  's-curve': ['ref-final-18', 'ref-final-10', 'ref-final-45'],
  'leading-lines': ['ref-photo-stairs-rail', 'ref-photo-stairs-side', 'ref-female-c-08'],
  symmetry: ['ref-final-01', 'ref-final-25', 'ref-final-34'],
  foreground: ['ref-male-a-03', 'ref-female-c-02', 'ref-final-43'],
  'wide-scene-person': ['ref-male-a-02', 'ref-female-c-04', 'ref-final-41'],
  'gaze-space': ['male-wall-shoulder', 'female-wall-shoulder', 'ref-final-45'],
  reflection: ['ref-final-18', 'ref-final-25', 'ref-final-42'],
  'fill-frame': ['ref-final-04', 'ref-final-25', 'ref-final-28'],
  'golden-ratio': ['ref-final-17', 'ref-final-11', 'ref-final-45'],
  'high-low-subjects': ['ref-pet-dog-sit-together', 'ref-pet-dog-treat', 'ref-pet-cat-face-to-face'],
  'golden-spiral': ['ref-final-17', 'ref-final-11', 'ref-final-45'],
  'minimal-space': ['male-wall-shoulder', 'female-wall-shoulder', 'ref-mixed-11'],
  'layered-landscape': ['ref-male-a-02', 'ref-female-c-04', 'ref-final-41'],
  'horizon': ['ref-male-a-02', 'ref-female-c-04', 'ref-final-41'],
  'overhead-flatlay': ['ref-male-a-01', 'ref-female-c-01', 'ref-final-25'],
  'food-triangle': ['ref-male-a-05', 'ref-female-c-03', 'ref-male-a-07'],
};

const coupleSuggestions = ['ref-final-06', 'ref-final-21', 'ref-final-09'];

export type ShotRange = 'auto' | PoseRange;

export function matchesRange(item: SilhouetteCatalogItem, range: ShotRange) {
  return range === 'auto' || poseRange(item.id) === range;
}

const rangeChoices = new Map<string, SilhouetteCatalogItem[]>();
export function suggestedCompositionPoses(templateId: string, personCount = 1, range: ShotRange = 'auto'): SilhouetteCatalogItem[] {
  const poses = suggestions[templateId];
  if (!poses || personCount < 1 || personCount > 4) return [];
  if (personCount >= 3) {
    const group = personCount === 3 ? '三人' : '四人';
    return selectablePoseCatalog.filter(item =>
      getReferencePose(item.id)?.group === group && matchesRange(item, range)).slice(0, 3);
  }
  const ids = personCount === 2 ? coupleSuggestions : poses;
  const preferred = ids.flatMap(id => {
    const pose = selectablePoseCatalog.find(item => item.id === id);
    return pose ? [pose] : [];
  });
  if (range === 'auto') return preferred;
  const key = personCount + range;
  let choices = rangeChoices.get(key);
  if (!choices) {
    choices = selectablePoseCatalog.filter(item => matchesRange(item, range) &&
      matchesSilhouetteCategory(item, '多人') === (personCount === 2) &&
      (personCount !== 2 || getReferencePose(item.id)?.subject === 'couple' || item.id.startsWith('couple-')));
    rangeChoices.set(key, choices);
  }
  const eligible = choices;
  const ranked = preferred.filter(item => eligible.includes(item));
  // Offer a mix of distances and stances instead of the first three catalog entries.
  const defaults = personCount === 2 ? {
    wide: ['ref-couple-steps', 'ref-studio-ct-1', 'ref-couple-wall-view'],
    full: coupleSuggestions,
    half: ['ref-couple-guide-01', 'ref-couple-guide-03', 'ref-couple-guide-06'],
  } : {
    wide: ['ref-back-walk', 'ref-studio-ft-2', 'ref-male-a-02'],
    full: ['ref-male-a-01', 'ref-female-c-01', 'ref-final-25'],
    half: ['half-body', 'headshot', 'ref-final-45'],
  };
  for (const id of defaults[range]) {
    const item = eligible.find(p => p.id === id);
    if (item && ranked.length < 3 && !ranked.includes(item)) ranked.push(item);
  }
  for (const item of eligible) {
    if (ranked.length === 3) break;
    if (!ranked.includes(item)) ranked.push(item);
  }
  return ranked;
}
