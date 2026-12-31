import {Alert, Pressable, Text, View} from '../../i18n/components';
import React, {useRef, useState} from 'react';
import {ActivityIndicator, FlatList, Linking, Modal, ScrollView, StyleSheet} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {Image} from 'expo-image';
import {Aperture, Camera, FlipHorizontal2, Focus, Images} from 'lucide-react-native';
import * as Library from 'expo-media-library/legacy';
import {colors, radii} from '../../theme';

export function LibraryPicker({visible, onClose, onPick}: {
  visible: boolean;
  onClose: () => void;
  onPick: (uri: string, assetId: string) => Promise<void>;
}) {
  const [assets, setAssets] = useState<Library.Asset[]>([]);
  const [busy, setBusy] = useState<'loading' | 'importing' | null>(null);
  const [problem, setProblem] = useState<'permission' | 'load' | null>(null);
  const [cursor, setCursor] = useState<string>();
  const loading = useRef(false);
  const request = useRef(0);
  const importing = useRef(false);

  async function load(reset: boolean) {
    if (loading.current || (!reset && !cursor)) return;
    loading.current = true;
    const ticket = ++request.current;
    setBusy('loading');
    setProblem(null);
    if (reset) {
      setAssets([]);
      setCursor(undefined);
    }
    try {
      const permission = await Library.requestPermissionsAsync(false, ['photo']);
      if (ticket !== request.current) return;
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
      if (ticket !== request.current) return;
      setAssets(previous => {
        const retained = reset ? [] : previous;
        const seen = new Set(retained.map(asset => asset.id));
        const additions = page.assets.filter(asset => {
          if (seen.has(asset.id)) return false;
          seen.add(asset.id);
          return true;
        });
        return [...retained, ...additions];
      });
      setCursor(page.hasNextPage ? page.endCursor : undefined);
    } catch {
      if (ticket === request.current) setProblem('load');
    } finally {
      if (ticket === request.current) {
        loading.current = false;
        setBusy(null);
      }
    }
  }

  async function pick(item: Library.Asset) {
    if (loading.current) return;
    loading.current = true;
    importing.current = true;
    setBusy('importing');
    try {
      const info = await Library.getAssetInfoAsync(item, {shouldDownloadFromNetwork: true});
      await onPick(info.localUri ?? info.uri, item.id);
      onClose();
    } catch (error) {
      Alert.alert('無法匯入', error instanceof Error ? error.message : String(error));
    } finally {
      importing.current = false;
      loading.current = false;
      setBusy(null);
    }
  }

  function close() {
    if (importing.current) return;
    request.current++;
    loading.current = false;
    setBusy(null);
    setAssets([]);
    setCursor(undefined);
    setProblem(null);
    onClose();
  }

  const openSettings = () => {
    Linking.openSettings().catch(() => Alert.alert('無法開啟設定'));
  };

  return <Modal visible={visible} onShow={() => {load(true);}}
    onRequestClose={close} animationType="slide">
    <SafeAreaProvider>
      <SafeAreaView style={styles.library}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>選擇照片</Text>
          <Pressable accessibilityRole="button" disabled={busy === 'importing'} onPress={close}
            style={[styles.button, busy === 'importing' && styles.disabled]}>
            <Text style={styles.action}>返回相機</Text>
          </Pressable>
        </View>
        {busy === 'importing' && <View style={styles.importing}>
          <ActivityIndicator color={colors.primary} />
          <Text accessibilityLiveRegion="polite" style={styles.body}>正在匯入照片…</Text>
        </View>}
        <FlatList data={assets} numColumns={3} keyExtractor={item => item.id}
          contentContainerStyle={styles.gallery}
          ListEmptyComponent={!busy && !problem
            ? <View style={styles.footer}>
              <Text style={styles.body}>目前沒有可存取的照片，可到系統設定調整授權。</Text>
              <Pressable accessibilityRole="button" style={styles.button} onPress={openSettings}>
                <Text style={styles.action}>開啟系統設定</Text>
              </Pressable>
              <Pressable accessibilityRole="button" style={styles.button} onPress={() => {load(true);}}>
                <Text style={styles.action}>重試</Text>
              </Pressable>
            </View> : undefined}
          ListFooterComponent={<View style={styles.footer}>
            {busy === 'importing' ? null : busy ? <>
              <ActivityIndicator color={colors.primary} />
              <Text accessibilityLiveRegion="polite" style={styles.body}>
                正在讀取照片
              </Text>
            </> : problem ? <>
              <Text accessibilityLiveRegion="polite" style={styles.body}>
                {problem === 'permission' ? '需要相簿權限；也可只授權選取的照片。' : '無法開啟相簿'}
              </Text>
              <Pressable accessibilityRole="button" onPress={() => {load(!cursor);}} style={styles.button}>
                <Text style={styles.action}>重試</Text>
              </Pressable>
              {problem === 'permission' && <Pressable accessibilityRole="button" style={styles.button}
                onPress={openSettings}>
                <Text style={styles.action}>開啟系統設定</Text>
              </Pressable>}
            </> : cursor ? <Pressable accessibilityRole="button" onPress={() => {load(false);}} style={styles.button}>
              <Text style={styles.action}>載入更多照片</Text>
            </Pressable> : null}
          </View>}
          renderItem={({item}) => <Pressable accessibilityRole="button"
            accessibilityLabel={item.filename} accessibilityHint="選擇照片 · 編輯後另存副本"
            disabled={Boolean(busy)} style={styles.thumbnail} onPress={() => {pick(item);}}>
            <Image source={{uri: item.uri}} style={styles.image} contentFit="cover" />
          </Pressable>}
        />
      </SafeAreaView>
    </SafeAreaProvider>
  </Modal>;
}

