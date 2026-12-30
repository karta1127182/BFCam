import {selectablePoseCatalog, type SilhouetteCategory, type SilhouettePoseGroup} from './catalog';
import {filterPoseCatalog, poseSceneIds, poseScenes, type PoseSceneId} from './poseScenes';

type Category = SilhouetteCategory | '最近' | '收藏';
const byId = new Map(selectablePoseCatalog.map(item => [item.id, item]));
const sceneOptions = new Map<string, typeof poseScenes[number][]>();

export function browsePoses(category: Category, group: SilhouettePoseGroup | null, scene: PoseSceneId | null, ids?: string[]) {
  if (category === '收藏' || category === '最近') {
    return (ids ?? []).flatMap(id => {
      const item = byId.get(id);
      return item ? [item] : [];
    });
  }
  if (category === '全部' && !group && !scene) return selectablePoseCatalog;
  return filterPoseCatalog(selectablePoseCatalog, category, group, scene);
}

// Scene membership only depends on the bundled catalog. Build each menu once,
// in catalog order, without filtering the whole catalog for every scene.
export function scenesFor(category: Category, group: SilhouettePoseGroup | null) {
  if (category === '收藏' || category === '最近') return [];
  const key = category + '/' + (group ?? '');
  const cached = sceneOptions.get(key);
  if (cached) return cached;
  const available = new Set<PoseSceneId>();
  for (const item of browsePoses(category, group, null)) {
    for (const id of poseSceneIds(item)) available.add(id);
    if (available.size === poseScenes.length) break;
  }
  const options = poseScenes.filter(scene => available.has(scene.id));
  sceneOptions.set(key, options);
  return options;
}
