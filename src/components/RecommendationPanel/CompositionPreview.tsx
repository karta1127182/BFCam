import React from 'react';
import {ScrollView, StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../../i18n/components';
import type {CompositionRecommendation as Choice} from '../../utils/compositionRecommender';
import {colors, radii} from '../../theme';

export type PreviewActions = {
  current?: Choice;
  preview: (item: Choice) => void;
  next: (item: Choice) => void;
  skip: (item?: Choice) => void;
};

export function CompositionPreview({actions, items, dismiss, side}: {
  side: boolean;
  actions: PreviewActions; items: Choice[]; dismiss: () => void;
}) {
  const selected = actions.current ?? items[0];
  if (!selected) return null;
  return <ScrollView style={[styles.sheet, side && styles.side]} contentContainerStyle={styles.body}>
    <View style={styles.row}>
      <Text accessibilityRole="header" style={styles.active}>1 · 選擇構圖</Text>
      <Text style={styles.muted}>2 · 姿勢選填</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="關閉構圖推薦" onPress={dismiss} style={styles.close}>
        <Text style={styles.cross}>×</Text>
      </Pressable>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.options}>
      {items.map((item, i) => <Pressable key={item.templateIndex + '-' + i}
        accessibilityRole="button" accessibilityState={{selected: selected === item}}
        onPress={() => actions.preview(item)} style={[styles.chip, selected === item && styles.chosen]}>
        <Text style={selected === item ? styles.active : styles.label}>{item.title}</Text>
      </Pressable>)}
    </ScrollView>
    <Text numberOfLines={2} style={styles.reason}>{selected.reason}</Text>
    <View style={styles.row}>
      <Pressable accessibilityRole="button" onPress={() => actions.skip(selected)} style={styles.action}>
        <Text style={styles.label}>只用構圖</Text>
      </Pressable>
      <Pressable accessibilityRole="button" onPress={() => actions.next(selected)} style={[styles.action, styles.primary]}>
        <Text style={styles.dark}>選擇姿勢</Text>
      </Pressable>
    </View>
  </ScrollView>;
}

const styles = StyleSheet.create({
  side: {width: 310, maxWidth: '100%'},
  sheet: {flexGrow: 0, backgroundColor: 'rgba(16,20,24,.94)', borderRadius: radii.large},
  body: {paddingHorizontal: 14, paddingBottom: 14},
  row: {flexDirection: 'row', alignItems: 'center', gap: 10},
  close: {marginLeft: 'auto', width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  cross: {color: colors.textSecondary, fontSize: 24},
  options: {gap: 8},
  chip: {paddingHorizontal: 14, minHeight: 44, justifyContent: 'center', borderRadius: 22,
    borderWidth: 1, borderColor: '#ffffff36'},
  chosen: {backgroundColor: '#d7b97820', borderColor: colors.primary},
  active: {color: colors.primary, fontWeight: '700'},
  muted: {fontSize: 12, color: colors.textSecondary},
  reason: {fontSize: 13, lineHeight: 18, color: colors.textSecondary, marginVertical: 10},
  action: {flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 14, backgroundColor: '#ffffff14'},
  primary: {backgroundColor: colors.primary},
  label: {color: colors.text, fontWeight: '600'},
  dark: {color: '#15191d', fontWeight: '700'},
});
