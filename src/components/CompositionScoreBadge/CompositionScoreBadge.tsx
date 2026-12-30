import {AlignmentPill, type AlignmentStatus} from './AlignmentPill';
import {Text, View} from '../../i18n/components';
import React from 'react';
import {StyleSheet} from 'react-native';
import {autoCaptureCompositionMinimum, type CompositionScore} from '../../utils/compositionScore';
import {colors, radii} from '../../theme';

type Props = {
  alignmentStatus?: AlignmentStatus;
  onHeightChange?: (height: number) => void;
  score: Pick<CompositionScore, 'total'> | null; showPending?: boolean; top?: number};

export function CompositionScoreBadge({alignmentStatus, onHeightChange, score, showPending, top}: Props) {
  const value = score?.total;
  if (value === undefined && !showPending) return null;
  const tone = value === undefined ? styles.pending : value >= autoCaptureCompositionMinimum ? styles.good : value >= 60 ? styles.fair : styles.needsWork;
  return <View onLayout={event => onHeightChange?.(event.nativeEvent.layout.height)}
    pointerEvents="none" style={[styles.badge, tone, top !== undefined && {top}]}>
    <View style={styles.row}><Text style={styles.label}>構圖</Text><Text style={styles.score}>{value ?? '—'}</Text><Text style={styles.maximum}>/100</Text></View>
    {alignmentStatus && <AlignmentPill {...alignmentStatus} />}
  </View>;
}

const styles = StyleSheet.create({
  badge: {position: 'absolute', top: '7%', right: 14, maxWidth: 190, paddingHorizontal: 13, paddingVertical: 10, borderRadius: radii.medium, borderWidth: 1, backgroundColor: colors.overlay, shadowColor: '#000', shadowOpacity: .1, shadowRadius: 9, elevation: 2},
  pending: {borderColor: colors.textSecondary}, good: {borderColor: colors.success}, fair: {borderColor: colors.warning}, needsWork: {borderColor: colors.danger},
  row: {flexDirection: 'row', alignItems: 'baseline'}, label: {color: colors.textSecondary, fontSize: 12, fontWeight: '700', marginRight: 7, letterSpacing: .7},
  score: {color: colors.text, fontSize: 24, fontWeight: '900'}, maximum: {color: colors.textMuted, fontSize: 10, marginLeft: 2},
});
