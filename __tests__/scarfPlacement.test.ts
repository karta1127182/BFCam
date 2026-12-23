import {compositionTemplates as templates} from '../src/templates';
import {compositionTemplates as iosTemplates} from '../apps/BFCamExpo/src/templates';
import {orientComposition} from '../src/utils/compositionMirror';
import {orientComposition as iosOrient} from '../apps/BFCamExpo/src/utils/compositionMirror';
import * as android from '../src/utils/posePlacement';
import * as ios from '../apps/BFCamExpo/src/utils/posePlacement';
import {poseCatalog} from '../src/silhouettes/catalog';

const portraits = poseCatalog.filter(p => p.id.startsWith('ref-acc-scarf-half-'));

test.each([[390, 844], [360, 640], [393, 524], [844, 390]])(
  'scarf portraits meet the bottom edge and keep the face near the upper third on %i x %i',
  (width, height) => {
    expect(portraits).toHaveLength(8);
    for (const pose of portraits) {
      for (const mirrored of [false, true]) {
        const definition = {...pose, variant: pose.id, x: .5, y: .5, mirrored};
        const frame = android.outlineFrame(definition, width, height);
        expect(ios.outlineFrame(definition, width, height)).toEqual(frame);
        expect(frame.centerY + frame.height / 2).toBeGreaterThan(height);
        expect(frame.centerY - frame.height / 2).toBeGreaterThan(0);
        const outline = {...frame, viewport: {width, height}, scale: 1, rotation: 0, mirrored};
        const face = android.portraitFaceTarget(pose.id, outline)!;
        expect(ios.portraitFaceTarget(pose.id, outline)).toEqual(face);
        expect(face.x).toBeCloseTo(.5);
        expect(face.y).toBeGreaterThan(.31);
        expect(face.y).toBeLessThan(.4);
      }
    }
  },
);

test('every composition and mirror setting uses matching scarf placement on both platforms', () => {
  expect(iosTemplates.map(t => t.id).sort()).toEqual(templates.map(t => t.id).sort());
  const scarves = poseCatalog.filter(p => p.id.startsWith('ref-acc-scarf-'));
  expect(scarves).toHaveLength(20);
  for (const template of templates) {
    for (const flip of [false, true]) {
      const a = orientComposition(template, flip);
      const b = iosOrient(iosTemplates.find(t => t.id === template.id)!, flip);
      expect(a.silhouette).toEqual(b.silhouette);
      for (const p of scarves) {
        const placement = android.smartPosePlacement(p, a.silhouette, a.subjectScale);
        expect(placement).toEqual(ios.smartPosePlacement(p, b.silhouette, b.subjectScale));
        expect(placement.x).toBeCloseTo(a.silhouette.x);
        if (!p.id.includes('-half-')) continue;
        for (const mirrored of [false, true]) {
          const def = {...placement, variant: p.id, mirrored};
          const frame = android.outlineFrame(def, 390, 844);
          expect(ios.outlineFrame(def, 390, 844)).toEqual(frame);
          const outline = {...frame, viewport: {width: 390, height: 844}, scale: 1, mirrored, rotation: a.silhouette.rotation ?? 0};
          const face = android.portraitFaceTarget(p.id, outline)!;
          expect(ios.portraitFaceTarget(p.id, outline)).toEqual(face);
          expect(face.x).toBeGreaterThan(0);
          expect(face.x).toBeLessThan(1);
        }
      }
    }
  }
});
