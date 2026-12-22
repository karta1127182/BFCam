import {analysisNow, compositionResultTtl} from '../../utils/compositionAnalysis';
import {createOverlayHistory} from '../../utils/trackingDisplay';
import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AccessibilityInfo, Animated, StyleSheet, View, type LayoutChangeEvent} from 'react-native';
import Svg, {Defs, LinearGradient, Path, RadialGradient, Rect, Stop} from 'react-native-svg';
import {GuideRenderer} from '../GuideRenderer/GuideRenderer';
import {measureLineAlignment, projectCompositionLines, type Alignment, type FramingAlignment} from '../../utils/compositionAlignment';
import type {Guide} from '../../types/composition';
import type {GrayImage} from '../../utils/geometryComposition';

const labels = {
  left: '手機向左', right: '手機向右', up: '手機向上', down: '手機向下',
  'rotate-left': '逆時針旋轉手機', 'rotate-right': '順時針旋轉手機', aligned: '構圖已對齊',
};
const edgeRotation = {up: '0deg', down: '180deg', left: '-90deg', right: '90deg'};
type Edge = keyof typeof edgeRotation;
type EdgeTone = 'dark' | 'bright' | 'warm';
export type EdgeTones = Record<Edge, EdgeTone>;
const darkEdges: EdgeTones = {up: 'dark', down: 'dark', left: 'dark', right: 'dark'};
const palette = {
  dark: {colors: ['#FFAD47', '#FFD68A', '#FFB75E'], arrow: '#FFF1C6', outline: '#201704', wave: '#FFF1C6'},
  bright: {colors: ['#9B530D', '#C47A31', '#8C4709'], arrow: '#FFF1C6', outline: '#643100', wave: '#FFD68A'},
  warm: {colors: ['#FCE1A3', '#624065', '#FCE1A3'], arrow: '#FFF1C6', outline: '#492951', wave: '#FCE1A3'},
};

// Sample a narrow strip just inside each visible edge, including centre cropping.
export function sampleEdgeTones(image: GrayImage, viewport: {width: number; height: number}, previous: EdgeTones, mirrored: boolean) {
  const {width, height, pixels, warmth} = image;
  if (!viewport.width || !viewport.height) return previous;
  const scale = Math.max(viewport.width / width, viewport.height / height);
  const read = (x: number, y: number) => {
    const px = Math.floor(width / 2 + (mirrored ? -x : x) * viewport.width / scale);
    const py = Math.floor(height / 2 + y * viewport.height / scale);
    return py * width + px;
  };
  const next = {...previous};
  const edges: Record<Edge, (t: number) => number> = {
    left: t => read(-.46, t), right: t => read(.46, t),
    up: t => read(t, -.46), down: t => read(t, .46),
  };
  for (const edge of Object.keys(edges) as Edge[]) {
    let light = 0;
    let warmPixels = 0;
    for (let i = 0; i < 24; i++) {
      const index = edges[edge]((i + .5) / 24 - .5);
      light += pixels[index];
      warmPixels += warmth?.[index] ?? 0;
    }
    if (warmPixels >= (previous[edge] === 'warm' ? 8 : 13)) next[edge] = 'warm';
    else next[edge] = light / 24 > (previous[edge] === 'bright' ? 136 : 166) ? 'bright' : 'dark';
  }
  return (Object.keys(edges) as Edge[]).every(edge => next[edge] === previous[edge]) ? previous : next;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(value => {
      if (mounted) setReduced(value);
    });
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduced);
    return () => {mounted = false; subscription.remove();};
  }, []);
  return reduced;
}

