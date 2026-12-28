import React, {createContext, useContext, useMemo} from 'react';
import {StyleSheet} from 'react-native';
import {Text} from '../../i18n/components';
import {translate} from '../../i18n';
import {poseZoom, visibleZoomOptions} from '../../silhouettes/poseZoom';

const Presets = createContext<number[] | undefined>(undefined);

export function PoseZoomProvider({options, factor, ultraWide, remote, children}: {
  options: number[]; factor: number; ultraWide: boolean; remote: boolean; children: React.ReactNode;
}) {
  const values = useMemo(() => visibleZoomOptions(options, factor, ultraWide, remote).displayed,
    [options, factor, ultraWide, remote]);
  return <Presets.Provider value={values}>{children}</Presets.Provider>;
}

export function PoseZoom({id, badge = false}: {id: string; badge?: boolean}) {
  const value = poseZoom(id, useContext(Presets));
  return <Text style={badge ? styles.badge : styles.inline} numberOfLines={1} maxFontSizeMultiplier={1.25}
    accessibilityLabel={`${translate('推薦')} ${value}×`}>{badge ? '★ ' : '  ★ '}{value}×</Text>;
}

const styles = StyleSheet.create({
  badge: {position: 'absolute', right: 3, bottom: 3, paddingHorizontal: 5, paddingVertical: 2,
    borderRadius: 8, overflow: 'hidden', backgroundColor: 'rgba(10,13,19,.9)', color: '#FFDB85', fontSize: 11, fontWeight: '700'},
  inline: {fontSize: 11, fontWeight: '700'},
});
