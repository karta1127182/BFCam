// Run with node --test scripts/check-film.cjs (Node 22.18+).
const {test} = require('node:test');
const assert = require('node:assert/strict');
const init = require('canvaskit-wasm');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (module, filename) => module._compile(
  ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022},
  }).outputText, filename);
const {filmSource, filmUniforms} = require('../src/filters/film.ts');
const {filters} = require('../src/filters/index.ts');
const {filters: iosFilters} = require('../apps/BFCamExpo/src/filters/index.ts');
const ios = require('../apps/BFCamExpo/src/filters/film.ts');

test('the two platforms use the same shader and photo grades', () => {
  assert.equal(ios.filmSource, filmSource);
  assert.deepEqual(iosFilters, filters);
});

test('Skia renders all 101 looks, preserving alpha and scaling intensity', async () => {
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
  function render(stock, strength, source = input) {
    const uniforms = Object.values(filmUniforms({stock, strength}, width, height)).flat();
    assert.equal(uniforms.length, effect.getUniformFloatCount());
    const shader = effect.makeShaderWithChildren(uniforms, [source]);
    paint.setShader(shader);
    surface.getCanvas().drawPaint(paint);
    shader.delete();
    return surface.getCanvas().readPixels(0, 0, info);
  }
  try {
    const highContrast = render(filters.find(filter => filter.name === '高對比'), 1);
    // A steep grade retains multiple steps at both ends of a neutral ramp.
    for (const ramp of [highContrast.slice(0, 48), highContrast.slice(52 * 4, 64 * 4)]) {
      const tones = [...ramp].filter((_, i) => i % 4 === 0);
      assert.ok(new Set(tones).size >= 8, 'the extreme tones should retain detail');
      assert.ok(tones.every((tone, i) => i === 0 || tone >= tones[i - 1]));
    }
    const translucentPixels = Uint8Array.from(pixels, (value, i) => i % 4 === 3 ? Math.floor(i / 4) % 256 : value);
    const translucent = sk.MakeImage(info, translucentPixels, width * 4);
    const translucentShader = translucent.makeShaderOptions(sk.TileMode.Clamp, sk.TileMode.Clamp, sk.FilterMode.Linear, sk.MipmapMode.None);
    try {
      surface.getCanvas().clear(sk.TRANSPARENT);
      const graded = render(filters[6], 1, translucentShader);
      assert.ok(graded.every((value, i) => i % 4 !== 3 || value === translucentPixels[i]));
    } finally {
      translucentShader.delete();
      translucent.delete();
    }
    // Average the centre of each patch to separate tonal detail from grain and corner falloff.
    const patches = [[12,12,12], [36,36,36], [72,44,32], [138,91,71],
      [198,145,119], [231,187,162], [218,218,218], [248,248,248]];
    const chart = Uint8Array.from(pixels, (_, i) => {
      const x = Math.floor(i / 4) % width;
      return i % 4 === 3 ? 255 : patches[Math.floor(x / 8)][i % 4];
    });
    const chartImage = sk.MakeImage(info, chart, width * 4);
    const chartInput = chartImage.makeShaderOptions(sk.TileMode.Clamp, sk.TileMode.Clamp, sk.FilterMode.Linear, sk.MipmapMode.None);
    try {
      for (const stock of filters.slice(94)) {
        const rgb = render(stock, 1, chartInput);
        const samples = patches.map((_, n) => [0,1,2].map(c => {
          let total = 0;
          for (let y = 16; y < 32; y++) for (let x = 2; x < 6; x++) total += rgb[(y*width + 8*n + x)*4 + c];
          return total / 64;
        }));
        const luminance = samples.map(([r,g,b]) => .2126*r + .7152*g + .0722*b);
        assert.ok(luminance[1] - luminance[0] > 6, stock.name + ' lost dark detail');
        assert.ok(luminance[7] - luminance[6] > 6, stock.name + ' lost highlight detail');
        samples.slice(2,6).forEach(([r,g,b], i) => {
          assert.ok(luminance[i+2] > luminance[i+1], stock.name + ' tone reversal');
          if (!stock.mono) assert.ok(r > g && r > b, stock.name + ' skin hue reversal');
        });
      }
    } finally {
      chartInput.delete();
      chartImage.delete();
    }
    const looks = new Map();
    const rendered = new Set();
    for (const stock of filters.slice(1)) {
      const zero = render(stock, 0), mid = render(stock, .5), full = render(stock, 1);
      assert.deepEqual(zero, pixels);
      assert.deepEqual(render(stock, 1), full);
      assert.notDeepEqual(full, zero);
      assert.ok(mid.every((v, i) => Math.abs(v - (zero[i] + full[i])/2) <= 1));
      assert.ok(full.every((v, i) => i%4 !== 3 || v === 255));
      const result = Buffer.from(full).toString('base64');
      assert.ok(!rendered.has(result), stock.name + ' produced an identical image');
      rendered.add(result);
      if (stock.mono) {
        for (let i = 0; i < full.length; i += 4) {
          assert.equal(full[i], full[i+1]);
          assert.equal(full[i], full[i+2]);
        }
      }
      if (stock.category !== '底片') continue;
      // Compare average colours over broad patches so grain alone cannot distinguish film stocks.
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
    assert.equal(looks.size, 24);
    assert.equal(rendered.size, 101);
  } finally {
    [paint, surface, input, image, effect].forEach(item => item.delete());
  }
});
