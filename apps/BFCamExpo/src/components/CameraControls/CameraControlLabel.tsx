import React, {useEffect, useRef} from 'react';
import {AccessibilityInfo, Animated, StyleSheet, type StyleProp, type TextStyle} from 'react-native';
import {Text} from '../../i18n/components';

type Props = {
  text: string;
  visible: boolean;
  width?: number;
  stacked?: boolean;
  textStyle?: StyleProp<TextStyle>;
};

export function CameraControlLabel({text, visible, width = 48, stacked = false, textStyle}: Props) {
  const progress = useRef(new Animated.Value(visible ? 1 : 0)).current;
  const reduceMotion = useRef(false);

  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (mounted) reduceMotion.current = value;
    }).catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      reduceMotion.current = value;
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion.current) {
      progress.setValue(visible ? 1 : 0);
      return;
    }
    const animation = Animated.timing(progress, {toValue: visible ? 1 : 0, duration: 160, useNativeDriver: false});
    animation.start();
    return () => animation.stop?.();
  }, [progress, visible]);

  return <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    style={[styles.clip, {opacity: progress}, stacked
      ? {width, height: progress.interpolate({inputRange: [0, 1], outputRange: [0, 16]})}
      : {width: progress.interpolate({inputRange: [0, 1], outputRange: [0, width]})}]}>
    <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={.8} style={[styles.label, {width}, textStyle]}>{text}</Text>
  </Animated.View>;
}

const styles = StyleSheet.create({
  clip: {overflow: 'hidden', alignSelf: 'center'},
  label: {color: '#FFF0CF', fontSize: 11, fontWeight: '700', lineHeight: 16, textAlign: 'center'},
});
