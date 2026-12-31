import {hasOpenEdge} from '../utils/posePlacement';
import {poseCatalog, type SilhouetteCatalogItem} from './catalog';
import {getReferencePose} from './referencePoses';

export const rangeZoom = {wide: .5, full: 1, half: 2} as const;
export type PoseRange = keyof typeof rangeZoom;

// Full-length poses with a strong sense of movement, distance or surroundings.
const environmental = new Set([
  'ref-trio-stairs-staggered', 'ref-trio-linked-walk', 'ref-trio-step-seats', 'ref-trio-fan',
  'ref-trio-jump', 'ref-trio-point', 'ref-trio-back-link', 'ref-trio-victory', 'ref-trio-wall',
  'ref-studio-us-0', 'ref-studio-us-4', 'ref-studio-us-7', 'ref-studio-us-8',
  'ref-studio-ut-0', 'ref-studio-ut-3', 'ref-studio-ut-4', 'ref-studio-ut-6', 'ref-studio-ut-9',
  'ref-studio-ut-10', 'ref-studio-ut-11', 'ref-quartet-row', 'ref-quartet-stairs', 'ref-quartet-walk',
  'ref-quartet-cheer', 'ref-quartet-back-link', 'ref-quartet-jump', 'ref-quartet-wall',
  'ref-quartet-peace', 'ref-quartet-ledge', 'ref-quartet-victory', 'ref-studio-rs-0',
  'ref-studio-rs-4', 'ref-studio-rs-6', 'ref-studio-rs-7', 'ref-studio-rs-8', 'ref-studio-rt-0',
  'ref-studio-rt-4', 'ref-studio-rt-6', 'ref-studio-rt-8', 'ref-studio-rt-9', 'ref-studio-rt-10',
  'street-coat', 'ref-final-11', 'ref-final-14', 'ref-final-35', 'ref-male-a-08', 'ref-male-b-10',
  'ref-six-03', 'ref-male-floor-legs-extended', 'ref-retry-04', 'ref-female-b-09',
  'ref-female-skirt-turn', 'ref-photo-street-walk', 'ref-mixed-12', 'ref-female-b-04',
  'ref-female-c-04', 'ref-male-a-02', 'ref-male-a-10', 'ref-male-a-18', 'ref-male-b-08',
  'ref-women-away', 'ref-men-point', 'ref-men-skate', 'ref-men-jump', 'ref-couple-steps',
  'ref-couple-seated-backs', 'ref-couple-wall-view', 'ref-women-view', 'ref-women-legs',
  'ref-men-wall', 'ref-men-stretch', 'ref-men-horizon', 'ref-studio-mq-2', 'ref-studio-bag-4',
  'ref-studio-bag-6', 'ref-studio-mt-5', 'ref-studio-mt-11', 'ref-studio-ft-1', 'ref-studio-ft-2',
  'ref-studio-cs-0', 'ref-studio-cs-8', 'ref-studio-ct-1', 'ref-studio-ct-2', 'ref-studio-ws-0',
  'ref-studio-ws-8', 'ref-studio-bs-8', 'ref-studio-bt-0', 'ref-studio-bt-3', 'ref-studio-bt-9',
]);

const portraits = new Set([
  'ref-travel-wind', 'ref-travel-shade', 'ref-men-selfie', 'ref-quartet-selfie',
  'ref-acc-fold', 'ref-acc-tie', 'ref-acc-call',
]);

function classifyPerson({id}: SilhouetteCatalogItem): PoseRange {
  const group = getReferencePose(id)?.group;
  if (hasOpenEdge(id) || portraits.has(id) || group === '餐桌吃飯') return 'half';
  if (group === '背影' || environmental.has(id)) return 'wide';
  return 'full';
}

const people = new Map<string, PoseRange>(poseCatalog.filter(p => p.category === '人物')
  .map(p => [p.id, classifyPerson(p)]));

export function poseRange(id: string) {
  return people.get(id);
}

// Non-person subjects still use their composition-specific lens advice.
const subjects = new Map<string, SilhouetteCatalogItem>(poseCatalog.filter(p => p.category !== '人物').map(p => [p.id, p]));
function subjectZoom(id: string, templateId?: string) {
  const item = subjects.get(id);
  if (!item) return 1;
  const product = item.category === '商品';
  const scenic = item.category === '風景' || item.category === '建築';
  const group = getReferencePose(id)?.group;
  const compact = group === '坐姿' && item.width < .8;
  const close = product || id === 'ref-pet-dog-pet-hands' || hasOpenEdge(id);
  const standing = group === '站姿' && !close;
  const base = product || id === 'ref-pet-dog-pet-hands' ? 2 : 1;
  switch (templateId) {
    case 'wide-scene-person': case 'minimal-space': case 'layered-landscape': case 'horizon':
      return scenic || standing ? .5 : 1;
    case 'low-angle': case 'leading-lines': case 'reflection': return scenic || standing ? .5 : base;
    case 'negative-space':
    case 'gaze-space': case 'frame': case 'foreground': case 'symmetry': case 's-curve': case 'diagonal':
      return scenic ? .5 : base;
    case 'fill-frame': return scenic ? base : close ? 3 : 2;
    case 'high-angle': case 'triangle': case 'golden-spiral': return scenic ? base : 2;
    case 'centered': case 'rule-of-thirds': case 'golden-ratio': return close || compact ? 2 : base;
    case 'overhead-flatlay': case 'food-triangle': return product ? 1 : base;
    case 'high-low-subjects': return item.category === '寵物' ? 1 : base;
    default: return base;
  }
}

export function poseZoom(id: string, presets?: readonly number[], templateId?: string) {
  const range = poseRange(id);
  return availableZoom(range ? rangeZoom[range] : subjectZoom(id, templateId), presets);
}

export function availableZoom(target: number, presets?: readonly number[]) {
  if (!presets) return target;
  if (!presets.length) return 1;
  // Prefer a wider frame over cropping out the subject when a preset is missing.
  const sorted = [...presets].sort((a, b) => b - a);
  if (target < 1) return sorted[sorted.length - 1];
  return sorted.find(value => value <= target) ?? sorted[sorted.length - 1];
}

export function visibleZoomOptions(available: number[], factor: number, ultraWide: boolean, remote: boolean) {
  const display = (value: number) => Number((value * factor).toFixed(1));
  const presets = available.filter((value, index) => value * factor >= .99 || (index === 0 && !ultraWide));
  const candidates = remote || !presets.length ? available : presets;
  const options = candidates.filter((value, index) =>
    !(ultraWide && display(value) === .5) && candidates.findIndex(v => display(v) === display(value)) === index);
  return {options, displayed: [...(ultraWide ? [.5] : []), ...options.map(display)]};
}

// Resolve the same preset shown on the tab, including native camera units.
export function rangeZoomAction(range: PoseRange | 'auto', available: number[], factor: number, separateWide: boolean, wideActive: boolean) {
  if (range === 'auto') return null;
  const {options, displayed} = visibleZoomOptions(available, factor, separateWide, false);
  const target = availableZoom(rangeZoom[range], displayed);
  if (separateWide && target === .5) return wideActive ? {kind: 'resetWide' as const} : {kind: 'openWide' as const};
  const value = options[displayed.indexOf(target) - Number(separateWide)];
  return value === undefined ? null : {kind: 'zoom' as const, value};
}
