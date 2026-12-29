// Run the actual callbacks with stand-ins for React refs and the native alert.
// This checks the exit policy without a camera, device, or photo-library access.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const {runInNewContext} = require('node:vm');
const ts = require('typescript');

function editorExit(platform) {
  const ios = platform === 'iOS';
  const path = join(__dirname, '..', ios ? 'apps/BFCamExpo' : '', 'src/screens/EditorScreen/EditorScreen.tsx');
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
  const editor = source.statements.find(node => ts.isFunctionDeclaration(node) && node.name?.text === 'EditorScreen');
  const vars = new Map(editor.body.statements.filter(ts.isVariableStatement)
    .flatMap(statement => statement.declarationList.declarations.map(decl => [decl.name.getText(source), decl.initializer])));
  const call = vars.get(ios ? 'requestCancel' : 'requestDiscard');
  assert.equal(call.expression.getText(source), 'useCallback');
  const dirty = ios ? 'const hasUnsavedChanges = ' + vars.get('hasUnsavedChanges').getText(source) + ';' : '';
  return context => runInNewContext(dirty + '(' + call.arguments[0].getText(source) + ')', context);
}

for (const platform of ['Android', 'iOS']) {
  const createExit = editorExit(platform);
  for (const [scenario, overrides, result] of [
    ['new capture', {}, 'confirm'],
    ['restored draft', {initialDraft: {}}, 'confirm'],
    ['restored import', {initialDraft: {}, importedPhoto: true}, 'confirm'],
    ['unchanged import', {importedPhoto: true}, 'exit'],
    ['edited import', {importedPhoto: true, edit: {cropAspect: '1:1'}}, 'confirm'],
    ['quality change', {importedPhoto: true, exportQuality: 85}, 'confirm'],
    ['metadata change', {importedPhoto: true, preserveMetadata: true}, 'confirm'],
    ['save in progress', {saving: true}, 'block'],
    ['share in progress', {sharing: true}, 'block'],
    ['preparing export', {submitting: {current: true}, submittingExport: {current: true}}, 'block'],
  ]) {
    test(platform + ' editor exit: ' + scenario, () => {
      const prompts = [];
      let exits = 0;
      const initialState = {};
      const exit = createExit({
        Alert: {alert: (_title, _body, actions) => prompts.push(actions)}, onCancel: () => exits++,
        initialState, edit: initialState, saving: false, sharing: false, importedPhoto: false,
        initialDraft: null, submitting: {}, submittingExport: {}, closed: {}, discardPromptOpen: {},
        exportQuality: 95, initialExportQuality: 95, exportMaxDimension: null, initialExportMaxDimension: null,
        preserveMetadata: false, initialPreserveMetadata: false, includeLocation: false, initialIncludeLocation: false,
        ...overrides,
      });
      exit();
      assert.equal(exits, result === 'exit' ? 1 : 0);
      assert.equal(prompts.length, result === 'confirm' ? 1 : 0);
      if (result !== 'confirm') return;
      exit();
      assert.equal(prompts.length, 1);
      prompts[0].find(button => button.style === 'cancel').onPress();
      assert.equal(exits, 0);
      exit();
      prompts[1].find(button => button.style === 'destructive').onPress();
      assert.equal(exits, 1);
    });
  }
}
