import React from 'react';
import {act, create, type ReactTestRenderer} from 'react-test-renderer';
import {Linking} from 'react-native';
import {CameraPermission} from '../src/components/Camera/CameraPermission';
import {Pressable} from '../src/i18n/components';

jest.mock('react-native-safe-area-context', () => ({SafeAreaView: 'SafeAreaView'}));

it('routes camera requests, settings and optional import, disabling actions while busy', async () => {
  const settings = jest.spyOn(Linking, 'openSettings').mockResolvedValue(undefined);
  const onRequest = jest.fn();
  const onImport = jest.fn();
  let tree!: ReactTestRenderer;
  try {
    await act(async () => {
      tree = create(<CameraPermission canRequest busy={false} onRequest={onRequest} />);
    });
    const buttons = () => tree.root.findAllByType(Pressable);
    expect(buttons()).toHaveLength(1);
    buttons()[0].props.onPress();
    expect(onRequest).toHaveBeenCalledTimes(1);
    expect(settings).not.toHaveBeenCalled();
    for (const busy of [false, true]) {
      await act(async () => {
        tree.update(<CameraPermission canRequest={false} busy={busy} onRequest={onRequest} onImport={onImport} />);
      });
      expect(buttons().map(button => button.props.disabled)).toEqual([busy, busy]);
      if (!busy) {
        buttons()[0].props.onPress();
        buttons()[1].props.onPress();
        expect(settings).toHaveBeenCalledTimes(1);
        expect(onImport).toHaveBeenCalledTimes(1);
      }
    }
  } finally {
    settings.mockRestore();
    await act(async () => tree?.unmount());
  }
});
