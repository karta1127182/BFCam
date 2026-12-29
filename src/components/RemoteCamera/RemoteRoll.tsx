import {nextRemotePose} from './remoteCameraControlProps';
import {PersonStanding, ChevronRight} from 'lucide-react-native';
import React, {useEffect, useRef, useState} from 'react';
import {Image, Modal, ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {Pressable, Text, View} from '../../i18n/components';
import type {RemoteCameraState, RemoteViewerTransport} from './RemoteCameraViewer';
import {useShotFeedback} from '../../hooks/useShotSession';

type Shot = {key: string; uri: string};
type Props = {send: (action: `pose/${string}`) => void; disabled: boolean; camera?: RemoteCameraState; transport: RemoteViewerTransport; pairing: string; latency: number};

export function RemoteRoll({send, disabled, camera, transport, pairing, latency}: Props) {
  const [shots, setShots] = useState<Shot[]>([]);
  const [gallery, setGallery] = useState<Shot[]>([]);
  const [page, setPage] = useState(0);
  const {width} = useWindowDimensions();
  const keys = Array.isArray(camera?.recent) ? camera.recent.slice(0, 10)
    .filter(key => typeof key === 'string' && /^[0-9]{10,16}$/.test(key)).join(',') : '';
  const cache = useRef(new Map<string, Shot>());
  useShotFeedback(camera?.receipt);
  useEffect(() => {
    let cancelled = false;
    const ids = keys ? keys.split(',') : [];
    const saved = cache.current;
    for (const id of saved.keys()) if (!ids.includes(id)) saved.delete(id);
    const download = async () => {
      for (const key of ids) {
        if (saved.has(key)) continue;
        for (let attempt = 0; attempt < 2; attempt++) {
          if (attempt) await new Promise<void>(resolve => setTimeout(resolve, 180));
          if (cancelled) return;
          const result = await transport.requestRemote(pairing, `recent/${key}`).catch(() => undefined);
          if (cancelled) return;
          if (result?.status === 200 && result.jpeg && result.jpeg.length <= 360000) {
            saved.set(key, {key, uri: 'data:image/jpeg;base64,' + result.jpeg});
            setShots(ids.flatMap(id => saved.get(id) ?? []));
            break;
          }
        }
      }
    };
    download().catch(() => undefined);
    return () => {cancelled = true;};
  }, [keys, transport, pairing]);
  // Preserve the photo being viewed and append later burst frames.
  useEffect(() => {
    setGallery(open => {
      if (!open.length) return open;
      const added = shots.filter(shot => !open.some(item => item.key === shot.key));
      return added.length ? [...open, ...added.reverse()].slice(0, 10) : open;
    });
  }, [shots]);
  const battery = camera?.health?.battery;
  const free = camera?.health?.free;
  return <>
    <View style={styles.info} pointerEvents="none">
      {typeof battery === 'number' && battery >= 0 && battery <= 100 && <Text style={styles.label}>⚡ {battery}%</Text>}
      {typeof free === 'number' && free >= 0 && <Text style={styles.label}>{(free / 1e9).toFixed(1)} GB</Text>}
      <Text style={[styles.label, latency > 400 && styles.slow]}>{latency} ms</Text>
    </View>
    {camera?.remoteVideo !== 'recording' && <Pressable style={styles.next} accessibilityRole="button"
      accessibilityLabel="下一個推薦姿勢" disabled={disabled || !!camera?.burst} onPress={() => {
        const id = nextRemotePose(camera);
        if (id) send(`pose/${id}`);
      }}>
      <PersonStanding color="white" size={21} /><ChevronRight color="white" size={14} />
    </Pressable>}
    {!!shots.length && <Pressable style={styles.thumb} accessibilityRole="button" accessibilityLabel="最近拍攝"
      onPress={() => {setPage(0); setGallery(shots);}}>
      <Image source={{uri: shots[0].uri}} style={StyleSheet.absoluteFill} />
    </Pressable>}
    {!!gallery.length && <Modal visible presentationStyle="fullScreen" onRequestClose={() => setGallery([])} supportedOrientations={['portrait','landscape']}>
      <SafeAreaProvider style={styles.modal}>
        <SafeAreaView edges={['top']} style={styles.viewer}>
          <ScrollView style={styles.viewer} key={width} horizontal pagingEnabled contentOffset={{x: page * width, y: 0}}
            onMomentumScrollEnd={event => setPage(Math.max(0, Math.min(gallery.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))))}>
            {gallery.map(item => <Image key={item.key} source={{uri: item.uri}} resizeMode="contain" style={[styles.photo, {width}]} />)}
          </ScrollView>
        </SafeAreaView>
        <SafeAreaView edges={['left', 'right', 'bottom']}>
          <View style={styles.bar}>
            <Text style={styles.label}>{page + 1} / {gallery.length}</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="關閉" onPress={() => setGallery([])} style={styles.close}>
              <Text style={styles.closeLabel}>關閉</Text>
            </Pressable>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>}
  </>;
}

const styles = StyleSheet.create({
  info: {position: 'absolute', left: 10, bottom: 68, flexDirection: 'row', gap: 8, padding: 6, borderRadius: 10, backgroundColor: '#111C'},
  label: {color: 'white', fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums']},
  slow: {color: '#ffbf58'},
  next: {position: 'absolute', right: 10, bottom: 68, width: 48, height: 44, backgroundColor: '#111C',
    borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center'},
  thumb: {position: 'absolute', left: 10, bottom: 100, width: 48, height: 58, borderWidth: 1, borderColor: '#fff', borderRadius: 9, overflow: 'hidden'},
  viewer: {flex: 1},
  photo: {height: '100%'},
  modal: {flex: 1, backgroundColor: '#08090b'},
  bar: {flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 10, alignItems: 'center'},
  close: {minWidth: 104, minHeight: 52, alignItems: 'center', justifyContent: 'center',
    paddingHorizontal: 20, borderRadius: 26, backgroundColor: '#F5F5F7'},
  closeLabel: {color: '#121216', fontSize: 16, fontWeight: '700'},
});
