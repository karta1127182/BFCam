import {PixelRatio} from 'react-native';
import React, {type ReactNode} from 'react';
import {FilterMode, Group, MipmapMode, Paint, RuntimeShader, Skia, TileMode, type SkImage, type SkRuntimeEffect} from '@shopify/react-native-skia';
import {filmSource, filmUniforms, type Film} from './film';

let effect: SkRuntimeEffect | null | undefined;
function filmEffect() {
  if (effect === undefined) effect = Skia.RuntimeEffect.Make(filmSource);
  if (!effect) throw new Error('無法套用底片濾鏡');
  return effect;
}

export function FilmLayer({film, width, height, x = 0, y = 0, children}: {
  film?: Film; width: number; height: number; x?: number; y?: number; children: ReactNode;
}) {
  if (!film) return <>{children}</>;
  const ratio = PixelRatio.get();
  const uniforms = filmUniforms(film, width * ratio, height * ratio, x * ratio, y * ratio);
  return <Group transform={[{scale: 1 / ratio}]} layer={<Paint><RuntimeShader source={filmEffect()} uniforms={uniforms} /></Paint>}>
    <Group transform={[{scale: ratio}]}>{children}</Group>
  </Group>;
}

export function renderFilm(image: SkImage, film?: Film): SkImage {
  if (!film) return image;
  const source = filmEffect();
  const width = image.width(), height = image.height();
  const {cube, textureParams, bounds, strength, mono} = filmUniforms(film, width, height);
  const target = Skia.Surface.MakeOffscreen(width, height);
  if (!target) throw new Error('無法套用底片濾鏡');
  const paint = Skia.Paint();
  const input = image.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.None);
  try {
    const shader = source.makeShaderWithChildren([...cube, ...textureParams, ...bounds, strength, mono], [input]);
    try {
      paint.setShader(shader);
      target.getCanvas().drawRect(Skia.XYWHRect(0, 0, width, height), paint);
      target.flush();
      return target.makeImageSnapshot();
    } finally {
      shader.dispose();
    }
  } finally {
    input.dispose();
    paint.dispose();
    target.dispose();
  }
}
