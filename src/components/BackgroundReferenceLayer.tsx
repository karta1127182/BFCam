import React, {useEffect, useRef} from 'react';
import {Animated, StyleSheet} from 'react-native';

export function BackgroundReferenceLayer({uri, mirrored, inside}: {
  uri: string; mirrored: boolean; inside: boolean;
}) {
  const opacity = useRef(new Animated.Value(.3)).current;
  useEffect(() => {
    if (inside) Animated.timing(opacity, {toValue: 0, duration: 350, useNativeDriver: true}).start();
  }, [inside, opacity]);
  return <Animated.Image pointerEvents="none" accessible={false} source={{uri}} resizeMode="cover"
    style={[StyleSheet.absoluteFill, styles.image, mirrored && styles.mirrored, {opacity}]} />;
}

const styles = StyleSheet.create({
  image: {width: '100%', height: '100%'},
  mirrored: {transform: [{scaleX: -1}]},
});
