import {Image} from 'react-native';
import {PoseDrawing} from '../src/components/Silhouette/Silhouette';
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
