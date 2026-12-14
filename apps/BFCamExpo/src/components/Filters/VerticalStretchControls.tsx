import React, {useRef} from 'react';
import {StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {minimumStretchRange, stretchEdges, type StretchEdges, type VerticalStretch} from '../../filters/verticalStretchModel';
import {colors} from '../../theme';
import {ColorSlider} from './ColorSlider';

type StretchChange = {
  value: VerticalStretch;
  onPreview: (value: VerticalStretch | null) => void;
  onCommit: (value: VerticalStretch) => void;
};

export function VerticalStretchGuides({value, edges, height, onPreview, onCommit}: StretchChange & {edges: StretchEdges; height: number}) {
  const gesture = useRef<{start: VerticalStretch; current: VerticalStretch; pageY: number} | null>(null);
  const [, , outputStart, outputEnd] = edges;

  const move = (initial: VerticalStretch, edge: 'start' | 'end', delta: number): VerticalStretch => {
    const position = initial[edge] + delta;
    return edge === 'start'
      ? {...initial, start: Math.max(0, Math.min(initial.end - minimumStretchRange, position))}
      : {...initial, end: Math.min(1, Math.max(initial.start + minimumStretchRange, position))};
  };

  return <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
    {(['start', 'end'] as const).map(edge => {
      const isStart = edge === 'start';
      const label = isStart ? '拉長範圍上緣' : '拉長範圍下緣';
      const position = isStart ? outputStart : outputEnd;
      return <View key={edge} pointerEvents="box-none" style={[styles.guide, {top: position * height}]}>
        <View pointerEvents="none" style={styles.line} />
        <View
          accessibilityRole="adjustable"
          accessibilityLabel={label}
          accessibilityValue={{min: 0, max: 100, now: Math.round(value[edge] * 100)}}
          accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
          onAccessibilityAction={event => {
            onCommit(move(value, edge, event.nativeEvent.actionName === 'increment' ? .02 : -.02));
          }}
          onStartShouldSetResponder={() => true}
          onResponderGrant={event => {
            gesture.current = {start: value, current: value, pageY: event.nativeEvent.pageY};
          }}
          onResponderMove={event => {
            const drag = gesture.current;
            if (!drag) return;
            drag.current = move(drag.start, edge, (event.nativeEvent.pageY - drag.pageY) / Math.max(1, height));
            onPreview(drag.current);
          }}
          onResponderRelease={() => {
            const drag = gesture.current;
            gesture.current = null;
            onPreview(null);
            if (drag && drag.current !== drag.start) onCommit(drag.current);
          }}
          onResponderTerminate={() => {
            gesture.current = null;
            onPreview(null);
          }}
          style={[styles.handle, isStart ? styles.startHandle : styles.endHandle]}>
          <Text style={styles.handleText}>{isStart ? '上緣' : '下緣'}</Text>
        </View>
      </View>;
    })}
  </View>;
}

export function VerticalStretchControls({value, onPreview, onCommit}: StretchChange) {
  const [start, end, outputStart, outputEnd] = stretchEdges(value);
  const percent = Math.round(((outputEnd - outputStart) / (end - start) - 1) * 100);
  return <View style={styles.controls}>
    <View style={styles.controlRow}>
      <Text style={styles.label}>拉長幅度</Text>
      <View style={styles.valueActions}>
        <Text style={styles.label}>+{percent}%</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="重設拉長幅度"
          disabled={value.amount === 0} accessibilityState={{disabled: value.amount === 0}}
          style={[styles.reset, value.amount === 0 && styles.disabled]}
          onPress={() => {onPreview(null); onCommit({...value, amount: 0});}}>
          <Text style={styles.label}>重設</Text>
        </Pressable>
      </View>
    </View>
    <ColorSlider label="拉長幅度" value={value.amount}
      onPreview={amount => onPreview(amount === null ? null : {...value, amount})}
      onCommit={amount => onCommit({...value, amount})} />
    <Text style={styles.cropHint}>保留框外比例，上下邊緣會微裁</Text>
  </View>;
}

const styles = StyleSheet.create({
  guide: {position: 'absolute', left: 0, right: 0, height: 44, transform: [{translateY: -22}], justifyContent: 'center'},
  line: {height: 1, backgroundColor: '#FFF0CF'},
  handle: {position: 'absolute', minWidth: 58, height: 44, justifyContent: 'center', alignItems: 'center'},
  startHandle: {left: 10},
  endHandle: {right: 10},
  handleText: {fontSize: 11, fontWeight: '700', color: '#FFF0CF', backgroundColor: 'rgba(0,0,0,.72)', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12, overflow: 'hidden'},
  controls: {paddingHorizontal: 14, paddingBottom: 4},
  controlRow: {flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center'},
  valueActions: {flexDirection: 'row', alignItems: 'center', gap: 10},
  reset: {minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center'},
  disabled: {opacity: .4},
  cropHint: {color: colors.text, opacity: .72, fontSize: 12},
  label: {color: colors.text, fontSize: 13, fontWeight: '600'},
});
