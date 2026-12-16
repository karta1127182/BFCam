import React, {type ReactNode} from 'react';
import {ScrollView, StyleSheet, useWindowDimensions} from 'react-native';
import {Text} from '../../i18n/components';
import {colors} from '../../theme';

type Props = {children: ReactNode; left: number; top: number; bottom: number};

export function OutlineRail({children, left, top, bottom}: Props) {
  const {width, height} = useWindowDimensions();
  return (
    <ScrollView
      style={[styles.rail, {left, top, width: Math.min(118, Math.max(100, width * 0.3)),
        maxHeight: Math.max(56, height - top - bottom)}]}
      contentContainerStyle={styles.content} indicatorStyle="white" bounces={false}>
      {children}
      <Text style={styles.hint}>調整輪廓：拖曳移動 · 雙指改變大小</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  rail: {position: 'absolute', zIndex: 41, borderRadius: 16, overflow: 'hidden',
    backgroundColor: 'rgba(12,16,20,0.96)', borderWidth: 1, borderColor: colors.borderStrong, elevation: 6},
  content: {padding: 4, gap: 2},
  hint: {marginTop: 2, padding: 6, borderTopWidth: 1, borderColor: colors.borderStrong,
    fontSize: 11, lineHeight: 16, color: colors.textSecondary, textAlign: 'center'},
});
