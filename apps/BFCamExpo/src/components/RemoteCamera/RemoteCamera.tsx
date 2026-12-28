import type {RemoteAction, RemoteCameraState, RemoteOutline, RemoteViewerTransport} from './RemoteCameraViewer';
import type {Guide} from '../../types/composition';
import React, {useEffect, useRef, useState} from 'react';
import {AppState, Image, Modal, ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {Radio} from 'lucide-react-native';
import {requireOptionalNativeModule} from 'expo-modules-core';
import {Alert, Pressable, Text, View} from '../../i18n/components';

type Pairing = {url: string; id: string; qrImage: string};

type RemoteCameraModule = RemoteViewerTransport & {
  cacheShot?(session: string, key: string, path: string): Promise<boolean>;
  cameraHealth?(): Promise<import('../../hooks/useShotSession').Health>;
  start(): Promise<Pairing>;
  stop(): Promise<void>;
  addListener(event: 'onAutoShutterCancel', listener: (event: {
    sessionId: string; action: 'burst-stop' | 'auto-shutter-off' | `auto-shutter-off/${string}`;
  }) => void): {remove(): void};
  hasRecentFrameRequest?(): Promise<boolean>;
  updateFrame(jpeg: string | null, guides: string, outline: string, cameraState: string): Promise<RemoteAction | null>;
};

export const remoteCamera = requireOptionalNativeModule<RemoteCameraModule>('BFCamRemoteCamera');

export function RemoteCamera({active: enabled, onSession, children, scannerAction, viewing, sample, capture, guides, readOutline, cameraState, onAdjustment, onViewerLost, stopSampling}: {
  onSession?: (id?: string) => void;
  active: boolean;
  children: (action: React.ReactNode) => React.ReactNode;
  scannerAction: React.ReactNode;
  viewing: boolean;
  guides: Guide[];
  readOutline: () => RemoteOutline | null;
  cameraState: RemoteCameraState;
  onAdjustment: (action: Exclude<RemoteAction, 'shutter'>) => void;
  sample: () => Promise<string | null>;
  capture: () => Promise<void>;
  onViewerLost?: () => void;
  stopSampling: () => void;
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
  useEffect(() => {
    onSession?.(pairing?.id);
    return () => onSession?.(undefined);
  }, [onSession, pairing]);
  const [showPairing, setShowPairing] = useState(false);
  const [opening, setOpening] = useState(false);
  const openAttempt = useRef<{confirmed: boolean} | null>(null);
  const generation = useRef(0);
  const guideData = useRef('[]');
  useEffect(() => {guideData.current = JSON.stringify(guides);}, [guides]);
  const callbacks = useRef({sample, capture, readOutline, cameraState, onAdjustment, onViewerLost, stopSampling});
  callbacks.current = {sample, capture, readOutline, cameraState, onAdjustment, onViewerLost, stopSampling};

  useEffect(() => {
    if (!active) {
      setPairing(undefined);
      setShowPairing(false);
      setOpening(false);
    }
    return () => {
      generation.current += 1;
      openAttempt.current = null;
      remoteCamera?.stop().catch(() => undefined);
    };
  }, [active]);

  useEffect(() => {
    if (!remoteCamera || !active || !pairing) return;
    const camera = remoteCamera;
    let stopped = false;
    const current = generation.current;
    let next: ReturnType<typeof setTimeout>;
    const cancels = camera.addListener('onAutoShutterCancel', event => {
      if (!stopped && current === generation.current && event.sessionId === pairing.id) {
        callbacks.current.onAdjustment(event.action);
      }
    });
    let lastCameraState: RemoteCameraState | undefined;
    let cameraStateHeader = '';
    let sampling = false;
    const update = async () => {
      const started = Date.now();
      try {
        const requested = await camera.hasRecentFrameRequest?.() ?? true;
        if (stopped || current !== generation.current) return;
        if (!requested && sampling) callbacks.current.stopSampling();
        if (!requested) callbacks.current.onViewerLost?.();
        sampling = requested;
        const frame = requested ? await callbacks.current.sample().catch(() => null) : null;
        if (stopped || current !== generation.current) return;
        const state = callbacks.current.cameraState;
        if (state !== lastCameraState) {
          cameraStateHeader = JSON.stringify(state).replace(/[^\x20-\x7e]/g,
            character => '\\u' + character.charCodeAt(0).toString(16).padStart(4, '0'));
          lastCameraState = state;
        }
        const command = await camera.updateFrame(frame, guideData.current, JSON.stringify(callbacks.current.readOutline()), cameraStateHeader);
        if (!stopped && current === generation.current && command) {
          if (command === 'shutter') await callbacks.current.capture();
          else callbacks.current.onAdjustment(command);
        }
      } catch {
        if (!stopped && current === generation.current) next = setTimeout(update, 500);
        return;
      }
      if (!stopped && current === generation.current) next = setTimeout(update, Math.max(0, 85 - (Date.now() - started)));
    };
    update();
    return () => {
      stopped = true;
      clearTimeout(next);
      cancels.remove();
      callbacks.current.onViewerLost?.();
      callbacks.current.stopSampling();
    };
  }, [active, pairing]);

  const {width, height} = useWindowDimensions();
  const compactLandscape = width > height && height < 480;
  const qrSize = Math.floor(Math.max(0, Math.min(288, width - 64, height * .55)));
  if (!active || !remoteCamera) return <>{children(null)}{null}</>;
  const open = () => {
    if (openAttempt.current) return;
    const attempt = {confirmed: false};
    openAttempt.current = attempt;
    const current = generation.current;
    Alert.alert('開啟遠端拍攝？', '請使用信任的 Wi-Fi。遠端拍攝的照片會存入本機相簿。配對手機可查看最近 10 張遠端照片預覽、電量與剩餘容量。區網傳輸未加密。', [
      {text: '取消', style: 'cancel', onPress: () => {
        if (openAttempt.current === attempt && !attempt.confirmed) openAttempt.current = null;
      }},
      {text: '開啟', onPress: async () => {
        if (current !== generation.current || openAttempt.current !== attempt || attempt.confirmed) return;
        attempt.confirmed = true;
        setOpening(true);
        try {
          const details = await remoteCamera.start();
          if (current !== generation.current) return;
          setPairing(details);
          setShowPairing(true);
        } catch {
          if (current === generation.current) Alert.alert('無法開啟遠端拍攝', '請確認這支手機已連上 Wi-Fi。');
        } finally {
          if (openAttempt.current === attempt) {
            openAttempt.current = null;
            setOpening(false);
          }
        }
      }},
    ], {cancelable: false});
  };

  const controls = <View style={styles.row}>
    {pairing ? <>
      <Pressable style={styles.icon} accessibilityRole="button" accessibilityLabel="遠端拍攝中，顯示配對 QR code"
        onPress={() => setShowPairing(true)}><Radio size={22} color="#ffce70" /></Pressable>
    </> : <>
      {scannerAction}
      {!viewing && <Pressable style={styles.icon} accessibilityRole="button" disabled={opening}
      accessibilityLabel={opening ? '正在開啟遠端拍攝' : '遠端拍攝'} onPress={open}>
      <Radio size={22} color={opening ? '#929292' : '#fff'} />
    </Pressable>}</>}
  </View>;


  return <>
    {children(controls)}
    {pairing && (
      <Modal transparent visible={showPairing} supportedOrientations={['portrait', 'landscape-left', 'landscape-right']} onRequestClose={() => setShowPairing(false)}>
        <SafeAreaView style={styles.backdrop}>
          <View style={[styles.dialog, compactLandscape && styles.landscapeDialog]}>
            <Text accessibilityRole="header" style={styles.title}>掃描配對</Text>
            <ScrollView style={styles.pairingBody} contentContainerStyle={[styles.pairingContent, compactLandscape && styles.landscapeContent]}>
              <Text style={[styles.instructions, compactLandscape && styles.landscapeInstructions]}>請在同一個 Wi-Fi 的另一支手機上，用 BFCam 的「連接拍攝手機」掃碼。</Text>
              <View style={styles.qr} accessibilityLabel="遠端拍攝配對 QR code">
                <Image source={{uri: pairing.qrImage}} resizeMode="contain" style={{width: qrSize, height: qrSize}} />
              </View>
            </ScrollView>
            <View style={styles.row}>
              <Pressable accessibilityRole="button" style={styles.dialogButton} onPress={() => {
                generation.current += 1;
                remoteCamera.stop().catch(() => undefined);
                setPairing(undefined);
                setShowPairing(false);
              }}><Text style={styles.label}>停止遠端拍攝</Text></Pressable>
              <Pressable accessibilityRole="button" style={styles.dialogButton} onPress={() => setShowPairing(false)}>
                <Text style={styles.label}>關閉</Text>
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    )}
  </>;
}

const styles = StyleSheet.create({
  backdrop: {flex: 1, backgroundColor: '#000a', justifyContent: 'center', alignItems: 'center'},
  pairingBody: {alignSelf: 'stretch', flexShrink: 1, flexGrow: 0},
  pairingContent: {alignItems: 'center', gap: 8, paddingVertical: 4},
  dialog: {backgroundColor: '#1d1d1d', borderRadius: 18, padding: 12, alignItems: 'center', width: '92%', maxWidth: 360, maxHeight: '96%', gap: 6},
  title: {color: '#fff', fontWeight: '600', fontSize: 19},
  landscapeDialog: {maxWidth: 540},
  landscapeContent: {flexDirection: 'row', justifyContent: 'center', gap: 16},
  landscapeInstructions: {flex: 1},
  instructions: {color: '#ddd', textAlign: 'center'},
  qr: {backgroundColor: '#fff', padding: 14},
  icon: {width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(17,19,22,.94)', alignItems: 'center', justifyContent: 'center'},
  row: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 4},
  dialogButton: {minHeight: 44, minWidth: 44, flexShrink: 1, justifyContent: 'center'},
  label: {color: '#ffce70', paddingVertical: 8, paddingHorizontal: 8, textAlign: 'center', fontSize: 13},
});
