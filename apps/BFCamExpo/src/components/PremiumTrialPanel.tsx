import {usage} from '../services/usage';
import {TrialBalanceCard} from './TrialBalanceCard';
import {Pressable, Text, View} from '../i18n/components';
import React from 'react';
import {ActivityIndicator, Modal, ScrollView, StyleSheet} from 'react-native';
import {closedTesting} from '../store/testingAccess';
import {colors} from '../theme';
import type {useStoreBilling} from '../hooks/useStoreBilling';
import {SafeAreaProvider, SafeAreaView, useSafeAreaInsets} from 'react-native-safe-area-context';

type Props = {unlimited?: boolean; billing: ReturnType<typeof useStoreBilling>; remaining: number; status: 'loading' | 'ready' | 'error'; visible: boolean; topInset?: boolean; bannerVisible?: boolean; onOpen: () => void; onClose: () => void; onRetry: () => void};
export function PremiumTrialPanel({unlimited, remaining, status, visible, topInset, bannerVisible = true, billing, onOpen, onClose, onRetry}: Props) {
  const insets = useSafeAreaInsets();
  const [shown, setShown] = React.useState(false);
  const counted = React.useRef(false);
  const canOffer = !closedTesting && !unlimited && !billing.access.active &&
    billing.status === 'ready' && billing.hasLegalLinks && billing.plans.length > 0;
  React.useEffect(() => {
    if (!visible) {
      setShown(false);
      counted.current = false;
    } else if (shown && canOffer && !counted.current) {
      counted.current = true;
      usage.impression();
    }
  }, [shown, visible, canOffer]);
  const label = closedTesting || unlimited ? '測試期間 Pro 免費開放 · 不限張數' : billing.access.active ? (billing.access.trial ? 'Pro 訂閱試用中' : 'Pro 已啟用') : status === 'loading' ? '正在讀取免費體驗…' : status === 'error' ? '暫時無法核對體驗額度' : `Pro 免費體驗剩餘 ${remaining} / 20 張`;
  return <>
    {bannerVisible && <Pressable accessibilityRole="button" onPress={onOpen} style={[styles.banner, topInset && {paddingTop: insets.top + 9, paddingLeft: insets.left + 16, paddingRight: insets.right + 16}]}><Text style={styles.bannerText}>{label} · 查看方案</Text></Pressable>}
    <Modal visible={visible} onShow={() => {usage.record('plans'); setShown(true);}} transparent animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <SafeAreaView edges={{top: 'maximum', bottom: 'maximum', left: 'maximum', right: 'maximum'}} style={styles.backdrop}>
        <View accessibilityViewIsModal style={styles.sheet}>
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>BFCam-男友相機 Pro</Text>
            <Pressable accessibilityRole="button" accessibilityLabel="關閉方案" onPress={onClose} style={styles.close}>
              <Text style={styles.text}>×</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.content}>
        {(billing.busy || billing.status === 'loading') &&
          <ActivityIndicator color={colors.primary} accessibilityLabel="正在讀取商店方案…" />}
        {closedTesting || unlimited || billing.access.active
              ? <Text accessibilityRole="header" style={styles.text}>{label}</Text>
              : <TrialBalanceCard status={status} remaining={remaining} onRetry={onRetry} />}
        {!closedTesting && <Text style={styles.detail}>免費體驗共 20 張，所有照片首次成功儲存或分享時計次。同一張重複輸出、預覽或取消不扣次。額度用完後，輸出新照片需要 Pro。</Text>}
        {!closedTesting && !unlimited && !billing.access.active && <Text style={styles.detail}>免費體驗需連線核對額度。只同步裝置與照片識別碼的摘要，不上傳照片。</Text>}
        {billing.access.active && <Text style={styles.detail}>{billing.access.expiresAt
          ? `${billing.access.trial ? '試用' : '使用資格'}至 ${new Date(billing.access.expiresAt).toLocaleString()}。${billing.access.willRenew ? '到期自動續訂。' : '已關閉自動續訂，到期前仍可使用。'}`
          : '永久解鎖智慧構圖與一鍵美顏。'}</Text>}
        <Text style={styles.detail}>智慧構圖會分析背景、推薦人物位置。選取景範圍可自動變焦，換姿勢保留倍率。Pro 另含一鍵美顏與不限張數輸出。</Text>
        {!closedTesting && billing.plans.map(plan => <View key={plan.kind} style={styles.plan}>
          <Text style={styles.text}>{plan.kind === 'monthly' ? '月訂閱' : plan.kind === 'annual' ? '年訂閱' : '永久買斷'}</Text>
          <Text style={styles.text}>{plan.price}{plan.kind === 'monthly' ? '／月' : plan.kind === 'annual' ? '／年' : '，一次付款'}</Text>
          <Text style={styles.detail}>{plan.kind === 'lifetime' ? '永久使用相同 Pro 功能，不自動續訂。'
            : `${plan.threeDayTrial ? `先免費試用 3 天，之後 ${plan.price}／${plan.kind === 'monthly' ? '月' : '年'}。` : '是否適用試用優惠，以商店確認畫面為準。'}訂閱會自動續訂，請在試用或訂閱到期前透過商店取消。`}</Text>
          <Pressable accessibilityRole="button" disabled={billing.busy || !billing.canPurchase || billing.access.active}
            accessibilityState={{disabled: billing.busy || !billing.canPurchase || billing.access.active}}
            onPress={() => billing.purchase(plan)} style={[styles.button, (billing.busy || !billing.canPurchase || billing.access.active) && styles.disabled]}>
            <Text style={styles.text}>{billing.busy ? '商店處理中…' : billing.access.active ? 'Pro 已啟用' : plan.threeDayTrial ? '開始 3 天免費試用' : plan.kind === 'lifetime' ? '永久解鎖' : '前往商店訂閱'}</Text>
          </Pressable>
        </View>)}
        {billing.status === 'unconfigured' && <Text style={styles.detail}>商店方案尚未開放購買。月訂閱、年訂閱與永久買斷均解鎖相同 Pro 功能。</Text>}
        {billing.status === 'loading' && <Text style={styles.detail}>正在讀取商店方案…</Text>}
        {billing.status === 'ready' && !billing.plans.length && <Text style={styles.detail}>商店目前沒有可購買的方案。</Text>}
        {!billing.hasLegalLinks && billing.plans.length > 0 && <Text style={styles.detail}>方案資訊尚未準備完成，暫不開放購買。</Text>}
        {!!billing.message && <Text accessibilityLiveRegion="polite" style={styles.detail}>{billing.message}</Text>}
        {billing.status !== 'unconfigured' && <Pressable accessibilityRole="button" disabled={billing.busy} onPress={billing.restore} style={styles.button}><Text style={styles.text}>恢復購買</Text></Pressable>}
        {billing.hasManagement && <Pressable accessibilityRole="button" disabled={billing.busy} onPress={billing.manage} style={[styles.button, billing.busy && styles.disabled]}><Text style={styles.text}>管理／取消訂閱</Text></Pressable>}
        {billing.status !== 'unconfigured' && <View style={styles.links}>
          <Pressable accessibilityRole="button" disabled={billing.busy} onPress={billing.redeem} style={styles.button}><Text style={styles.text}>兌換優惠碼</Text></Pressable>
          <Pressable accessibilityRole="button" disabled={billing.busy} onPress={billing.refund} style={styles.button}><Text style={styles.text}>申請退款</Text></Pressable>
        </View>}
        <Text style={styles.detail}>{billing.reminder === 'scheduled' ? '已安排試用到期前一天的系統提醒，實際送達可能受系統省電設定影響。' : '試用結束前 24 小時內開啟 App 時會顯示提醒；允許通知後亦可接收系統提醒。'}取消訂閱與申請退款是不同操作，退款結果由商店審核。</Text>
        {billing.access.trial && billing.reminder !== 'scheduled' && <Pressable accessibilityRole="button" onPress={billing.notificationSettings} style={styles.button}><Text style={styles.text}>開啟系統通知設定</Text></Pressable>}
        {billing.status === 'error' && <Pressable accessibilityRole="button" disabled={billing.busy} onPress={billing.refresh} style={styles.button}><Text style={styles.text}>重新讀取商店</Text></Pressable>}
        {billing.hasLegalLinks && <View style={styles.links}><Pressable accessibilityRole="link" onPress={billing.terms}><Text style={styles.detail}>使用條款</Text></Pressable><Pressable accessibilityRole="link" onPress={billing.privacy}><Text style={styles.detail}>隱私權政策</Text></Pressable></View>}
        <Text style={styles.detail}>免費額度用完後，輸出新照片需要有效的 Pro 資格。已輸出的照片可再次輸出。</Text>
        </ScrollView>
        </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  </>;
}
const styles = StyleSheet.create({
  banner: {backgroundColor: colors.background, paddingHorizontal: 16, paddingVertical: 9, borderBottomWidth: 1, borderColor: colors.border},
  bannerText: {color: colors.textSecondary, fontSize: 12, lineHeight: 23},
  text: {color: colors.text, fontSize: 14, lineHeight: 23},
  detail: {color: colors.textSecondary, fontSize: 13, lineHeight: 22, marginTop: 8},
  title: {color: colors.primarySoft, fontSize: 22, fontWeight: '700', flexShrink: 1},
  backdrop: {flex: 1, justifyContent: 'center', backgroundColor: 'rgba(0,0,0,.75)', paddingHorizontal: 16, paddingVertical: 16},
  sheet: {flexShrink: 1, width: '100%', maxWidth: 560, alignSelf: 'center', backgroundColor: colors.card, borderRadius: 20},
  header: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong},
  close: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22, backgroundColor: colors.surface},
  content: {padding: 16},
  plan: {padding: 14, marginTop: 12, borderWidth: 1, borderColor: colors.border, borderRadius: 12},
  links: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', gap: 8},
  disabled: {opacity: .45},
  button: {minHeight: 44, padding: 12, alignItems: 'center', justifyContent: 'center', marginTop: 14, borderRadius: 12, backgroundColor: colors.primaryMuted},
});
