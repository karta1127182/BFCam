import {FilterMode, MipmapMode, Skia, TileMode, type SkImage} from '@shopify/react-native-skia';
import {hasVerticalStretch, stretchEdges, type VerticalStretch} from './verticalStretchModel';

// Matching tangents across the boundaries keep transitions smooth.
export const verticalStretchEffect = Skia.RuntimeEffect.Make(`
uniform shader image;
uniform float top;
uniform float height;
uniform float4 edges;
uniform float rowStep;

half4 sampleStretchedRow(float x, float source) {
  float step = max(0.001, rowStep);
  float first = top + step * 0.5;
  float last = max(first, top + height - step * 0.5);
  float coordinate = (source - first) / step;
  float row = first + floor(coordinate) * step;
  float fraction = fract(coordinate);
  half4 a = image.eval(float2(x, clamp(row - step, first, last)));
  half4 b = image.eval(float2(x, clamp(row, first, last)));
  half4 c = image.eval(float2(x, clamp(row + step, first, last)));
  half4 d = image.eval(float2(x, clamp(row + step * 2.0, first, last)));
  // Interpolate only along the stretch axis. Clamp overshoot to avoid halos.
  float4 curved = float4(b) + fraction * 0.5 * (
    float4(c - a) + fraction * (
      float4(2.0 * a - 5.0 * b + 4.0 * c - d) +
      fraction * float4(3.0 * (b - c) + d - a)
    )
  );
  return half4(clamp(curved, float4(min(b, c)), float4(max(b, c))));
}

half4 main(float2 p) {
  float y = (p.y - top) / height;
  if (y <= 0.0 || y >= 1.0) return image.eval(p);
  float start = edges.x;
  float end = edges.y;
  float outStart = edges.z;
  float outEnd = edges.w;
  float sourceY = y + (start - outStart);
  if (y >= outEnd) {
    sourceY = y + (end - outEnd);
  } else if (y > outStart) {
    float t = (y - outStart) / (outEnd - outStart);
    float blend = t * t * (3.0 - 2.0 * t);
    sourceY -= ((outEnd - outStart) - (end - start)) * blend;
    return sampleStretchedRow(p.x, top + sourceY * height);
  }
  return image.eval(float2(p.x, top + sourceY * height));
}
`);

export function renderVerticalStretch(image: SkImage, value?: VerticalStretch): SkImage {
  const edges = stretchEdges(value, image.height());
  if (!hasVerticalStretch(edges)) return image;
  if (!verticalStretchEffect) throw new Error('無法套用局部拉長');
  const width = image.width();
  const height = image.height();
  const target = Skia.Surface.MakeOffscreen(width, height);
  if (!target) throw new Error('無法建立局部拉長影像');

  const paint = Skia.Paint();
  const input = image.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.None);
  try {
    const shader = verticalStretchEffect.makeShaderWithChildren([0, height, ...edges, 1], [input]);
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
