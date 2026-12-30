import {AlignmentPill, type AlignmentStatus} from './AlignmentPill';
import {withoutDistanceHint} from '../../utils/compositionAlignment';
import {waitingForPerson} from '../../utils/trackingDisplay';
import {Pressable, Text, View} from '../../i18n/components';
import React from 'react';
import {StyleSheet} from 'react-native';
import type {CompositionScore} from '../../utils/compositionScore';
import {colors, radii} from '../../theme';

type Props = {
  alignmentStatus?: AlignmentStatus;
  onHeightChange?: (height: number) => void;
  score: Pick<CompositionScore, 'total'> & Partial<Pick<CompositionScore, 'hint'>> | null;
  jointScore?: number;
  showPending?: boolean;
  compact?: boolean;
  trackingHint?: string;
  autoCaptureThreshold?: number;
  autoCaptureStatus?: string;
  autoCaptureToggle?: {enabled: boolean; onToggle: () => void};
  top?: number;
  right?: number;
  left?: number;
  maxWidth?: number;
};

export function CompositionScoreBadge({alignmentStatus, onHeightChange, score, jointScore, showPending, compact, trackingHint, autoCaptureThreshold, autoCaptureStatus, autoCaptureToggle, top, right, left, maxWidth}: Props) {
  const value = score?.total ?? jointScore;
  if (value === undefined && !showPending) return null;
  const label = !score && jointScore !== undefined ? '關節辨識' : '構圖';
  const hint = score?.hint ?? (trackingHint || (jointScore === undefined ? waitingForPerson : '依可見關節評估'));
  const primaryHint = withoutDistanceHint(trackingHint || hint);
  return <View onLayout={event => onHeightChange?.(event.nativeEvent.layout.height)}
    pointerEvents={autoCaptureToggle ? 'auto' : 'none'} style={[styles.badge, top !== undefined && {top},
    left !== undefined ? {left, right: undefined} : right !== undefined && {right}, maxWidth !== undefined && {maxWidth}]}>
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.score}>{value ?? '–'}</Text>
      <Text style={styles.maximum}>/100</Text>
    </View>
    {alignmentStatus && <AlignmentPill {...alignmentStatus} />}
    {autoCaptureToggle && <Pressable accessibilityRole="switch" accessibilityLabel="自動快門"
      accessibilityState={{checked: autoCaptureToggle.enabled}} onPress={autoCaptureToggle.onToggle} style={styles.toggle}>
      <Text style={styles.hint}>自動快門</Text>
      <View style={[styles.track, autoCaptureToggle.enabled && styles.trackOn]}><View style={styles.thumb} /></View>
    </Pressable>}
    {!compact && autoCaptureThreshold !== undefined && <View style={styles.row}>
      <Text style={styles.label}>自動快門門檻</Text>
      <Text style={styles.hint}>{autoCaptureThreshold}/100</Text>
    </View>}
    {!compact && autoCaptureStatus && <Text style={styles.hint}>{autoCaptureStatus}</Text>}
    {!compact && !!primaryHint && <Text style={styles.hint}>{primaryHint}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  badge: {position: 'absolute', zIndex: 25, top: '7%', right: 14, maxWidth: 190, paddingHorizontal: 13, paddingVertical: 10, borderRadius: radii.medium, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.overlay, shadowColor: '#000', shadowOpacity: .3, shadowRadius: 9, elevation: 6},
  row: {flexDirection: 'row', alignItems: 'baseline'}, label: {color: colors.textSecondary, fontSize: 10, fontWeight: '700', marginRight: 7, letterSpacing: .7},
  score: {color: colors.text, fontSize: 24, fontWeight: '900'}, maximum: {color: colors.textMuted, fontSize: 10, marginLeft: 2},
  hint: {color: colors.text, fontSize: 11, lineHeight: 15, marginTop: 3},
  toggle: {minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8},
  track: {width: 30, height: 18, borderRadius: 9, justifyContent: 'center', paddingHorizontal: 3, backgroundColor: colors.borderStrong},
  trackOn: {alignItems: 'flex-end', backgroundColor: colors.primary},
  thumb: {width: 12, height: 12, borderRadius: 6, backgroundColor: colors.text},
});
