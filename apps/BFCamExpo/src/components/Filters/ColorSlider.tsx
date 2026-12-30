import React, {useCallback, useEffect, useRef} from 'react';
import {StyleSheet} from 'react-native';
import {View} from '../../i18n/components';
import {colors} from '../../theme';

type Props = {
  label: string;
  value: number;
  min?: number;
  disabled?: boolean;
  previewPerFrame?: boolean;
  formatValue?: (value: number) => string;
  onPreview: (value: number | null) => void;
  onCommit: (value: number) => void;
};

export function ColorSlider({label, value, min = 0, disabled = false, previewPerFrame = false, formatValue, onPreview, onCommit}: Props) {
  const width = useRef(0);
  const drag = useRef<{value: number; originX: number} | null>(null);
  const previewFrame = useRef<number | null>(null);
  const previewCallback = useRef(onPreview);
  previewCallback.current = onPreview;
  const cancelPreviewFrame = useCallback(() => {
    if (previewFrame.current === null) return;
    cancelAnimationFrame(previewFrame.current);
    previewFrame.current = null;
  }, []);
  const cancelDrag = useCallback(() => {
    if (!drag.current) return;
    drag.current = null;
    cancelPreviewFrame();
    previewCallback.current(null);
  }, [cancelPreviewFrame]);
  useEffect(() => {
    if (disabled) cancelDrag();
    return cancelPreviewFrame;
  }, [cancelDrag, cancelPreviewFrame, disabled]);

  const updatePreview = (next: number) => {
    if (!previewPerFrame) {
      onPreview(next);
      return;
    }
    if (previewFrame.current !== null) return;
    previewFrame.current = requestAnimationFrame(() => {
      previewFrame.current = null;
      if (drag.current) previewCallback.current(drag.current.value);
    });
  };
  const progress = (value - min) / (1 - min);
  const baseline = -min / (1 - min);
  const toValue = (position: number) =>
    Math.round((min + Math.max(0, Math.min(1, position / width.current)) * (1 - min)) * 100) / 100;

  return <View
    accessibilityRole="adjustable"
    accessibilityLabel={label}
    accessibilityState={{disabled}}
    accessibilityValue={{min: min * 100, max: 100, now: Math.round(value * 100), text: formatValue?.(value) ?? `${Math.round(value * 100)}%`}}
    accessibilityActions={[{name: 'increment'}, {name: 'decrement'}]}
    onAccessibilityAction={event => {
      const action = event.nativeEvent.actionName;
      if (disabled || (action !== 'increment' && action !== 'decrement')) return;
      const delta = action === 'increment' ? .05 : -.05;
      onCommit(Math.max(min, Math.min(1, Math.round((value + delta) * 100) / 100)));
    }}
    onLayout={event => {
      const nextWidth = event.nativeEvent.layout.width;
      if (nextWidth === width.current) return;
      width.current = nextWidth;
      cancelDrag();
    }}
    onStartShouldSetResponder={() => !disabled && width.current > 0}
    onResponderGrant={event => {
      if (disabled || width.current <= 0 || event.nativeEvent.touches?.length > 1) return;
      const {locationX, pageX} = event.nativeEvent;
      const next = toValue(locationX);
      drag.current = {value: next, originX: pageX - locationX};
      updatePreview(next);
    }}
    onResponderStart={event => {
      if (event.nativeEvent.touches?.length > 1) cancelDrag();
    }}
    onResponderMove={event => {
      if (event.nativeEvent.touches?.length > 1) {
        cancelDrag();
        return;
      }
      if (disabled || !drag.current) return;
      const next = toValue(event.nativeEvent.pageX - drag.current.originX);
      if (next === drag.current.value) return;
      drag.current.value = next;
      updatePreview(next);
    }}
    onResponderRelease={() => {
      if (!drag.current) return;
      const finalValue = drag.current.value;
      cancelDrag();
      if (!disabled) onCommit(finalValue);
    }}
    onResponderTerminate={cancelDrag}
    style={[styles.target, disabled && styles.disabled]}>
    <View pointerEvents="none" style={styles.track}>
      <View style={[styles.fill, {left: `${Math.min(progress, baseline) * 100}%`, width: `${Math.abs(progress - baseline) * 100}%`}]} />
      {min < 0 && <View style={[styles.centerMark, {left: `${baseline * 100}%`}]} />}
      <View style={[styles.thumb, {left: `${progress * 100}%`}]} />
    </View>
  </View>;
}

const styles = StyleSheet.create({
  target: {height: 44, justifyContent: 'center'},
  disabled: {opacity: .4},
  track: {height: 4, borderRadius: 2, backgroundColor: colors.borderStrong, justifyContent: 'center'},
  centerMark: {position: 'absolute', width: 1, height: 10, backgroundColor: colors.textSecondary},
  fill: {position: 'absolute', height: 4, borderRadius: 2, backgroundColor: colors.primary},
  thumb: {position: 'absolute', width: 18, height: 18, marginLeft: -9, borderRadius: 9, backgroundColor: colors.primarySoft, borderWidth: 2, borderColor: colors.primary},
});
