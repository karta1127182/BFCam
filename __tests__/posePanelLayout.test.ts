import {posePanelLayout as android} from '../src/components/CameraControls/posePanelLayout';
import {posePanelLayout as ios} from '../apps/BFCamExpo/src/components/CameraControls/posePanelLayout';

for (const [platform, layout] of [['Android', android], ['iOS', ios]] as const) {
  test(platform + ' fits three normal-size caption lines without losing the pose toolbar', () => {
    for (const height of [667, 720, 780, 812, 822, 824, 844, 874, 932, 1024]) {
      const {maxHeight, showOptions, artworkHeight} = layout(height, false);
      const content = 48 + 44 + (showOptions ? 64 : 0) + artworkHeight + 12 + 51 + 10;
      expect(content).toBeLessThanOrEqual(maxHeight);
      expect(artworkHeight).toBeGreaterThanOrEqual(84);
      expect(maxHeight).toBeLessThanOrEqual(360);
    }
  });
  test(platform + ' respects explicit expansion and defaults to compact on short or sideways screens', () => {
    expect(layout(667, false).showOptions).toBe(false);
    expect(layout(874, false).showOptions).toBe(true);
    expect(layout(874, false, false).showOptions).toBe(false);
    expect(layout(390, true).showOptions).toBe(false);
    expect(layout(390, true, true).showOptions).toBe(true);
  });
}
