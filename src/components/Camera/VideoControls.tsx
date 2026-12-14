import React from 'react';
import {ActivityIndicator, StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../../i18n/components';
import type {RecordingResolution} from '../../store/cameraPreferences';
import {colors} from '../../theme';

type Props = {
  state: 'idle' | 'starting' | 'recording' | 'stopping' | 'saving' | 'saveFailed';
  ready: boolean;
  audio: boolean;
  resolution: RecordingResolution;
  onChooseResolution: () => void;
  guides: boolean;
  error: string;
  cameraError: boolean;
  bottom: number;
  onLayout: (height: number) => void;
  onCapture: () => void;
  onPhoto: () => void;
  onToggleGuides: () => void;
  onRetryCamera: () => void;
  onFlip: () => void;
};

export function VideoControls(props: Props) {
  const {state} = props;
  const recording = state === 'recording';
  const busy = state === 'starting' || state === 'stopping' || state === 'saving';
  const captureDisabled = busy || (!recording && !props.ready);
  const action = recording ? '停止錄影' : '開始錄影';
  return <View style={[styles.dock, {paddingBottom: props.bottom + 8}]} onLayout={event => props.onLayout(event.nativeEvent.layout.height)}>
    <View style={styles.row}>
      {!busy && !recording && <Pressable style={styles.action} accessibilityRole="button" onPress={props.onPhoto}><Text style={styles.text}>拍照模式</Text></Pressable>}
      <Pressable style={styles.action} accessibilityRole="switch" accessibilityState={{checked: props.guides}} onPress={props.onToggleGuides}>
        <Text style={styles.text}>{props.guides ? '錄影引導開' : '錄影引導關'}</Text>
      </Pressable>
      {!busy && !recording && <Pressable style={styles.action} accessibilityRole="button" accessibilityLabel={`錄影解析度 ${props.resolution}`} onPress={props.onChooseResolution}>
        <Text style={styles.text}>{props.resolution}</Text>
      </Pressable>}
      <Pressable style={styles.action} accessibilityRole="button" disabled={busy || recording} onPress={props.onFlip}><Text style={styles.text}>翻轉</Text></Pressable>
    </View>
    <View style={styles.row}>
      <Pressable style={[styles.capture, captureDisabled && styles.disabled]} accessibilityRole="button" accessibilityLabel={action}
        disabled={captureDisabled} onPress={props.onCapture}>
        {busy ? <ActivityIndicator color={colors.text} /> : <View style={recording ? styles.stopSquare : styles.recordDot} />}
      </Pressable>
    </View>
    {props.cameraError && !recording && !busy &&
      <Pressable style={styles.action} accessibilityRole="button" onPress={props.onRetryCamera}>
        <Text style={styles.text}>重新啟動相機</Text>
      </Pressable>}
    <Text accessibilityLiveRegion="polite" style={styles.status}>
      {props.error || (recording ? '錄影中' : !props.audio ? '無聲錄影' : '')}
    </Text>
  </View>;
}

const styles = StyleSheet.create({
  dock: {position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.surface, paddingTop: 8, paddingHorizontal: 12, gap: 8},
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12},
  action: {minHeight: 44, minWidth: 44, flexShrink: 1, alignItems: 'center', justifyContent: 'center'},
  capture: {width: 70, height: 70, borderRadius: 35, borderWidth: 2, borderColor: colors.text, alignItems: 'center', justifyContent: 'center'},
  recordDot: {width: 54, height: 54, borderRadius: 27, backgroundColor: '#F45961'},
  stopSquare: {width: 26, height: 26, borderRadius: 6, backgroundColor: '#F45961'},
  disabled: {opacity: .45},
  text: {color: colors.text, fontWeight: '600'},
  status: {color: colors.textSecondary, textAlign: 'center', minHeight: 18},
});
