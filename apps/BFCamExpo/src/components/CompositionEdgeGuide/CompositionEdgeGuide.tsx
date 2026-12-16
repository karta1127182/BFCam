import React, {useCallback, useEffect, useRef, useState} from 'react';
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
type Brightness = Record<Edge, boolean>;
const darkEdges: Brightness = {up: false, down: false, left: false, right: false};

// Sample a narrow strip just inside each visible edge, including centre cropping.
function edgeBrightness(image: GrayImage, viewport: {width: number; height: number}, previous: Brightness, mirrored: boolean) {
  const {width, height, pixels} = image;
  if (!viewport.width || !viewport.height) return previous;
  const scale = Math.max(viewport.width / width, viewport.height / height);
  const read = (x: number, y: number) => {
    const px = Math.floor(width / 2 + (mirrored ? -x : x) * viewport.width / scale);
    const py = Math.floor(height / 2 + y * viewport.height / scale);
    return pixels[py * width + px];
  };
  const sums = {left: 0, right: 0, up: 0, down: 0};
  for (let i = 0; i < 24; i++) {
    const t = (i + .5) / 24 - .5;
    sums.left += read(-.46, t);
    sums.right += read(.46, t);
    sums.up += read(t, -.46);
    sums.down += read(t, .46);
  }
  const next = {...previous};
  for (const edge of Object.keys(sums) as Edge[]) {
    next[edge] = sums[edge] / 24 > (previous[edge] ? 136 : 166);
  }
  return next;
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    let mounted = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(value => {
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
    const sweep = Animated.timing(progress, {toValue: 1, duration: 640, useNativeDriver: true, isInteraction: false});
    sweep.start();
    return () => sweep.stop();
  }, [progress, reduced]);
  const spread = reduced ? 1 : progress.interpolate({inputRange: [0, 1], outputRange: [0, 1]});
  return <View style={StyleSheet.absoluteFill}>
    <View style={styles.confirmation} />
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
    <Animated.View style={[StyleSheet.absoluteFill, {
    opacity: reduced ? .82 : progress.interpolate({inputRange: [0, .65, 1], outputRange: [.65, 1, .8]}),
  }]}>
    <Animated.View style={[styles.rim, {top: 0, height: 4, width: '100%', transform: [{scaleX: spread}]}]} />
    <Animated.View style={[styles.rim, {bottom: 0, height: 4, width: '100%', transform: [{scaleX: spread}]}]} />
    <Animated.View style={[styles.rim, {left: 0, width: 4, height: '100%', transform: [{scaleY: spread}]}]} />
    <Animated.View style={[styles.rim, {right: 0, width: 4, height: '100%', transform: [{scaleY: spread}]}]} />
    </Animated.View>
  </View>;
}

