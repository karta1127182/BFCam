import {poseCatalog} from '../src/silhouettes/catalog';
import {poseCatalog as iosCatalog} from '../apps/BFCamExpo/src/silhouettes/catalog';
import {outlineFrame, compositionPlacementForPose, portraitFaceTarget, smartPosePlacement} from '../src/utils/posePlacement';
import * as ios from '../apps/BFCamExpo/src/utils/posePlacement';
import {scoreFaceComposition} from '../src/utils/compositionScore';
import {scoreFaceComposition as scoreIOS} from '../apps/BFCamExpo/src/utils/compositionScore';
import {getCompositionTemplate} from '../src/templates';

const template = getCompositionTemplate('centered');
const anchor = {x: .5, y: .5};

describe.each([
  ['headshot', .90, .88, .5],
  ['bust', .81, .78, .5],
  ['half-body', .70, .84, .535],

] as const)('%s portrait crop', (id, width, height, y) => {
  const pose = poseCatalog.find(p => p.id === id)!;
  const iosPose = iosCatalog.find(p => p.id === id)!;

  it('uses the same size for manual and smart selection even on distant templates', () => {
    for (const target of [anchor, {x: .2, y: .7}, {x: .8, y: .3}]) {
      const placement = smartPosePlacement(pose, target, .34);
      expect(placement).toMatchObject({width, height, y});
      expect(placement.x).toBeCloseTo(target.x);
      expect(ios.smartPosePlacement(iosPose, target, .34)).toEqual(placement);
      for (const manual of [compositionPlacementForPose, ios.compositionPlacementForPose]) {
        expect(manual(pose, target)).toEqual({x: placement.x, y});
      }
    }
  });

  it.each([[390, 640], [360, 480], [400, 400], [640, 360]])('aligns scoring at %i x %i', (w, h) => {
    const definition = {variant: id, x: .5, y, width, height};
    const frame = outlineFrame(definition, w, h);
    expect(ios.outlineFrame(definition, w, h)).toEqual(frame);
    const outline = {viewport: {width: w, height: h}, ...frame, rotation: 0, scale: 1};
    const target = portraitFaceTarget(id, outline)!;
    expect(ios.portraitFaceTarget(id, outline)).toEqual(target);
    expect(target.y).toBeGreaterThan(.2);
    expect(target.y).toBeLessThan(id === 'headshot' ? .55 : .5);
    const faceWidth = Math.sqrt(target.expectedArea * .8 * h / w);
    const faceHeight = target.expectedArea / faceWidth;
    const face = {x: target.x - faceWidth / 2, y: target.y - faceHeight / 2, width: faceWidth, height: faceHeight};
    for (const offset of [0, .1]) {
      const faces = [{...face, x: face.x + offset}];
      const score = scoreFaceComposition(faces, template, '', target);
      expect(scoreIOS(faces, template, target)).toEqual(score);
      expect(score?.total).toBe(offset ? 78 : 100);
    }
    for (const factor of [.5, 1.5]) {
      const scaled = [{x: target.x - faceWidth * factor / 2, y: target.y - faceHeight * factor / 2,
        width: faceWidth * factor, height: faceHeight * factor}];
      const score = scoreFaceComposition(scaled, template, '', target)!;
      expect(scoreIOS(scaled, template, target)).toEqual(score);
      expect(score.total).toBeLessThan(80);
      expect(score.hint).toBe(factor < 1 ? '再靠近人物一點。' : '稍微拉遠一點。');
    }
    const moved = {...outline, centerX: .6 * w, centerY: (y + .1) * h, scale: 1.2, mirrored: true, rotation: 90};
    const adjusted = portraitFaceTarget(id, moved)!;
    expect(adjusted.expectedArea).toBeCloseTo(target.expectedArea * 1.44, 6);
    expect(adjusted.x).toBeCloseTo(.6 - (target.y - frame.centerY / h) * h / w * 1.2);
    expect(adjusted.y).toBeCloseTo(y + .1 - (target.x - frame.centerX / w) * w / h * 1.2);
    expect(ios.portraitFaceTarget(id, moved)).toEqual(adjusted);
  });
});

it('uses progressively smaller face boxes for wider framing and ignores unrelated poses', () => {
  const area = (id: string) => {
    const pose = poseCatalog.find(p => p.id === id)!;
    return portraitFaceTarget(id, {viewport: {width: 360, height: 480}, width: pose.width * 360,
      height: pose.height * 480, centerX: 180, centerY: 240, rotation: 0, scale: 1})?.expectedArea;
  };
  expect(area('headshot')).toBeGreaterThan(area('bust')!);
  expect(area('bust')).toBeGreaterThan(area('half-body')!);
  expect(area('full-body')).toBeUndefined();
  expect(portraitFaceTarget('bust', null)).toBeUndefined();
});

