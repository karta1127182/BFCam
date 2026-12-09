import {innerMouthContour, mapSkinMask, protectSkinMask} from '../src/filters/skinMask';
import {protectSkinMask as protectExpoSkinMask} from '../apps/BFCamExpo/src/filters/skinMask';

const box = (left: number, top: number, right: number, bottom: number) =>
  [{x: left, y: top}, {x: right, y: top}, {x: right, y: bottom}, {x: left, y: bottom}];

const face = box(0, 0, 100, 140);
const features = [
  box(19, 38, 37, 44), box(64, 38, 82, 44),
  box(15, 30, 39, 34), box(62, 30, 85, 34),
  box(38, 90, 62, 102),
];

test('reserves a margin around the face and protects the entire eye area', () => {
  const mask = protectSkinMask(face, features)!;
  expect(mask.outer[0].x).toBeGreaterThan(0);
  expect(mask.outer[0].y).toBeGreaterThan(0);
  expect(mask.exclusions[0][0].x).toBeLessThan(19);
  expect(mask.exclusions[4][0].y).toBeLessThan(87);
  expect(mask.exclusions[4][0].x).toBeLessThan(32);
  expect(mask.eyeExclusions).toHaveLength(2);
  expect(mask.eyeExclusions?.[0][2].y).toBeGreaterThan(44);
  expect(mask.eyeExclusions?.[0][2].y).toBeLessThan(46);
  const eyeBand = mask.exclusions[5];
  expect(eyeBand[0].x).toBeLessThan(15);
  expect(eyeBand[0].y).toBeLessThan(30);
  expect(eyeBand[2].x).toBeGreaterThan(85);
  expect(eyeBand[2].y).toBeGreaterThan(44);
  expect(protectExpoSkinMask(face, features)).toEqual(mask);
});

test('a missing feature does not masquerade as a complete protected mask', () => {
  const incomplete = [[], ...features.slice(1)];
  expect(protectSkinMask(face, incomplete)?.exclusions).toHaveLength(4);
  expect(protectExpoSkinMask(face, incomplete)).toEqual(protectSkinMask(face, incomplete));
  expect(protectSkinMask([], features)).toBeNull();
});

test('steep side profiles retain individual brush protection without enabling automatic smoothing', () => {
  for (const mask of [protectSkinMask, protectExpoSkinMask]) {
    expect(mask(face, features, 45)?.exclusions).toHaveLength(6);
    expect(mask(face, features, 90)?.exclusions).toHaveLength(5);
    expect(mask(face, features, -65)?.eyeExclusions).toHaveLength(2);
    const visibleFeatures = [features[0], [], features[2], [], features[4]];
    expect(mask(face, visibleFeatures, 90)?.exclusions).toHaveLength(3);
    expect(mask(face, visibleFeatures, 90)?.eyeExclusions).toHaveLength(1);
  }
});

test('lip protection includes the corners even when rim points arrive out of order', () => {
  const lips = [{x: 39, y: 95}, {x: 62, y: 97}, {x: 48, y: 87}, {x: 52, y: 103}];
  const mask = protectSkinMask(face, [...features.slice(0, 4), lips])!;
  expect(mask.exclusions[4][0].x).toBeLessThan(35);
  expect(mask.exclusions[4][2].x).toBeGreaterThan(66);
  expect(mask.exclusions[4][0].y).toBeLessThan(87);
  expect(mask.exclusions[4][2].y).toBeGreaterThan(103);
});

test('keeps eye and inner-mouth contours aligned when exporting transformed photos', () => {
  const mask = protectSkinMask(face, features)!;
  const mouthInterior = box(44, 95, 56, 99);
  const transformed = mapSkinMask({...mask, mouthInterior}, ({x, y}) => ({x: 140 - y, y: x}))!;
  expect(transformed.eyeContours?.[0][0]).toEqual({x: 102, y: 19});
  expect(transformed.mouthInterior?.[0]).toEqual({x: 45, y: 44});
  expect(mapSkinMask(undefined, point => point)).toBeUndefined();
});

test('builds an inner mouth contour in either detector point order and skips a closed mouth', () => {
  const top = [{x: 10, y: 20}, {x: 30, y: 20}];
  const bottom = [{x: 10, y: 25}, {x: 30, y: 25}];
  expect(innerMouthContour(top, bottom)).toEqual([...top, ...[...bottom].reverse()]);
  expect(innerMouthContour(top, [...bottom].reverse())).toEqual(innerMouthContour(top, bottom));
  expect(innerMouthContour(top, top)).toEqual([]);
  expect(innerMouthContour(top)).toBeUndefined();
});
