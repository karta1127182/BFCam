import React from 'react';
import {StyleSheet, useWindowDimensions} from 'react-native';
import type {LucideIcon} from 'lucide-react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {colors} from '../../theme';

type Props = {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  value?: string;
  checked?: boolean;
  disabled?: boolean;
  compact?: boolean;
};

export function CameraFormOption({label, icon: Icon, onPress, value, checked, disabled = false, compact = false}: Props) {
  const {width, fontScale} = useWindowDimensions();
  const showIcon = !compact || width / fontScale >= 340;
  return <Pressable accessibilityRole={checked === undefined ? 'button' : 'switch'}
    accessibilityLabel={label} accessibilityValue={value ? {text: value} : undefined}
    accessibilityState={checked === undefined ? {disabled} : {checked, disabled}}
    disabled={disabled} onPress={onPress}
    style={({pressed}) => [styles.row, compact && styles.compact, checked && styles.selected, (pressed || disabled) && styles.dimmed]}>
    {showIcon && <Icon size={19} color={checked ? colors.primarySoft : colors.textSecondary} strokeWidth={1.8} />}
    <Text style={styles.label} numberOfLines={2} adjustsFontSizeToFit>{label}</Text>
    {value && <View style={[styles.badge, checked && styles.badgeSelected]}>
      <Text style={[styles.value, checked && styles.valueSelected]}>{value}</Text>
    </View>}
  </Pressable>;
}

const styles = StyleSheet.create({
  row: {minHeight: 44, paddingHorizontal: 12, paddingVertical: 7, gap: 8, borderRadius: 15,
    flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.borderStrong},
  compact: {width: '48%', flexGrow: 1},
  selected: {backgroundColor: colors.primaryMuted, borderColor: colors.primary},
  dimmed: {opacity: .6},
  label: {flex: 1, color: colors.text, fontSize: 13, fontWeight: '600'},
  badge: {paddingHorizontal: 8, paddingVertical: 4, borderRadius: 14, backgroundColor: colors.surface},
  badgeSelected: {backgroundColor: colors.primary},
  value: {color: colors.textSecondary, fontSize: 12, fontWeight: '600'},
  valueSelected: {color: colors.background, fontWeight: '800'},
});
