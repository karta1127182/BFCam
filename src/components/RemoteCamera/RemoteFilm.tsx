import React, {useMemo} from 'react';
import {StyleSheet} from 'react-native';
import {Canvas, ColorMatrix, Image, Skia} from '@shopify/react-native-skia';
import {filterMatrix, filters} from '../../filters';
import type {RemoteCameraState} from './RemoteCameraViewer';

// Remote JPEGs are raw. Only the camera's confirmed filter affects the viewer.
export function appliedRemoteMatrix(camera?: Pick<RemoteCameraState, 'filterIndex' | 'filterStrength' | 'remoteVideo'>) {
  const index = camera?.filterIndex ?? 0;
  const strength = camera?.filterStrength ?? 1;
  if (!Number.isInteger(index) || index <= 0 || !filters[index] || !Number.isFinite(strength) || strength <= 0 ||
      camera?.remoteVideo === 'recording' || camera?.remoteVideo === 'paused') return undefined;
  return filterMatrix(index, strength);
}

export function RemoteFilm({jpeg, matrix, width, height}: {
  jpeg: string; matrix: number[]; width: number; height: number;
}) {
  const image = useMemo(() => {
    try {
      const data = Skia.Data.fromBase64(jpeg);
      try { return Skia.Image.MakeImageFromEncoded(data); }
      finally { data.dispose(); }
    } catch { return null; }
  }, [jpeg]);
  if (!image || width <= 0 || height <= 0) return null;
  return <Canvas pointerEvents="none" style={StyleSheet.absoluteFill}>
    <Image image={image} x={0} y={0} width={width} height={height} fit="contain">
      <ColorMatrix matrix={matrix} />
    </Image>
  </Canvas>;
}
