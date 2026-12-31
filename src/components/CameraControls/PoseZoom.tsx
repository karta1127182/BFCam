import React, {createContext, useContext, useMemo} from 'react';
import {StyleSheet} from 'react-native';
import {Pressable, Text, View} from '../../i18n/components';
import {translate} from '../../i18n';
import {availableZoom, poseZoom, rangeZoom, visibleZoomOptions} from '../../silhouettes/poseZoom';

import type {ShotRange} from '../../templates/poseSuggestions';

const Framing = createContext<{onRange?: (range: ShotRange) => void; range?: ShotRange; presets?: number[]; templateId?: string}>({});

export function PoseZoomProvider({onRange, range, templateId, options, factor, ultraWide, remote, children}: {
  onRange?: (range: ShotRange) => void; range?: ShotRange; templateId?: string; options: number[]; factor: number; ultraWide: boolean; remote: boolean; children: React.ReactNode;
}) {
  const value = useMemo(() => ({
    onRange, range, presets: visibleZoomOptions(options, factor, ultraWide, remote).displayed, templateId,
  }), [options, factor, ultraWide, remote, templateId, range, onRange]);
  return <Framing.Provider value={value}>{children}</Framing.Provider>;
}

export const useShotRange = () => useContext(Framing);

export function usePoseZoom(id: string | undefined, presets?: number[], templateId?: string) {
  const framing = useContext(Framing);
  const options = presets ?? framing.presets;
  if (framing.range && framing.range !== 'auto') return availableZoom(rangeZoom[framing.range], options);
  return id ? poseZoom(id, options, templateId ?? framing.templateId) : undefined;
}

export function PoseZoom({id, badge = false, templateId}: {id: string; badge?: boolean; templateId?: string}) {
  const value = usePoseZoom(id, undefined, templateId);
  return <Text style={badge ? styles.badge : styles.inline} numberOfLines={1} maxFontSizeMultiplier={1.25}
    accessibilityLabel={`${translate('推薦')} ${value}×`}>{badge ? '★ ' : '  ★ '}{value}×</Text>;
}

export function RangePicker({value, onChange}: {value: ShotRange; onChange: (value: ShotRange) => void}) {
  const {presets} = useContext(Framing);
  const fallback = value !== 'auto' && availableZoom(rangeZoom[value], presets) !== rangeZoom[value];
  return <View>
    <View style={styles.row}>
    {(['auto', 'wide', 'full', 'half'] as const).map(range => {
      const selected = value === range;
      const zoom = range === 'auto' ? undefined : availableZoom(rangeZoom[range], presets);
      return <Pressable key={range} accessibilityRole="button" accessibilityState={{selected}}
        onPress={() => onChange(range)} style={[styles.tab, selected && styles.active]}>
        <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.text, selected && styles.gold]}>{range === 'auto' ? '自動' : range === 'wide' ? '大景全身' : range === 'half' ? '半身特寫' : '人景各半'}</Text>
        {range !== 'auto' && <Text style={styles.gold}>★ {zoom}×</Text>}
      </Pressable>;
    })}
    </View>
    {fallback && <Text style={styles.notice} accessibilityLiveRegion="polite">
      {value === 'wide' ? '此鏡頭沒有 0.5×，可退後一些保留更多背景。' : '此鏡頭沒有建議倍率，請依取景框調整距離。'}
    </Text>}
  </View>;
}

const styles = StyleSheet.create({
  notice: {fontSize: 12, color: '#E2E4E8', lineHeight: 17, marginBottom: 6},
  row: {flexDirection: 'row', gap: 4, marginVertical: 6, padding: 3, borderRadius: 16, backgroundColor: '#101419'},
  tab: {flex: 1, minHeight: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center'},
  active: {backgroundColor: '#42382A'},
  text: {fontSize: 14, color: '#E2E4E8', fontWeight: '600'},
  gold: {fontSize: 12, color: '#FFDB85', fontWeight: '700'},
  badge: {position: 'absolute', right: 3, bottom: 3, paddingHorizontal: 5, paddingVertical: 2,
    borderRadius: 8, overflow: 'hidden', backgroundColor: 'rgba(10,13,19,.9)', color: '#FFDB85', fontSize: 11, fontWeight: '700'},
  inline: {fontSize: 11, fontWeight: '700'},
});
