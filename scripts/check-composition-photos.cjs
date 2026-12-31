// CMP-011. Local files only. See docs/composition-photo-qa.md.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const {execFileSync} = require('node:child_process');
require.extensions['.ts'] = (module, filename) => module._compile(ts.transpileModule(
  fs.readFileSync(filename, 'utf8'), {compilerOptions: {module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022, esModuleInterop: true}}).outputText, filename);
require.extensions['.png'] = (module, filename) => {module.exports = filename;};
const all = process.argv[3] === "--all";
const survey = !all && process.argv[3] && JSON.parse(fs.readFileSync(process.argv[3], 'utf8'));
const cases = survey ? Object.fromEntries(survey.map(row => [row.id, row.target])) : {
  '20250730-dpufg': 's-curve', 34145752: 'horizon', 5748392: 'reflection',
  38242916: 'symmetry', 37044901: 'frame', 17431281: 'diagonal', 13024591: 'rule-of-thirds',
  9936984: 'not-s-curve', 30325388: 'layered-landscape', 14189342: 'leading-lines', 33381235: 'minimal-space',
};
if (all) {
  for (const file of ['composition-survey', 'composition-extra']) {
    for (const row of require('../docs/' + file + '.json')) {
      assert.ok(!Object.hasOwn(cases, row.id), row.id);
      cases[row.id] = row.target;
    }
  }
}
const directory = process.argv[2];
if (!directory) throw new Error('Provide the fixture directory');
const images = JSON.parse(execFileSync(process.env.PYTHON || 'python3', ['-c', `
from PIL import Image, ImageOps
from pathlib import Path
import json, sys
out = {}
for key in sys.argv[2:]:
    with Image.open(Path(sys.argv[1]) / (key + '.jpg')) as photo:
        im = ImageOps.exif_transpose(photo)
        size = tuple(round(128 * n / max(im.size)) for n in im.size)
        out[key] = [dict(width=size[0], height=size[1], pixels=list(im.resize(size, mode).convert('L').getdata()))
                    for mode in (0, 2, 1)]
print(json.dumps(out))
`, directory, ...Object.keys(cases)], {encoding: 'utf8', maxBuffer: 64 * 1024 * 1024}));
const engines = ['../src', '../apps/BFCamExpo/src'].map(root => ({
  templates: require(root + '/templates').compositionTemplates,
  recommend: require(root + '/utils/subjectComposition').buildSubjectRecommendations,
  rank: require(root + '/utils/geometryComposition').rankLineCompositions,
  fit: require(root + '/utils/backgroundReference').fitBackground,
  orient: require(root + '/utils/compositionMirror').orientComposition,
}));
const ids = engines[0].templates.map(t => t.id);
assert.deepEqual(engines[1].templates.map(t => t.id).sort(), [...ids].sort());
if (all) for (const id of ids) assert.ok(Object.values(cases).includes(id), id);
const totals = Object.fromEntries(ids.map(id => [id, {first: 0, topTwo: 0, previews: 0}]));
function checkPreview(engine, geometryImage, flipped) {
  const fits = engine.rank(geometryImage);
  return ids.map(id => {
    const template = engine.templates.find(t => t.id === id);
    const view = engine.fit(engine.orient(template, flipped), {uri: null, fits});
    assert.equal(view.id, template.id);
    assert.ok(view.guides.length > 0, template.id);
    for (const guide of view.guides) {
      assert.ok(['line', 'rect', 'path'].includes(guide.type));
      const coordinates = guide.type === 'path' ? [guide, ...guide.curves] : [guide];
      for (const point of coordinates) for (const value of Object.values(point)) {
        if (typeof value === 'number') assert.ok(Number.isFinite(value), template.id);
      }
    }
    return [view.guides, view.silhouette];
  });
}
for (const [key, expected] of Object.entries(cases)) {
  const results = [];
  for (const sample of images[key]) for (const flipped of [false, true]) {
    const {width, height} = sample;
    const geometryImage = flipped ? {width, height, pixels: sample.pixels.map((_, i) =>
      sample.pixels[i + width - 1 - 2 * (i % width)])} : sample;
    const ranked = engines.map(({templates, recommend, rank, fit, orient}) => {
      const input = {width, height, geometryImage, faces: [], labels: [], objects: [], pose: null, mirrored: false};
      const items = recommend(input);
      if (!survey && key === '20250730-dpufg') {
        const fits = rank(geometryImage);
        assert.equal(items[0].mirrorComposition, flipped);
        const original = orient(templates[items[0].templateIndex], flipped);
        const guide = fit(original, {uri: null, fits}).guides[0];
        assert.equal(guide.type, 'path');
        assert.ok(guide.curves.length > 2);
        const xs = guide.curves.map(c => flipped ? 1 - c.endX : c.endX);
        assert.ok(Math.min(...xs.slice(2, 6)) < .55 && Math.max(...xs.slice(7, 12)) > .8);
      }
      return items.map(item => templates[item.templateIndex].id);
    });
    assert.deepEqual(ranked[0], ranked[1], key);
    const choices = ranked[0];
    if (all) {
      if (['6453462', '12662756', '11408637'].includes(key)) {
        assert.ok(!choices.includes('s-curve'), key);
      }
      // Nearest-neighbor sampling loses the narrow cross-frame lane.
      if (key === '19011634' && sample !== images[key][0]) {
        assert.equal(choices[0], 's-curve', key);
      }
      const views = engines.map(engine => checkPreview(engine, geometryImage, flipped));
      assert.deepEqual(views[0], views[1], key);
      for (const id of ids) totals[id].previews++;
      if (choices.length) totals[choices[0]].first++;
      for (const id of choices.slice(0, 2)) totals[id].topTwo++;
    }
    if (survey || all) {
      results.push(choices.slice(0, 2).join('/') || '-');
      continue;
    }
    assert.equal(choices.includes('s-curve'), expected === 's-curve', key);
    if (expected !== 'not-s-curve') assert.ok(choices.slice(0, 2).includes(expected), key + ' ' + choices);
    results.push(choices[0] || '-');
  }
  console.log(key, results.join(' '));
}
if (all) console.log(JSON.stringify(totals));