const steps = [
  {Icon: Camera, title: '取景與拍攝', description: '直拍時，短按快門拍照，長按開始錄影。錄影中再按快門即可停止。'},
  {Icon: Aperture, title: '智慧構圖', description: '直拍點下方的光圈圖示，橫拍從側邊開啟。工具亮起時會顯示名稱。選好人物構圖後就能挑姿勢，自動快門可從上方開關。'},
  {Icon: Focus, title: '調整姿勢輪廓', description: '點上方的調整輪廓圖示。直拍工具在按鈕下方展開，橫拍會切換側邊工具。一指移動、雙指縮放，最後按完成調整。'},
  {Icon: FlipHorizontal2, title: '左右反轉構圖', description: '在構圖面板切換「左右反轉構圖」，可查看目前是原方向或已反轉。要反轉姿勢，請使用輪廓調整工具。可從「拍攝」再次開啟教學。'},
  {Icon: Images, title: '相簿與照片編輯', description: '直拍從快門旁開啟相簿，橫拍從「拍攝」開啟。照片可套用濾鏡、修容與裁切，再另存一份。'},
] as const;
export function QuickStart({visible, onClose}: {visible: boolean; onClose: () => void}) {
  const [step, setStep] = useState(0);
  const isLast = step === steps.length - 1;
  const {Icon, title, description} = steps[step];
  return <Modal visible={visible} transparent onShow={() => setStep(0)} onRequestClose={onClose} animationType="fade">
    <SafeAreaProvider>
      <SafeAreaView style={styles.backdrop}>
        <ScrollView contentContainerStyle={styles.onboardingLayout}>
          <View accessibilityViewIsModal style={styles.card}>
            <Text style={styles.body}>{step + 1} / {steps.length}</Text>
            <View style={styles.guideTitle}><Icon size={24} color={colors.primarySoft} />
              <Text accessibilityRole="header" style={styles.title}>{title}</Text>
            </View>
            <Text style={styles.body}>{description}</Text>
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
  importing: {flexDirection: 'row', justifyContent: 'center', alignItems: 'center', padding: 12, gap: 10},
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
  guideTitle: {flexDirection: 'row', alignItems: 'center', gap: 10},
  onboardingLayout: {flexGrow: 1, justifyContent: 'center', padding: 20},
  card: {width: '100%', maxWidth: 460, alignSelf: 'center', gap: 12, padding: 20, borderRadius: radii.large, backgroundColor: colors.surface},
  actions: {flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8},
});
