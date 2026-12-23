import {poseCatalog} from '../src/silhouettes/catalog';
import {figureBounds} from '../src/silhouettes/figureBounds';
import {getCompositionTemplate} from '../src/templates';
import {orientComposition} from '../src/utils/compositionMirror';
import {compositionForPose, compositionThumbnail, outlineFrame, smallPersonFrame} from '../src/utils/posePlacement';
import {spaceTarget} from '../src/utils/spaceFraming';
import {scoreFaceComposition} from '../src/utils/compositionScore';
import {createLiveComposition, updateLiveComposition} from '../src/utils/liveComposition';
import {spaceTarget as iosTarget} from '../apps/BFCamExpo/src/utils/spaceFraming';
import {scoreFaceComposition as iosScore} from '../apps/BFCamExpo/src/utils/compositionScore';

function fixture(id: string, variant: string, flip = false, mirrored = false, width = 390, height = 844) {
  const pose = poseCatalog.find(p => p.id === variant)!;
  const original = orientComposition(getCompositionTemplate(id), flip);
  const scene = compositionForPose(original, pose);
  const frame = outlineFrame({...scene.silhouette, ...smallPersonFrame(scene), variant, mirrored}, width, height);
  const outline = {...frame, viewport: {width, height}, mirrored, rotation: 0, scale: 1};
  const target = spaceTarget(scene, pose, outline);
  expect(iosTarget(scene, pose, outline)).toEqual(target);
  const card = compositionThumbnail(original, pose, mirrored, width, height);
  expect(card.style.top + card.style.height / 2).toBeCloseTo(frame.centerY);
  expect(card.style.left + card.style.width / 2).toBeCloseTo(frame.centerX);
  return {scene, frame, original, target: target!};
}

const face = (x: number, y: number, area: number) => {
  const side = Math.sqrt(area);
  return {x: x - side / 2, y: y - side / 2, width: side, height: side};
};

describe.each(['wide-scene-person', 'minimal-space'])('%s framing', id => {
  test.each([false, true])('eyes follow the original box and torso stays grounded, flip=%s', flip => {
    for (const [width, height] of [[390, 844], [844, 390], [86, 110], [76, 94]]) {
      for (const mirrored of [true, false]) {
        const {original, scene, frame, target} = fixture(id, 'half-body', flip, mirrored, width, height);
        const box = smallPersonFrame(original)!;
        const unit = frame.height / 343;
        const top = frame.centerY - frame.height / 2;
        expect((top + 52 * unit) / height).toBeCloseTo(box.y);
        expect((top + 276 * unit) / height).toBeCloseTo(1.01);
        expect(target.x).toBeCloseTo(box.x);
        expect(target.kind).toBe('half');
        expect(smallPersonFrame(scene)).toBeUndefined();
        const faces = [face(target.x, target.y, target.expectedArea)];
        const score = scoreFaceComposition(faces, scene, '', target);
        expect(score?.total).toBe(100);
        expect(iosScore(faces, scene, target)).toEqual(score);
      }
    }
  });

  test.each([false, true])('headshots follow the half portrait anchors, flip=%s', flip => {
    for (const [width, height] of [[390, 844], [844, 390], [86, 110]]) {
      for (const mirrored of [false, true]) {
        const {original, scene, frame, target} = fixture(id, 'headshot', flip, mirrored, width, height);
        const box = smallPersonFrame(original)!;
        const top = frame.centerY - frame.height / 2;
        expect((top + frame.height * 146 / 349) / height).toBeCloseTo(box.y);
        expect((top + frame.height * 337 / 349) / height).toBeCloseTo(1.01);
        expect(smallPersonFrame(scene)).toBeUndefined();
        expect(target.kind).toBe('headshot');
        expect(target.expectedArea).toBeGreaterThan(
          fixture(id, 'half-body', flip, mirrored, width, height).target.expectedArea);
        // Project the measured face box into the same viewport as the artwork.
        const faceWidth = frame.width * 140 / 300 / width;
        const faceHeight = frame.height * 176 / 349 / height;
        const faces = [{x: target.x - faceWidth / 2, y: target.y - faceHeight / 2,
          width: faceWidth, height: faceHeight}];
        const score = scoreFaceComposition(faces, scene, '', target);
        expect(score?.total).toBe(100);
        expect(iosScore(faces, scene, target)).toEqual(score);
      }
    }
  });

  test('distant figures score at the visible guide, including when mirrored', () => {
    for (const flip of [true, false]) {
      const {scene, target} = fixture(id, 'full-body', flip);
      const f = face(target.x, target.y, target.expectedArea);
      const score = scoreFaceComposition([f], scene, '', target);
      expect(score?.total).toBe(100);
      expect(iosScore([f], scene, target)).toEqual(score);
      expect(scoreFaceComposition([{...f, x: .5}], scene, '', target)!.total).toBeLessThan(80);
    }
  });

  test.each(['ref-trio-shoulder-link', 'ref-couple-half-lapel'])('uses the whole group for %s', variant => {
    const {scene, target} = fixture(id, variant);
    expect(target.kind).toBe('group');
    const faces = Array.from({length: target.people!}, (_, i) =>
      face(target.x + (i - (target.people! - 1) / 2) * .035, target.y, target.expectedArea));
    const score = scoreFaceComposition(faces, scene, '', target);
    expect(score?.total).toBe(100);
    expect(iosScore([...faces].reverse(), scene, target)).toEqual(score);
    expect(scoreFaceComposition(faces.slice(1), scene, '', target)).toBeNull();
    expect(scoreFaceComposition(faces.map(f => ({...f, x: f.x + .12})), scene, '', target)!.total).toBeLessThan(80);
  });
});

test('upper reflection box ends at the visible lower edge of each close portrait', () => {
  for (const variant of ['headshot', 'half-body', 'ref-studio-ear-0', 'ref-acc-scarf-half-female-1', 'ref-couple-half-lapel']) {
    const {frame, scene} = fixture('reflection', variant);
    const [, h, bottom] = figureBounds[variant]!;
    expect((frame.centerY + (bottom / h - .5) * frame.height) / 844).toBeCloseTo(.46);
    expect(scene.guides.filter(g => g.type === 'rect')).toHaveLength(2);
    expect(frame.centerY - frame.height / 2).toBeGreaterThanOrEqual(.06 * 844 - 1e-6);
  }
});

test('a small face is accepted only in distant tracking and edge warnings cannot pass the shutter threshold', () => {
  const tiny = face(.67, .62, .0001);
  for (const distant of [false, true]) {
    const state = createLiveComposition();
    for (let i = 0; i < 5; i++) updateLiveComposition(state, [tiny], 1000 + i * 200, undefined, false, distant ? .0001 : undefined);
    expect(state.confidence >= .6).toBe(distant);
  }
  const {scene, target} = fixture('minimal-space', 'half-body');
  const edge = {...target, x: .2, expectedArea: .36 ** 2};
  const f = face(edge.x, edge.y, edge.expectedArea);
  expect(scoreFaceComposition([f], scene, '', edge)!.total).toBeLessThan(80);
  expect(iosScore([f], scene, edge)!.total).toBeLessThan(80);
});
