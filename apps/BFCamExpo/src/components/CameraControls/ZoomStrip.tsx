import React, {useCallback, useLayoutEffect, useRef} from 'react';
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
  const displayZoom = (value: number) => Number((value * zoomDisplayFactor).toFixed(1));
  const presets = available.filter((value, index) => value * zoomDisplayFactor >= .99 ||
    (index === 0 && !onToggleUltraWide));
  // The host can advertise both a lens action and numeric 0.5×. Keep the lens action.
  const candidates = remoteControl || !presets.length ? available : presets;
  const zoomOptions = candidates.filter((value, index) => {
    const label = displayZoom(value);
    return !(onToggleUltraWide && label === .5) &&
      candidates.findIndex(option => displayZoom(option) === label) === index;
  });
  const disabled = !cameraReady || isCapturing;
  const current = displayZoom(zoomLevel);
  const ultraWideSelected = !!ultraWideActive ||
    (!!remoteControl && !!onToggleUltraWide && !telephotoActive && current === .5);
  const closest = zoomOptions.reduce<number | undefined>((best, value) =>
    best === undefined || Math.abs(value - zoomLevel) < Math.abs(best - zoomLevel) ? value : best, undefined);
  const strip = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const viewport = useRef(0);
  const content = useRef(0);
  const offset = useRef(0);
  const bounds = useRef(new Map<string, {x: number; width: number}>());
  const activeLabel = ultraWideSelected ? '超廣角' : telephotoActive ? '長焦'
    : closest === undefined ? '' : `${displayZoom(closest)} 倍`;
  const revealActive = useCallback(() => {
    const item = bounds.current.get(activeLabel);
    const width = viewport.current;
    if (!item || !width) return;
    const limit = Math.max(0, content.current - width);
    const currentX = Math.min(limit, Math.max(0, offset.current));
    offset.current = currentX;
    if (!limit) return;
    const left = item.x - zoomStripPadding;
    const right = item.x + item.width + zoomStripPadding - width;
    const x = Math.min(limit, Math.max(0, Math.min(left, Math.max(currentX, right))));
    if (Math.abs(x - currentX) < .5) return;
    offset.current = x;
    strip.current?.scrollTo({x, animated: false});
  }, [activeLabel]);
  useLayoutEffect(revealActive, [revealActive]);
  const button = (label: string, short: string, selected: boolean, onPress: () => void) => (
    <Pressable key={label} accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{selected, disabled}} accessibilityValue={selected ? {text: `${current} 倍`} : undefined}
      disabled={disabled} onPress={onPress}
      onLayout={({nativeEvent: {layout}}) => {
        bounds.current.set(label, {x: layout.x, width: layout.width});
        if (selected) revealActive();
      }}
      style={({pressed}) => [styles.target, selected && styles.selected, (pressed || disabled) && styles.dim]}>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.text, selected && styles.active]}>
        {selected ? `${current}×` : short}
      </Text>
    </Pressable>
  );
  return (
    <ScrollView ref={strip} horizontal showsHorizontalScrollIndicator={false}
      onLayout={({nativeEvent: {layout}}) => {viewport.current = layout.width; revealActive();}}
      scrollEventThrottle={32} onScroll={event => {offset.current = event.nativeEvent.contentOffset.x;}}
      onContentSizeChange={width => {content.current = width; revealActive();}}
      style={styles.strip} contentContainerStyle={styles.row}>
      {onToggleUltraWide && button('超廣角', '.5', ultraWideSelected, onToggleUltraWide)}
      {zoomOptions.map(value => {
        const display = displayZoom(value);
        return button(`${display} 倍`, String(display).replace(/^0\./, '.'), !ultraWideSelected && !telephotoActive && closest === value, () => onZoom(value));
      })}
      {onToggleTelephoto && button('長焦', '長焦', !!telephotoActive, onToggleTelephoto)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  strip: {flexGrow: 0, maxWidth: '100%', borderRadius: 24, backgroundColor: 'rgba(10,13,19,.88)'},
  row: {padding: zoomStripPadding, gap: 2},
  target: {minWidth: zoomTargetSize, height: zoomTargetSize, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 5, borderRadius: 22},
  selected: {backgroundColor: colors.primary},
  text: {color: colors.text, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums']},
  active: {fontSize: 16, color: colors.background, fontWeight: '800'},
  dim: {opacity: 0.6},
});
