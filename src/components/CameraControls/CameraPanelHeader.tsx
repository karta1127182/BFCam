import React from 'react';
import {StyleSheet} from 'react-native';
import {ChevronDown, type LucideIcon} from 'lucide-react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {colors} from '../../theme';

export function CameraPanelHeader({icon: Icon, title, detail, onClose, closeLabel = '收合面板'}: {
  icon: LucideIcon;
  title: string;
  detail?: string;
  onClose: () => void;
  closeLabel?: string;
}) {
  return <View style={styles.header}>
    <View style={styles.icon}><Icon size={18} color={colors.primarySoft} /></View>
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {detail && <Text style={styles.detail}>{detail}</Text>}
    </View>
    <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose}
      style={({pressed}) => [styles.close, pressed && styles.pressed]}>
      <ChevronDown size={20} color={colors.text} />
    </Pressable>
  </View>;
}

const styles = StyleSheet.create({
  header: {minHeight: 48, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 9,
    borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong},
  heading: {flex: 1, minWidth: 0},
  title: {color: colors.text, fontSize: 15, fontWeight: '700'},
  detail: {color: colors.textSecondary, fontSize: 11, marginTop: 2},
  icon: {width: 34, height: 34, alignItems: 'center', justifyContent: 'center', borderRadius: 10, backgroundColor: colors.primaryMuted},
  close: {width: 44, height: 44, alignItems: 'center', justifyContent: 'center'},
  pressed: {opacity: .65},
});
