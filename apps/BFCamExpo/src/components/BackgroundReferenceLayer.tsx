import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {Animated, StyleSheet} from 'react-native';

import {backgroundOffset, backgroundGuidance, countdownBackgroundAllowed, isPlainBackground} from '../utils/backgroundReference';
import type {GrayImage} from '../utils/geometryComposition';

const unknown = backgroundGuidance(null);

export function useBackgroundMatch(image?: GrayImage | null) {
  const personOnly = useMemo(() => isPlainBackground(image), [image]);
  const [result, setResult] = useState({image, guidance: unknown});
  const cancelBackgroundAt = useRef<number | null>(null);
  const expiry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(expiry.current), [image]);
  const observeBackground = useCallback((frame: GrayImage | null, running = false) => {
    clearTimeout(expiry.current);
    if (personOnly) {
      cancelBackgroundAt.current = null;
      return true;
    }
    const offset = image && frame ? backgroundOffset(image, frame) : null;
    const guidance = backgroundGuidance(offset);
    const obscured = !offset && !!frame?.excluded;
    const now = Date.now();
    const deadline = cancelBackgroundAt.current;
    const expired = running && deadline !== null && now >= deadline;
    // An uncertain match can hold a countdown, never start one or release the shutter.
    cancelBackgroundAt.current = guidance.withinTolerance ? null
      : Math.min(running ? deadline ?? Infinity : Infinity, now + (obscured ? 1000 : 500));
    setResult(previous => ({image, guidance: obscured && running && !expired && previous.image === image
      ? {...guidance, opacity: previous.guidance.opacity} : guidance}));
    if (image && frame) expiry.current = setTimeout(() => setResult({image, guidance: unknown}), 2600);
    return !expired && !!image && !!frame && countdownBackgroundAllowed(guidance.aligned, running, cancelBackgroundAt.current, now);
  }, [image, personOnly]);
  const guidance = result.image === image ? result.guidance : unknown;
  return {personOnly, backgroundAligned: personOnly || guidance.aligned,
    backgroundOpacity: personOnly ? 0 : guidance.opacity, cancelBackgroundAt, observeBackground};
}

export function BackgroundReferenceLayer({uri, mirrored, targetOpacity}: {
  uri: string; mirrored: boolean; targetOpacity: number;
}) {
  const opacity = useRef(new Animated.Value(.3)).current;
  useEffect(() => {
    const animation = Animated.timing(opacity, {toValue: targetOpacity, duration: 350, useNativeDriver: true});
    animation.start();
    return () => animation.stop();
  }, [targetOpacity, opacity]);
  return <Animated.Image pointerEvents="none" accessible={false} source={{uri}} resizeMode="cover"
    style={[StyleSheet.absoluteFill, styles.image, mirrored && styles.mirrored, {opacity}]} />;
}

const styles = StyleSheet.create({
  image: {width: '100%', height: '100%'},
  mirrored: {transform: [{scaleX: -1}]},
});
