import {Image, StyleSheet} from 'react-native';
import {LiveOutline, PoseDrawing} from '../src/components/Silhouette/Silhouette';
import {getReferencePose} from '../src/silhouettes/referencePoses';
import {redrawnPoseArtwork} from '../src/silhouettes/redrawnPoseArtwork';

jest.mock('react-native-reanimated', () => ({__esModule: true, default: {}}));
jest.mock('react-native-gesture-handler', () => ({}));
jest.mock('react-native-svg', () => ({__esModule: true, default: 'Svg', Path: 'Path'}));

test('the built-in standing pose uses the redrawn image in both preview modes', () => {
  const source = redrawnPoseArtwork('full-body');
  expect(source).toBeDefined();
  for (const redOutline of [false, true]) {
    const drawing = PoseDrawing({variant: 'full-body', redOutline});
    expect(drawing.type).toBe(Image);
    expect(drawing.props.source).toBe(source);
    expect(drawing.props.resizeMode).toBe('contain');
  }
});

test('a reference pose still resolves through its saved ID', () => {
  const variant = 'ref-photo-wall-pockets';
  const drawing = PoseDrawing({variant});
  expect(drawing.type).toBe(Image);
  expect(drawing.props.source).toBe(getReferencePose(variant)?.source);
});

test.each(['ref-dining-fork', 'ref-back-look', 'ref-trio-center-seat', 'ref-quartet-two-rows'])(
  '%s renders its bundled artwork in both thumbnail and reference outline modes',
  variant => {
    for (const redOutline of [false, true]) {
      const drawing = PoseDrawing({variant, redOutline});
      expect(drawing.type).toBe(Image);
      expect(drawing.props.source).toBe(getReferencePose(variant)?.source);
      expect(drawing.props.resizeMode).toBe('contain');
    }
  },
);

test('food guides keep their vector drawing', () => {
  expect(PoseDrawing({variant: 'food-plate'}).type).toBe('Svg');
});

test('only tints the pose thumbnail and leaves camera artwork unchanged', () => {
  for (const variant of ['ref-couple-steps', 'full-body'] as const) {
    const card = PoseDrawing({variant, thumbnailTint: '#FFE4B4'});
    const camera = PoseDrawing({variant, redOutline: true});
    expect(card.props.source).toBe(camera.props.source);
    expect(StyleSheet.flatten(card.props.style).tintColor).toBe('#FFE4B4');
    expect(StyleSheet.flatten(camera.props.style).tintColor).not.toBe('#FFE4B4');
  }
});

jest.mock('../src/components/Silhouette/FlowOutline', () => ({FlowOutline: 'FlowOutline'}));

test('live outlines keep the original image mask and viewfinder bounds', () => {
  const live = LiveOutline({variant: 'full-body', width: 152, height: 340});
  expect(live.props).toMatchObject({width: 152, height: 340, source: redrawnPoseArtwork('full-body')});
  expect(live.props.path).toBeUndefined();
  expect(live.props.fallback.type).toBe(PoseDrawing);
});

test('live vector outlines keep the object view box without a body guide', () => {
  const live = LiveOutline({variant: 'bottle', width: 180, height: 180});
  expect(live.props.viewBox).toBe('0 0 100 100');
  expect(live.props.path).toMatch(/^M/);
  expect(live.props.guide).toBeNull();
});
