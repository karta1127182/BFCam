import React, {useSyncExternalStore} from 'react';
import {StyleSheet} from 'react-native';
import {ScanLine, Unplug} from 'lucide-react-native';
import {Pressable} from '../../i18n/components';
import type {RemoteAction, RemoteCameraState} from './RemoteCameraViewer';

export type RemoteSessionControls = {
  camera?: RemoteCameraState;
  outlineMirrored?: boolean;
  ready: boolean;
  autoShutterReady?: boolean;
  busy: boolean;
  adjusting: boolean;
  toggleAdjustment: () => void;
  send: (action: RemoteAction) => void;
};

export function createRemoteCameraSession() {
  let preview: React.ReactNode = null;
  let controls: RemoteSessionControls | null = null;
  let controlsKey = '';
  let scanner: (() => void) | undefined;
  const previewListeners = new Set<() => void>();
  const controlListeners = new Set<() => void>();
  return {
    getPreview: () => preview,
    toggleScanner: () => scanner?.(),
    registerScanner(action: () => void) {
      scanner = action;
      return () => {if (scanner === action) scanner = undefined;};
    },
    getControls: () => controls,
    subscribePreview(listener: () => void) {
      previewListeners.add(listener);
      return () => {previewListeners.delete(listener);};
    },
    subscribeControls(listener: () => void) {
      controlListeners.add(listener);
      return () => {controlListeners.delete(listener);};
    },
    publishPreview(next: React.ReactNode) {
      if (preview === next) return;
      preview = next;
      previewListeners.forEach(listener => listener());
    },
    publishControls(next: RemoteSessionControls | null) {
      const key = JSON.stringify(next);
      if (key === controlsKey) return;
      controlsKey = key;
      controls = next;
      controlListeners.forEach(listener => listener());
    },
  };
}

export type RemoteCameraSession = ReturnType<typeof createRemoteCameraSession>;

export function RemotePreviewSlot({session}: {session: RemoteCameraSession}) {
  const preview = useSyncExternalStore(session.subscribePreview, session.getPreview);
  return <>{preview}</>;
}


export function RemoteScannerButton({session, viewing}: {session: RemoteCameraSession; viewing: boolean}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={viewing ? '中斷遠端拍攝' : '連接拍攝手機'}
    style={styles.button} onPress={session.toggleScanner}>
    {viewing ? <Unplug color="#ffce70" size={20} /> : <ScanLine color="#ffce70" size={20} />}
  </Pressable>;
}

const styles = StyleSheet.create({
  button: {width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(17,19,22,.94)',
    alignItems: 'center', justifyContent: 'center'},
});
