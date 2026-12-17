import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {selectablePoseCatalog as iosSelectablePoseCatalog} from '../apps/BFCamExpo/src/silhouettes/catalog';
import {filterPoseCatalog as iosFilterPoseCatalog} from '../apps/BFCamExpo/src/silhouettes/poseScenes';
import {referencePoses as iosReferencePoses} from '../apps/BFCamExpo/src/silhouettes/referencePoses';
import {compositionPlacementForPose as iosCompositionPlacementForPose} from '../apps/BFCamExpo/src/utils/posePlacement';
import {matchesSilhouetteCategory, matchesSilhouettePoseGroup, poseCatalog, selectablePoseCatalog, silhouetteCategories, silhouettePoseGroups} from '../src/silhouettes/catalog';
import {extraPosePaths, extraPoses} from '../src/silhouettes/extraPoses';
import {filterPoseCatalog} from '../src/silhouettes/poseScenes';
import {referencePoses} from '../src/silhouettes/referencePoses';
import {poseCoachingSteps} from '../src/utils/poseCoaching';
import {compositionPlacementForPose} from '../src/utils/posePlacement';
import {assessPoseReadiness} from '../src/utils/poseReadiness';

const referenceCollection = /^(?:ref-mirror-|ref-couple-kiss-)/;

describe('silhouette browsing', () => {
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
    expect(extraPoses).toHaveLength(9);
    expect(new Set(Object.values(extraPosePaths)).size).toBe(extraPoses.length);
    extraPoses.forEach(item => {
      expect(extraPosePaths[item.id as keyof typeof extraPosePaths]).toMatch(/^M/);
      expect(item.width).toBeGreaterThan(0); expect(item.height).toBeLessThanOrEqual(1);
    });
    expect(referencePoses).toHaveLength(268);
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
    expect(choices.map(item => item.id)).toEqual(pets.map(item => item.id));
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
    const additions = referencePoses.filter(item => item.guide && item.id !== 'ref-trio-selfie');
    const iosAdditions = iosReferencePoses.filter(item => item.guide && item.id !== 'ref-trio-selfie');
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
});

