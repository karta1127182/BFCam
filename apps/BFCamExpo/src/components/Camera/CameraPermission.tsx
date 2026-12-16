import React from 'react';
import {Alert, Pressable, Text, View} from '../../i18n/components';
import {Linking, ScrollView, StyleSheet} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {colors} from '../../theme';

type Props = {
  canRequest: boolean;
  busy: boolean;
  onRequest: () => void;
  onImport?: () => void;
};

export function CameraPermission({canRequest, busy, onRequest, onImport}: Props) {
  function continueToCamera() {
    if (canRequest) return onRequest();
    void Linking.openSettings().catch(() =>
      Alert.alert('無法開啟設定', '請在系統設定中允許 BFCam 使用相機，再回到這裡拍照。'),
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.card}>
          <Text style={styles.brand}>BFCam</Text>
          <Text accessibilityRole="header" style={styles.title}>
            需要相機權限
          </Text>
          <Text style={styles.body}>
            {canRequest
              ? '允許相機權限後，即可使用取景構圖、人物輪廓與智慧拍攝功能。'
              : '請在系統設定中允許 BFCam 使用相機，再回到這裡拍照。'}
          </Text>
          <Pressable accessibilityRole="button" disabled={busy}
            accessibilityState={{busy, disabled: busy}} onPress={continueToCamera}
            style={({pressed}) => [styles.action, styles.primary, pressed && styles.pressed, busy && styles.disabled]}>
            <Text style={styles.label}>
              {busy ? '正在確認相機權限…' : canRequest ? '允許使用相機' : '前往系統設定'}
            </Text>
          </Pressable>
          {onImport && (
            <Pressable accessibilityRole="button" disabled={busy}
              accessibilityState={{disabled: busy}} onPress={onImport}
              style={({pressed}) => [styles.action, styles.secondary, pressed && styles.pressed, busy && styles.disabled]}>
              <Text style={[styles.label, styles.secondaryLabel]}>從相簿匯入照片</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {flex: 1, backgroundColor: colors.background},
  content: {flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: 20},
  card: {
    width: '100%', maxWidth: 380, padding: 24, gap: 12, borderRadius: 28,
    backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1,
  },
  brand: {color: colors.primary, fontWeight: '800', fontSize: 13, letterSpacing: 1},
  title: {color: colors.text, fontSize: 24, fontWeight: '800'},
  body: {color: colors.textSecondary, fontSize: 15, lineHeight: 23, marginBottom: 12},
  action: {minHeight: 52, justifyContent: 'center', padding: 12, borderRadius: 16},
  primary: {backgroundColor: colors.primary},
  secondary: {backgroundColor: colors.surfaceElevated, borderWidth: 1, borderColor: colors.borderStrong},
  label: {textAlign: 'center', color: colors.background, fontSize: 16, fontWeight: '700'},
  secondaryLabel: {color: colors.text},
  pressed: {opacity: 0.75},
  disabled: {opacity: 0.55},
});
