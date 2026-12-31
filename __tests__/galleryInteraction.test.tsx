import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {FlatList, Modal} from 'react-native';
import {LibraryPicker} from '../apps/BFCamExpo/src/components/Camera/LibraryAndOnboarding';

const mockPage = jest.fn();
const mockImport = jest.fn();
const mockPermission = jest.fn();
jest.mock('../apps/BFCamExpo/node_modules/react', () => jest.requireActual('react'));
jest.mock('../apps/BFCamExpo/node_modules/react-native', () => jest.requireActual('react-native'));
jest.mock('../apps/BFCamExpo/src/i18n/components', () => jest.requireActual('react-native'));
jest.mock('../apps/BFCamExpo/node_modules/react-native-safe-area-context', () => ({SafeAreaProvider: 'Provider', SafeAreaView: 'Safe'}));
jest.mock('../apps/BFCamExpo/node_modules/lucide-react-native/dist/esm/lucide-react-native.mjs', () => ({}));
jest.mock('../apps/BFCamExpo/node_modules/expo-image', () => ({Image: 'Image'}));
jest.mock('../apps/BFCamExpo/node_modules/expo-media-library/build/legacy/index.js', () => ({
  MediaType: {photo: 'photo'}, SortBy: {creationTime: 'time'},
  requestPermissionsAsync: () => mockPermission(),
  getAssetsAsync: () => mockPage(),
  getAssetInfoAsync: () => mockImport(),
}));

test('closing during a slow page load cannot replace a reopened gallery with stale photos', async () => {
  let finish!: (result: object) => void;
  mockPermission.mockResolvedValue({granted: true});
  mockPage.mockReturnValueOnce(new Promise(resolve => {finish = resolve;}))
    .mockResolvedValueOnce({assets: [{id: 'new', filename: 'new.jpg'}]});
  let tree!: ReactTestRenderer;
  const close = jest.fn();
  await act(async () => {tree = create(<LibraryPicker visible onPick={jest.fn()} onClose={close} />);});
  const modal = () => tree.root.findByType(Modal).props;
  await act(async () => modal().onShow());
  await act(async () => modal().onRequestClose());
  expect(close).toHaveBeenCalledTimes(1);
  await act(async () => modal().onShow());
  await act(async () => finish({assets: [{id: 'old'}]}));
  expect(tree.root.findByType(FlatList).props.data.map((x: {id: string}) => x.id)).toEqual(['new']);
  await act(async () => tree.unmount());
});

test('an import shows progress and commits once despite rapid taps and back', async () => {
  let finish!: (result: object) => void;
  mockPermission.mockResolvedValue({granted: true});
  mockPage.mockResolvedValue({assets: [{id: 'a', filename: 'photo.jpg'}]});
  mockImport.mockReturnValueOnce(new Promise(resolve => {finish = resolve;}));
  const close = jest.fn(), pick = jest.fn();
  let tree!: ReactTestRenderer;
  await act(async () => {tree = create(<LibraryPicker visible onPick={pick} onClose={close} />);});
  const modal = () => tree.root.findByType(Modal).props;
  await act(async () => modal().onShow());
  const list = tree.root.findByType(FlatList).props;
  const button = list.renderItem({item: list.data[0]});
  expect(button.props.accessibilityLabel).toBe("photo.jpg");
  await act(async () => {button.props.onPress(); button.props.onPress(); modal().onRequestClose();});
  expect(mockImport).toHaveBeenCalledTimes(1);
  expect(close).not.toHaveBeenCalled();
  expect(tree.root.findAllByProps({children: '正在匯入照片…'}).length).toBeGreaterThan(0);
  await act(async () => finish({localUri: 'file://a'}));
  expect(pick).toHaveBeenCalledWith('file://a', 'a');
  expect(close).toHaveBeenCalledTimes(1);
  await act(async () => tree.unmount());
});
