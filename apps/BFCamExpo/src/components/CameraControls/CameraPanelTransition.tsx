import React, {useCallback, useEffect, useRef, type ReactNode} from 'react';
import {AccessibilityInfo, Animated, Easing, LayoutAnimation, type StyleProp, type ViewStyle} from 'react-native';

export function useCameraPanelLayout() {
  const reduceMotion = useRef(true);
  useEffect(() => {
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (active) reduceMotion.current = enabled;
    }).catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      reduceMotion.current = enabled;
    });
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return useCallback(() => {
    if (reduceMotion.current) return;
    LayoutAnimation.configureNext({
      duration: 170,
      update: {type: 'easeInEaseOut'},
      delete: {type: 'easeInEaseOut', property: 'opacity'},
    });
  }, []);
}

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

  return <Animated.View style={[style, {
    opacity: progress,
    transform: [{translateY: progress.interpolate({inputRange: [0, 1], outputRange: [7, 0]})}],
  }]}>{children}</Animated.View>;
}
