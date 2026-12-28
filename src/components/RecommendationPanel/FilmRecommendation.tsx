import React, {useLayoutEffect, useState} from 'react';
import {StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {filters} from '../../filters';
import {colors} from '../../theme';

type Choice = {name: string; strength: number};
type Props = {
  passive?: boolean;
  films: Choice[];
  bottom: number;
  onHide: () => void;
  disabled: boolean;
  onPreview: (preview: {index: number; strength: number} | null) => void;
  onApply: (choice: Choice) => void;
};

export const filmRowSpace = 50;

export function FilmRecommendation({passive, films, bottom, onHide, disabled, onPreview, onApply}: Props) {
  // Keep the list the user started browsing until they cycle back to the first item.
  const [browse, setBrowse] = useState<{list: Choice[]; index: number}>();
  const [pressedList, setPressedList] = useState<Choice[]>();
  const list = pressedList ?? browse?.list ?? films;
  const index = browse?.index ?? 0;
  const shown = list[index];
  const name = shown?.name;
  const strength = shown?.strength;
  useLayoutEffect(() => () => onPreview(null), [onPreview]);
  useLayoutEffect(() => {
    if (passive) {onPreview(null); return;}
    const filterIndex = filters.findIndex(filter => filter.name === name);
    onPreview(filterIndex < 0 || strength === undefined ? null : {index: filterIndex, strength});
  }, [name, strength, onPreview, passive]);
  const cycle = () => {
    setBrowse(index + 1 < list.length ? {list, index: index + 1} : undefined);
  };
  if (!shown) return null;
  return <View pointerEvents="box-none" style={[styles.anchor, {bottom}]}>
    <View style={styles.row}>
      <Pressable accessibilityRole="button" accessibilityHint="切換推薦濾鏡" disabled={disabled}
        onPressIn={() => setPressedList(list)} onPressOut={() => setPressedList(undefined)}
        style={styles.cycle} onPress={cycle}>
        <Text style={styles.title} numberOfLines={1} adjustsFontSizeToFit>推薦濾鏡</Text>
        <Text style={styles.name} numberOfLines={1} adjustsFontSizeToFit>{passive && '★ '}<Text>{shown.name}</Text></Text>
        <Text style={styles.detail}>{Math.round(shown.strength * 100)}%</Text>
        <Text style={styles.rank}>{index + 1}/{list.length} ›</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={disabled} onPressIn={() => setPressedList(list)}
        onPressOut={() => setPressedList(undefined)} onPress={() => onApply(shown)}
        style={styles.apply}>
        <Text style={styles.action} numberOfLines={1} adjustsFontSizeToFit>套用</Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="隱藏濾鏡推薦" onPress={onHide} style={styles.hide}>
        <Text style={styles.close}>×</Text>
      </Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  anchor: {position: 'absolute', left: 12, right: 12, alignItems: 'center'},
  row: {width: '100%', maxWidth: 360, flexDirection: 'row', alignItems: 'center', height: 44,
    borderRadius: 22, backgroundColor: 'rgba(19,18,16,.93)', paddingLeft: 13, paddingRight: 5},
  cycle: {flex: 1, flexDirection: 'row', alignItems: 'center', gap: 7, height: 44, paddingRight: 8},
  title: {fontSize: 12, color: colors.primary, flexShrink: 1},
  name: {fontSize: 14, fontWeight: '700', color: '#fff', flexShrink: 1},
  detail: {fontSize: 12, color: '#eee'},
  rank: {fontSize: 12, color: colors.primary, marginLeft: 'auto'},
  apply: {width: 52, height: 34, borderRadius: 17, backgroundColor: colors.primary, justifyContent: 'center', paddingHorizontal: 5},
  hide: {width: 35, height: 44, alignItems: 'center', justifyContent: 'center'},
  close: {fontSize: 19, color: '#ccc'},
  action: {color: '#211A0F', fontWeight: '700', fontSize: 13, textAlign: 'center'},
});
