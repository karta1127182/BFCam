import React from 'react';
import {StyleSheet} from 'react-native';
import {ChevronDown, SlidersHorizontal, type LucideIcon} from 'lucide-react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {colors} from '../../theme';

export function CameraPanelHeader({icon: Icon, title, detail, outlineSettings, onClose, closeLabel = '收合面板'}: {
  icon: LucideIcon;
  title: string;
  detail?: string;
  outlineSettings?: {expanded: boolean; toggle: () => void};
  onClose: () => void;
  closeLabel?: string;
}) {
  return <View style={styles.header}>
    <View style={styles.icon}><Icon size={19} color={colors.primary} /></View>
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {detail && <Text style={styles.detail}>{detail}</Text>}
    </View>
    {outlineSettings && <Pressable accessibilityRole="button" accessibilityLabel="輪廓設定"
      accessibilityState={{expanded: outlineSettings.expanded}} onPress={outlineSettings.toggle}
      style={({pressed}) => [styles.close, outlineSettings.expanded && styles.open, pressed && styles.pressed]}>
      <SlidersHorizontal size={19} color={outlineSettings.expanded ? colors.primary : colors.text} />
    </Pressable>}
    <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose}
      style={({pressed}) => [styles.close, pressed && styles.pressed]}>
      <ChevronDown size={20} color={colors.text} />
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  header: {minHeight: 54, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 9,
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong},
  heading: {flex: 1, minWidth: 0},
  title: {color: colors.text, fontSize: 17, fontWeight: '700'},
  detail: {color: colors.textSecondary, fontSize: 12, marginTop: 2},
  icon: {width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 13, backgroundColor: colors.primaryMuted},
  close: {borderRadius: 22, backgroundColor: colors.card, width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  open: {backgroundColor: colors.primaryMuted, borderColor: colors.primary, borderWidth: 1},
  pressed: {opacity: .65},
});
