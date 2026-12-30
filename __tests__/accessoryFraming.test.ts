import {figureBounds} from '../src/silhouettes/figureBounds';
import {selectablePoseCatalog} from '../src/silhouettes/catalog';
import {accessoryCrops} from '../src/silhouettes/accessoryCrops';
import {referencePoses} from '../src/silhouettes/referencePoses';
import * as android from '../src/utils/posePlacement';
import * as ios from '../apps/BFCamExpo/src/utils/posePlacement';
import {orientComposition} from '../src/utils/compositionMirror';
import {getCompositionTemplate} from '../src/templates';
import {scoreFaceComposition} from '../src/utils/compositionScore';
import {scoreFaceComposition as iosScore} from '../apps/BFCamExpo/src/utils/compositionScore';

test('every earring has calibrated artwork on both platforms', () => {
  const earrings = referencePoses.filter(p => p.group === '耳環');
  expect(earrings).toHaveLength(22);
  for (const pose of earrings) expect(accessoryCrops[pose.id]).toBeDefined();
  expect(Object.keys(accessoryCrops)).toHaveLength(114);
  for (const id of Object.keys(accessoryCrops)) expect(referencePoses.some(p => p.id === id)).toBe(true);
});

test.each([[390, 844], [360, 480], [844, 390]])('accessory cut stays below frame on %i x %i', (width, height) => {
  for (const [variant, crop] of Object.entries(accessoryCrops)) {
    const [w, h, top, cut] = crop!;
    for (const mirrored of [true, false]) {
      const def = {variant, mirrored, width: .88, height: .64, x: mirrored ? .22 : .78, y: .5};
      const box = android.outlineFrame(def, width, height);
      expect(ios.outlineFrame(def, width, height)).toEqual(box);
      const unit = box.width / w;
      const y = box.centerY - box.height / 2;
      expect(y + top * unit).toBeGreaterThan(.08 * height);
      expect(y + cut * unit).toBeCloseTo(height * 1.01);
      expect(box.height / h).toBeCloseTo(unit);
      const face = android.portraitFaceTarget(variant, {...box, viewport: {width, height}, rotation: 0, scale: 1, mirrored})!;
      expect(face.x).toBeGreaterThan(0);
      expect(face.x).toBeLessThan(1);
    }
  }
  for (const variant of ['ref-studio-neck-4', 'ref-studio-hat-3']) {
    const def = {variant, width: .88, height: .78, x: .5, y: .5};
    const box = android.outlineFrame(def, width, height);
    expect(box.centerY + box.height / 2).toBeGreaterThan(height);
    expect(ios.outlineFrame(def, width, height)).toEqual(box);
    expect(android.isPortraitCrop(variant)).toBe(false);
  }
});

test.each([false, true])('wide scene aligns the last visible row to the guide bottom, flipped=%s', flip => {
  const template = orientComposition(getCompositionTemplate('wide-scene-person')!, flip);
  const guide = template.guides.find(g => g.type === 'rect')!;
  if (guide.type !== 'rect') throw Error('missing guide');
  const placement = android.smallPersonFrame(template)!;
  expect(ios.smallPersonFrame(template)).toEqual(placement);
  expect(android.smallPersonFrame(getCompositionTemplate('centered')!)).toBeUndefined();
  for (const variant of ['full-body', 'ref-squat-relaxed', 'ref-acc-scarf-pockets']) {
    for (const [w, h] of [[390, 844], [360, 480], [844, 390]]) {
      const def = {...placement, variant, mirrored: !flip};
      const frame = android.outlineFrame(def, w, h);
      expect(ios.outlineFrame(def, w, h)).toEqual(frame);
      const [sw, sh, bottom] = figureBounds[variant]!;
      expect(frame.centerX / w).toBeCloseTo(guide.x + guide.width / 2);
      expect(frame.width / w).toBeLessThanOrEqual(guide.width + 1e-6);
      expect(frame.width / frame.height).toBeCloseTo(sw / sh);
      const top = frame.centerY - frame.height / 2;
      expect(top / h).toBeGreaterThanOrEqual(guide.y - 1e-6);
      expect((top + frame.height * bottom / sh) / h).toBeCloseTo(guide.y + guide.height);
    }
  }
  const face = {x: placement.x - .02, y: .602, width: .04, height: .035};
  const score = scoreFaceComposition([face], template);
  expect(score).toEqual(iosScore([face], template));
  expect(score!.total).toBeGreaterThan(95);
  expect(scoreFaceComposition([{...face, x: .5}], template)!.total).toBeLessThan(80);
});

test.each(['minimal-space', 'wide-scene-person'] as const)('%s only fits whole figures into the box', id => {
  const original = getCompositionTemplate(id)!;
  for (const pose of selectablePoseCatalog) {
    const template = android.compositionForPose(original, pose);
    expect(ios.compositionForPose(original, pose)).toEqual(template);
    const fit = android.smallPersonFrame(template);
    if (pose.category !== '人物' || android.hasOpenEdge(pose.id)) {
      expect(fit).toBeUndefined();
      expect(template.guides.some(g => g.type === 'rect')).toBe(false);
    } else {
      expect(fit?.fitGuide).toBe(true);
    }
  }
  expect(original.guides.some(g => g.type === 'rect')).toBe(true);
});

test('full figures keep scale, groups use their centre and close portraits follow the face axis', () => {
  const t = getCompositionTemplate('rule-of-thirds')!;
  for (const [id, x] of [['ref-squat-relaxed', 2 / 3], ['ref-trio-shoulder-link', .5], ['headshot', 2 / 3]] as const) {
    const p = selectablePoseCatalog.find(item => item.id === id)!;
    const target = android.compositionForPose(t, p).silhouette;
    const placement = android.smartPosePlacement(p, target);
    expect(placement.x).toBeCloseTo(x);
    expect(placement.width).toEqual(p.width);
    expect(placement.height).toEqual(p.height);
    expect(ios.smartPosePlacement(p, target)).toEqual(placement);
    expect(android.compositionPlacementForPose(p, target).x).toBeCloseTo(x);
  }
});

test.each([[86, 110], [76, 94]])('composition cards use camera placement at %i × %i', (w, h) => {
  for (const id of ['wide-scene-person', 'minimal-space', 'rule-of-thirds'] as const) {
    for (const flip of [true, false]) {
      const t = orientComposition(getCompositionTemplate(id)!, flip);
      for (const key of ['headshot', 'half-body', 'ref-studio-ear-0', 'ref-squat-relaxed', 'ref-trio-shoulder-link']) {
        const p = selectablePoseCatalog.find(item => item.id === key)!;
        const scene = android.compositionForPose(t, p);
        const def = {...android.smartPosePlacement(p, scene.silhouette, scene.subjectScale),
          eyeAnchor: scene.silhouette.eyeAnchor, ...android.smallPersonFrame(scene), variant: key, mirrored: flip};
        const frame = android.outlineFrame(def, w, h);
        const thumb = android.compositionThumbnail(t, p, flip, w, h);
        expect(ios.compositionThumbnail(t, p, flip, w, h)).toEqual(thumb);
        expect(thumb.guides).toEqual(scene.guides);
        expect(thumb.style.top + thumb.style.height / 2).toBeCloseTo(frame.centerY);
        expect(thumb.style.left + thumb.style.width / 2).toBeCloseTo(frame.centerX);
        expect(thumb.style.width).toBeCloseTo(frame.width);
        expect(thumb.style.height).toBeCloseTo(frame.height);
      }
    }
  }
});
