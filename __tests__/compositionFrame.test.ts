import {Skia} from '@shopify/react-native-skia';
import {decodeCompositionFrame} from '../src/utils/compositionFrame';

jest.mock('@shopify/react-native-skia', () => ({
  AlphaType: {Opaque: 1},
  ColorType: {RGBA_8888: 4},
  Skia: {Image: {MakeImageFromEncoded: jest.fn()}, Surface: {Make: jest.fn()}},
}));

test.each([true, false])('uses a CPU surface and releases it after a frame read (valid=%s)', valid => {
  const image = {width: () => 512, height: () => 256, dispose: jest.fn()};
  const canvas = {
    scale: jest.fn(), drawImage: jest.fn(),
    readPixels: () => valid ? new Uint8Array(128 * 64 * 4).fill(120) : null,
  };
  const surface = {getCanvas: () => canvas, dispose: jest.fn()};
  (Skia.Image.MakeImageFromEncoded as jest.Mock).mockReturnValue(image);
  (Skia.Surface.Make as jest.Mock).mockReturnValue(surface);
  const result = decodeCompositionFrame({} as Parameters<typeof decodeCompositionFrame>[0]);
  expect(Skia.Surface.Make).toHaveBeenCalledWith(128, 64);
  expect(canvas.scale).toHaveBeenCalledWith(.25, .25);
  if (valid) {
    expect(result).toMatchObject({width: 128, height: 64, filmLight: {brightness: 120}});
  } else {
    expect(result).toBeNull();
  }
  expect(surface.dispose).toHaveBeenCalledTimes(1);
  expect(image.dispose).toHaveBeenCalledTimes(1);
});
