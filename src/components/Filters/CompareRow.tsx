import {RotateCcw} from 'lucide-react-native';
import {splitFraction} from './CompareHandle';
import React, {useRef} from 'react';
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
  const width = useRef(0);
  const tracking = useRef(false);
  const move = (value: number) => onPosition(splitFraction(value));
  const stop = () => {tracking.current = false;};
  const drag = ({nativeEvent}: GestureResponderEvent) => {
    if (!tracking.current || !width.current || !Number.isFinite(nativeEvent.locationX) ||
        nativeEvent.touches.length !== 1) return stop();
    move(nativeEvent.locationX / width.current);
  };
  return (
    <View style={styles.row}>
      <View style={styles.caption}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={styles.name}>{name}</Text>
        {!enabled && strength !== 1 && <Text style={styles.strength}>{Math.round(strength * 100)}%</Text>}
      </View>
      {enabled && <View accessible accessibilityRole="adjustable" accessibilityLabel="前後比較分割位置"
        accessibilityValue={{min: 5, max: 95, now: Math.round(position * 100), text: Math.round(position * 100) + '%'}}
        accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
        onAccessibilityAction={({nativeEvent: {actionName}}) => {
          if (actionName === 'increment') move(position + .05);
          if (actionName === 'decrement') move(position - .05);
        }}
        onLayout={event => {
          const next = event.nativeEvent.layout.width;
          if (width.current !== next) stop();
          width.current = next;
        }}
        onStartShouldSetResponder={event => event.nativeEvent.touches.length === 1}
        onResponderGrant={event => {tracking.current = true; drag(event);}}
        onResponderStart={event => {if (event.nativeEvent.touches.length > 1) stop();}}
        onResponderMove={drag} onResponderRelease={stop} onResponderTerminate={stop} style={styles.slider}>
        <View pointerEvents="none" style={styles.track}>
          <View style={[styles.fill, {width: `${position * 100}%`}]} />
          <View style={[styles.thumb, {left: `${position * 100}%`}]} />
        </View>
      </View>}
      {enabled && <Pressable accessibilityRole="button" accessibilityLabel="分割線置中"
        accessibilityValue={{text: Math.round(position * 100) + '%'}} onPress={() => onPosition(.5)}
        style={({pressed}) => [styles.center, pressed && styles.pressed]}>
        <RotateCcw size={14} color={colors.primarySoft} />
        <Text adjustsFontSizeToFit numberOfLines={1} style={styles.percent}>{Math.round(position * 100)}%</Text>
      </Pressable>}
      <Pressable accessibilityRole="switch" accessibilityLabel="分割比較" accessibilityState={{checked: enabled}} onPress={onToggle}
        style={({pressed}) => [styles.toggle, enabled && styles.selected, pressed && styles.pressed]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.label, enabled && styles.activeLabel]}>分割比較</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {minHeight: 48, paddingHorizontal: 10, gap: 7, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between'},
  caption: {flexShrink: 1, flexDirection: 'row', gap: 6, alignItems: 'center'},
  name: {flexShrink: 1, color: colors.text, fontSize: 14, fontWeight: '600'},
  strength: {fontWeight: '700', color: colors.primarySoft, fontSize: 12, fontVariant: ['tabular-nums']},
  center: {flexDirection: 'row', gap: 3, width: 54, height: 44, justifyContent: 'center', alignItems: 'center'},
  percent: {fontSize: 13, fontWeight: '700', fontVariant: ['tabular-nums'], color: colors.primarySoft},
  slider: {flex: 1, minWidth: 64, maxWidth: 154, height: 44, justifyContent: 'center'},
  track: {height: 4, borderRadius: 2, backgroundColor: colors.borderStrong},
  fill: {height: 4, borderRadius: 2, backgroundColor: colors.primary},
  thumb: {position: 'absolute', top: -6, marginLeft: -8, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.primarySoft},
  toggle: {minHeight: 44, maxWidth: '34%', paddingHorizontal: 12, justifyContent: 'center', borderRadius: 22, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card},
  selected: {backgroundColor: colors.primary, borderColor: colors.primary},
  activeLabel: {color: colors.background, fontWeight: '800'},
  label: {color: colors.text, fontSize: 13, fontWeight: '600'},
  pressed: {opacity: 0.65},
});