function DirectionLight({direction, strength, brightness, width, height, safeTop, distance}: {
  distance?: 'closer' | 'farther';
  direction: Exclude<Alignment['direction'], 'aligned'>;
  strength: number;
  brightness: Brightness;
  width: number;
  height: number;
  safeTop: number;
}) {
  const side = direction === 'rotate-left' || direction === 'rotate-right' ? 'up' : direction;
  const horizontal = side === 'up' || side === 'down';
  const bright = brightness[side];
  const reduced = useReducedMotion();
  // The first 3.8% of positional error is already inside the alignment tolerance.
  const intensity = Math.min(1, Math.max(0, (strength - .21) / .79));
  const span = horizontal ? width : height;
  const depth = Math.min(90, (horizontal ? height : width) * .32);
  const level = useRef(new Animated.Value(intensity)).current;
  const pulse = useRef(new Animated.Value(0)).current;
  const duration = intensity > .67 ? 720 : intensity > .3 ? 1100 : 1650;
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
  const spread = level.interpolate({inputRange, outputRange: [1, .9, .72, .55]});
  const reach = level.interpolate({inputRange, outputRange: [12 / depth, 1 / 3, 2 / 3, 1]});
  const opacity = level.interpolate({inputRange, outputRange: [.4, .6, .8, 1]});
  const colors = bright ? ['#003BB5', '#7300D7', '#B50067'] : ['#39EDFF', '#A48AFF', '#FF70B8'];
  const arrow = direction === 'rotate-right' ? 'M 4 21 Q 10 3 30 13 M 23 4 L 30 13 L 19 16'
    : direction === 'rotate-left' ? 'M 30 21 Q 24 3 4 13 M 11 4 L 4 13 L 15 16'
    : 'M 6 18 L 17 7 L 28 18';
  const centerX = side === 'left' ? depth / 2 : side === 'right' ? width - depth / 2 : width / 2;
  const centerY = side === 'up' ? depth / 2 : side === 'down' ? height - depth / 2 : height / 2;
  const inset = side === 'up' ? Math.max(6, Math.min(24, safeTop - 24)) : 2;
  const positions = side === 'down' ? [.09, .91] : [.19, .81];
  const inward = distance === 'farther';
  const travel = inward ? [0, 24] : [24, 0];
  const slide = pulse.interpolate({inputRange: [0, 1], outputRange: side === 'left' ? travel : travel.map(v => -v)});
  return <View accessible={!distance} accessibilityLabel={distance ? undefined : labels[direction]} style={StyleSheet.absoluteFill}>
    <View style={{position: 'absolute', left: centerX - span / 2, top: centerY - depth / 2,
      width: span, height: depth, transform: [{rotate: edgeRotation[side]}]}}>
      {/* Only the highlight contracts. The rim and its soft falloff always span the entire edge. */}
      <Animated.View style={[StyleSheet.absoluteFill, {opacity}]}>
        <Svg width={span} height={depth}>
          <Defs>
            <LinearGradient id="rim" x1="0%" x2="100%" y1="0%" y2="0%">
              <Stop offset="0" stopColor={colors[0]} stopOpacity={.6} />
              <Stop offset="0.24" stopColor={colors[0]} />
              <Stop offset="0.5" stopColor={colors[1]} />
              <Stop offset="0.76" stopColor={colors[2]} />
              <Stop offset="1" stopColor={colors[2]} stopOpacity={.6} />
            </LinearGradient>
            <LinearGradient id="falloff" x1="0%" x2="0%" y1="0%" y2="100%">
              <Stop offset="0" stopColor={colors[1]} stopOpacity={.48} />
              <Stop offset="0.32" stopColor={colors[1]} stopOpacity={.16} />
              <Stop offset="1" stopColor={colors[1]} stopOpacity={0} />
            </LinearGradient>
          </Defs>
          <Rect width={span} height={depth * .42} fill="url(#falloff)" />
          <Rect width={span} height={3} fill="url(#rim)" />
        </Svg>
      </Animated.View>
      <Animated.View style={{opacity, transformOrigin: 'center top', transform: [{scaleX: spread}, {scaleY: reach}]}}>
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
          opacity: pulse.interpolate({inputRange: [0, .45, 1], outputRange: [0, .65, 0]}),
          transform: [{translateY: pulse.interpolate({inputRange: [0, 1], outputRange: [depth * .52, -depth * .08]})}],
        }]}>
          <Svg width={span} height={depth * .22}>
            <Defs>
              <RadialGradient id="wave" cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0" stopColor={bright ? '#3B00AF' : '#D6FCFF'} />
                <Stop offset="1" stopColor={colors[1]} stopOpacity={0} />
              </RadialGradient>
            </Defs>
            <Rect width={span} height={depth * .22} fill="url(#wave)" />
          </Svg>
        </Animated.View>}
      </Animated.View>
    </View>
    {(horizontal ? positions : [.5]).map(position => <Animated.View key={position} style={{
      position: 'absolute',
      left: horizontal ? position * width - 17 : side === 'left' ? 3 : width - 37,
      top: horizontal ? side === 'up' ? inset : height - 28 : height / 2 - 13,
      transform: [{translateX: distance && !reduced ? slide : 0},
        {rotate: inward ? edgeRotation[side === 'left' ? 'right' : 'left'] : edgeRotation[side]}],
    }}>
      <Svg width={34} height={26}>
        <Path d={arrow} fill="none" stroke={bright ? '#FFFFFF' : '#080D21'} strokeOpacity={.8} strokeWidth={5}
          strokeLinecap="round" strokeLinejoin="round" />
        <Path d={arrow} fill="none" stroke={bright ? '#24155C' : '#FFFFFF'} strokeWidth={3}
          strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </Animated.View>)}
  </View>;
}

export function useCompositionEdgeGuide(active: boolean, templateIndex: number) {
  const [brightness, setBrightness] = useState(darkEdges);
  const [alignment, setAlignment] = useState<Alignment | null>(null);
  const [scanLines, setScanLines] = useState<Guide[]>([]);
  useEffect(() => {
    if (!scanLines.length) return;
    const timer = setTimeout(() => setScanLines([]), 850);
    return () => clearTimeout(timer);
  }, [scanLines]);
  const viewport = useRef({width: 0, height: 0});
  const previous = useRef<Alignment | null>(null);
  const clear = useCallback(() => {
    previous.current = null;
    setAlignment(null);
  }, []);
  useEffect(clear, [active, templateIndex, clear]);
  const onLayout = useCallback(({nativeEvent: {layout}}: LayoutChangeEvent) => {
    viewport.current = layout;
    clear();
  }, [clear]);
  const showScan = useCallback((image: GrayImage | null, mirrored = false) => {
    if (image) setBrightness(last => edgeBrightness(image, viewport.current, last, mirrored));
    setScanLines(image ? projectCompositionLines(image, viewport.current, mirrored).map(({a, b}) => ({
      type: 'line', startX: a.x, startY: a.y, endX: b.x, endY: b.y,
    })) : []);
  }, []);
  const update = useCallback((image: GrayImage | null, mirrored = false) => {
    if (!active || !image) {clear(); return;}
    setBrightness(last => edgeBrightness(image, viewport.current, last, mirrored));
    const next = measureLineAlignment(image, templateIndex, viewport.current, mirrored);
    if (next && next.direction === previous.current?.direction) setAlignment(next);
    else setAlignment(null);
    previous.current = next;
  }, [active, clear, templateIndex]);
  return {brightness, alignment: active ? alignment : null, update, onLayout, scanLines, showScan};
}

export function CompositionEdgeGuide({alignment, onLayout, scanLines, visible = false, top = 72, brightness, safeTop, onAligned}: {
  onAligned: () => void;
  brightness: Brightness;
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
  layer: {...StyleSheet.absoluteFill, zIndex: 8},
  confirmation: {...StyleSheet.absoluteFill, borderWidth: 4, borderColor: '#75FFCD'},
  rim: {position: 'absolute', backgroundColor: '#75FFCD'},
  corner: {position: 'absolute', width: 20, height: 20, borderColor: '#FFCE78AA', borderRadius: 3},
});
