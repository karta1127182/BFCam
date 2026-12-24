import React, {useRef} from 'react';
import {ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {ArrowLeft, LayoutGrid} from 'lucide-react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {colors} from '../../theme';
import {CameraPanelTransition} from './CameraPanelTransition';

export type PoseCatalogStep = 'category' | 'group' | 'accessory' | 'scene' | 'results';

type Option = {
  label: string;
  accessibilityLabel?: string;
  selected?: boolean;
  count?: number;
  onPress: () => void;
};

type Props = {
  step: PoseCatalogStep;
  summary: string;
  options: Option[];
  onBack: () => void;
  onReset: () => void;
};

function OptionStrip({menu, options, offsets}: {menu: string; options: Option[]; offsets: Map<string, number>}) {
  const initial = useRef({x: offsets.get(menu) ?? 0, y: 0}).current;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}
      contentOffset={initial} scrollEventThrottle={32}
      onScroll={event => {
        const {contentOffset, contentSize, layoutMeasurement} = event.nativeEvent;
        const end = Math.max(0, contentSize.width - layoutMeasurement.width);
        offsets.set(menu, Math.min(end, Math.max(0, contentOffset.x)));
      }}>
      {options.map(option => (
        <Pressable key={option.label} accessibilityRole="tab"
          accessibilityLabel={option.accessibilityLabel ?? option.label}
          accessibilityValue={option.count ? {text: String(option.count)} : undefined}
          accessibilityState={{selected: !!option.selected}} onPress={option.onPress}
          style={({pressed}) => [styles.option, option.selected && styles.selected, pressed && styles.pressed]}>
          <Text style={[styles.label, option.selected && styles.activeLabel]}>{option.label}</Text>
          {!!option.count && <Text style={styles.badge}>{option.count}</Text>}
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function PoseCatalogNavigation({step, summary, options, onBack, onReset}: Props) {
  const {width, fontScale} = useWindowDimensions();
  // The transition remounts its ScrollView on each step. Keep offsets local to
  // this panel and menu so unrelated groups never inherit a long scroll.
  const offsets = useRef(new Map<string, number>());
  const menu = step + '/' + options.map(item => item.accessibilityLabel ?? item.label).join('/');
  const narrow = width / fontScale < 340;
  return (
    <View style={styles.row}>
      {step !== 'category' && <Pressable accessibilityRole="button" accessibilityLabel="返回上一層"
        onPress={onBack} style={({pressed}) => [styles.back, pressed && styles.pressed]}>
        <ArrowLeft size={20} color={colors.primarySoft} />
      </Pressable>}
      <CameraPanelTransition key={step} style={styles.content}>
        {step === 'results' ? <Text style={styles.summary} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={.9}>{summary}</Text> :
          <OptionStrip key={menu} menu={menu} offsets={offsets.current} options={options} />}
      </CameraPanelTransition>
      {step !== 'category' && step !== 'group' &&
        <Pressable accessibilityRole="button" accessibilityLabel="返回姿勢分類" onPress={() => {offsets.current.clear(); onReset();}}
          style={({pressed}) => [styles.reset, pressed && styles.pressed]}>
          <LayoutGrid size={17} color={colors.primary} />
          {step === 'results' && !narrow && <Text numberOfLines={1} adjustsFontSizeToFit style={styles.resetText}>分類</Text>}
        </Pressable>}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: {opacity: .65},
  reset: {minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 5, paddingHorizontal: 10, marginRight: 12, borderRadius: 22, backgroundColor: colors.primaryMuted, maxWidth: '40%'},
  resetText: {flexShrink: 1, fontSize: 13, color: colors.primarySoft, fontWeight: '700'},
  row: {minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 14},
  back: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center',
    borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card},
  content: {flex: 1, minWidth: 0},
  options: {gap: 6, paddingRight: 14, alignItems: 'center'},
  badge: {color: colors.primarySoft, fontWeight: '700', fontSize: 12, backgroundColor: colors.background,
    paddingHorizontal: 6, paddingVertical: 2, borderRadius: 10, overflow: 'hidden'},
  option: {flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 44, justifyContent: 'center', paddingHorizontal: 13, borderRadius: 22,
    backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border},
  selected: {backgroundColor: colors.primary, borderColor: colors.primary},
  label: {fontSize: 13, color: colors.textSecondary, fontWeight: '600'},
  activeLabel: {color: colors.background, fontWeight: '800'},
  summary: {fontSize: 14, color: colors.primarySoft, fontWeight: '700', paddingRight: 2},
});