function AlignedFrame() {
  const reduced = useReducedMotion();
  const progress = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return;
    progress.setValue(0);
    const sweep = Animated.timing(progress, {toValue: 1, duration: 720, useNativeDriver: true, isInteraction: false});
    sweep.start();
    return () => sweep.stop();
  }, [progress, reduced]);
  const glow = reduced ? .52 : progress.interpolate({
    inputRange: [0, .18, 1], outputRange: [.76, 1, .46],
  });
  return <View style={StyleSheet.absoluteFill}>
    <Animated.View style={[StyleSheet.absoluteFill, {opacity: glow}]}>
    <Svg width="100%" height="100%">
      <Defs>
        {(['left', 'right', 'top', 'bottom'] as const).map(edge =>
          <LinearGradient key={edge} id={edge}
            x1={edge === 'right' ? '100%' : '0%'} x2={edge === 'left' ? '100%' : '0%'}
            y1={edge === 'bottom' ? '100%' : '0%'} y2={edge === 'top' ? '100%' : '0%'}>
            <Stop offset="0" stopColor="#35FFB6" stopOpacity={.85} />
            <Stop offset="0.36" stopColor="#12EA95" stopOpacity={.38} />
            <Stop offset="1" stopColor="#12EA95" stopOpacity={0} />
          </LinearGradient>)}
      </Defs>
      <Rect width="10%" height="100%" fill="url(#left)" />
      <Rect x="90%" width="10%" height="100%" fill="url(#right)" />
      <Rect width="100%" height="7%" fill="url(#top)" />
      <Rect y="93%" width="100%" height="7%" fill="url(#bottom)" />
    </Svg>
    </Animated.View>
    <Animated.View style={[styles.confirmation, reduced ? styles.reducedConfirmation : {
      opacity: progress.interpolate({inputRange: [0, .18, 1], outputRange: [.85, 1, .72]}),
    }]} />
  </View>;
}

// Local Y runs from the edge toward the centre, before the edge rotation.
export function edgeFlow(inward: boolean, depth: number) {
  const wave = [-.08 * depth, .52 * depth];
  const arrow = [0, 1];
  return inward ? {wave, arrow} : {wave: wave.reverse(), arrow: arrow.reverse()};
}

