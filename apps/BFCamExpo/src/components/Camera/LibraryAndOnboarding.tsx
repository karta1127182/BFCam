import {Alert, Pressable, Text, View} from '../../i18n/components';
import React, {useRef, useState} from 'react';
import {ActivityIndicator, FlatList, Linking, Modal, ScrollView, StyleSheet} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {Image} from 'expo-image';
import * as Library from 'expo-media-library/legacy';
import {colors, radii} from '../../theme';

export function LibraryPicker({visible, onClose, onPick}: {
  visible: boolean;
  onClose: () => void;
  onPick: (uri: string) => Promise<void>;
}) {
  const [assets, setAssets] = useState<Library.Asset[]>([]);
  const [busy, setBusy] = useState<'loading' | 'importing' | null>(null);
  const [problem, setProblem] = useState<'permission' | 'load' | null>(null);
  const [cursor, setCursor] = useState<string>();
  const loading = useRef(false);

  async function load(reset: boolean) {
    if (loading.current || (!reset && !cursor)) return;
    loading.current = true;
    setBusy('loading');
    setProblem(null);
    if (reset) {
      setAssets([]);
      setCursor(undefined);
    }
    try {
      const permission = await Library.requestPermissionsAsync(false, ['photo']);
      if (!permission.granted) {
        setProblem('permission');
        return;
      }
      const page = await Library.getAssetsAsync({
        first: 60,
        after: reset ? undefined : cursor,
        mediaType: Library.MediaType.photo,
        sortBy: [Library.SortBy.creationTime],
      });
      setAssets(previous => reset ? page.assets : [...previous, ...page.assets.filter(asset =>
        !previous.some(item => item.id === asset.id))]);
      setCursor(page.hasNextPage ? page.endCursor : undefined);
    } catch {
      setProblem('load');
    } finally {
      loading.current = false;
      setBusy(null);
    }
  }

  async function pick(item: Library.Asset) {
    if (loading.current) return;
    loading.current = true;
    setBusy('importing');
    try {
      const info = await Library.getAssetInfoAsync(item, {shouldDownloadFromNetwork: true});
      await onPick(info.localUri ?? info.uri);
      onClose();
    } catch (error) {
      Alert.alert('無法匯入', error instanceof Error ? error.message : String(error));
    } finally {
      loading.current = false;
      setBusy(null);
    }
  }

  function close() {
    if (!loading.current) onClose();
  }

  const openSettings = () => {
    void Linking.openSettings().catch(() => Alert.alert('無法開啟設定'));
  };

  return <Modal visible={visible} onShow={() => {void load(true);}}
    onRequestClose={close} animationType="slide">
    <SafeAreaProvider>
      <SafeAreaView style={styles.library}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>選擇照片</Text>
          <Pressable accessibilityRole="button" disabled={Boolean(busy)} onPress={close}
            style={[styles.button, busy && styles.disabled]}>
            <Text style={styles.action}>返回相機</Text>
          </Pressable>
        </View>
        <FlatList data={assets} numColumns={3} keyExtractor={item => item.id}
          contentContainerStyle={styles.gallery}
          ListEmptyComponent={!busy && !problem
            ? <View style={styles.footer}>
              <Text style={styles.body}>目前沒有可存取的照片，可到系統設定調整授權。</Text>
              <Pressable accessibilityRole="button" style={styles.button} onPress={openSettings}>
                <Text style={styles.action}>開啟系統設定</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.button} onPress={() => {void load(true);}}>
                <Text style={styles.action}>重試</Text>
              </Pressable>
            </View> : undefined}
          ListFooterComponent={<View style={styles.footer}>
            {busy ? <>
              <ActivityIndicator color={colors.primary} />
              <Text accessibilityLiveRegion="polite" style={styles.body}>
                {busy === 'importing' ? '正在匯入照片…' : '正在讀取照片'}
              </Text>
            </> : problem ? <>
              <Text accessibilityLiveRegion="polite" style={styles.body}>
                {problem === 'permission' ? '需要相簿權限；也可只授權選取的照片。' : '無法開啟相簿'}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => {void load(!cursor);}} style={styles.button}>
                <Text style={styles.action}>重試</Text>
              </Pressable>
              {problem === 'permission' && <Pressable accessibilityRole="button" style={styles.button}
                onPress={openSettings}>
                <Text style={styles.action}>開啟系統設定</Text>
              </Pressable>}
            </> : cursor ? <Pressable accessibilityRole="button" onPress={() => {void load(false);}} style={styles.button}>
              <Text style={styles.action}>載入更多照片</Text>
            </Pressable> : null}
          </View>}
          renderItem={({item}) => <Pressable accessibilityRole="button"
            accessibilityLabel={item.filename} accessibilityHint="選擇照片 · 編輯後另存副本"
            disabled={Boolean(busy)} style={styles.thumbnail} onPress={() => {void pick(item);}}>
            <Image source={{uri: item.uri}} style={styles.image} contentFit="cover" />
          </Pressable>}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}

