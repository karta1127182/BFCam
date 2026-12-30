import React, {createContext, useContext, useMemo} from 'react';
import {StyleSheet} from 'react-native';
import {Text} from '../../i18n/components';
import {translate} from '../../i18n';
import {poseZoom, visibleZoomOptions} from '../../silhouettes/poseZoom';

const Framing = createContext<{presets?: number[]; templateId?: string}>({});

export function PoseZoomProvider({templateId, options, factor, ultraWide, remote, children}: {
  templateId?: string; options: number[]; factor: number; ultraWide: boolean; remote: boolean; children: React.ReactNode;
}) {
  const value = useMemo(() => ({
    presets: visibleZoomOptions(options, factor, ultraWide, remote).displayed, templateId,
  }), [options, factor, ultraWide, remote, templateId]);
  return <Framing.Provider value={value}>{children}</Framing.Provider>;
}

export function usePoseZoom(id: string | undefined, presets?: number[], templateId?: string) {
  const framing = useContext(Framing);
  return id ? poseZoom(id, presets ?? framing.presets, templateId ?? framing.templateId) : undefined;
}

export function PoseZoom({id, badge = false, templateId}: {id: string; badge?: boolean; templateId?: string}) {
  const value = usePoseZoom(id, undefined, templateId);
  return <Text style={badge ? styles.badge : styles.inline} numberOfLines={1} maxFontSizeMultiplier={1.25}
    accessibilityLabel={`${translate('推薦')} ${value}×`}>{badge ? '★ ' : '  ★ '}{value}×</Text>;
}

const styles = StyleSheet.create({
  badge: {position: 'absolute', right: 3, bottom: 3, paddingHorizontal: 5, paddingVertical: 2,
    borderRadius: 8, overflow: 'hidden', backgroundColor: 'rgba(10,13,19,.9)', color: '#FFDB85', fontSize: 11, fontWeight: '700'},
  inline: {fontSize: 11, fontWeight: '700'},
});
