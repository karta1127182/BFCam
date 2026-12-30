import {useOutlineMotion} from '../../store/outlineMotion';
import React, {useEffect} from 'react';
import {StyleSheet} from 'react-native';
import {Canvas, DashPathEffect, ColorMatrix, Fill, Group, Image, LinearGradient, Morphology, Path, useImage} from '@shopify/react-native-skia';
import {cancelAnimation, Easing, useDerivedValue, useSharedValue, withRepeat, withTiming} from 'react-native-reanimated';

type Tile = {cell: number; origin?: number; clip?: number; grid: number; rows: number};
type Props = {
  width: number; height: number; source?: number; tile?: Tile;
  path?: string; viewBox?: string; guide?: string | null; fallback: React.ReactNode;
};

const colors = ['#55FFDF', '#68D8FF', '#CBA4FF', '#FF83C8', '#FFCF69', '#FFFCE3', '#55FFDF'];
const ink = [0, 0, 0, 0, .025, 0, 0, 0, 0, .045, 0, 0, 0, 0, .10, 0, 0, 0, 1.3, 0];
const boost = [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1.55, 0];

export function FlowOutline({width, height, source, tile, path, viewBox, guide, fallback}: Props) {
  const image = useImage(source ?? null);
  const phase = useSharedValue(0);
  const {active} = useOutlineMotion();
  useEffect(() => {
    if (active) {
      phase.value = 0;
      phase.value = withRepeat(withTiming(1, {duration: 5200, easing: Easing.linear}), -1);
    }
    return () => cancelAnimation(phase);
  }, [phase, active]);
  const dx = width * .32;
  const dy = height * .85;
  const start = useDerivedValue(() => ({x: dx * phase.value, y: dy * phase.value}));
  const end = useDerivedValue(() => ({x: dx * (phase.value + 1), y: dy * (phase.value + 1)}));
  if (width <= 0 || height <= 0 || (!image && !path)) return <>{fallback}</>;
  const side = Math.min(width, height);
  const fraction = (tile?.clip ?? 384) / 384;
  const clip = tile && {x: (width - side) / 2, y: (height - side) / 2, width: side * fraction, height: side};
  const bounds = tile && clip ? {
    x: clip.x - side * (tile.origin === undefined ? tile.cell % tile.grid : tile.origin / 384),
    y: clip.y - side * Math.floor(tile.cell / tile.grid),
    width: side * tile.grid, height: side * tile.rows,
  } : {x: 0, y: 0, width, height};
  const [, , w, h] = (viewBox ?? '0 0 100 240').split(' ').map(Number);
  const scale = Math.min(width / w, height / h);
  const transform = [{translateX: (width - w * scale) / 2}, {translateY: (height - h * scale) / 2}, {scale}];
  // Tint only the original alpha mask. Draw the expanded edge behind it.
  return <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
    {path ? <>
      <Group transform={transform} style="stroke" strokeCap="round" strokeJoin="round">
        <Path path={path} strokeWidth={2.4} />
        {guide && <Path path={guide} strokeWidth={2.2}><DashPathEffect intervals={[6, 5]} /></Path>}
      </Group>
      <Fill blendMode="srcIn"><LinearGradient colors={colors} start={start} end={end} mode="repeat" /></Fill>
      <Group transform={transform} style="stroke" strokeCap="round" strokeJoin="round" blendMode="dstOver" color="#08132A">
        <Path path={path} strokeWidth={2.4 + 1.8 / scale} />
        {guide && <Path path={guide} strokeWidth={2.2 + 1.8 / scale}><DashPathEffect intervals={[6, 5]} /></Path>}
      </Group>
    </> : <Group clip={clip}>
      <Image image={image} {...bounds} fit="contain"><ColorMatrix matrix={boost} /></Image>
      <Fill blendMode="srcIn"><LinearGradient colors={colors} start={start} end={end} mode="repeat" /></Fill>
      <Image image={image} {...bounds} fit="contain" blendMode="dstOver">
        <ColorMatrix matrix={ink} /><Morphology radius={1} />
      </Image>
    </Group>}
  </Canvas>;
}
