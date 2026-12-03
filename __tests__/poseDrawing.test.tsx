import React from 'react';
import {PoseDrawing} from '../src/components/Silhouette/Silhouette';

jest.mock('react-native-reanimated', () => ({__esModule: true, default: {}}));
jest.mock('react-native-gesture-handler', () => ({}));
jest.mock('react-native-svg', () => ({__esModule: true, default: 'Svg', Path: 'Path'}));

test('the selected legacy pose keeps its shape and uses red strokes in the iOS preview', () => {
  const getPaths = (redOutline: boolean) => {
    const drawing = PoseDrawing({variant: 'full-body', redOutline});
    return (React.Children.toArray(drawing.props.children) as React.ReactElement<{d: string; stroke: string}>[])
      .map(({props}) => ({path: props.d, stroke: props.stroke}));
  };
  const original = getPaths(false);
  const current = getPaths(true);
  expect(current.map(({path}) => path)).toEqual(original.map(({path}) => path));
  expect(current.slice(1).map(({stroke}) => stroke)).toEqual(['#FF372F', '#FF372F']);
  expect(original[1].stroke).toBe('#37E376');
});
