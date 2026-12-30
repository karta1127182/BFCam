import {squatOutline} from '../src/silhouettes/squatOutlines';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {selectablePoseCatalog as iosSelectablePoseCatalog} from '../apps/BFCamExpo/src/silhouettes/catalog';
import {poseSceneIds as iosSceneIds, filterPoseCatalog as iosFilterPoseCatalog} from '../apps/BFCamExpo/src/silhouettes/poseScenes';
import {isManualCaptureReference as iosIsManualCaptureReference, referencePoses as iosReferencePoses} from '../apps/BFCamExpo/src/silhouettes/referencePoses';
import {compositionPlacementForPose as iosCompositionPlacementForPose} from '../apps/BFCamExpo/src/utils/posePlacement';
import {accessoryGroups, matchesSilhouetteCategory, matchesSilhouettePoseGroup, poseCatalog, selectablePoseCatalog, silhouetteCategories, silhouettePoseGroups} from '../src/silhouettes/catalog';
import {extraPosePaths, extraPoses} from '../src/silhouettes/extraPoses';
import {poseSceneIds, filterPoseCatalog} from '../src/silhouettes/poseScenes';
import {isManualCaptureReference, referencePoses, retiredPoseIds} from '../src/silhouettes/referencePoses';
import {translate} from '../src/i18n';
import {translate as iosTranslate} from '../apps/BFCamExpo/src/i18n';
import {poseCoachingSteps} from '../src/utils/poseCoaching';
import {compositionPlacementForPose} from '../src/utils/posePlacement';
import {assessPoseReadiness} from '../src/utils/poseReadiness';

const referenceCollection = /^(?:ref-mirror-|ref-couple-kiss-)/;

