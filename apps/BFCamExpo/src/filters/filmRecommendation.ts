import {poseZoom} from '../silhouettes/poseZoom';
import {getReferencePose} from '../silhouettes/referencePoses';
export type FilmLight = {brightness: number; warmth: number; sky: number};
export type FilmScene = {people: number; labels: {text: string; confidence: number}[]};
const choices = {
  cream: {name: '奶油 160', strength: .75},
  tokyo: {name: '東京 400', strength: .70},
  seoul: {name: '首爾 200', strength: .65},
  hongKong: {name: '香港 800', strength: .80},
  summer: {name: '夏日 100', strength: .85},
  paris: {name: '巴黎 400', strength: .70},
  ccd: {name: '千禧 CCD', strength: .80},
  night: {name: '深夜 800T', strength: .85},
  kyoto: {name: '京都 100', strength: .80},
  okinawa: {name: '沖繩 64', strength: .75},
  petal: {name: '花漾 160', strength: .70},
  amber: {name: '琥珀 200', strength: .70},
  nordic: {name: '北歐 400', strength: .80},
  la: {name: '洛城 250D', strength: .75},
  neon: {name: '霓虹 500T', strength: .80},
  silver: {name: '銀鹽 400', strength: 1},
  veil: {name: '白紗 100', strength: .65},
  rain: {name: '雨巷 400', strength: .75},
  maple: {name: '紅葉 200', strength: .75},
  jade: {name: '翡翠 64', strength: .80},
  dusk: {name: '暮紫 320', strength: .70},
  stage: {name: '舞台 1600', strength: .75},
  softSilver: {name: '柔銀 125', strength: 1},
  dune: {name: '沙丘 50', strength: .80},
};
export function recommendedStocks(names: string[]) {
  const stocks = Object.values(choices);
  return names.flatMap(name => stocks.find(stock => stock.name === name) ?? []);
}
type Stock = keyof typeof choices;
const alternatives: Record<Stock, [Stock, Stock]> = {
  cream: ['veil', 'petal'], tokyo: ['rain', 'silver'], seoul: ['cream', 'petal'],
  hongKong: ['amber', 'night'], summer: ['okinawa', 'tokyo'], paris: ['dusk', 'amber'],
  ccd: ['neon', 'silver'], night: ['neon', 'hongKong'],
  kyoto: ['jade', 'maple'], okinawa: ['summer', 'la'], petal: ['cream', 'seoul'],
  amber: ['paris', 'cream'], nordic: ['silver', 'tokyo'], la: ['dune', 'tokyo'],
  neon: ['night', 'stage'], silver: ['softSilver', 'tokyo'],
  veil: ['cream', 'softSilver'], rain: ['tokyo', 'nordic'], maple: ['amber', 'kyoto'],
  jade: ['kyoto', 'summer'], dusk: ['paris', 'night'], stage: ['neon', 'silver'],
  softSilver: ['silver', 'cream'], dune: ['la', 'amber'],
};

export function recommendStock(light: FilmLight, scene: FilmScene, front: boolean, flash: boolean): Stock {
  const {brightness, warmth, sky} = light;
  const has = (pattern: RegExp) => scene.labels.some(label => label.confidence >= .55 && pattern.test(label.text));
  if (!flash && brightness < 135 && has(/concert|stage lighting|spotlight|live music/i)) return 'stage';
  if (flash || (scene.people > 1 && has(/party|celebration/i))) return 'ccd';
  if (brightness < 78 || (brightness < 115 && has(/night|neon|street light/i))) {
    if (has(/neon|nightclub/i) && warmth < -8) return 'neon';
    return warmth > 9 || has(/market|street light|lantern/i) ? 'hongKong' : 'night';
  }
  if (scene.people && brightness > 150 && has(/wedding|bride|bridal|backlit|backlight/i)) return 'veil';
  if (scene.people && has(/monochrome|black and white/i)) return 'softSilver';
  if (has(/dusk|twilight|blue hour/i) && warmth <= 16) return 'dusk';
  if (has(/\brain\b|rainy|umbrella|wet street/i) && brightness < 170) return 'rain';
  if (has(/autumn|maple|fall foliage/i)) return 'maple';
  if (!scene.people && has(/waterfall|rainforest|tropical forest|jungle/i)) return 'jade';
  if (!scene.people && has(/desert|sand dune/i)) return 'dune';
  if ((warmth > 16 && has(/sunset|dusk|twilight/i)) ||
      (warmth > 34 && scene.people >= 2 && brightness < 185)) return 'paris';
  if (has(/beach|ocean|seaside|coast/i) && sky > .12 && warmth < 8) return 'okinawa';
  if (scene.people === 0 && has(/forest|woodland|bamboo|foliage/i)) return 'kyoto';
  if (has(/flower|blossom|bouquet/i)) return 'petal';
  if (warmth > 12 && has(/coffee|cafe|bakery|dessert|pastry/i)) return 'amber';
  if (!scene.people && has(/snow|glacier|foggy|misty/i)) return 'nordic';
  if (!scene.people && has(/highway|freeway/i)) return 'la';
  if (!scene.people && has(/architecture|skyscraper/i) && has(/monochrome|black and white/i)) return 'silver';
  if (sky > .21 || (brightness > 120 && warmth < 8 && has(/beach|ocean|seaside|coast/i))) return 'summer';
  if (front && (brightness < 158 || has(/indoor|room|home/i))) return 'seoul';
  if (scene.people > 0 || front) return 'cream';
  return 'tokyo';
}

// Publish the whole trio atomically. Missing frames never expire a displayed choice.
export function createFilmTracker() {
  let current: Stock | undefined;
  let changed = -Infinity;
  let pending: Stock | undefined;
  let since = 0;
  let last = -Infinity;
  let count = 0;
  return (next: Stock, now: number) => {
    if (now <= last) return;
    if (next !== pending || now - last > 2800) {
      pending = next;
      since = now;
      count = 0;
    }
    last = now;
    count++;
    if (current === next || now - changed < 3500 ||
        count < (current ? 3 : 2) || now - since < (current ? 1500 : 400)) return;
    current = next;
    changed = now;
    return [choices[next], ...alternatives[next].map(key => choices[key])];
  };
}

// Keep one slot for live scene analysis, even when the pose suggests a different palette.
export function poseStocks(id: string, scene: {name: string; strength: number}[], dim = false) {
  const pose = getReferencePose(id);
  const group = pose?.group;
  const scenes = pose?.guide?.scenes;
  const palette: Stock[] = group === '餐桌吃飯' ? ['amber', 'cream', 'kyoto']
    : group === '背影' ? ['kyoto', 'dusk', 'nordic']
    : group === '情侶' ? ['paris', 'veil', 'petal']
    : group === '手錶' || group === '眼鏡' ? ['silver', 'tokyo', 'nordic']
    : group === '耳環' || group === '項鍊' ? ['softSilver', 'seoul', 'cream']
    : pose?.subject === 'group' ? ['summer', 'ccd', 'tokyo']
    : scenes?.includes('beach') ? ['okinawa', 'summer', 'la']
    : scenes?.includes('cafe') ? ['cream', 'kyoto', 'amber']
    : poseZoom(id) >= 2 ? ['seoul', 'cream', 'petal']
    : poseZoom(id) < 1 ? ['la', 'okinawa', 'summer'] : ['tokyo', 'paris', 'kyoto'];
  const base = palette.map(key => choices[key]);
  const candidates = [...(scene.length ? [scene[0]] : dim ? [choices.night] : []), ...base, ...scene];
  return candidates.filter((f, i) => candidates.findIndex(other => other.name === f.name) === i).slice(0, 3);
}
