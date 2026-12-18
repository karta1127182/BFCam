import React from 'react';
import {ScrollView, StyleSheet} from 'react-native';
import {Pressable, Text} from '../../i18n/components';
import {colors} from '../../theme';

export const floatingZoomBottom = 10;
const zoomTargetSize = 44;
const zoomStripPadding = 2;
export const bottomAboveZoom = floatingZoomBottom + zoomTargetSize + 2 * zoomStripPadding + 10;

type Props = {
  remoteControl?: boolean;
  zoomLevel: number;
  zoomOptions: number[];
  zoomDisplayFactor: number;
  cameraReady: boolean;
  isCapturing: boolean;
  ultraWideActive?: boolean;
  telephotoActive?: boolean;
  onToggleUltraWide?: () => void;
  onToggleTelephoto?: () => void;
  onZoom: (value: number) => void;
};

export function ZoomStrip({remoteControl, zoomLevel, zoomOptions: available, zoomDisplayFactor, cameraReady, isCapturing,
  ultraWideActive, telephotoActive, onToggleUltraWide, onToggleTelephoto, onZoom}: Props) {
  // A separate ultra-wide button already represents the low end of a virtual camera.
  const presets = available.filter((value, index) => value * zoomDisplayFactor >= .99 ||
    (index === 0 && !onToggleUltraWide));
  const zoomOptions = remoteControl || !presets.length ? available : presets;
  const disabled = !cameraReady || isCapturing;
  const current = Number((zoomLevel * zoomDisplayFactor).toFixed(1));
  const closest = zoomOptions.reduce<number | undefined>((best, value) =>
    best === undefined || Math.abs(value - zoomLevel) < Math.abs(best - zoomLevel) ? value : best, undefined);
  const button = (label: string, short: string, selected: boolean, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{selected, disabled}} accessibilityValue={selected ? {text: `${current} 倍`} : undefined}
      disabled={disabled} onPress={onPress}
      style={({pressed}) => [styles.target, selected && styles.selected, (pressed || disabled) && styles.dim]}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.text, selected && styles.active]}>
        {selected ? `${current}×` : short}
      </Text>
    </Pressable>
  );
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.strip} contentContainerStyle={styles.row}>
      {onToggleUltraWide && button('超廣角', '.5', !!ultraWideActive, onToggleUltraWide)}
      {zoomOptions.map(value => {
        const display = Number((value * zoomDisplayFactor).toFixed(1));
        return button(`${display} 倍`, String(display).replace(/^0\./, '.'), !ultraWideActive && !telephotoActive && closest === value, () => onZoom(value));
      })}
      {onToggleTelephoto && button('長焦', '長焦', !!telephotoActive, onToggleTelephoto)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: {flexGrow: 0, maxWidth: '100%', borderRadius: 24, backgroundColor: 'rgba(10,13,16,.76)'},
  row: {padding: zoomStripPadding, gap: 2},
  target: {minWidth: zoomTargetSize, height: zoomTargetSize, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, borderRadius: 22},
  selected: {backgroundColor: colors.primary},
  text: {color: colors.text, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums']},
  active: {color: colors.background, fontWeight: '800'},
  dim: {opacity: 0.6},
});
