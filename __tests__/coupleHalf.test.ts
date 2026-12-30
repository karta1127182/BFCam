import {coupleHalves} from '../src/silhouettes/coupleHalf';
import {coupleFaceTargets, outlineFrame} from '../src/utils/posePlacement';
import * as ios from '../apps/BFCamExpo/src/utils/posePlacement';
import {scoreCoupleComposition} from '../src/utils/compositionScore';
import {scoreCoupleComposition as scoreIOS} from '../apps/BFCamExpo/src/utils/compositionScore';
import {getCompositionTemplate} from '../src/templates';
import {getReferencePose} from '../src/silhouettes/referencePoses';

const template = getCompositionTemplate('centered');

it.each(coupleHalves)('projects and scores two distinct faces for $name', pose => {
  const guide = getReferencePose(pose.id)?.guide;
  expect(guide?.manualCaptureOnly).toBe(true);
  expect(guide?.steps).toHaveLength(3);
  for (const [width, height] of [[303, 535], [360, 480], [400, 400], [640, 360]]) {
    for (const mirrored of [false, true]) {
      const definition = {variant: pose.id, mirrored, x: .5, y: .5, width: .91, height: .86};
      const frame = outlineFrame(definition, width, height);
      expect(ios.outlineFrame(definition, width, height)).toEqual(frame);
      const outline = {...frame, viewport: {width, height}, mirrored, scale: 1, rotation: 0};
      const targets = coupleFaceTargets(pose.id, outline)!;
      expect(ios.coupleFaceTargets(pose.id, outline)).toEqual(targets);
      expect(targets[0].x > targets[1].x).toBe(mirrored);
      const faces = pose.faces.map((face, i) => {
        const w = face.faceWidth * frame.width / face.width / width;
        const h = face.faceHeight * frame.height / face.height / height;
        return {x: targets[i].x - w / 2, y: targets[i].y - h / 2, width: w, height: h};
      });
      for (const score of [scoreCoupleComposition, scoreIOS]) {
        expect(score(faces, template, targets)?.total).toBe(100);
        expect(score([...faces].reverse(), template, targets)?.total).toBe(100);
        expect(score([faces[0]], template, targets)).toBeNull();
        expect(score([...faces, faces[0]], template, targets)).toBeNull();
        expect(score([faces[0], {...faces[1], y: faces[1].y + .15}], template, targets)?.total).toBeLessThan(80);
      }
    }
  }
});

it('anchors cropped accessory portraits to the bottom of the preview', () => {
  for (const group of ['ear', 'neck', 'watch', 'glass', 'hat']) {
    for (const [width, height] of [[360, 480], [400, 400], [640, 360]]) {
      const item = {variant: 'ref-studio-' + group + '-0', x: .5, y: .5, width: .88, height: .78};
      const frame = outlineFrame(item, width, height);
      expect(ios.outlineFrame(item, width, height)).toEqual(frame);
      expect(frame.centerY + frame.height * .42).toBeGreaterThan(height);
      expect(frame.centerY - frame.height / 2).toBeGreaterThan(0);
    }
  }
});
