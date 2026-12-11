import React, {useEffect, useRef, type ReactNode} from 'react';
import {AccessibilityInfo, Animated, Easing, type StyleProp, type ViewStyle} from 'react-native';

export function CameraPanelTransition({children, style}: {children: ReactNode; style?: StyleProp<ViewStyle>}) {
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let active = true;
    let animation: Animated.CompositeAnimation | undefined;
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (!active) return;
      if (enabled) {
        progress.setValue(1);
        return;
      }
      animation = Animated.timing(progress, {toValue: 1, duration: 180, easing: Easing.out(Easing.cubic), useNativeDriver: true});
      animation.start();
    }).catch(() => {if (active) progress.setValue(1);});
    return () => {
      active = false;
      animation?.stop?.();
    };
  }, [progress]);

  return <Animated.View style={[style, {opacity: progress}]}>{children}</Animated.View>;
}
