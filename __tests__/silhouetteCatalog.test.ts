import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {selectablePoseCatalog as iosSelectablePoseCatalog} from '../apps/BFCamExpo/src/silhouettes/catalog';
import {poseSceneIds as iosSceneIds, filterPoseCatalog as iosFilterPoseCatalog} from '../apps/BFCamExpo/src/silhouettes/poseScenes';
import {isManualCaptureReference as iosIsManualCaptureReference, referencePoses as iosReferencePoses} from '../apps/BFCamExpo/src/silhouettes/referencePoses';
import {compositionPlacementForPose as iosCompositionPlacementForPose} from '../apps/BFCamExpo/src/utils/posePlacement';
import {matchesSilhouetteCategory, matchesSilhouettePoseGroup, poseCatalog, selectablePoseCatalog, silhouetteCategories, silhouettePoseGroups} from '../src/silhouettes/catalog';
import {extraPosePaths, extraPoses} from '../src/silhouettes/extraPoses';
import {poseSceneIds, filterPoseCatalog} from '../src/silhouettes/poseScenes';
import {isManualCaptureReference, referencePoses} from '../src/silhouettes/referencePoses';
import {translate} from '../src/i18n';
import {translate as iosTranslate} from '../apps/BFCamExpo/src/i18n';
import {poseCoachingSteps} from '../src/utils/poseCoaching';
import {compositionPlacementForPose} from '../src/utils/posePlacement';
import {assessPoseReadiness} from '../src/utils/poseReadiness';

const referenceCollection = /^(?:ref-mirror-|ref-couple-kiss-)/;

