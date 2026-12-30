import React, {useEffect} from 'react';
import {AppState, StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {colors, radii} from '../../theme';

type Props = {
  comparing: boolean;
  onChange: (value: boolean) => void;
};

export function OriginalCompareButton({comparing, onChange}: Props) {
  useEffect(() => {
    if (!comparing) return;
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') onChange(false);
    });
    return () => subscription.remove();
  }, [comparing, onChange]);

  return <Pressable accessibilityRole="button"
    accessibilityLabel={comparing ? '返回編輯預覽' : '按住比較原圖'}
    accessibilityState={{selected: comparing}}
    onAccessibilityTap={() => onChange(!comparing)}
    accessibilityActions={[{name: 'activate'}]}
    onAccessibilityAction={event => {
      if (event.nativeEvent.actionName === 'activate') onChange(!comparing);
    }}
    onPressIn={() => onChange(true)} onPressOut={() => onChange(false)}
    style={[styles.button, comparing && styles.active]}>
    <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.text, comparing && styles.hidden]}>按住比較原圖</Text>
    {comparing && <View pointerEvents="none" style={styles.overlay}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.text, styles.activeText]}>顯示原圖</Text>
    </View>}
  </Pressable>;
}

const styles = StyleSheet.create({
  button: {minWidth: 44, minHeight: 44, flexShrink: 1, justifyContent: 'center',
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: radii.pill,
    borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card},
  active: {backgroundColor: colors.primary, borderColor: colors.primary},
  text: {color: colors.text, fontSize: 12, fontWeight: '600'},
  hidden: {opacity: 0},
  overlay: {...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6},
  activeText: {color: colors.background, fontWeight: '800'},
});
