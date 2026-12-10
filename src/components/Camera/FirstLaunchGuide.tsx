import React, {useEffect, useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {Modal, ScrollView, StyleSheet, View} from 'react-native';
import {Aperture, Camera, FlipHorizontal2, Focus} from 'lucide-react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {Pressable, Text} from '../../i18n/components';
import {colors, radii} from '../../theme';

const completionKey = '@bfcam/first-launch-guide/v1';
const steps = [
  {
    Icon: Camera,
    title: '取景與拍攝',
    description: '直拍時，短按快門拍照，長按開始錄影。錄影中再按快門即可停止。',
  },
  {
    Icon: Aperture,
    title: '智慧構圖',
    description: '直拍點下方的光圈圖示，橫拍從側邊開啟。工具亮起時會顯示名稱。選好人物構圖後就能挑姿勢，自動快門可從上方開關。',
  },
  {
    Icon: Focus,
    title: '調整姿勢輪廓',
    description: '點上方的調整輪廓圖示。直拍工具在按鈕下方展開，橫拍會切換側邊工具。一指移動、雙指縮放，最後按完成調整。',
  },
  {
    Icon: FlipHorizontal2,
    title: '左右反轉構圖',
    description: '在構圖面板切換「左右反轉構圖」，可查看目前是原方向或已反轉。要反轉姿勢，請使用輪廓調整工具。可從「顯示」再次開啟教學。',
  },
] as const;

export function FirstLaunchGuide({requested = false, onDismiss}: {requested?: boolean; onDismiss?: () => void}) {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(completionKey).then(value => {
      if (mounted && value !== '1') setVisible(true);
    }).catch(() => undefined);
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (requested) {
      setStep(0);
      setVisible(true);
    }
  }, [requested]);

  if (!visible) return null;

  const dismiss = () => {
    setVisible(false);
    onDismiss?.();
    AsyncStorage.setItem(completionKey, '1').catch(() => undefined);
  };
  const {Icon, title, description} = steps[step];
  const last = step === steps.length - 1;

  return (
    <Modal transparent animationType="fade" onRequestClose={dismiss}>
      <SafeAreaProvider>
        <SafeAreaView style={styles.backdrop}>
          <ScrollView contentContainerStyle={styles.center}>
            <View accessibilityViewIsModal style={styles.card}>
              <View style={styles.header}>
                <View style={styles.icon}>
                  <Icon color={colors.primary} size={24} />
                </View>
                <Pressable accessibilityRole="button" onPress={dismiss} style={styles.button}>
                  <Text style={styles.secondaryText}>跳過導覽</Text>
                </Pressable>
              </View>
              <Text style={styles.progress}>{step + 1} / {steps.length}</Text>
              <View accessibilityLiveRegion="polite">
                <Text accessibilityRole="header" style={styles.title}>{title}</Text>
                <Text style={styles.description}>{description}</Text>
              </View>
              <View style={styles.actions}>
                {step > 0 && (
                  <Pressable accessibilityRole="button" onPress={() => setStep(step - 1)} style={styles.button}>
                    <Text style={styles.secondaryText}>上一步</Text>
                  </Pressable>
                )}
                <Pressable
                  accessibilityRole="button"
                  onPress={last ? dismiss : () => setStep(step + 1)}
                  style={[styles.button, styles.primaryButton]}>
                  <Text style={styles.primaryText}>{last ? '開始拍照' : '下一步'}</Text>
                </Pressable>
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {flex: 1, backgroundColor: 'rgba(8,11,14,0.50)'},
  center: {flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20},
  card: {
    width: '100%', maxWidth: 400, padding: 20, borderRadius: radii.large,
    backgroundColor: 'rgba(21,26,31,0.96)', borderWidth: 1, borderColor: colors.borderStrong,
  },
  header: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap'},
  icon: {
    width: 48, height: 48, borderRadius: radii.medium, backgroundColor: colors.primaryMuted,
    alignItems: 'center', justifyContent: 'center',
  },
  progress: {marginTop: 16, color: colors.primary, fontSize: 13},
  title: {marginTop: 6, color: colors.text, fontSize: 24, fontWeight: '800'},
  description: {marginTop: 8, color: colors.textSecondary, fontSize: 16, lineHeight: 24},
  actions: {marginTop: 20, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8},
  button: {minHeight: 48, paddingHorizontal: 12, paddingVertical: 8, justifyContent: 'center'},
  primaryButton: {backgroundColor: colors.primary, borderRadius: radii.small},
  primaryText: {color: colors.background, fontSize: 15, fontWeight: '800'},
  secondaryText: {color: colors.textSecondary, fontSize: 15, fontWeight: '700'},
});
