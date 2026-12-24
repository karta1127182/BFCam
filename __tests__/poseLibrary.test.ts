import AsyncStorage from '@react-native-async-storage/async-storage';
import * as android from '../src/store/poseLibrary';
import * as ios from '../apps/BFCamExpo/src/store/poseLibrary';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../apps/BFCamExpo/node_modules/@react-native-async-storage/async-storage', () =>
  jest.requireMock('@react-native-async-storage/async-storage'));

for (const [platform, library] of [['Android', android], ['iOS', ios]] as const) {
  it(platform + ' preserves earlier favorites during cold start and rapid taps', async () => {
    let respond!: (value: string) => void;
    jest.mocked(AsyncStorage.getItem).mockReturnValueOnce(new Promise(resolve => {respond = resolve;}));
    jest.mocked(AsyncStorage.setItem).mockClear();
    const pending = [library.toggleFavoritePose('A'), library.toggleFavoritePose('B'), library.toggleFavoritePose('A')];
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    respond('["A",123,"C","C",""]');
    await Promise.all(pending);
    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@bfcam/favorite-poses/v1', '["B","C"]');
    await Promise.all([library.toggleFavoritePose('C'), library.toggleFavoritePose('D')]);
    expect(AsyncStorage.setItem).toHaveBeenLastCalledWith('@bfcam/favorite-poses/v1', '["D","B"]');
  });

  it(platform + ' never writes an empty library after a failed read and keeps 12 recent poses', async () => {
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('read failed'))
      .mockResolvedValueOnce(JSON.stringify(Array.from({length: 12}, (_, i) => String(i))));
    jest.mocked(AsyncStorage.setItem).mockClear();
    await library.rememberPose('A');
    expect(AsyncStorage.setItem).not.toHaveBeenCalled();
    await library.rememberPose('A');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@bfcam/recent-poses/v1',
      JSON.stringify(['A', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10']));
    jest.mocked(AsyncStorage.setItem).mockClear();
    await library.rememberPose('B');
    expect(AsyncStorage.setItem).toHaveBeenCalledWith('@bfcam/recent-poses/v1',
      JSON.stringify(['B', 'A', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9']));
    await library.rememberPose('B');
    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
  });
}

for (const [platform, library] of [['Android', android], ['iOS', ios]] as const) {
  it(platform + ' restores the removed favorite in place and ignores duplicate undo', async () => {
    jest.mocked(AsyncStorage.getItem).mockResolvedValue(null);
    await library.toggleFavoritePose('one');
    await library.toggleFavoritePose('two');
    await library.toggleFavoritePose('three');
    await library.toggleFavoritePose('two');
    jest.mocked(AsyncStorage.setItem).mockClear();
    await library.restoreFavoritePose('two', 1);
    await library.restoreFavoritePose('two', 1);
    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(1);
    const ids = JSON.parse(jest.mocked(AsyncStorage.setItem).mock.calls[0][1]);
    expect(ids.slice(0, 3)).toEqual(['three', 'two', 'one']);
  });
}
