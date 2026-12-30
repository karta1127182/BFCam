import React, {useEffect, useRef, useState} from 'react';
import {StyleSheet, type GestureResponderEvent} from 'react-native';
import {Text, View} from '../../i18n/components';
import {colors} from '../../theme';

type Props = {
  width: number;
  height: number;
  position: number;
  onPosition: (value: number) => void;
};

export function splitFraction(value: number) {
  return Math.max(.05, Math.min(.95, value));
}

// Use screen coordinates: the handle itself moves underneath the finger.
export function CompareHandle({width, height, position, onPosition}: Props) {
  const drag = useRef<{x: number; fraction: number; width: number; height: number} | null>(null);
  const [dragging, setDragging] = useState(false);
  const [intro, setIntro] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setIntro(false), 2200);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    drag.current = null;
    setDragging(false);
  }, [width, height]);
  if (width < 88 || height < 60) return null;
  const stop = () => {
    drag.current = null;
    setDragging(false);
  };
  const begin = ({nativeEvent}: GestureResponderEvent) => {
    if (nativeEvent.touches.length !== 1 || !Number.isFinite(nativeEvent.pageX)) return stop();
    drag.current = {x: nativeEvent.pageX, fraction: position, width, height};
    setIntro(false);
    setDragging(true);
  };
  const move = ({nativeEvent}: GestureResponderEvent) => {
    const initial = drag.current;
    if (!initial) return;
    if (nativeEvent.touches.length !== 1 || !Number.isFinite(nativeEvent.pageX) ||
        initial.width !== width || initial.height !== height) return stop();
    const next = initial.fraction + (nativeEvent.pageX - initial.x) / width;
    onPosition(Math.abs(next - .5) * width <= 4 ? .5 : splitFraction(next));
  };
  const x = width * position;
  const left = Math.max(0, Math.min(width - 48, x - 24));
  const offset = Math.max(-8, Math.min(8, x - left - 24));
  const showLabels = (intro || dragging) && height >= 105;
  return <>
    {showLabels && <View style={styles.labels} pointerEvents="none">
      {x >= 96 && <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.tag, {maxWidth: x - 15}]}>原圖</Text>}
      {width - x >= 96 && <Text numberOfLines={1} adjustsFontSizeToFit
        style={[styles.tag, styles.after, {maxWidth: width - x - 15}]}>編輯後</Text>}
    </View>}
    <View testID="comparison-handle" accessible={false}
      style={[styles.target, {left, top: Math.min(height - 48, height * .7 - 24)}]}
      onStartShouldSetResponder={event => event.nativeEvent.touches.length === 1}
      onResponderGrant={begin} onResponderMove={move} onResponderRelease={stop}
      onResponderStart={event => {if (event.nativeEvent.touches.length > 1) stop();}}
      onResponderTerminate={stop}>
      <View pointerEvents="none" style={[styles.knob, {transform: [{translateX: offset}]}, dragging && styles.moving]}>
        <View style={[styles.arrow, styles.left]} /><View style={styles.arrow} />
      </View>
    </View>
  </>;
}

const styles = StyleSheet.create({
  labels: {position: 'absolute', left: 8, right: 8, top: 8, flexDirection: 'row'},
  tag: {paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12, overflow: 'hidden',
    color: colors.text, backgroundColor: 'rgba(9,12,17,.83)', fontSize: 12, fontWeight: '700'},
  after: {marginLeft: 'auto', color: colors.primarySoft},
  target: {position: 'absolute', width: 48, height: 48, justifyContent: 'center', alignItems: 'center'},
  knob: {width: 32, height: 32, borderRadius: 16, backgroundColor: '#15181E', borderWidth: 2,
    borderColor: colors.primarySoft, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4},
  moving: {borderColor: colors.primary, backgroundColor: '#423420'},
  arrow: {width: 7, height: 7, borderRightWidth: 2, borderTopWidth: 2, borderColor: colors.primarySoft,
    transform: [{rotate: '45deg'}]},
  left: {transform: [{rotate: '-135deg'}]},
});
