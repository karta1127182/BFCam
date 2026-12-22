import {AlphaType, ColorType, Skia, type SkData} from '@shopify/react-native-skia';
import type {GrayImage} from './geometryComposition';

export function decodeCompositionFrame(data: SkData): GrayImage | null {
  const image = Skia.Image.MakeImageFromEncoded(data);
  if (!image) return null;
  try {
    const scale = 128 / Math.max(image.width(), image.height());
    const width = Math.max(1, Math.round(image.width() * scale));
    const height = Math.max(1, Math.round(image.height() * scale));
    // CPU-only analysis avoids a GPU readback while the camera renders its preview.
    const surface = Skia.Surface.Make(width, height);
    if (!surface) return null;
    try {
      const canvas = surface.getCanvas();
      canvas.scale(width / image.width(), height / image.height());
      canvas.drawImage(image, 0, 0);
      const rgba = canvas.readPixels(0, 0, {width, height, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Opaque});
      if (!rgba || rgba.length !== width * height * 4) return null;
      const warmth = new Uint8Array(width * height);
      let brightness = 0, cast = 0, sky = 0;
      const pixels = Array.from({length: width * height}, (_, index) => {
        const offset = index * 4;
        const red = rgba[offset];
        const green = rgba[offset + 1];
        const blue = rgba[offset + 2];
        warmth[index] = red > 110 && green > 65 && red >= green - 8 && green - blue >= 18 && red - blue >= 36 ? 1 : 0;
        const value = Math.round(.299 * red + .587 * green + .114 * blue);
        brightness += value;
        cast += red - blue;
        if (index < width * height / 2 && blue > 145 && blue - red > 35 && green > red && blue > green) sky++;
        return value;
      });
      const n = pixels.length;
      return {width, height, pixels, warmth, filmLight: {brightness: brightness / n, warmth: cast / n, sky: 2 * sky / n}};
    } finally {
      surface.dispose();
    }
  } finally {
    image.dispose();
  }
}
export async function readCompositionFrame(uri: string): Promise<GrayImage | null> {
  try {
    const data = await Skia.Data.fromURI(uri);
    try {
      return decodeCompositionFrame(data);
    } finally {
      data.dispose();
    }
  } catch {
    return null;
  }
}
