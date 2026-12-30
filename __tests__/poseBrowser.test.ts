import {
  accessoryGroups, hasPoseGroups, selectablePoseCatalog, silhouetteCategories,
  silhouettePoseGroups, type SilhouettePoseGroup,
} from '../src/silhouettes/catalog';
import {filterPoseCatalog, poseScenes} from '../src/silhouettes/poseScenes';
import * as android from '../src/silhouettes/poseBrowser';
import * as ios from '../apps/BFCamExpo/src/silhouettes/poseBrowser';

it('keeps scene membership and order for every category, posture and accessory on both platforms', () => {
  for (const category of silhouetteCategories) {
    const groups: (SilhouettePoseGroup | null)[] = [null];
    if (hasPoseGroups(category)) groups.push(...silhouettePoseGroups[category]);
    if (category === '男' || category === '女') groups.push(...accessoryGroups);
    for (const group of groups) {
      const options = poseScenes.filter(scene =>
        filterPoseCatalog(selectablePoseCatalog, category, group, scene.id).length > 0);
      for (const browser of [android, ios]) {
        const actual = browser.scenesFor(category, group);
        expect(actual).toEqual(options);
        expect(browser.scenesFor(category, group)).toBe(actual);
      }
    }
  }
});

it('resolves saved poses in saved order and omits unavailable artwork', () => {
  const ids = ['ref-couple-steps', 'missing', 'ref-couple-crossleg'];
  for (const browser of [android, ios]) {
    for (const collection of ['收藏', '最近'] as const) {
      expect(browser.scenesFor(collection, null)).toEqual([]);
      expect(browser.browsePoses(collection, null, null, ids).map(pose => pose.id))
        .toEqual(['ref-couple-steps', 'ref-couple-crossleg']);
    }
  }
});