describe('silhouette browsing', () => {
  it('keeps the same ordered picker entries and scenes on both ends of a remote session', () => {
    expect(selectablePoseCatalog).toHaveLength(881);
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
  it('exposes three calibrated human silhouettes and preserves reference poses', () => {
    expect(extraPoses).toHaveLength(12);
    expect(new Set(Object.values(extraPosePaths)).size).toBe(extraPoses.length);
    extraPoses.forEach(item => {
      expect(extraPosePaths[item.id as keyof typeof extraPosePaths]).toMatch(/^M/);
      expect(item.width).toBeGreaterThan(0); expect(item.height).toBeLessThanOrEqual(1);
    });
    expect(referencePoses.filter(item => !isManualCaptureReference(item.id))).toHaveLength(285);
    const photoPoses = referencePoses.filter(item => item.redOnly && !item.guide && (item.subject === 'male' || item.subject === 'female') && !referenceCollection.test(item.id));
    expect(photoPoses).toHaveLength(22);
    expect(photoPoses.map(item => item.id)).toEqual(expect.arrayContaining([
      'male-wall-shoulder', 'female-wall-shoulder', 'ref-photo-stairs-open',
    ]));
    expect(extraPoses.some(item => item.id === 'male-wall-shoulder' || item.id === 'female-wall-shoulder')).toBe(false);
    expect(selectablePoseCatalog.filter(item => item.category === '人物').map(item => item.id))
      .toEqual(['half-body', 'bust', 'headshot', ...referencePoses.filter(item => item.subject !== 'pet' && !retiredPoseIds.has(item.id)).map(item => item.id)]);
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
    expect(choices).toHaveLength(21);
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
    expect(mirrorPoses.filter(item => matchesSilhouetteCategory(item, '男'))).toHaveLength(25);
    expect(mirrorPoses.filter(item => matchesSilhouetteCategory(item, '女'))).toHaveLength(19);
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
    expect(additions).toHaveLength(35);
    expect(new Set(additions.map(item => item.name)).size).toBe(additions.length);
    const existingNames = new Set(referencePoses.filter(item => !additions.includes(item)).map(item => item.name));
    const fingerprints = new Set<string>();
    const expectedGroups = new Map([['male', ['蹲姿', '站姿', '坐姿', '站姿', '坐姿', '對鏡拍', ...Array(7).fill('蹲姿')]], ['female', ['站姿', '趴姿', '站姿', '坐姿', '趴姿', '對鏡拍', ...Array(9).fill('蹲姿')]],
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
      expect(compositionPlacementForPose(android!, {x: .65, y: .8})).toEqual({x: .65, y: .5});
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
      const tile = squatOutline(item.id);
      const asset = 'src/assets/poses/redrawn/' + (tile ? 'squats-' + tile.subject : item.id.slice(4)) + '.png';
      const png = readFileSync(join(__dirname, '..', asset));
      expect(png.equals(readFileSync(join(__dirname, '..', 'apps/BFCamExpo', asset)))).toBe(true);
      fingerprints.add(createHash('sha256').update(png).digest('hex') + (tile?.cell ?? ''));
    }
    expect(fingerprints.size).toBe(additions.length);
  });

  it('separates seated and standing couples and keeps the overhead pose in the full collection', () => {
    const groups = ['情侶', '情侶坐姿', '情侶站姿', '情侶半身'] as const;
    const [all, seated, standing, half] = groups.map(group => {
      expect(silhouettePoseGroups.多人).toContain(group);
      const poses = filterPoseCatalog(selectablePoseCatalog, '多人', group, null);
      expect(iosFilterPoseCatalog(iosSelectablePoseCatalog, '多人', group, null)).toEqual(poses);
      return poses.map(item => item.id);
    });
    expect(seated).toHaveLength(20);
    expect(standing).toHaveLength(42);
    expect(seated).toContain('ref-couple-bench-reading');
    expect(standing).toContain('ref-couple-kiss-standing-embrace');
    expect(half).toHaveLength(24);
    expect(all).toHaveLength(87);
    expect(new Set([...seated, ...standing, ...half, 'ref-couple-overhead-head-to-head'])).toEqual(new Set(all));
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

  it('partitions dining, back views and accessories by gender on both platforms', () => {
    for (const group of ['餐桌吃飯', '背影', '配件', ...accessoryGroups] as const) {
      expect(silhouetteCategories).not.toContain(group);
      const ids = (['男', '女'] as const).flatMap(category => {
        const poses = filterPoseCatalog(selectablePoseCatalog, category, group, null);
        expect(poses.length).toBeGreaterThan(0);
        expect(iosFilterPoseCatalog(iosSelectablePoseCatalog, category, group, null)).toEqual(poses);
        for (const lang of ['en', 'ja', 'ko'] as const) {
          expect(translate(group, lang)).not.toBe(group);
          expect(iosTranslate(group, lang)).toBe(translate(group, lang));
        }
        return poses.map(item => item.id);
      });
      expect(new Set(ids).size).toBe(ids.length);
      expect(ids.sort()).toEqual(filterPoseCatalog(selectablePoseCatalog, '全部', group, null).map(item => item.id).sort());
    }
  });

  it('offers distinct illustrated, coached poses in each shooting collection on both platforms', () => {
    const alphaLevels = Buffer.from(Array.from({length: 256}, (_, i) => i));
    const collections = [
      ['全部', '耳環', 'acc', 12],
      ['全部', '帽子', 'acc', 10],
      ['全部', '包包', 'acc', 12],
      ['全部', '眼鏡', 'acc', 12],
      ['全部', '項鍊', 'acc', 10],
      ['全部', '手錶', 'acc', 12],
      ['全部', '圍巾', 'acc', 20],
      ['全部', '餐桌吃飯', 'dining', 20],
      ['全部', '背影', 'back', 21],
      ['多人', '三人', 'trio', 28],
      ['多人', '四人', 'quartet', 27],
      ['多人', '女女合照', 'women', 22],
      ['多人', '男男合照', 'men', 26],
      ['多人', '情侶坐姿', 'couple', 10],
    ] as const;
    const artworks = new Set<string>();
    for (const [category, group, prefix, total] of collections) {
      const android = filterPoseCatalog(selectablePoseCatalog, category, group, null).filter(p => !p.id.startsWith('ref-studio-'));
      const ios = iosFilterPoseCatalog(iosSelectablePoseCatalog, category, group, null).filter(p => !p.id.startsWith('ref-studio-'));
      expect(android).toHaveLength(total);
      if (group === '圍巾') {
        for (const subject of ['male', 'female']) {
          const scarves = referencePoses.filter(p => p.group === group && p.subject === subject);
          expect(scarves).toHaveLength(10);
          expect(scarves.filter(p => p.id.startsWith('ref-acc-scarf-half-'))).toHaveLength(4);
        }
      }
      expect(ios).toEqual(android);
      const additions = android.filter(item => isManualCaptureReference(item.id));
      const existing = group === '三人' ? 5 : group === '情侶坐姿' ? 6 : 0;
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
    expect(artworks.size).toBe(231);
  });
});


it('keeps squatting and multi-person outlines in separate lists on both platforms', () => {
  const group = filterPoseCatalog(selectablePoseCatalog, '多人', null, null);
  expect(group).toHaveLength(270);
  expect(iosFilterPoseCatalog(iosSelectablePoseCatalog, '多人', null, null)).toEqual(group);
  expect(group.every(p => silhouettePoseGroups.多人.some(g => matchesSilhouettePoseGroup(p, g)))).toBe(true);
  for (const gender of ['男', '女'] as const) {
    const squats = filterPoseCatalog(selectablePoseCatalog, gender, '蹲姿', null);
    expect(squats).toHaveLength(20);
    expect(squats.every(p => !group.includes(p))).toBe(true);
    expect(iosFilterPoseCatalog(iosSelectablePoseCatalog, gender, '蹲姿', null)).toEqual(squats);
  }
  expect(filterPoseCatalog(selectablePoseCatalog, '男', '蹲姿', 'street').map(p => p.id)).toContain('ref-squat-relaxed');
});

it('adds ten distinct studio drawings per leaf and keeps retired IDs out of the picker', () => {
  const studio = selectablePoseCatalog.filter(pose => pose.id.startsWith('ref-studio-'));
  const overviews = new Set(['情侶', '女女合照', '男男合照', '三人', '四人']);
  const ids = new Set<string>();
  const files = new Set<string>();
  for (const category of silhouetteCategories) {
    if (category === '全部') continue;
    const leaves = category in silhouettePoseGroups
      ? silhouettePoseGroups[category as keyof typeof silhouettePoseGroups].filter(group => !overviews.has(group))
      : [null];
    for (const group of leaves) {
      const items = filterPoseCatalog(studio, category, group, null);
      if (group === '配件') {
        for (const accessory of accessoryGroups) {
          const both = filterPoseCatalog(studio, '全部', accessory, null);
          expect(both).toHaveLength(accessory === '圍巾' ? 0 : 10);
        }
      } else {
        expect(items).toHaveLength(10);
      }
      for (const item of items) {
        ids.add(item.id);
        for (const lang of ['en', 'ja', 'ko'] as const) {
          expect(translate(item.name, lang)).not.toBe(item.name);
          expect(iosTranslate(item.name, lang)).toBe(translate(item.name, lang));
        }
        const asset = 'src/assets/poses/studio/' + item.id.slice('ref-studio-'.length) + '.png';
        const png = readFileSync(join(__dirname, '..', asset));
        expect(png.equals(readFileSync(join(__dirname, '../apps/BFCamExpo', asset)))).toBe(true);
        expect(png.indexOf('tRNS')).toBeGreaterThan(0);
        files.add(createHash('sha256').update(png).digest('hex'));
      }
    }
  }
  expect(studio).toHaveLength(350);
  expect(ids.size).toBe(350);
  expect(files.size).toBe(350);
  expect(retiredPoseIds.size).toBe(18);
  for (const id of retiredPoseIds) {
    expect(poseCatalog.some(item => item.id === id)).toBe(true);
    expect(selectablePoseCatalog.some(item => item.id === id)).toBe(false);
  }
});

it('keeps the four travel guides selectable with matching artwork and instructions', () => {
  for (const id of ['ref-travel-shade', 'ref-travel-wind', 'ref-travel-wave', 'ref-back-hood-turn']) {
    const group = id.startsWith('ref-back-') ? '背影' : '站姿';
    const match = filterPoseCatalog(selectablePoseCatalog, '女', group, 'street').find(item => item.id === id);
    expect(match).toBeDefined();
    expect(iosFilterPoseCatalog(iosSelectablePoseCatalog, '女', group, 'street')).toContainEqual(match);
    const steps = poseCoachingSteps(match!);
    expect(steps).toHaveLength(3);
    expect(iosReferencePoses.find(item => item.id === id)?.guide?.steps).toEqual(steps);
    for (const text of [match!.name, ...steps]) {
      for (const lang of ['en', 'ja', 'ko'] as const) {
        expect(translate(text, lang)).not.toBe(text);
        expect(iosTranslate(text, lang)).toBe(translate(text, lang));
      }
    }
    const file = 'src/assets/poses/shooting/' + id.slice(4) + '.png';
    const png = readFileSync(join(__dirname, '..', file));
    expect(png.equals(readFileSync(join(__dirname, '../apps/BFCamExpo', file)))).toBe(true);
    expect(png.readUInt32BE(20)).toBeGreaterThanOrEqual(1500);
    expect(png.indexOf('tRNS')).toBeGreaterThan(0);
  }
});
