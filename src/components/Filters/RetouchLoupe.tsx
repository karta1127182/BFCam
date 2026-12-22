import React, {useEffect, useLayoutEffect, useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {Canvas, Image, type CanvasRef, type SkImage} from '@shopify/react-native-skia';
import {loupeLayout} from '../../utils/editorViewport';

type Size = {width: number; height: number};
type Brush = {point: {x: number; y: number}; radius: number; color: string};

export function BrushRing({point, radius, color}: Brush) {
  return <View pointerEvents="none" style={[styles.ring, {
    left: point.x - radius, top: point.y - radius,
    width: radius * 2, height: radius * 2, borderRadius: radius,
  }]}>
    <View style={[StyleSheet.absoluteFill, styles.brushBorder, {borderRadius: radius, borderColor: color}]} />
    <View style={[styles.dot, {backgroundColor: color}]} />
  </View>;
}

export function RetouchLoupe({canvas, point, radius, color, viewport, photo}: Brush & {
  canvas: React.RefObject<CanvasRef | null>; viewport: Size; photo: Size;
}) {
  const [snapshot, setSnapshot] = useState<SkImage | null>(null);
  // One snapshot per stroke keeps GPU readback out of the move handler.
  useEffect(() => {
    let active = true;
    let captured: SkImage | null = null;
    const surface = canvas.current;
    if (surface) {
      surface.makeImageSnapshotAsync().then(image => {
        if (!active) {
          image?.dispose();
          return;
        }
        captured = image;
        setSnapshot(image);
      }).catch(() => { /* The main brush ring remains available. */ });
    }
    return () => {
      active = false;
      captured?.dispose();
    };
  }, [canvas]);
  const [position, setPosition] = useState(() => loupeLayout(viewport, photo, point));
  useLayoutEffect(() => {
    setPosition(last => loupeLayout(viewport, photo, point, last));
  }, [viewport, photo, point]);
  const {size, left, top} = position;
  if (!snapshot || size < 64) return null;
  const center = size / 2;
  const scale = 2;
  return <View pointerEvents="none" style={[styles.lens, {left, top, width: size, height: size, borderRadius: center}]}>
    <Canvas style={StyleSheet.absoluteFill}>
      <Image image={snapshot} fit="fill" x={center - point.x * scale} y={center - point.y * scale}
        width={photo.width * scale} height={photo.height * scale} />
    </Canvas>
    <BrushRing point={{x: center, y: center}} radius={radius * scale} color={color} />
    <View style={[StyleSheet.absoluteFill, styles.rim, {borderRadius: center}]} />
  </View>;
}

const styles = StyleSheet.create({
  brushBorder: {borderWidth: 1.5},
  lens: {position: 'absolute', overflow: 'hidden', backgroundColor: '#14191E'},
  rim: {borderWidth: 2, borderColor: '#FFE6AC'},
  ring: {position: 'absolute', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#19140E'},
  dot: {width: 5, height: 5, borderRadius: 3, borderWidth: 1, borderColor: '#19140E'},
});
