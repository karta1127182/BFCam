import {accessoryCrops} from './accessoryCrops';
import {poseCatalog} from './catalog';
import {getReferencePose} from './referencePoses';

// These crops differ from the usual framing of their collection.
const cropZoom = new Map<string, number>([
  ['ref-six-03', .5], ['ref-male-floor-legs-extended', .5], ['ref-retry-04', .5],
  ['headshot', 3], ['bust', 2], ['half-body', 2],
  ['ref-travel-wind', 2], ['ref-travel-shade', 2],
  ['ref-pet-dog-pet-hands', 2], ['ref-trio-fan', .5],
  ['ref-acc-pack', 1], ['ref-acc-briefcase', 1],
  ['ref-acc-glasses', 3], ['ref-acc-pendant', 3], ['ref-acc-display', 3],
  ['ref-acc-fold', 2], ['ref-acc-tie', 2], ['ref-acc-call', 2],
]);

function framingZoom({id, category, width, height}: typeof poseCatalog[number]) {
  const crop = cropZoom.get(id);
  if (crop) return crop;
  const pose = getReferencePose(id);
  if (pose?.mirrorSelfie || pose?.guide?.scenes.includes('selfie')) return 1;
  if (id.startsWith('ref-couple-half-') || category === '商品') return 2;
  // The calibrated face height distinguishes tight portraits from torso crops.
  const bounds = accessoryCrops[id];
  if (bounds && (pose?.group === '眼鏡' || pose?.group === '項鍊')) {
    const [, , top, cut, , , , faceHeight] = bounds;
    return faceHeight >= (cut - top) * .5 ? 3 : 2;
  }
  switch (pose?.group) {
    case '耳環': case '手錶': return 3;
    case '眼鏡': case '帽子': case '項鍊': case '圍巾': case '包包': return 2;
    case '四人': case '三人': return width >= .94 && height >= .7 ? .5 : 1;
    case '餐桌吃飯': return 2;
    case '背影': return 1;
    case '情侶': case '女女合照': case '男男合照':
      return width >= .8 && height <= .55 ? 2 : 1;
    default: return category === '人物' && width >= .7 && height <= .6 ? 2 : 1;
  }
}

const targets = new Map<string, number>(poseCatalog.map(item => [item.id, framingZoom(item)]));

export function poseZoom(id: string, presets?: readonly number[]) {
  const target = targets.get(id) ?? 1;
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
