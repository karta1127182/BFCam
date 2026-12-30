// Run with node scripts/check-skin-smoothing.cjs. Exercise the actual SkSL on a CPU surface.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const init = require('canvaskit-wasm');
function verify(sk) {
  const source = fs.readFileSync('src/filters/skinSmoothing.ts', 'utf8');
  const shader = source.split('RuntimeEffect.Make(`')[1].split('`')[0];
  assert.ok(fs.readFileSync('apps/BFCamExpo/src/filters/skinSmoothing.ts', 'utf8').includes(shader));
  const effect = sk.RuntimeEffect.Make(shader, error => { throw Error(error); });
  const width = 128, height = 64;
  const info = {width, height, colorType: sk.ColorType.RGBA_8888,
    alphaType: sk.AlphaType.Opaque, colorSpace: sk.ColorSpace.SRGB};
  const pixels = new Uint8Array(width * height * 4);
  let seed = 17;
  for (let i = 0; i < width * height; i++) {
    // eslint-disable-next-line no-bitwise
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    // eslint-disable-next-line no-bitwise
    const noise = (seed >>> 24) % 25 - 12;
    const x = i % width;
    const offset = x < 64 ? noise : x < 96 ? 0 : -104;
    pixels.set([191 + offset, 144 + offset, 119 + offset, 255], i * 4);
  }
  const image = sk.MakeImage(info, pixels, width * 4);
  const input = image.makeShaderOptions(sk.TileMode.Clamp, sk.TileMode.Clamp,
    sk.FilterMode.Linear, sk.MipmapMode.None);
  const surface = sk.MakeSurface(width, height);
  const paint = new sk.Paint();
  const canvas = surface.getCanvas();
  function render(radius, amount, tone) {
    const filter = effect.makeShaderWithChildren([radius, amount, tone], [input]);
    paint.setShader(filter);
    canvas.drawPaint(paint);
    surface.flush();
    const result = canvas.readPixels(0, 0, info);
    filter.delete();
    const values = [];
    for (let y = 10; y < 54; y++) {
      for (let x = 10; x < 54; x++) values.push(result[(y * width + x) * 4 + 1]);
      for (const x of [95, 96]) {
        const i = (y * width + x) * 4;
        assert.ok(Math.abs(result[i + 1] - pixels[i + 1]) <= 1);
      }
    }
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    return Math.sqrt(values.reduce((a, b) => a + (b - mean) * (b - mean), 0) / values.length);
  }
  const base = render(4, 0, 0);
  const manual = [.2, .5, .8, 1].map(a => render(4, a, 0) / base);
  const automatic = render(6.6, .32, .896) / base;
  console.log({manual, automatic});
  assert.ok(manual.every((value, i) => value < (i ? manual[i - 1] : 1)));
  assert.ok(manual[2] < .6 && automatic < .8);
  for (const item of [paint, surface, input, image, effect]) item.delete();
}
init().then(verify).catch(error => {console.error(error); process.exitCode = 1;});
