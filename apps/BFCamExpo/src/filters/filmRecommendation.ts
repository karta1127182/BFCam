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
};
type Stock = keyof typeof choices;
const alternatives: Record<Stock, [Stock, Stock]> = {
  cream: ['petal', 'paris'], tokyo: ['kyoto', 'silver'], seoul: ['cream', 'petal'],
  hongKong: ['amber', 'night'], summer: ['okinawa', 'tokyo'], paris: ['amber', 'la'],
  ccd: ['neon', 'silver'], night: ['neon', 'hongKong'],
  kyoto: ['tokyo', 'nordic'], okinawa: ['summer', 'la'], petal: ['cream', 'seoul'],
  amber: ['paris', 'cream'], nordic: ['silver', 'tokyo'], la: ['tokyo', 'amber'],
  neon: ['night', 'hongKong'], silver: ['nordic', 'tokyo'],
};

export function recommendStock(light: FilmLight, scene: FilmScene, front: boolean, flash: boolean): Stock {
  const {brightness, warmth, sky} = light;
  const has = (pattern: RegExp) => scene.labels.some(label => label.confidence >= .55 && pattern.test(label.text));
  if (flash || (scene.people > 1 && has(/party|celebration/i))) return 'ccd';
  if (brightness < 78 || (brightness < 115 && has(/night|neon|street light/i))) {
    if (has(/neon|nightclub/i) && warmth < -8) return 'neon';
    return warmth > 9 || has(/market|street light|lantern/i) ? 'hongKong' : 'night';
  }
  if ((warmth > 16 && has(/sunset|dusk|twilight/i)) ||
      (warmth > 34 && scene.people >= 2 && brightness < 185)) return 'paris';
  if (has(/beach|ocean|seaside|coast/i) && sky > .12 && warmth < 8) return 'okinawa';
  if (scene.people === 0 && has(/forest|woodland|bamboo|foliage/i)) return 'kyoto';
  if (has(/flower|blossom|bouquet/i)) return 'petal';
  if (warmth > 12 && has(/coffee|cafe|bakery|dessert|pastry/i)) return 'amber';
  if (!scene.people && has(/snow|glacier|foggy|misty/i)) return 'nordic';
  if (!scene.people && has(/highway|desert|freeway/i)) return 'la';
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