it('scores each new squat at its own face position on both platforms', () => {
  const poses = poseCatalog.filter(p => /^ref-squat-(male|female)-/.test(p.id));
  expect(poses).toHaveLength(16);
  for (const pose of poses) {
    for (const [width, height] of [[390, 640], [360, 480], [400, 400], [640, 360]]) {
      const placement = smartPosePlacement(pose, anchor, .34);
      const outline = {viewport: {width, height}, width: width * placement.width,
        height: height * placement.height, centerX: placement.x * width, centerY: placement.y * height,
        rotation: 0, scale: 1};
      const target = portraitFaceTarget(pose.id, outline)!;
      expect(ios.portraitFaceTarget(pose.id, outline)).toEqual(target);
      const w = Math.sqrt(target.expectedArea * .8 * height / width);
      const h = target.expectedArea / w;
      for (const offset of [0, .1]) {
        const faces = [{x: target.x + offset - w / 2, y: target.y - h / 2, width: w, height: h}];
        const score = scoreFaceComposition(faces, template, '', target);
        expect(scoreIOS(faces, template, target)).toEqual(score);
        expect(score?.total).toBe(offset ? 78 : 100);
      }
    }
  }
});

it.each([
  ['headshot', 300, 349, 337, 146, .48],
  ['bust', 343, 343, 331, 90, 1/3],
  ['half-body', 229, 343, 276, 52, 1/3],
  ['male-pocket', 206, 370, 280, 51, 1/3],
  ['ref-final-05', 242, 368, 316, 63, 1/3],
  ['ref-final-20', 193, 365, 304, 52, 1/3],
  ['ref-final-45', 142, 369, 247, 49, 1/3],
  ['ref-male-selfie-02', 325, 360, 340, 70, 1/3],
  ['ref-final-42', 203, 368, 315, 77, 1/3],
  ['selfie', 195, 360, 294, 52, 1/3],
  ['ref-male-selfie-06', 236, 370, 297, 53, 1/3],
] as const)('anchors the visible %s cut to the bottom without stretching', (variant, w, h, bottom, eyeY, eyeLine) => {
  const pose = poseCatalog.find(p => p.id === variant)!;
  for (const [vw, vh] of [[303, 535], [390, 640], [360, 480], [400, 400], [660, 303]]) {
    const definition = {...smartPosePlacement(pose, anchor), variant};
    const frame = outlineFrame(definition, vw, vh);
    expect(ios.outlineFrame(definition, vw, vh)).toEqual(frame);
    const unit = frame.height / h;
    const top = frame.centerY - frame.height / 2;
    expect(frame.width / w).toBeCloseTo(unit);
    expect(top + eyeY * unit).toBeCloseTo(vh * eyeLine);
    expect(top + 12 * unit).toBeGreaterThan(.08 * vh);
    expect(top + bottom * unit).toBeCloseTo(vh * 1.01);
    for (const x of [.22, 1 / 3, 2 / 3, .78]) {
      for (const mirrored of [false, true]) {
        const placed = smartPosePlacement(pose, {x, y: .5});
        const actual = outlineFrame({...placed, variant, mirrored}, vw, vh);
        const outline = {...actual, viewport: {width: vw, height: vh}, mirrored, rotation: 0, scale: 1};
        const face = portraitFaceTarget(variant, outline)!;
        expect(ios.portraitFaceTarget(variant, outline)).toEqual(face);
        if (variant === 'headshot') expect(face.x).toBeCloseTo(Math.max(.08 + 70 * unit / vw, Math.min(x, .92 - 70 * unit / vw)));
        else if (x === 1 / 3 || x === 2 / 3) expect(face.x).toBeCloseTo(x);
        else expect(Math.abs(face.x - .5)).toBeLessThanOrEqual(.280001);
      }
    }
  }
});

it('centers the actual headshot face with either mirror setting', () => {
  for (const mirrored of [false, true]) {
    const viewport = {width: 303, height: 535};
    const definition = {variant: 'headshot', x: .5, y: .5, width: .9, height: .88, mirrored};
    for (const platform of [{outlineFrame, portraitFaceTarget}, ios]) {
      const frame = platform.outlineFrame(definition, viewport.width, viewport.height);
      const target = platform.portraitFaceTarget('headshot', {...frame, viewport, mirrored, scale: 1, rotation: 0});
      expect(target?.x).toBeCloseTo(.5);
    }
  }
});

it('keeps the existing placement for poses with feet', () => {
  for (const variant of ['full-body', 'ref-squat-relaxed']) {
    const definition = {variant, x: .4, y: .5, width: .6, height: .8};
    expect(outlineFrame(definition, 300, 500)).toEqual({centerX: 120, centerY: 250, width: 180, height: 400});
  }
});
