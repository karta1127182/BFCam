import {saveRemotePhoto} from '../src/hooks/useRemotePhoto';
import {saveRemotePhoto as saveRemotePhotoIOS} from '../apps/BFCamExpo/src/hooks/useRemotePhoto';
import {saveEditedPhoto} from '../src/filters/saveFilteredPhoto';
import {saveEditedPhoto as renderIOS} from '../apps/BFCamExpo/src/filters/saveFilteredPhoto';
import {recordTrialPhoto, type TrialUsage} from '../src/store/premiumTrial';

jest.mock('@react-native-async-storage/async-storage', () => ({getItem: jest.fn(), setItem: jest.fn()}));
jest.mock('../src/filters/saveFilteredPhoto', () => ({saveEditedPhoto: jest.fn()}));
jest.mock('../apps/BFCamExpo/src/filters/saveFilteredPhoto', () => ({saveEditedPhoto: jest.fn()}));

const original = {index: 0, strength: 1};
const filtered = {index: 1, strength: 0.6};

describe.each([
  {platform: 'Android', save: saveRemotePhoto, render: jest.mocked(saveEditedPhoto)},
  {platform: 'iOS', save: saveRemotePhotoIOS, render: jest.mocked(renderIOS)},
])('$platform remote photo', ({save, render}) => {
  beforeEach(() => jest.clearAllMocks());

  test('sends only the finished image and never retries a saved shot when its preview fails', async () => {
    render.mockResolvedValueOnce('finished.jpg');
    const publish = jest.fn(async () => ({photoId: 'one', addedToAlbum: true}));
    const record = jest.fn(async () => {});
    const preview = jest.fn(async () => {throw new Error('disconnected');});
    const cleanup = jest.fn();
    await expect(save('raw.jpg', filtered, publish, record, cleanup, preview)).resolves.toEqual({addedToAlbum: true, recorded: true});
    expect(preview).toHaveBeenCalledWith('finished.jpg');
    expect(publish).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledTimes(1);
    expect(cleanup).toHaveBeenCalledWith('finished.jpg');
  });

  test('consecutive unfiltered shots save original files and count only after each write', async () => {
    let usage: TrialUsage = {photoIds: []};
    const publish = jest.fn(async (path: string) => {
      expect(usage.photoIds).toHaveLength(path === 'first.jpg' ? 0 : 1);
      return {photoId: 'library:' + path, addedToAlbum: true};
    });
    const record = async (id: string) => { usage = recordTrialPhoto(usage, id); };
    const remove = jest.fn();
    for (const path of ['first.jpg', 'second.jpg']) {
      await expect(save(path, original, publish, record, remove)).resolves.toEqual({addedToAlbum: true, recorded: true});
    }
    expect(publish).toHaveBeenCalledTimes(2);
    expect(render).not.toHaveBeenCalled();
    expect(remove).not.toHaveBeenCalled();
    await record('library:first.jpg');
    expect(usage.photoIds).toEqual(['library:first.jpg', 'library:second.jpg']);
  });

  test('render the selected film once and keep the source for retry if publishing fails', async () => {
    render.mockResolvedValueOnce('filtered.jpg');
    const publish = jest.fn().mockRejectedValue(new Error('disk full'));
    const record = jest.fn();
    const remove = jest.fn();
    await expect(save('original.jpg', filtered, publish, record, remove)).rejects.toThrow('disk full');
    expect(render).toHaveBeenCalledTimes(1);
    expect(render.mock.calls[0][4]).toMatchObject({film: {strength: 0.6}, quality: 100, maxDimension: null});
    expect(publish).toHaveBeenCalledWith('filtered.jpg');
    expect(record).not.toHaveBeenCalled();
    expect(remove.mock.calls).toEqual([['filtered.jpg']]);
  });

  test('a saved asset is never published twice when album grouping or accounting fails', async () => {
    const publish = jest.fn().mockResolvedValue({photoId: 'library:asset:1', addedToAlbum: false});
    const record = jest.fn().mockRejectedValue(new Error('offline'));
    await expect(save('photo.jpg', original, publish, record, jest.fn())).resolves.toEqual({addedToAlbum: false, recorded: false});
    expect(publish).toHaveBeenCalledTimes(1);
    expect(record).toHaveBeenCalledWith('library:asset:1');
  });
});
