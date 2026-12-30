import * as android from '../src/utils/compositionAlignment';
import * as ios from '../apps/BFCamExpo/src/utils/compositionAlignment';

test.each([android, ios])('pose distance uses the framing arrows on platform %#', guide => {
  expect(guide.poseDistanceAlignment('closer')).toEqual({direction: 'closer', strength: .8});
  expect(guide.poseDistanceAlignment('back')).toEqual({direction: 'farther', strength: .8});
  expect(guide.poseDistanceAlignment('good')).toEqual({direction: 'aligned', strength: 0});
  expect(guide.poseDistanceAlignment('good', true)).toBeNull();
  expect(guide.poseDistanceAlignment()).toBeNull();
  for (const text of ['靠近一點', '退後一點', '再靠近人物一點。', '稍微拉遠一點。', '距離剛好']) {
    expect(guide.withoutDistanceHint(text)).toBe('');
  }
  expect(guide.withoutDistanceHint('人物往右')).toBe('人物往右');
});