const steps = [
 ['相簿', '左上角「相簿」可以匯入舊照片，編輯後另存副本，保留原圖。'],
 ['智慧構圖', '下方開啟智慧構圖，依畫面提示調整站位；穩定後可選擇自動拍攝。'],
 ['取景與拍攝', '雙指調整倍率，點按對焦，長按鎖定 AE/AF，上下滑動調整曝光。鏡頭能力依手機提供。'],
 ['編輯照片', '拍照後使用濾鏡、修容與裁切。修改會保存草稿；設定裡可重開這份導覽。'],
];
export function QuickStart({visible, onClose}: {visible: boolean; onClose: () => void}) {
  const [step, setStep] = useState(0);
  const isLast = step === steps.length - 1;
  return <Modal visible={visible} transparent onShow={() => setStep(0)} onRequestClose={onClose} animationType="fade">
    <SafeAreaProvider>
      <SafeAreaView style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.onboardingLayout}>
          <View accessibilityViewIsModal style={styles.card}>
            <Text style={styles.body}>{step + 1} / {steps.length}</Text>
            <Text accessibilityRole="header" style={styles.title}>{steps[step][0]}</Text>
            <Text style={styles.body}>{steps[step][1]}</Text>
            <View style={styles.actions}>
              {step > 0 && <Pressable accessibilityRole="button" style={styles.button}
                onPress={() => setStep(value => Math.max(0, value - 1))}>
                <Text style={styles.action}>上一步</Text>
              </Pressable>}
              {!isLast && <Pressable accessibilityRole="button" style={styles.button} onPress={onClose}>
                <Text style={styles.action}>略過</Text>
              </Pressable>}
              <Pressable accessibilityRole="button" style={[styles.button, styles.primaryButton]}
                onPress={() => isLast ? onClose() : setStep(value => Math.min(value + 1, steps.length - 1))}>
                <Text style={styles.action}>{isLast ? '開始使用' : '下一步'}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}

const styles = StyleSheet.create({
  library: {flex: 1, backgroundColor: colors.background},
  header: {minHeight: 60, paddingHorizontal: 16, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong},
  title: {flexShrink: 1, color: colors.text, fontSize: 22, fontWeight: '700'},
  body: {color: colors.textSecondary, fontSize: 15},
  action: {color: colors.primarySoft, fontSize: 14, fontWeight: '600'},
  button: {minHeight: 44, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center', borderRadius: radii.medium, backgroundColor: colors.card},
  primaryButton: {backgroundColor: colors.primaryMuted, borderWidth: 1, borderColor: colors.primary},
  disabled: {opacity: .45},
  gallery: {padding: 12},
  footer: {paddingVertical: 12, gap: 8, alignItems: 'center'},
  thumbnail: {width: '33.33%', aspectRatio: 1, padding: 3},
  image: {width: '100%', height: '100%', borderRadius: radii.small, backgroundColor: colors.card},
  backdrop: {flex: 1, backgroundColor: colors.overlay},
  onboardingLayout: {flexGrow: 1, justifyContent: 'center', padding: 20},
  card: {width: '100%', maxWidth: 460, alignSelf: 'center', gap: 12, padding: 20, borderRadius: radii.large, backgroundColor: colors.surface},
  actions: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8},
});
