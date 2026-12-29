import {initialAdjustments, initialGeometry} from '../src/filters';
import {loadEditorDraft, parseEditorDraft, saveEditorDraft, clearEditorDraft, type EditorDraft} from '../src/store/editorDraft';
import {markExportStarted, consumeExportRecovery, clearExportRecovery} from '../src/store/exportRecovery';
import {shutterLabel} from '../src/components/RecommendationPanel/shutterLabel';

jest.mock('@react-native-async-storage/async-storage', () => {
  const records = new Map<string, string>();
  return {
    setItem: async (key: string, value: string) => {records.set(key, value);},
    getItem: async (key: string) => records.get(key) ?? null,
    removeItem: async (key: string) => {records.delete(key);},
  };
});

const draft: EditorDraft = {
  version: 3, path: '/private/editor-draft.jpg', imported: true, photoId: 'library:original',
  edit: {filterIndex: 1, strength: .75, geometry: initialGeometry, adjustments: initialAdjustments,
    beautyIntensity: .6, oneTapEnabled: true, feather: .35, retouchByFace: {},
    healSpots: [], brushStrokes: [], warpStrokes: []},
  exportQuality: 85, exportMaxDimension: 2048, preserveMetadata: false, includeLocation: false, updatedAt: 123,
};

test('draft recovery preserves edit settings and original billing identity until discard', async () => {
  await saveEditorDraft(draft);
  expect(await loadEditorDraft()).toMatchObject(draft);
  await clearEditorDraft();
  expect(await loadEditorDraft()).toBeNull();
});

test('a stale GPS flag cannot enable location without explicit metadata permission', () => {
  expect(parseEditorDraft({...draft, includeLocation: true})?.includeLocation).toBe(false);
  expect(parseEditorDraft({...draft, preserveMetadata: true, includeLocation: true})?.includeLocation).toBe(true);
  expect(parseEditorDraft({...draft, edit: {...draft.edit, filterIndex: -1}})).toBeNull();
  expect(parseEditorDraft({...draft, edit: {...draft.edit, feather: 10, beautyIntensity: -2}})?.edit)
    .toMatchObject({feather: 1, beautyIntensity: 0});
});

test.each(['save', 'share'] as const)('interrupted %s is reported once, completed operations never prompt', async operation => {
  await markExportStarted(operation, draft.path);
  expect(await consumeExportRecovery()).toMatchObject({operation, sourcePath: draft.path});
  expect(await consumeExportRecovery()).toBeNull();
  await markExportStarted(operation, draft.path);
  await clearExportRecovery();
  expect(await consumeExportRecovery()).toBeNull();
});

test('couples and groups are labelled manual shutter', () => {
  expect(shutterLabel('ref-couple-guide-01')).toBe('手動快門');
  expect(shutterLabel('ref-quartet-selfie')).toBe('手動快門');
});
