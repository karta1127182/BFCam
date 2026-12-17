// Run with node --test scripts/check-film.cjs (Node 22.18+).
const {test} = require('node:test');
const assert = require('node:assert/strict');
const init = require('canvaskit-wasm');
const {filmStocks, filmSource, filmUniforms} = require('../src/filters/film.ts');
const ios = require('../apps/BFCamExpo/src/filters/film.ts');

test('the two platforms use the same shader and colour cubes', () => {
  assert.equal(ios.filmSource, filmSource);
  assert.deepEqual(ios.filmStocks, filmStocks);
});

test('Skia renders sixteen distinct, deterministic looks and scales their intensity', async () => {
  const sk = await init();
  const effect = sk.RuntimeEffect.Make(filmSource);
  assert.ok(effect);
  const width = 64, height = 48;
  const info = {width, height, colorType: sk.ColorType.RGBA_8888,
    alphaType: sk.AlphaType.Unpremul, colorSpace: sk.ColorSpace.SRGB};
  const pixels = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      pixels.set(y < 16 ? [x*4,x*4,x*4,255] : y < 32 ? [198,145,119,255] :
        x < 32 ? [23,44,62,255] : [255,248,236,255], (y*width+x)*4);
    }
  }
  const image = sk.MakeImage(info, pixels, width*4);
  const input = image.makeShaderOptions(sk.TileMode.Clamp, sk.TileMode.Clamp, sk.FilterMode.Linear, sk.MipmapMode.None);
  const surface = sk.MakeSurface(width, height);
  const paint = new sk.Paint();
  function render(stock, strength) {
    const uniforms = Object.values(filmUniforms({stock, strength}, width, height)).flat();
    assert.equal(uniforms.length, effect.getUniformFloatCount());
    const shader = effect.makeShaderWithChildren(uniforms, [input]);
    paint.setShader(shader);
    surface.getCanvas().drawPaint(paint);
    shader.delete();
    return surface.getCanvas().readPixels(0, 0, info);
  }
  try {
    const looks = new Map();
    for (const stock of filmStocks) {
      const zero = render(stock, 0), mid = render(stock, .5), full = render(stock, 1);
      assert.deepEqual(zero, pixels);
      assert.deepEqual(render(stock, 1), full);
      assert.notDeepEqual(full, zero);
      assert.ok(mid.every((v, i) => Math.abs(v - (zero[i] + full[i])/2) <= 1));
      assert.ok(full.every((v, i) => i%4 !== 3 || v === 255));
      if (stock.name === '銀鹽 400') {
        for (let i = 0; i < full.length; i += 4) {
          assert.equal(full[i], full[i+1]);
          assert.equal(full[i], full[i+2]);
        }
      }
      // Compare average colours over broad patches so grain alone cannot distinguish looks.
      const signature = [];
      for (let y = 0; y < height; y += 16) {
        for (let x = 0; x < width; x += 16) {
          const sums = [0, 0, 0];
          for (let j = y; j < y + 16; j++) {
            for (let i = x; i < x + 16; i++) {
              for (let c = 0; c < 3; c++) sums[c] += full[4 * (j * width + i) + c];
            }
          }
          signature.push(...sums.map(v => v / 256));
        }
      }
      for (const [name, other] of looks) {
        const distance = signature.reduce((sum, v, i) => sum + Math.abs(v - other[i]), 0) / signature.length;
        assert.ok(distance > 3, stock.name + ' too similar to ' + name + ' (' + distance + ')');
      }
      looks.set(stock.name, signature);
    }
    assert.equal(looks.size, 16);
  } finally {
    [paint, surface, input, image, effect].forEach(item => item.delete());
  }
});
