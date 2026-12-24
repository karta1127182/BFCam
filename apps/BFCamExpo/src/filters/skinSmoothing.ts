import {FilterMode, MipmapMode, Skia, TileMode, type SkImage, type Uniforms} from '@shopify/react-native-skia';
import {skinSmoothingUniforms as buildSkinSmoothingUniforms} from './skinSmoothingModel';

// Edge-aware smoothing: nearby pixels are averaged only when their colour is
// close to the centre pixel. This softens small skin variations while keeping
// eyes, hair, lips and face edges sharper than a normal blur layer.
export const skinSmoothingEffect = Skia.RuntimeEffect.Make(`
uniform shader image;
uniform float radius;
uniform float amount;
uniform float toneEvening;

float luminance(half3 color) {
  return dot(color, half3(0.2126, 0.7152, 0.0722));
}

float sampleWeight(half3 sampleColor, half3 centerColor, float spatialWeight) {
  half3 delta = sampleColor - centerColor;
  float luminanceStep = abs(luminance(delta));
  float sameSide = 1.0 - smoothstep(0.12, 0.30, luminanceStep);
  return sameSide * spatialWeight / (1.0 + dot(delta, delta) * 44.0);
}

half4 main(float2 p) {
  half4 center = image.eval(p);
  float r = max(radius, 0.5) * (toneEvening > 0.0 ? 1.0 : 1.25);
  half3 sum = center.rgb * 1.5;
  float total = 1.5;

  half4 s0 = image.eval(p + float2( r, 0.0));
  half4 s1 = image.eval(p + float2(-r, 0.0));
  half4 s2 = image.eval(p + float2(0.0,  r));
  half4 s3 = image.eval(p + float2(0.0, -r));
  half4 s4 = image.eval(p + float2( r,  r) * 0.72);
  half4 s5 = image.eval(p + float2(-r,  r) * 0.72);
  half4 s6 = image.eval(p + float2( r, -r) * 0.72);
  half4 s7 = image.eval(p + float2(-r, -r) * 0.72);
  float inner = r * 0.36;
  half4 s8 = image.eval(p + float2( inner, 0.0));
  half4 s9 = image.eval(p + float2(-inner, 0.0));
  half4 s10 = image.eval(p + float2(0.0,  inner));
  half4 s11 = image.eval(p + float2(0.0, -inner));

  float w0 = sampleWeight(s0.rgb, center.rgb, 1.0);
  float w1 = sampleWeight(s1.rgb, center.rgb, 1.0);
  float w2 = sampleWeight(s2.rgb, center.rgb, 1.0);
  float w3 = sampleWeight(s3.rgb, center.rgb, 1.0);
  float w4 = sampleWeight(s4.rgb, center.rgb, 0.72);
  float w5 = sampleWeight(s5.rgb, center.rgb, 0.72);
  float w6 = sampleWeight(s6.rgb, center.rgb, 0.72);
  float w7 = sampleWeight(s7.rgb, center.rgb, 0.72);
  float w8 = sampleWeight(s8.rgb, center.rgb, 1.35);
  float w9 = sampleWeight(s9.rgb, center.rgb, 1.35);
  float w10 = sampleWeight(s10.rgb, center.rgb, 1.35);
  float w11 = sampleWeight(s11.rgb, center.rgb, 1.35);
  sum += s0.rgb * w0 + s1.rgb * w1 + s2.rgb * w2 + s3.rgb * w3;
  sum += s4.rgb * w4 + s5.rgb * w5 + s6.rgb * w6 + s7.rgb * w7;
  sum += s8.rgb * w8 + s9.rgb * w9 + s10.rgb * w10 + s11.rgb * w11;
  total += w0 + w1 + w2 + w3 + w4 + w5 + w6 + w7;
  total += w8 + w9 + w10 + w11;

  half3 smoothed = sum / max(total, 0.001);
  half3 delta = smoothed - center.rgb;
  float luminanceDelta = luminance(delta);
  half3 chromaDelta = delta - half3(luminanceDelta);
  float centerLuma = luminance(center.rgb);
  float edgeX = max(abs(luminance(s8.rgb) - centerLuma), abs(luminance(s9.rgb) - centerLuma));
  float edgeY = max(abs(luminance(s10.rgb) - centerLuma), abs(luminance(s11.rgb) - centerLuma));
  float detailProtection = 1.0 - smoothstep(0.12, 0.30, max(edgeX, edgeY));
  float strength = clamp(amount, 0.0, 1.0) * detailProtection;
  // Automatic levels use small amounts. Ease them in without boosting skin tone or highlights.
  float colorStrength = max(amount, toneEvening) * detailProtection;
  float luminanceMix = toneEvening > 0.0 ? 0.84 * (2.0 - amount) : 0.94;
  half3 correction = chromaDelta * colorStrength + half3(luminanceDelta * strength * luminanceMix);
  // Reduce excess local red while keeping the luminance contribution neutral.
  float redExcess = (center.r - center.g) - (smoothed.r - smoothed.g);
  float redness = min(0.024, max(0.0, redExcess - 0.012) * toneEvening) * detailProtection;
  correction += half3(-0.7874, 0.2126, 0.2126) * redness;
  // An isolated dark spot is darker than its surroundings in all four directions.
  float surroundingLuma = min(min(luminance(s8.rgb), luminance(s9.rgb)),
                              min(luminance(s10.rgb), luminance(s11.rgb)));
  float spotDepth = surroundingLuma - centerLuma;
  float isolatedSpot = smoothstep(0.035, 0.095, spotDepth) * (1.0 - smoothstep(0.12, 0.20, spotDepth));
  float spotLift = min(0.032, max(0.0, spotDepth) * 0.48) * isolatedSpot * detailProtection;
  correction += half3(spotLift * toneEvening);

  // Fill a narrow crease only when opposite samples on both sides are brighter.
  float acrossX = min(luminance(s8.rgb), luminance(s9.rgb));
  float acrossY = min(luminance(s10.rgb), luminance(s11.rgb));
  float acrossDiagonalA = min(luminance(s4.rgb), luminance(s5.rgb));
  float acrossDiagonalB = min(luminance(s6.rgb), luminance(s7.rgb));
  float creaseDepth = max(max(acrossX, acrossY), max(acrossDiagonalA, acrossDiagonalB)) - centerLuma;
  float crease = smoothstep(0.031, 0.087, creaseDepth) * (1.0 - smoothstep(0.145, 0.25, creaseDepth));
  float creaseStrength = toneEvening > 0.0 ? min(0.45, amount) : amount;
  float creaseLift = min(0.14, max(0.0, creaseDepth)) * crease * creaseStrength * detailProtection;
  // The texture pass already lifts some dark lines. Avoid filling the same crease twice.
  float textureLift = max(0.0, luminanceDelta * strength * luminanceMix);
  correction += half3(max(0.0, creaseLift - textureLift));
  // Lift skin midtones while retaining deep shadows, highlights and edge contrast.
  float midtones = smoothstep(0.10, 0.30, centerLuma) * (1.0 - smoothstep(0.62, 0.91, centerLuma));
  float lift = midtones * toneEvening * 0.026 * detailProtection;
  float warmCast = smoothstep(0.08, 0.24, center.r - center.g) * midtones;
  correction += half3(lift) + half3(-0.7874, 0.2126, 0.2126) * (0.018 * toneEvening * warmCast * detailProtection);
  return half4(clamp(center.rgb + correction, half3(0.0), half3(center.a)), center.a);
}
`);

export function automaticSmoothingParameters(radius: number, amount: number): [number, number, number] {
  return [radius * 1.65, amount, amount * 2.8];
}

export const skinSmoothingUniforms = (radius: number, amount: number, toneEvening = 0): Uniforms => buildSkinSmoothingUniforms(radius, amount, toneEvening) as Uniforms;

export function makeSkinSmoothingShader(image: SkImage, radius: number, amount: number, toneEvening = 0) {
  if (!skinSmoothingEffect || amount <= 0) return null;
  const input = image.makeShaderOptions(TileMode.Clamp, TileMode.Clamp, FilterMode.Linear, MipmapMode.None);
  try {
    const uniforms = buildSkinSmoothingUniforms(radius, amount, toneEvening);
    return skinSmoothingEffect.makeShaderWithChildren([uniforms.radius, uniforms.amount, uniforms.toneEvening], [input]);
  } finally {
    input.dispose();
  }
}
