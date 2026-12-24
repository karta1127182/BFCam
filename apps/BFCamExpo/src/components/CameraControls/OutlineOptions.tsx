import React from 'react';
import {StyleSheet} from 'react-native';
import {Layers, PersonStanding, WandSparkles, type LucideIcon} from 'lucide-react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {colors} from '../../theme';
import {toggleOutlineMotion, useOutlineMotion} from '../../store/outlineMotion';

type Props = {
  silhouetteVisible: boolean;
  overlayOpacity: number;
  onToggleSilhouette: () => void;
  onCycleOpacity: () => void;
};

function Option({label, value, icon: Icon, checked, disabled = false, onPress}: {
  label: string; value: string; icon: LucideIcon; checked?: boolean; disabled?: boolean; onPress: () => void;
}) {
  return <Pressable accessibilityLabel={label} accessibilityRole={checked === undefined ? 'button' : 'switch'}
    accessibilityState={{disabled, checked}} accessibilityValue={{text: value}}
    disabled={disabled} onPress={onPress}
    style={({pressed}) => [styles.option, checked && styles.active, pressed && styles.pressed]}>
    <View style={styles.status}>
      <Icon size={15} strokeWidth={2} color={checked ? colors.primary : colors.textSecondary} />
      <Text adjustsFontSizeToFit numberOfLines={1} style={[styles.value, checked && styles.on]}>{value}</Text>
    </View>
    <Text numberOfLines={2} adjustsFontSizeToFit style={styles.label}>{label}</Text>
  </Pressable>;
}

export function OutlineOptions({silhouetteVisible, overlayOpacity, onToggleSilhouette, onCycleOpacity}: Props) {
  const {active, reduced} = useOutlineMotion();
  return <View style={styles.row}>
    <Option icon={PersonStanding} label="姿勢輪廓" value={silhouetteVisible ? '開' : '關'}
      checked={silhouetteVisible} onPress={onToggleSilhouette} />
    <Option icon={Layers} label="透明度" value={Math.round(overlayOpacity * 100) + '%'} onPress={onCycleOpacity} />
    <Option icon={WandSparkles} label="流光動畫" value={reduced ? '系統已關閉' : active ? '開' : '關'}
      checked={active} disabled={reduced} onPress={toggleOutlineMotion} />
  </View>;
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', gap: 6, paddingHorizontal: 10, paddingVertical: 4},
  option: {flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3,
    paddingVertical: 6, paddingHorizontal: 4, backgroundColor: colors.card,
    borderWidth: 1, borderColor: colors.borderStrong, borderRadius: 15},
  active: {borderColor: colors.primary, backgroundColor: colors.primaryMuted},
  pressed: {opacity: .65},
  status: {flexDirection: 'row', alignItems: 'center', gap: 5},
  value: {flexShrink: 1, fontSize: 14, fontWeight: '800', color: colors.text, fontVariant: ['tabular-nums']},
  on: {color: colors.primary},
  label: {color: colors.text, fontWeight: '600', fontSize: 12, textAlign: 'center'},
});
