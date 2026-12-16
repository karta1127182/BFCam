import React, {useState} from 'react';
import {StyleSheet, type GestureResponderEvent} from 'react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {colors} from '../../theme';

type Props = {
  name: string;
  strength: number;
  enabled: boolean;
  position: number;
  onToggle: () => void;
  onPosition: (position: number) => void;
};

export function CompareRow({name, strength, enabled, position, onToggle, onPosition}: Props) {
  const [width, setWidth] = useState(1);
  const move = (value: number) => onPosition(Math.max(.05, Math.min(.95, value)));
  const drag = (event: GestureResponderEvent) => move(event.nativeEvent.locationX / width);
  return (
    <View style={styles.row}>
      <View style={styles.caption}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.name}>{name}</Text>
        {strength !== 1 && <Text style={styles.strength}>{Math.round(strength * 100)}%</Text>}
      </View>
      {enabled && <View accessibilityRole="adjustable" accessibilityLabel="前後比較分割位置"
        accessibilityValue={{min: 5, max: 95, now: Math.round(position * 100)}}
        accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
        onAccessibilityAction={event => move(position + (event.nativeEvent.actionName === 'increment' ? .05 : -.05))}
        onLayout={event => setWidth(Math.max(1, event.nativeEvent.layout.width))}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true}
        onResponderGrant={drag} onResponderMove={drag} style={styles.slider}>
        <View pointerEvents="none" style={styles.track}>
          <View style={[styles.fill, {width: `${position * 100}%`}]} />
          <View style={[styles.thumb, {left: `${position * 100}%`}]} />
        </View>
      </View>}
      <Pressable accessibilityRole="switch" accessibilityState={{checked: enabled}} onPress={onToggle}
        style={({pressed}) => [styles.toggle, enabled && styles.selected, pressed && styles.pressed]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.label}>分割比較</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {minHeight: 48, paddingHorizontal: 14, gap: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  caption: {flexShrink: 1, flexDirection: 'row', gap: 6, alignItems: 'center'},
  name: {flexShrink: 1, color: colors.textSecondary, fontSize: 13},
  strength: {color: colors.primarySoft, fontSize: 12, fontVariant: ['tabular-nums']},
  slider: {flex: 1, minWidth: 64, maxWidth: 154, height: 44, justifyContent: 'center'},
  track: {height: 4, borderRadius: 2, backgroundColor: colors.borderStrong},
  fill: {height: 4, borderRadius: 2, backgroundColor: colors.primary},
  thumb: {position: 'absolute', top: -6, marginLeft: -8, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.primarySoft},
  toggle: {minHeight: 44, maxWidth: '45%', paddingHorizontal: 12, justifyContent: 'center', borderRadius: 16, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card},
  selected: {backgroundColor: colors.primaryMuted, borderColor: colors.primary},
  label: {color: colors.text, fontSize: 13, fontWeight: '600'},
  pressed: {opacity: 0.65},
});
