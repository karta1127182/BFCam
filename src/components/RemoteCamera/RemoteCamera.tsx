import type {RemoteAction, RemoteCameraState, RemoteOutline, RemoteViewerTransport} from './RemoteCameraViewer';
import type {Guide} from '../../types/composition';
import React, {useEffect, useRef, useState} from 'react';
import {AppState, DeviceEventEmitter, Modal, NativeModules, Pressable, ScrollView, StyleSheet} from 'react-native';
import {Radio} from 'lucide-react-native';
import Svg, {Path} from 'react-native-svg';
import {Alert, Text, View} from '../../i18n/components';

type Pairing = {id: string; url: string; qrPath: string; qrSize: number};

type RemoteCameraModule = RemoteViewerTransport & {
  start(): Promise<Pairing>;
  stop(): void;
  updateFrame(jpeg: string | null, frameZoom: number | null, guides: string, outline: string, cameraState: string): Promise<RemoteAction | null>;
};

export const remoteCamera = NativeModules.BFCamRemoteCamera as RemoteCameraModule | undefined;

export function RemoteCamera({active: enabled, children, scannerAction, viewing, sample, capture, guides, readOutline, cameraState, onAdjustment}: {
  active: boolean;
  children: (action: React.ReactNode) => React.ReactNode;
  scannerAction: React.ReactNode;
  viewing: boolean;
  guides: Guide[];
  readOutline: () => RemoteOutline | null;
  cameraState: RemoteCameraState;
  onAdjustment: (action: Exclude<RemoteAction, 'shutter'>) => void;
  sample: () => Promise<{jpeg: string; zoom: number | null} | null>;
  capture: () => Promise<void>;
}) {
  const [inBackground, setInBackground] = useState(AppState.currentState === 'background');
  const active = enabled && !inBackground;
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'background' || state === 'active') setInBackground(state === 'background');
    });
    return () => subscription.remove();
  }, []);
  const [pairing, setPairing] = useState<Pairing>();
  const [showPairing, setShowPairing] = useState(false);
  const [opening, setOpening] = useState(false);
  const generation = useRef(0);
  const guideData = useRef('[]');
  useEffect(() => {guideData.current = JSON.stringify(guides);}, [guides]);
  const callbacks = useRef({sample, capture, readOutline, cameraState, onAdjustment});
  callbacks.current = {sample, capture, readOutline, cameraState, onAdjustment};

  useEffect(() => {
    if (!active) {
      setPairing(undefined);
      setShowPairing(false);
      setOpening(false);
    }
    return () => {
      generation.current += 1;
      remoteCamera?.stop();
    };
  }, [active]);

  useEffect(() => {
    if (!remoteCamera || !active || !pairing) return;
    const camera = remoteCamera;
    let stopped = false;
    const current = generation.current;
    let next: ReturnType<typeof setTimeout>;
    const zoomEvents = DeviceEventEmitter.addListener('BFCamRemoteZoom', (event: {sessionId: string; action: `zoom/${number}`}) => {
      if (!stopped && current === generation.current && event.sessionId === pairing.id) {
        callbacks.current.onAdjustment(event.action);
      }
    });
    const update = async () => {
      const started = Date.now();
      try {
        const frame = await callbacks.current.sample().catch(() => null);
        if (stopped || current !== generation.current) return;
        const command = await camera.updateFrame(frame?.jpeg ?? null, frame?.zoom ?? null, guideData.current, JSON.stringify(callbacks.current.readOutline()), JSON.stringify(callbacks.current.cameraState).replace(/[^\x20-\x7e]/g,
          character => '\\u' + character.charCodeAt(0).toString(16).padStart(4, '0')));
        if (!stopped && current === generation.current && command) {
          if (command === 'shutter') await callbacks.current.capture();
          else callbacks.current.onAdjustment(command);
        }
      } catch {
        if (!stopped && current === generation.current) next = setTimeout(update, 500);
        return;
      }
      if (!stopped && current === generation.current) next = setTimeout(update, Math.max(0, 60 - (Date.now() - started)));
    };
    update();
    return () => {
      stopped = true;
      clearTimeout(next);
      zoomEvents.remove();
    };
  }, [active, pairing]);

  if (!active || !remoteCamera) return <>{children(null)}{null}</>;
  const open = () => {
    const current = generation.current;
    Alert.alert('開啟遠端拍攝？', '請使用信任的 Wi-Fi。另一支手機可用 BFCam 掃碼觀看取景及拍照，區網傳輸未加密。', [
      {text: '取消', style: 'cancel'},
      {text: '開啟', onPress: async () => {
        if (current !== generation.current) return;
        setOpening(true);
        try {
          const details = await remoteCamera.start();
          if (current !== generation.current) return;
          setPairing(details);
          setShowPairing(true);
        } catch {
          if (current === generation.current) Alert.alert('無法開啟遠端拍攝', '請確認這支手機已連上 Wi-Fi。');
        } finally {
          if (current === generation.current) setOpening(false);
        }
      }},
    ]);
  };

  const controls = <View pointerEvents="box-none" style={styles.actions}>
    {pairing ? <>
      <Pressable accessibilityRole="button" style={styles.icon}
        accessibilityLabel="遠端拍攝中，顯示配對 QR code" onPress={() => setShowPairing(true)}>
        <Radio size={22} color="#ffce70" />
      </Pressable>
    </> : <>
      {scannerAction}
      {!viewing && <Pressable accessibilityRole="button" style={styles.icon} disabled={opening}
        accessibilityLabel={opening ? '正在開啟遠端拍攝' : '遠端拍攝'} onPress={open}>
        <Radio size={22} color={opening ? '#929292' : '#fff'} />
      </Pressable>}
    </>}
  </View>;

  return <>
    {children(controls)}
    {pairing && (
      <Modal transparent visible={showPairing} supportedOrientations={['portrait', 'landscape-left', 'landscape-right']} onRequestClose={() => setShowPairing(false)}>
        <ScrollView style={styles.backdrop} contentContainerStyle={styles.backdropContent}>
          <View style={styles.dialog}>
            <Text style={styles.title}>掃描配對</Text>
            <Text style={styles.instructions}>請在同一個 Wi-Fi 的另一支手機上，用 BFCam 的「連接拍攝手機」掃碼。</Text>
            <View style={styles.qr} accessibilityLabel="遠端拍攝配對 QR code">
              <Svg width={200} height={200} viewBox={`0 0 ${pairing.qrSize} ${pairing.qrSize}`}>
                <Path d={pairing.qrPath} fill="#000" />
              </Svg>
            </View>
            <Pressable accessibilityRole="button" onPress={() => {
              generation.current += 1;
              remoteCamera.stop();
              setPairing(undefined);
              setShowPairing(false);
            }}><Text style={styles.label}>停止遠端拍攝</Text></Pressable>
            <View style={styles.row}>
              <Pressable accessibilityRole="button" onPress={() => setShowPairing(false)}>
                <Text style={styles.label}>關閉</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </Modal>
    )}
  </>;
}

const styles = StyleSheet.create({
  backdrop: {flex: 1, backgroundColor: '#000a'},
  backdropContent: {flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 16},
  dialog: {backgroundColor: '#1d1d1d', borderRadius: 18, padding: 20, alignItems: 'center', maxWidth: 360, gap: 12},
  title: {color: '#fff', fontWeight: '600', fontSize: 19},
  instructions: {color: '#ddd', textAlign: 'center'},
  qr: {backgroundColor: '#fff'},
  actions: {flexDirection: 'row', gap: 4},
  icon: {width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(17,19,22,.94)', alignItems: 'center', justifyContent: 'center'},
  row: {flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 16},
  label: {color: '#ffce70', paddingVertical: 8, paddingHorizontal: 8, fontSize: 14},
});
