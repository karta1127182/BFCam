import {smartPosePlacement as iosPlacement} from '../apps/BFCamExpo/src/utils/posePlacement';
import {compositionTemplates} from '../src/templates';
import {poseCatalog} from '../src/silhouettes/catalog';
import {smartPoseTemplates} from '../src/silhouettes/smartPoseTemplates';
import {orientComposition} from '../src/utils/compositionMirror';
import {compositionPlacementForPose, smartPosePlacement} from '../src/utils/posePlacement';

describe('pose composition placement', () => {
  it('keeps a standing pose on the template third and aligns its feet low', () => {
    const placement = compositionPlacementForPose(
      {id: 'female-dress', width: .42, height: .7},
      {x: 2 / 3, y: .5},
    );
    expect(placement.x).toBeCloseTo(2 / 3);
    expect(placement.y).toBeCloseTo(.57);
  });

  it('centers wide couple poses and lowers seated poses', () => {
    const couple = compositionPlacementForPose(
      {id: 'couple-facing', width: .62, height: .68},
      {x: 2 / 3, y: .5},
    );
    expect(couple.x).toBe(.5);
    expect(couple.y).toBeCloseTo(.58);

    const seated = compositionPlacementForPose(
      {id: 'female-seated', width: .62, height: .58},
      {x: 1 / 3, y: .5},
    );
    expect(seated.x).toBe(.5);
    expect(seated.y).toBeCloseTo(.59);
  });

  it('raises portrait crops and clamps oversized poses inside safe margins', () => {
    const portrait = compositionPlacementForPose(
      poseCatalog.find(item => item.id === 'headshot')!,
      {x: .2, y: .6},
    );
    expect(portrait.x).toBeCloseTo(.2);
    expect(portrait.y).toBeCloseTo(.5);

    const placement = compositionPlacementForPose(
      {id: 'group-three', width: .96, height: .7},
      {x: .1, y: .5},
    );
    expect(placement.x).toBe(.5);
    expect(placement.y).toBeCloseTo(.57);
  });
});

describe('CMP-014 fixed smart outline', () => {
  it('keeps both axes for seated, wide and normally centered poses on either third', () => {
    for (const mirror of [true, false]) {
      const target = orientComposition(compositionTemplates[0], mirror).silhouette;
      for (const id of ['full-body', 'sitting', 'couple-facing']) {
        const pose = poseCatalog.find(item => item.id === id)!;
        const fixed = smartPosePlacement(pose, target);
        expect(fixed.x).toBeCloseTo(id === 'couple-facing' ? .5 : mirror ? 1 / 3 : 2 / 3);
        expect(fixed.y).toBe(target.y);
        expect(iosPlacement(pose, target)).toEqual(fixed);
      }
    }
  });

  it('preserves natural scale across templates and places close crops on the face axis', () => {
    for (const item of smartPoseTemplates) {
      const pose = poseCatalog.find(entry => entry.id === item.id)!;
      for (const {silhouette, subjectScale} of compositionTemplates) {
        const {x, y, width, height} = smartPosePlacement(pose, silhouette, subjectScale);
        if (item.framing?.some(kind => kind === 'close' || kind === 'half')) {
          expect(x).toBe(silhouette.x);
          expect(iosPlacement(pose, silhouette, subjectScale)).toEqual({x, y, width, height});
          continue;
        }
        const moved = x !== silhouette.x || y !== silhouette.y;
        if (moved || width <= 0 || height <= 0 ||
          Math.abs(width - pose.width * (subjectScale ?? 1)) > 1e-6 ||
          Math.abs(width / height - pose.width / pose.height) > 1e-6) {
          throw new Error(item.id + ' outside ' + silhouette.id);
        }
      }
    }
  });
});
