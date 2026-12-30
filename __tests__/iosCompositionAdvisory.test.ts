import {compositionAdvisory as iosAdvice} from '../apps/BFCamExpo/src/utils/compositionAdvisory';
import {compositionAdvisory as androidAdvice} from '../src/utils/compositionAdvisory';

describe.each([iosAdvice, androidAdvice])('composition advice on platform %#', compositionAdvisory => {
  const face = {x: .4, y: .2, width: .2, height: .2};
  const base: Parameters<typeof compositionAdvisory>[0] = {
    face, projectedFace: face, fullBody: true, landmarks: [],
    projectPose: point => point, image: null,
  };

  test('suggests more room only when reliable landmarks and the selected pose warrant it', () => {
    const ankle = {name: 'leftAnkle' as const, x: .48, y: .98, z: 0, confidence: .95};
    expect(compositionAdvisory({...base, landmarks: [ankle]})).toBe('退後一步，把腳留進畫面。');
    expect(compositionAdvisory({...base, fullBody: false, landmarks: [ankle]})).toBe('');
    expect(compositionAdvisory({...base, landmarks: [{...ankle, confidence: .3}]})).toBe('');
    expect(compositionAdvisory(base)).toBe('');
  });

  test('reports strong backlighting and keeps frame-edge guidance first', () => {
    const pixels = Array.from({length: 1600}, (_, index) =>
      index % 40 >= 16 && index % 40 < 24 && Math.floor(index / 40) >= 8 && index < 640 ? 25 : 125);
    const image = {width: 40, height: 40, pixels};
    expect(compositionAdvisory({...base, image})).toBe('臉有點暗，可以面向光源。');
    expect(compositionAdvisory({...base, image, projectedFace: {...face, y: .012}}))
      .toBe('往畫面內移一點，給頭部留些空間。');
  });

  test('suggests a small angle change for a strong line rising from behind the head', () => {
    const width = 80;
    const height = 80;
    const pixels = Array.from({length: width * height}, (_, index) => index % width < 40 ? 60 : 210);
    expect(compositionAdvisory({...base, backgroundLocked: true, image: {width, height, pixels}})).toBe('');
    expect(compositionAdvisory({...base, image: {width, height, pixels}}))
      .toBe('可以稍微換個角度，避開頭後的線條。');
  });
});
