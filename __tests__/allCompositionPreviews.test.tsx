import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {compositionTemplates} from '../src/templates';
import {compositionTemplates as iosTemplates} from '../apps/BFCamExpo/src/templates';
import {GuideRenderer} from '../src/components/GuideRenderer/GuideRenderer';
import {GuideRenderer as IOSGuides} from '../apps/BFCamExpo/src/components/GuideRenderer/GuideRenderer';
import {orientComposition} from '../src/utils/compositionMirror';
import {orientComposition as iosOrient} from '../apps/BFCamExpo/src/utils/compositionMirror';
import {compositionThumbnail} from '../src/utils/posePlacement';
import {compositionThumbnail as iosThumbnail} from '../apps/BFCamExpo/src/utils/posePlacement';
import {poseCatalog} from '../src/silhouettes/catalog';
import {poseCatalog as iosCatalog} from '../apps/BFCamExpo/src/silhouettes/catalog';

jest.mock('react-native-svg', () => ({__esModule: true, default: 'Svg', Line: 'Line', Rect: 'Rect', Path: 'Path'}));
jest.mock('../apps/BFCamExpo/node_modules/react-native-svg', () => jest.requireMock('react-native-svg'));
jest.mock('../apps/BFCamExpo/node_modules/react', () => jest.requireActual('react'));

test.each(compositionTemplates)('$id previews guides alone and with both crops', async template => {
  const ios = iosTemplates.find(item => item.id === template.id)!;
  let tree!: ReactTestRenderer;
  for (const mirrored of [false, true]) {
    const scene = orientComposition(template, mirrored);
    const other = iosOrient(ios, mirrored);
    expect(scene.guides).toEqual(other.guides);
    await act(async () => {tree = create(<GuideRenderer guides={scene.guides} />);});
    const rendered = tree.toJSON();
    expect(rendered).toMatchObject({type: 'Svg'});
    const shapes = tree.root.findAll(node => typeof node.type === 'string' && ['Line', 'Rect', 'Path'].includes(node.type));
    expect(shapes.length).toBeGreaterThan(0);
    expect(shapes).toHaveLength(scene.guides.length);
    expect(JSON.stringify(rendered)).not.toMatch(/NaN|Infinity|undefined/);
    await act(async () => tree.update(<IOSGuides guides={other.guides} />));
    expect(tree.toJSON()).toEqual(rendered);
    await act(async () => tree.unmount());
    for (const id of ['full-body', 'half-body']) for (const [w, h] of [[390, 844], [844, 390]]) {
      const pose = poseCatalog.find(item => item.id === id)!;
      const iosPose = iosCatalog.find(item => item.id === id)!;
      const preview = compositionThumbnail(scene, pose, mirrored, w, h, true);
      expect(iosThumbnail(other, iosPose, mirrored, w, h, true)).toEqual(preview);
      const {left, top, width, height} = preview.style;
      expect(width).toBeGreaterThan(0);
      expect(height).toBeGreaterThan(0);
      expect(left + width).toBeGreaterThan(0);
      expect(top + height).toBeGreaterThan(0);
      expect(left).toBeLessThan(w);
      expect(top).toBeLessThan(h);
    }
  }
});
