import {Text, View} from '../../i18n/components';
import React from 'react';
import {StyleSheet} from 'react-native';
import type {CompositionScore} from '../../utils/compositionScore';
import {colors, radii} from '../../theme';

type Props = {
  score: CompositionScore | null;
  jointScore?: number;
  showPending?: boolean;
  compact?: boolean;
  trackingHint?: string;
  autoCaptureThreshold?: number;
  autoCaptureStatus?: string;
  top?: number;
  right?: number;
};

export function CompositionScoreBadge({score, jointScore, showPending, compact, trackingHint, autoCaptureThreshold, autoCaptureStatus, top, right}: Props) {
  const value = score?.total ?? jointScore;
  if (value === undefined && !showPending) return null;
  const label = !score && jointScore !== undefined ? '關節辨識' : '構圖';
  const hint = score?.hint ?? (trackingHint || (jointScore === undefined ? '等待人物入鏡' : '依可見關節評估'));
  const primaryHint = autoCaptureThreshold !== undefined && trackingHint ? trackingHint : hint;
  const additionalHint = trackingHint && trackingHint !== primaryHint ? trackingHint : null;
  return <View pointerEvents="none" style={[styles.badge, top !== undefined && {top}, right !== undefined && {right}]}>
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.score}>{value ?? '–'}</Text>
      <Text style={styles.maximum}>/100</Text>
    </View>
    {!compact && autoCaptureThreshold !== undefined && <View style={styles.row}>
      <Text style={styles.label}>自動快門門檻</Text>
      <Text style={styles.hint}>{autoCaptureThreshold}/100</Text>
    </View>}
    {!compact && autoCaptureStatus && <Text style={styles.hint}>{autoCaptureStatus}</Text>}
    {!compact && <Text style={styles.hint}>{primaryHint}</Text>}
    {!compact && additionalHint && <Text style={styles.hint}>{additionalHint}</Text>}
  </View>;
}

const styles = StyleSheet.create({
  badge: {position: 'absolute', zIndex: 25, top: '7%', right: 14, maxWidth: 190, paddingHorizontal: 13, paddingVertical: 10, borderRadius: radii.medium, borderWidth: 1, borderColor: colors.borderStrong, backgroundColor: colors.overlay, shadowColor: '#000', shadowOpacity: .3, shadowRadius: 9, elevation: 6},
  row: {flexDirection: 'row', alignItems: 'baseline'}, label: {color: colors.textSecondary, fontSize: 10, fontWeight: '700', marginRight: 7, letterSpacing: .7},
  score: {color: colors.text, fontSize: 24, fontWeight: '900'}, maximum: {color: colors.textMuted, fontSize: 10, marginLeft: 2},
  hint: {color: colors.text, fontSize: 11, lineHeight: 15, marginTop: 3},
});