function DirectionLight({direction, strength, brightness, width, height, safeTop, distance}: {
  distance?: 'closer' | 'farther';
  direction: Exclude<Alignment['direction'], 'aligned'>;
  strength: number;
  brightness: EdgeTones;
  width: number;
  height: number;
  safeTop: number;
}) {
  const side = direction === 'rotate-left' || direction === 'rotate-right' ? 'up' : direction;
  const horizontal = side === 'up' || side === 'down';
  const {colors, arrow: arrowColor, outline, wave} = palette[brightness[side]];
  const reduced = useReducedMotion();
  // The first 3.8% of positional error is already inside the alignment tolerance.
  const intensity = Math.min(1, Math.max(0, (strength - .21) / .79));
  const span = horizontal ? width : height;
  const depth = Math.min(90, (horizontal ? height : width) * .32);
  const level = useRef(new Animated.Value(intensity)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const duration = intensity > .67 ? 910 : intensity > .3 ? 1280 : 1850;
  useEffect(() => {
    if (reduced) {level.setValue(intensity); return;}
    const transition = Animated.timing(level, {toValue: intensity, duration: 330, useNativeDriver: true, isInteraction: false});
    transition.start();
    return () => transition.stop();
  }, [intensity, level, reduced]);
  useEffect(() => {
    pulse.setValue(0);
    if (reduced) return;
    const flow = Animated.loop(Animated.timing(pulse, {toValue: 1, duration, useNativeDriver: true, isInteraction: false}));
    flow.start();
    return () => flow.stop();
  }, [duration, pulse, reduced]);
  const inputRange = [0, .3, .67, 1];
  const spread = level.interpolate({inputRange, outputRange: [1, .94, .77, .53]});
  const reach = level.interpolate({inputRange, outputRange: [.21, .44, .74, 1]});
  const opacity = level.interpolate({inputRange, outputRange: [.48, .66, .85, 1]});
  const arrow = direction === 'rotate-right' ? 'M 4 21 Q 10 3 30 13 M 23 4 L 30 13 L 19 16'
    : direction === 'rotate-left' ? 'M 30 21 Q 24 3 4 13 M 11 4 L 4 13 L 15 16'
    : 'M 6 18 L 17 7 L 28 18';
  const centerX = side === 'left' ? depth / 2 : side === 'right' ? width - depth / 2 : width / 2;
  const centerY = side === 'up' ? depth / 2 : side === 'down' ? height - depth / 2 : height / 2;
  const inset = side === 'up' ? Math.max(6, Math.min(24, safeTop - 24)) : 2;
  const positions = side === 'down' ? [.09, .91] : [.19, .81];
  const inward = distance === 'farther';
  const flow = edgeFlow(inward, depth);
  const moving = !!distance && !reduced;
  const slide = Animated.multiply(
    pulse.interpolate({inputRange: [0, 1], outputRange: flow.arrow}),
    level.interpolate({inputRange: [0, 1], outputRange: side === 'left' ? [5, 27] : [-5, -27]}),
  );
  const arrowOpacity = moving ? pulse.interpolate({inputRange: [0, .14, .76, 1], outputRange: [.18, 1, 1, .18]}) : 1;
  return <View accessible={!distance} accessibilityLabel={distance ? undefined : labels[direction]} style={StyleSheet.absoluteFill}>
    <View style={[styles.absolute, {left: centerX - span / 2, top: centerY - depth / 2,
      width: span, height: depth, transform: [{rotate: edgeRotation[side]}]}]}>
      {/* Only the highlight contracts. The rim and its soft falloff always span the entire edge. */}
      <View style={StyleSheet.absoluteFill}>
        <Svg width={span} height={depth}>
          <Defs>
            <LinearGradient id="falloff" x1="0%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0" stopColor={colors[1]} stopOpacity={.36} />
              <Stop offset="0.32" stopColor={colors[1]} stopOpacity={.11} />
              <Stop offset="1" stopColor={colors[1]} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width={span} height={depth * .42} fill="url(#falloff)" />

        </Svg>
      </View>
      <Animated.View style={[styles.highlight, {opacity, transform: [{scaleX: spread}, {scaleY: reach}]}]}>
        <Svg width={span} height={depth}>
          <Defs>
            {colors.map((color, i) => <RadialGradient key={i} id={'bloom' + i}
              cx={['30%', '50%', '70%'][i]} cy="0%" fx={['30%', '50%', '70%'][i]} fy="0%" r="30%" rx="30%" ry="100%">
              <Stop offset="0" stopColor={color} stopOpacity={.88} />
              <Stop offset="0.4" stopColor={color} stopOpacity={.4} />
              <Stop offset="0.78" stopColor={color} stopOpacity={.055} />
              <Stop offset="1" stopColor={color} stopOpacity={0} />
            </RadialGradient>)}
          </Defs>
          {colors.map((_, i) => <Rect key={i} width={span} height={depth} fill={'url(#bloom' + i + ')'} />)}
        </Svg>
        {!reduced && <Animated.View style={[StyleSheet.absoluteFill, {
          opacity: pulse.interpolate({inputRange: [0, .45, 1], outputRange: [0, .87, 0]}),
          transform: [{translateY: pulse.interpolate({inputRange: [0, 1], outputRange: flow.wave})}],
        }]}>
          <Svg width={span} height={depth * .22}>
            <Defs>
              <RadialGradient id="wave" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0" stopColor={wave} />
                <Stop offset="1" stopColor={colors[1]} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width={span} height={depth * .22} fill="url(#wave)" />
          </Svg>
        </Animated.View>}
      </Animated.View>
      <View style={[styles.keyline, {backgroundColor: outline}]}>
        <View style={styles.core} />
      </View>
    </View>
    {(horizontal ? positions : [.5]).map(position => <Animated.View key={position} style={[styles.absolute, {
      left: horizontal ? position * width - 17 : side === 'left' ? 3 : width - 37,
      top: horizontal ? side === 'up' ? inset : height - 28 : height / 2 - 13,
      opacity: arrowOpacity,
      transform: [{translateX: moving ? slide : 0},
        {rotate: inward ? edgeRotation[side === 'left' ? 'right' : 'left'] : edgeRotation[side]}],
    }]}>
      <Svg width={34} height={26}>
        <Path d={arrow} fill="none" stroke={outline} strokeOpacity={.94} strokeWidth={6}
          strokeLinecap="round" strokeLinejoin="round" />
        <Path d={arrow} fill="none" stroke={arrowColor} strokeWidth={3}
          strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Animated.View>)}
  </View>;
}

export function useCompositionEdgeGuide(active: boolean, templateIndex: number) {
  const [brightness, setEdgeTones] = useState(darkEdges);
  const [alignment, setAlignment] = useState<Alignment | null>(null);
  const [scanLines, setScanLines] = useState<Guide[]>([]);
  useEffect(() => {
    if (!scanLines.length) return;
    const timer = setTimeout(() => setScanLines([]), 850);
    return () => clearTimeout(timer);
  }, [scanLines]);
  const viewport = useRef({width: 0, height: 0});
  const previous = useRef<{alignment: Alignment; capturedAt: number} | null>(null);
  const history = useMemo(() => createOverlayHistory<Alignment>(setAlignment), []);
  const clear = useCallback(() => {
    previous.current = null;
    history.clear();
  }, [history]);
  useEffect(clear, [active, templateIndex, clear]);
  useEffect(() => history.clear, [history]);
  const onLayout = useCallback(({nativeEvent: {layout}}: LayoutChangeEvent) => {
    viewport.current = layout;
    clear();
  }, [clear]);
  const showScan = useCallback((image: GrayImage | null, mirrored = false) => {
    if (image) setEdgeTones(last => sampleEdgeTones(image, viewport.current, last, mirrored));
    setScanLines(image ? projectCompositionLines(image, viewport.current, mirrored).map(({a, b}) => ({
      type: 'line', startX: a.x, startY: a.y, endX: b.x, endY: b.y,
    })) : []);
  }, []);
  const update = useCallback((image: GrayImage | null, mirrored = false, capturedAt = analysisNow()) => {
    if (!image) {clear(); return;}
    setEdgeTones(last => sampleEdgeTones(image, viewport.current, last, mirrored));
    if (!active) {clear(); return;}
    const age = analysisNow() - capturedAt;
    if (!Number.isFinite(age) || age < 0 || age >= compositionResultTtl) return;
    const next = measureLineAlignment(image, templateIndex, viewport.current, mirrored);
    const last = previous.current;
    if (next && last?.alignment.direction === next.direction &&
        capturedAt > last.capturedAt && capturedAt - last.capturedAt < 1000) history.observe(next, capturedAt);
    else if (next) history.clear();
    previous.current = next && {alignment: next, capturedAt};
  }, [active, clear, history, templateIndex]);
  return {brightness, alignment: active ? alignment : null, update, onLayout, scanLines, showScan};
}

export function CompositionEdgeGuide({alignment, onLayout, scanLines, visible = false, top = 72, brightness, safeTop, onAligned}: {
  onAligned: () => void;
  brightness: EdgeTones;
  safeTop: number;
  visible?: boolean;
  top?: number;
  scanLines: Guide[];
  alignment: FramingAlignment | null;
  onLayout: (event: LayoutChangeEvent) => void;
}) {
  const [size, setSize] = useState({width: 0, height: 0});
  const aligned = visible && alignment?.direction === 'aligned' && size.width > 0 && size.height > 0;
  const lastFeedback = useRef(0);
  useEffect(() => {
    if (!aligned || Date.now() - lastFeedback.current < 3000) return;
    lastFeedback.current = Date.now();
    onAligned();
  }, [aligned, onAligned]);
  const direction = alignment?.direction;
  return <View pointerEvents="none" onLayout={event => {
    setSize(event.nativeEvent.layout);
    onLayout(event);
  }} style={styles.layer}>
    {scanLines.length > 0 && <GuideRenderer guides={scanLines} />}
    {visible && (!direction || aligned) && <View accessible
      accessibilityLabel={aligned ? labels.aligned : '等待可辨識的構圖線條或人物'} style={StyleSheet.absoluteFill}>
      {aligned && <AlignedFrame />}
      {!aligned && corners.map((corner, index) => <View key={index} style={[styles.corner, corner, index < 2 && {top}]} />)}
    </View>}
    {visible && size.width > 0 && size.height > 0 && alignment && direction && direction !== 'aligned' &&
      (direction === 'closer' || direction === 'farther' ?
        <View accessible accessibilityLabel={direction === 'closer' ? '再靠近人物一點。' : '稍微拉遠一點。'} style={StyleSheet.absoluteFill}>
          {(['left', 'right'] as const).map(side =>
            <DirectionLight key={side} direction={side} distance={direction} strength={alignment.strength}
              brightness={brightness} width={size.width} height={size.height} safeTop={safeTop} />)}
        </View> :
      <DirectionLight direction={direction} strength={alignment.strength} brightness={brightness}
        width={size.width} height={size.height} safeTop={safeTop} />)}
  </View>;
}

const corners = [
  {left: 12, top: 72, borderLeftWidth: 2, borderTopWidth: 2},
  {right: 12, top: 72, borderRightWidth: 2, borderTopWidth: 2},
  {left: 12, bottom: 72, borderLeftWidth: 2, borderBottomWidth: 2},
  {right: 12, bottom: 72, borderRightWidth: 2, borderBottomWidth: 2},
];
const styles = StyleSheet.create({
  absolute: {position: 'absolute'},
  highlight: {transformOrigin: 'center top'},
  reducedConfirmation: {opacity: .8},
  layer: {...StyleSheet.absoluteFill, zIndex: 8},
  keyline: {position: 'absolute', top: 0, left: 0, right: 0, height: 4},
  core: {height: 2, backgroundColor: '#FFF1C6'},
  confirmation: {...StyleSheet.absoluteFill, borderWidth: 3, borderColor: '#75FFCD'},
  corner: {position: 'absolute', width: 20, height: 20, borderColor: '#FFCE78AA', borderRadius: 3},
});
