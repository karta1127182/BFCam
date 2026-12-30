import React from 'react';
import {ActivityIndicator, StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../i18n/components';
import {TRIAL_LIMIT} from '../store/premiumTrial';
import {colors} from '../theme';

type Props = {
  status: 'ready' | 'loading' | 'error';
  remaining: number;
  onRetry: () => void;
};

export function TrialBalanceCard({status, remaining, onRetry}: Props) {
  const title = status === 'error' ? '暫時無法核對體驗額度'
    : status === 'loading' ? '正在讀取免費體驗…'
    : remaining === 0 ? '免費體驗額度已用完' : '免費體驗剩餘';
  return <View style={styles.card}>
    <View style={styles.row}>
      <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{title}</Text>
      {status === 'loading' && <ActivityIndicator color={colors.primary} />}
      {status === 'ready' && <Text style={styles.balance}>{remaining} / {TRIAL_LIMIT}</Text>}
    </View>
    {status === 'ready' && <View style={styles.meter} accessibilityRole="progressbar"
      accessibilityLabel="免費體驗剩餘" accessibilityValue={{min: 0, max: TRIAL_LIMIT, now: remaining}}>
      {Array.from({length: TRIAL_LIMIT}, (_, index) =>
        <View key={index} style={[styles.tick, index < remaining && styles.active]} />)}
    </View>}
    {status === 'error' && <>
      <Text style={styles.help}>請確認網路連線後重試。重新核對不會再次儲存照片或重複扣次。</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="重新讀取體驗紀錄" onPress={onRetry}
        style={({pressed}) => [styles.retry, pressed && styles.pressed]}>
        <Text style={styles.retryText}>重新讀取體驗紀錄</Text>
      </Pressable>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  card: {padding: 15, backgroundColor: colors.surface, borderRadius: 16, gap: 12,
    borderWidth: 1, borderColor: colors.borderStrong},
  row: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6},
  title: {color: colors.text, fontWeight: '700', fontSize: 16, flexShrink: 1},
  balance: {color: colors.primary, fontWeight: '800', fontSize: 18, fontVariant: ['tabular-nums']},
  meter: {flexDirection: 'row', gap: 3},
  tick: {height: 8, borderRadius: 3, flex: 1, backgroundColor: colors.borderStrong},
  active: {backgroundColor: colors.primary},
  help: {color: colors.textSecondary, fontSize: 14, lineHeight: 22},
  retry: {minHeight: 46, paddingVertical: 10, paddingHorizontal: 12, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary},
  retryText: {fontSize: 15, color: colors.background, fontWeight: '700', textAlign: 'center'},
  pressed: {opacity: .75},
});