describe('silhouette browsing', () => {
  it('keeps the same ordered picker entries and scenes on both ends of a remote session', () => {
    expect(selectablePoseCatalog).toHaveLength(491);
    expect(iosSelectablePoseCatalog).toEqual(selectablePoseCatalog);
    expect(iosSelectablePoseCatalog.map(iosSceneIds)).toEqual(selectablePoseCatalog.map(poseSceneIds));
  });
  it('keeps every category populated and every variant unique', () => {
    expect(new Set(poseCatalog.map(item => item.id)).size).toBe(poseCatalog.length);
    silhouetteCategories.forEach(category => expect(selectablePoseCatalog.filter(item => matchesSilhouetteCategory(item, category)).length).toBeGreaterThan(0));
  });
  it('separates gender styles and groups without changing the selected pose', () => {
    const male = poseCatalog.find(item => item.id === 'ref-male-a-05')!;
    const family = poseCatalog.find(item => item.id === 'family-three')!;
    expect(matchesSilhouetteCategory(male, '男')).toBe(true);
    expect(matchesSilhouetteCategory(male, '女')).toBe(false);
    expect(matchesSilhouetteCategory(family, '多人')).toBe(true);
    expect(selectablePoseCatalog).not.toContain(family);
  });
  it('removes legacy human silhouettes from the picker and preserves reference poses', () => {
    expect(extraPoses).toHaveLength(12);
    expect(new Set(Object.values(extraPosePaths)).size).toBe(extraPoses.length);
    extraPoses.forEach(item => {
      expect(extraPosePaths[item.id as keyof typeof extraPosePaths]).toMatch(/^M/);
      expect(item.width).toBeGreaterThan(0); expect(item.height).toBeLessThanOrEqual(1);
    });
    expect(referencePoses.filter(item => !isManualCaptureReference(item.id))).toHaveLength(268);
    const photoPoses = referencePoses.filter(item => item.redOnly && !item.guide && (item.subject === 'male' || item.subject === 'female') && !referenceCollection.test(item.id));
    expect(photoPoses).toHaveLength(22);
    expect(photoPoses.map(item => item.id)).toEqual(expect.arrayContaining([
      'male-wall-shoulder', 'female-wall-shoulder', 'ref-photo-stairs-open',
    ]));
    expect(extraPoses.some(item => item.id === 'male-wall-shoulder' || item.id === 'female-wall-shoulder')).toBe(false);
    expect(selectablePoseCatalog.filter(item => item.category === '人物').map(item => item.id))
      .toEqual(referencePoses.filter(item => item.subject !== 'pet').map(item => item.id));
    expect(selectablePoseCatalog.filter(item => item.category !== '人物' && item.category !== '寵物'))
      .toEqual(poseCatalog.filter(item => item.category !== '人物' && item.category !== '寵物'));
    expect(silhouetteCategories).not.toContain('通用人物');
    expect(new Set(referencePoses.map(item => item.id)).size).toBe(referencePoses.length);
    expect(poseCatalog.some(item => /^(male|female)-/.test(item.id))).toBe(true);
    const guidedMalePoses = referencePoses.filter(item => item.id.startsWith('ref-guide-male-'));
    expect(guidedMalePoses).toHaveLength(6);
    expect(guidedMalePoses.filter(item => item.group === '坐姿')).toHaveLength(2);
    for (const pose of guidedMalePoses) {
      const option = selectablePoseCatalog.find(item => item.id === pose.id)!;
      expect(matchesSilhouetteCategory(option, '男')).toBe(true);
      expect(matchesSilhouettePoseGroup(option, pose.group)).toBe(true);
      expect(pose.redOnly).toBe(false);
    }
  });
  it('puts all six pet references in the pet picker', () => {
    const pets = referencePoses.filter(item => item.subject === 'pet');
    expect(pets).toHaveLength(6);
    const choices = selectablePoseCatalog.filter(item => matchesSilhouetteCategory(item, '寵物'));
    expect(choices).toHaveLength(11);
    expect(choices.map(item => item.id)).toEqual(expect.arrayContaining(pets.map(item => item.id)));
    expect(choices.map(item => item.name)).toEqual(expect.arrayContaining([
      '狗狗側身', '貓咪坐姿', '狗狗正面', '狗狗坐姿', '貓咪趴姿',
    ]));
    expect(pets.every(item => item.redOnly)).toBe(true);
  });
  it('supports gender and couple pose subcategories', () => {
    expect(matchesSilhouettePoseGroup(poseCatalog.find(item => item.id === 'ref-male-a-05')!, '坐姿')).toBe(true);
    expect(matchesSilhouettePoseGroup(poseCatalog.find(item => item.id === 'ref-final-01')!, '站姿')).toBe(true);
    expect(matchesSilhouettePoseGroup(poseCatalog.find(item => item.id === 'ref-final-44')!, '趴姿')).toBe(true);
    expect(matchesSilhouettePoseGroup(poseCatalog.find(item => item.id === 'ref-final-06')!, '情侶')).toBe(true);
    expect(matchesSilhouettePoseGroup(poseCatalog.find(item => item.id === 'couple-facing')!, '情侶')).toBe(true);
    expect(matchesSilhouettePoseGroup(poseCatalog.find(item => item.id === 'male-seated')!, '坐姿')).toBe(true);
    expect(matchesSilhouettePoseGroup(poseCatalog.find(item => item.id === 'female-dress')!, '站姿')).toBe(true);
    expect(matchesSilhouettePoseGroup(poseCatalog.find(item => item.id === 'female-prone')!, '趴姿')).toBe(true);
  });
  it('offers mirror selfies for both genders while preserving posture filters', () => {
    expect(silhouettePoseGroups.男).toContain('對鏡拍');
    expect(silhouettePoseGroups.女).toContain('對鏡拍');
    const mirrorPoses = selectablePoseCatalog.filter(item => matchesSilhouettePoseGroup(item, '對鏡拍'));
    expect(mirrorPoses.filter(item => matchesSilhouetteCategory(item, '男'))).toHaveLength(15);
    expect(mirrorPoses.filter(item => matchesSilhouetteCategory(item, '女'))).toHaveLength(9);
    const seatedMirror = poseCatalog.find(item => item.id === 'ref-male-selfie-08')!;
    expect(matchesSilhouettePoseGroup(seatedMirror, '坐姿')).toBe(true);
    expect(matchesSilhouettePoseGroup(seatedMirror, '對鏡拍')).toBe(true);
    expect(matchesSilhouettePoseGroup(poseCatalog.find(item => item.id === 'ref-male-selfie-01')!, '對鏡拍')).toBe(false);
    expect(matchesSilhouettePoseGroup(poseCatalog.find(item => item.id === 'ref-female-d-07')!, '對鏡拍')).toBe(false);
  });
  it('has the same redrawn mirror and couple references and artwork on both platforms', () => {
    const android = referencePoses.filter(item => referenceCollection.test(item.id));
    const ios = iosReferencePoses.filter(item => referenceCollection.test(item.id));
    const metadata = ({id, name, subject, group, mirrorSelfie, redOnly}: typeof android[number]) => ({id, name, subject, group, mirrorSelfie, redOnly});
    expect(ios.map(metadata)).toEqual(android.map(metadata));
    expect(android).toHaveLength(13);
    expect(android.every(item => item.redOnly)).toBe(true);

    const redrawnSelfies = filterPoseCatalog(selectablePoseCatalog, '男', '對鏡拍', 'selfie')
      .filter(item => referenceCollection.test(item.id));
    expect(redrawnSelfies).toHaveLength(9);
    expect(redrawnSelfies.filter(item => matchesSilhouettePoseGroup(item, '坐姿')).map(item => item.id))
      .toEqual(['ref-mirror-reverse-chair', 'ref-mirror-low-crouch']);
    expect(filterPoseCatalog(selectablePoseCatalog, '多人', '情侶', 'date')
      .filter(item => referenceCollection.test(item.id))).toHaveLength(4);

    for (const {id} of android) {
      const asset = 'src/assets/poses/redrawn/' + id.slice(4) + '.png';
      expect(readFileSync(join(__dirname, '../' + asset)).equals(readFileSync(join(__dirname, '../apps/BFCamExpo/' + asset)))).toBe(true);
    }
  });
  it('offers the same centered three-person selfie in the group picker on both platforms', () => {
    expect(silhouettePoseGroups.多人).toContain('三人');
    const android = filterPoseCatalog(selectablePoseCatalog, '多人', '三人', 'selfie');
    const ios = iosFilterPoseCatalog(iosSelectablePoseCatalog, '多人', '三人', 'selfie');
    expect(android.map(item => item.id)).toEqual(['ref-trio-selfie']);
    expect(ios).toEqual(android);
    expect(matchesSilhouettePoseGroup(android[0], '情侶')).toBe(false);
    expect(matchesSilhouettePoseGroup(android[0], '對鏡拍')).toBe(false);
    expect(compositionPlacementForPose(android[0], {x: 2 / 3, y: .8})).toEqual({x: .5, y: .5});
    expect(iosCompositionPlacementForPose(ios[0], {x: 1 / 3, y: .8})).toEqual({x: .5, y: .5});
    const artwork = 'src/assets/poses/redrawn/trio-selfie.png';
    expect(readFileSync(join(__dirname, '..', artwork))).toEqual(readFileSync(join(__dirname, '..', 'apps/BFCamExpo', artwork)));
  });

  it('adds distinct manual references for every requested pose group on both platforms', () => {
    const additions = referencePoses.filter(item => item.guide && !item.guide.manualCaptureOnly && item.id !== 'ref-trio-selfie');
    const iosAdditions = iosReferencePoses.filter(item => item.guide && !item.guide.manualCaptureOnly && item.id !== 'ref-trio-selfie');
    const metadata = ({id, name, subject, group, mirrorSelfie, redOnly, guide}: typeof additions[number]) =>
      ({id, name, subject, group, mirrorSelfie, redOnly, guide});
    expect(iosAdditions.map(metadata)).toEqual(additions.map(metadata));
    expect(additions).toHaveLength(18);
    expect(new Set(additions.map(item => item.name)).size).toBe(additions.length);
    const existingNames = new Set(referencePoses.filter(item => !additions.includes(item)).map(item => item.name));
    const fingerprints = new Set<string>();
    const expectedGroups = new Map([['male', ['站姿', '坐姿', '站姿', '坐姿', '對鏡拍']], ['female', ['站姿', '趴姿', '站姿', '坐姿', '趴姿', '對鏡拍']],
      ['couple', ['情侶', '情侶', '情侶']], ['group', ['三人', '三人', '三人', '三人']]]);
    const frontCameraSelfies = additions.filter(item => /^ref-(male|female)-selfie-/.test(item.id));
    expect(frontCameraSelfies.map(({subject, group}) => [subject, group])).toEqual([
      ['male', '站姿'], ['male', '坐姿'], ['female', '站姿'], ['female', '趴姿'],
    ]);
    for (const {id, subject, group} of frontCameraSelfies) {
      const category = subject === 'male' ? '男' : '女';
      const android = filterPoseCatalog(selectablePoseCatalog, category, group, 'selfie').find(item => item.id === id);
      const ios = iosFilterPoseCatalog(iosSelectablePoseCatalog, category, group, 'selfie').find(item => item.id === id);
      expect(ios).toEqual(android);
      expect(android).toBeDefined();
      expect(matchesSilhouettePoseGroup(android!, '對鏡拍')).toBe(false);
      expect(compositionPlacementForPose(android!, {x: .65, y: .8})).toEqual({x: .5, y: .5});
    }
    for (const [subject, groups] of expectedGroups) {
      const subjectAdditions = additions.filter(item => item.subject === subject);
      expect(subjectAdditions.map(item => item.mirrorSelfie ? '對鏡拍' : item.group)).toEqual(groups);
    }
    for (const item of additions) {
      expect(existingNames.has(item.name)).toBe(false);
      const android = selectablePoseCatalog.find(pose => pose.id === item.id)!;
      const ios = iosSelectablePoseCatalog.find(pose => pose.id === item.id)!;
      expect(ios).toEqual(android);
      const category = item.subject === 'male' ? '男' : item.subject === 'female' ? '女' : '多人';
      expect(filterPoseCatalog(selectablePoseCatalog, category, item.group, item.guide!.scenes[0])).toContain(android);
      expect(poseCoachingSteps(android)).toEqual(item.guide!.steps);
      expect(assessPoseReadiness(android, null).status).toBe('unsupported');
      const asset = 'src/assets/poses/redrawn/' + item.id.slice(4) + '.png';
      const png = readFileSync(join(__dirname, '..', asset));
      expect(png.equals(readFileSync(join(__dirname, '..', 'apps/BFCamExpo', asset)))).toBe(true);
      fingerprints.add(createHash('sha256').update(png).digest('hex'));
    }
    expect(fingerprints.size).toBe(additions.length);
  });

  it('separates seated and standing couples and keeps the overhead pose in the full collection', () => {
    const groups = ['情侶', '情侶坐姿', '情侶站姿'] as const;
    const [all, seated, standing] = groups.map(group => {
      expect(silhouettePoseGroups.多人).toContain(group);
      const poses = filterPoseCatalog(selectablePoseCatalog, '多人', group, null);
      expect(iosFilterPoseCatalog(iosSelectablePoseCatalog, '多人', group, null)).toEqual(poses);
      return poses.map(item => item.id);
    });
    expect(seated).toHaveLength(11);
    expect(standing).toHaveLength(35);
    expect(seated).toContain('ref-couple-bench-reading');
    expect(standing).toContain('ref-couple-kiss-standing-embrace');
    expect(new Set([...seated, ...standing, 'ref-couple-overhead-head-to-head'])).toEqual(new Set(all));
  });

  it('filters groups by shared posture and keeps mixed poses in the overview', () => {
    for (const [overview, sitting, standing, mixed] of [
      ['三人', '三人坐姿', '三人站姿', [
        'ref-trio-selfie', 'ref-trio-low-crouch', 'ref-trio-center-seat', 'ref-trio-heart',
        'ref-trio-stack', 'ref-trio-jump', 'ref-trio-peace',
      ]],
      ['四人', '四人坐姿', '四人站姿', [
        'ref-quartet-two-rows', 'ref-quartet-selfie', 'ref-quartet-cheer', 'ref-quartet-bench',
        'ref-quartet-center-floor', 'ref-quartet-jump',
      ]],
      ['女女合照', '女女坐姿', '女女站姿', ['ref-women-selfie', 'ref-women-stool']],
      ['男男合照', '男男坐姿', '男男站姿', ['ref-men-low', 'ref-men-selfie', 'ref-men-jump']],
    ] as const) {
      const [all, seated, upright] = [overview, sitting, standing].map(group => {
        const items = filterPoseCatalog(selectablePoseCatalog, '多人', group, null);
        expect(items.length).toBeGreaterThanOrEqual(10);
        expect(iosFilterPoseCatalog(iosSelectablePoseCatalog, '多人', group, null)).toEqual(items);
        for (const lang of ['en', 'ja', 'ko'] as const) {
          expect(translate(group, lang)).not.toBe(group);
          expect(iosTranslate(group, lang)).toBe(translate(group, lang));
        }
        return items.map(item => item.id);
      });
      expect([...seated, ...upright, ...mixed].sort()).toEqual(all.sort());
    }
  });

  it('splits dining and back views into two complete sets on both platforms', () => {
    for (const [category, groups] of [
      ['餐桌吃飯', ['男生用餐', '女生用餐']],
      ['背影', ['男生背影', '女生背影']],
    ] as const) {
      const ids = groups.flatMap(group => {
        const poses = filterPoseCatalog(selectablePoseCatalog, category, group, null);
        expect(poses).toHaveLength(10);
        expect(iosFilterPoseCatalog(iosSelectablePoseCatalog, category, group, null)).toEqual(poses);
        for (const lang of ['en', 'ja', 'ko'] as const) {
          expect(translate(group, lang)).not.toBe(group);
          expect(iosTranslate(group, lang)).toBe(translate(group, lang));
        }
        return poses.map(item => item.id);
      });
      expect(ids.sort()).toEqual(filterPoseCatalog(selectablePoseCatalog, category, null, null).map(item => item.id).sort());
    }
  });

  it('offers distinct illustrated, coached poses in each shooting collection on both platforms', () => {
    const alphaLevels = Buffer.from(Array.from({length: 256}, (_, i) => i));
    const collections = [
      ['配件', '耳環', 'acc', 12],
      ['配件', '帽子', 'acc', 10],
      ['配件', '包包', 'acc', 12],
      ['配件', '眼鏡', 'acc', 12],
      ['配件', '項鍊', 'acc', 10],
      ['配件', '手錶', 'acc', 12],
      ['餐桌吃飯', null, 'dining', 20],
      ['背影', null, 'back', 20],
      ['多人', '三人', 'trio', 28],
      ['多人', '四人', 'quartet', 27],
      ['多人', '女女合照', 'women', 22],
      ['多人', '男男合照', 'men', 26],
      ['多人', '情侶坐姿', 'couple', 11],
    ] as const;
    const artworks = new Set<string>();
    for (const [category, group, prefix, total] of collections) {
      const android = filterPoseCatalog(selectablePoseCatalog, category, group, null);
      const ios = iosFilterPoseCatalog(iosSelectablePoseCatalog, category, group, null);
      expect(android).toHaveLength(total);
      expect(ios).toEqual(android);
      const additions = android.filter(item => isManualCaptureReference(item.id));
      const existing = group === '三人' ? 5 : group === '情侶坐姿' ? 7 : 0;
      expect(additions).toHaveLength(total - existing);
      for (const pose of additions) {
        expect(pose.id).toMatch(new RegExp(`^ref-${prefix}-`));
        const guide = referencePoses.find(item => item.id === pose.id)!.guide!;
        const iosGuide = iosReferencePoses.find(item => item.id === pose.id)!.guide;
        expect(iosGuide).toEqual(guide);
        expect(iosIsManualCaptureReference(pose.id)).toBe(true);
        expect(poseCoachingSteps(pose)).toHaveLength(3);
        expect(assessPoseReadiness(pose, null).status).toBe('unsupported');
        for (const scene of guide.scenes) {
          expect(filterPoseCatalog(selectablePoseCatalog, category, group, scene)).toContain(pose);
          expect(iosFilterPoseCatalog(iosSelectablePoseCatalog, category, group, scene)).toContainEqual(pose);
        }
        for (const language of ['en', 'ja', 'ko'] as const) {
          for (const label of [category, group ?? category, pose.name, ...guide.steps]) {
            expect(translate(label, language)).not.toBe(label);
            expect(iosTranslate(label, language)).toBe(translate(label, language));
          }
        }
        const file = 'src/assets/poses/shooting/' + pose.id.slice(4) + '.png';
        const png = readFileSync(join(__dirname, '..', file));
        expect(png.equals(readFileSync(join(__dirname, '../apps/BFCamExpo', file)))).toBe(true);
        // The camera tints these masks. Each palette index retains one full 8-bit alpha value.
        expect(referencePoses.find(item => item.id === pose.id)!.redOnly).toBe(true);
        expect(iosReferencePoses.find(item => item.id === pose.id)!.redOnly).toBe(true);
        expect(png[24]).toBe(8);
        expect(png[25]).toBe(3);
        const transparency = png.indexOf('tRNS');
        expect(transparency).toBeGreaterThan(0);
        expect(png.readUInt32BE(transparency - 4)).toBe(256);
        expect(png.subarray(transparency + 4, transparency + 260)).toEqual(alphaLevels);
        artworks.add(createHash('sha256').update(png).digest('hex'));
      }
    }
    expect(artworks.size).toBe(210);
  });
});

