import {GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable} from 'expo-glass-effect';
import React, {useEffect, useRef} from 'react';
import {Animated, StyleSheet} from 'react-native';
import Svg, {Circle, Path, Rect} from 'react-native-svg';
import {Text, View} from '../../i18n/components';

export type AlignmentStatus = {person: boolean; background?: boolean};

function Mark({person, ready}: {person: boolean; ready: boolean}) {
  const color = ready ? '#87EBC3' : '#F4CB79';
  return <View style={styles.item}>
    <Svg width={17} height={17} viewBox="0 0 20 20" fill="none" stroke={color}
      strokeWidth={1.65} strokeLinecap="round" strokeLinejoin="round">
      {person ? <>
        <Circle cx={9} cy={6} r={3.1} />
        <Path d="M2.8 16.5c.2-3.4 2.6-5.3 6.2-5.3s6 1.9 6.2 5.3" />
      </> : <>
        <Rect x={1.8} y={3} width={15.6} height={13.5} rx={3} />
        <Circle cx={6.1} cy={7.2} r={1} fill={color} stroke="none" />
        <Path d="m2.3 14 4.1-4 2.5 2.2 3.8-4 4.3 4.3" />
      </>}
      {ready && <>
        <Circle cx={15} cy={15} r={4.4} fill={color} stroke="#132329" strokeWidth={1} />
        <Path d="m12.9 15 1.5 1.4 2.7-3" stroke="#12332B" strokeWidth={1.4} />
      </>}
    </Svg>
    <Text numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}
      style={[styles.label, {color}]}>{person ? '人物' : '背景'}</Text>
  </View>;
}

function Indicator({person = false, ready}: {person?: boolean; ready: boolean}) {
  const progress = useRef(new Animated.Value(ready ? 1 : 0)).current;
  useEffect(() => {
    const fade = Animated.timing(progress, {toValue: ready ? 1 : 0, duration: 180, useNativeDriver: true});
    fade.start();
    return () => fade.stop();
  }, [ready, progress]);
  return <View accessible accessibilityLabel={person ? '人物' : '背景'}
    accessibilityValue={{text: ready ? '已對齊' : '尚未對齊'}} style={styles.indicator}>
    <Animated.View style={{opacity: progress.interpolate({inputRange: [0, 1], outputRange: [1, 0]})}}>
      <Mark person={person} ready={false} />
    </Animated.View>
    <Animated.View style={[StyleSheet.absoluteFill, {opacity: progress}]}>
      <Mark person={person} ready />
    </Animated.View>
  </View>;
}

export function AlignmentPill({person, background}: AlignmentStatus) {
  return <View style={styles.pill} pointerEvents="none">
    {isGlassEffectAPIAvailable() && isLiquidGlassAvailable() && <GlassView style={styles.glass}
      colorScheme="dark" tintColor="rgba(5,10,15,.45)" />}
    <Indicator person ready={person} />
    {background !== undefined && <>
      <View style={styles.divider} />
      <Indicator ready={background} />
    </>}
  </View>;
}

const styles = StyleSheet.create({
  glass: {position: 'absolute', top: 0, bottom: 0, left: 0, right: 0, borderRadius: 16},
  pill: {alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', maxWidth: '100%',
    borderRadius: 16, overflow: 'hidden', marginTop: 5, paddingHorizontal: 8, paddingVertical: 5,
    backgroundColor: 'rgba(4,8,12,.62)', borderWidth: 1, borderColor: 'rgba(255,255,255,.18)',
    borderTopColor: 'rgba(255,255,255,.27)'},
  indicator: {flexShrink: 1, minWidth: 0},
  item: {flexDirection: 'row', alignItems: 'center', gap: 3},
  label: {fontSize: 11, fontWeight: '600', flexShrink: 1},
  divider: {width: 1, height: 12, backgroundColor: 'rgba(255,255,255,.25)', marginHorizontal: 7},
});
