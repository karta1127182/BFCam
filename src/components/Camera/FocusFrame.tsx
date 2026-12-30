import React from 'react';
import {StyleSheet, View} from 'react-native';

type Props = {x: number; y: number; width: number; height: number};

export function validFocusPoint(x: number, y: number) {
  return Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= 1 && y >= 0 && y <= 1;
}

// Keep only the visual brackets inside the preview. Metering uses the exact tap.
export function focusBounds({x, y, width, height}: Props) {
  if (!validFocusPoint(x, y) || !Number.isFinite(width) || !Number.isFinite(height)) return null;
  const size = Math.min(48, width - 4, height - 4);
  if (size < 32) return null;
  const left = Math.max(2, Math.min(width - size - 2, x * width - size / 2));
  const top = Math.max(2, Math.min(height - size - 2, y * height - size / 2));
  return {left, top, width: size, height: size};
}

export function FocusFrame(props: Props) {
  const bounds = focusBounds(props);
  if (!bounds) return null;
  return <View pointerEvents="none" accessible={false} style={[styles.frame, bounds]}>
    {corners.map((corner, index) => <View key={index} style={[styles.corner, corner]}>
      <View style={styles.highlight} />
    </View>)}
  </View>;
}

const corners = [
  {top: 0, left: 0},
  {top: 0, right: 0, transform: [{rotate: '90deg'}]},
  {bottom: 0, right: 0, transform: [{rotate: '180deg'}]},
  {bottom: 0, left: 0, transform: [{rotate: '270deg'}]},
];

const styles = StyleSheet.create({
  frame: {position: 'absolute'},
  corner: {position: 'absolute', width: 14, height: 14, borderTopLeftRadius: 8,
    borderLeftWidth: 4, borderTopWidth: 4, borderColor: 'rgba(0,0,0,.68)'},
  highlight: {position: 'absolute', top: -3, left: -3, width: 12, height: 12,
    borderTopLeftRadius: 7, borderLeftWidth: 2, borderTopWidth: 2, borderColor: '#ffe49a'},
});
