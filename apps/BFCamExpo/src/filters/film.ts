// The native viewfinder uses the affine part of each photo grade.
type RGB = [number, number, number];
type Tint = {green?: RGB; blue?: RGB; red?: RGB};
type Profile = {
  name: string;
  category: string;
  matrix: number[];
  mono: boolean;
  curvature: RGB;
  tint: Tint;
  texture: [number, number, number, number];
  contrast: number;
  skinProtection: number;
};

const neutral: RGB = [0, 0, 0];
function stock(name: string, gain: RGB, lift: RGB, shadows: RGB, lights: RGB,
  saturation: number, grain: number, bloom: number, halation: number, vignette: number, tint: Tint = {},
  {contrast = 0, skinProtection = .38}: Partial<Pick<Profile, 'contrast' | 'skinProtection'>> = {}): Profile {
  // The matrix is the tangent of the split tone curve at middle grey.
  const luma = [.2126, .7152, .0722];
  const matrix = gain.flatMap((value, i) => {
    const slope = lights[i] - shadows[i];
    const row = luma.map((weight, j) => value * (i === j ? saturation : 0)
      + weight * (value * (1 - saturation) + slope));
    return [...row, 0, lift[i] + .25 * (shadows[i] + lights[i]) - .5 * slope];
  });
  matrix.push(0, 0, 0, 1, 0);
  const curvature: RGB = [shadows[0] + lights[0], shadows[1] + lights[1], shadows[2] + lights[2]];
  return {name, mono: saturation === 0, category: '底片', matrix, curvature, tint,
    texture: [grain, bloom, halation, vignette], contrast, skinProtection};
}

export const filmStocks = [
  stock('奶油 160', [.97,.94,.89], [.065,.06,.058], [.014,.004,.012], [0,.012,.025], .87, .022,.12,.015,.045),
  stock('東京 400', [.94,1,.98], [.027,.035,.048], [-.02,.024,.018], [.04,0,-.02], .91, .043,.045,.02,.075),
  stock('首爾 200', [.96,.98,1], [.054,.055,.065], [.008,0,.02], [.012,0,0], .75, .017,.08,.01,.035),
  stock('香港 800', [1.14,1.04,.89], [-.058,-.05,-.031], [0,.036,.052], [.025,-.014,-.036], 1.13, .082,.05,.145,.21),
  stock('夏日 100', [1.05,1.065,1.1], [-.018,-.012,-.02], [-.015,.01,.035], [.032,.008,-.03], 1.18, .023,.028,.01,.06),
  stock('巴黎 400', [.91,.86,.82], [.082,.083,.086], [.02,.005,.025], [.018,.015,.035], .78, .052,.155,.04,.115),
  stock('千禧 CCD', [1.17,1.18,1.24], [-.077,-.07,-.076], [.008,0,.034], [.01,.015,0], 1.08, .037,.105,.016,.175),
  stock('深夜 800T', [.96,1.04,1.14], [-.037,-.024,-.01], [-.02,.03,.065], [.097,-.02,-.092], 1.11, .073,.055,.26,.19),
  stock('京都 100', [.96,.99,.88], [.024,.028,.037], [-.012,.015,.002], [.046,.018,.047],
    .86, .031,.055,.012,.10, {green: [.16,-.11,-.035], blue: [.025,.03,-.08]}),
  stock('沖繩 64', [.97,1.04,1.03], [.035,.033,.046], [-.016,.025,.016], [.042,-.024,-.047],
    1.03, .014,.075,.005,.035, {blue: [-.04,.26,-.09], green: [-.04,-.03,.12]}),
  stock('花漾 160', [1,.93,.95], [.061,.048,.068], [.005,.002,.027], [-.018,.034,.026],
    .83, .019,.13,.012,.05, {red: [.04,-.025,.13], green: [.05,-.09,.04]}),
  stock('琥珀 200', [1.04,.95,.82], [.037,.024,.021], [.023,.006,.021], [-.025,.015,.066],
    1.01, .048,.065,.072,.125, {red: [-.025,.085,.01], green: [.18,-.045,0]}),
  stock('北歐 400', [.91,.97,.99], [.027,.037,.055], [.004,.012,.023], [.044,.003,-.045],
    .56, .044,.025,.005,.135, {green: [0,-.04,.08], blue: [-.05,.025,.08]}),
  stock('洛城 250D', [1.12,1.045,.94], [-.056,-.028,-.018], [-.023,.052,.075], [.01,-.005,.003],
    .93, .035,.032,.052,.16, {blue: [-.08,.15,-.06], red: [.055,.085,-.04], green: [-.035,-.10,.09]}),
  stock('霓虹 500T', [1.04,.98,1.12], [-.018,-.032,-.004], [.027,.012,.069], [.034,.014,-.078],
    1.12, .057,.085,.096,.185, {blue: [.19,-.015,.025], red: [.035,-.025,.21]}),
  stock('銀鹽 400', [1.13,1.13,1.13], [-.06,-.06,-.06], [.04,.04,.04], [-.035,-.035,-.035],
    0, .085,.022,0,.145),
  stock('白紗 100', [.90,.91,.935], [.107,.105,.10], [.018,.025,.03], [-.008,-.012,-.025],
    .70, .011,.108,.004,.018, {green: [.04,-.06,.06]}, {contrast: -.16, skinProtection: .72}),
  stock('雨巷 400', [.89,.98,1.01], [-.013,.007,.012], [.013,.048,.056], [.042,-.036,-.078],
    .68, .047,.036,.012,.17, {blue: [-.05,.12,-.02], red: [.09,.01,-.03]}, {contrast: .19, skinProtection: .52}),
  stock('紅葉 200', [1.11,.95,.88], [-.012,.002,.016], [.043,.013,.026], [-.044,.018,.041],
    1.13, .028,.037,.032,.08, {green: [.26,-.15,-.03], red: [.075,-.026,.005]}, {contrast: .10, skinProtection: .63}),
  stock('翡翠 64', [.93,1.055,.95], [-.034,-.028,-.015], [.019,.017,.048], [.059,-.034,.027],
    1.20, .016,.012,.002,.085, {green: [-.08,-.06,.20], blue: [.035,-.06,.04]}, {contrast: .18, skinProtection: .56}),
  stock('暮紫 320', [1.01,.89,1.07], [.044,.032,.048], [.033,.008,.065], [-.042,.03,-.105],
    .91, .036,.082,.048,.092, {blue: [.13,.01,.035], red: [.03,.016,.09]}, {contrast: -.09, skinProtection: .60}),
  stock('舞台 1600', [1.09,1.075,1.02], [-.071,-.069,-.056], [.038,.025,.02], [-.024,-.012,.038],
    1.16, .064,.022,.038,.24, {blue: [.05,-.045,.035], red: [-.06,.02,.035]}, {contrast: .28, skinProtection: .58}),
  stock('柔銀 125', [.85,.85,.85], [.071,.071,.071], [.024,.024,.024], [.021,.021,.021],
    0, .027,.065,0,.058, {}, {contrast: -.08}),
  stock('沙丘 50', [.985,.89,.77], [.066,.054,.05], [.034,.018,.012], [-.038,.013,.088],
    .55, .018,.015,.01,.065, {blue: [.09,.05,-.11], green: [.11,-.03,-.02]}, {contrast: .18, skinProtection: .42}),
];

// Contrast shapes midtones, while the toe and shoulder preserve detail at both ends.
const styles: Record<string, {contrast: number; skinProtection: number; texture: Profile['texture']}> = {
  '基本': {contrast: .04, skinProtection: .28, texture: [0, 0, 0, 0]},
  '人物': {contrast: -.12, skinProtection: .62, texture: [0, 0, 0, 0]},
  '美食': {contrast: .12, skinProtection: .20, texture: [0, 0, 0, 0]},
  '風景': {contrast: .16, skinProtection: .33, texture: [0, 0, 0, 0]},
  '夜景': {contrast: .10, skinProtection: .42, texture: [0, .025, 0, 0]},
  '電影': {contrast: .22, skinProtection: .48, texture: [.014, .028, 0, .04]},
  '復古': {contrast: -.14, skinProtection: .32, texture: [.025, .03, 0, .045]},
  '黑白': {contrast: .13, skinProtection: 0, texture: [.024, 0, 0, .025]},
  '季節': {contrast: .08, skinProtection: .36, texture: [0, 0, 0, 0]},
  '風格': {contrast: .14, skinProtection: .32, texture: [.014, 0, 0, .025]},
};

export function createPhotoProfile(preset: Pick<Profile, 'name' | 'category' | 'matrix'>): Profile {
  const {matrix} = preset;
  const mono = matrix.slice(0, 5).every((value, i) => value === matrix[5 + i] && value === matrix[10 + i]);
  return {...preset, ...styles[preset.category], mono, curvature: neutral, tint: {}};
}

export type Film = {stock: Profile; strength: number};

export const filmSource = `
uniform shader image;
uniform float4 redRow;
uniform float4 greenRow;
uniform float4 blueRow;
uniform float3 curvature;
uniform float3 tintRed;
uniform float3 tintGreen;
uniform float3 tintBlue;
uniform float4 textureParams;
uniform float4 bounds;
uniform float4 gradeParams; // strength, monochrome, contrast, skin protection

const float3 luma = float3(.2126, .7152, .0722);

float3 grade(float3 c, float y) {
  float4 rgba = float4(c, 1.0);
  float3 rgb = float3(dot(redRow, rgba), dot(greenRow, rgba), dot(blueRow, rgba));
  float3 dominant = max(c - max(c.gbr, c.brg), 0.0);
  float split = y - .5;
  return rgb + curvature * split * split + tintRed * dominant.r
    + tintGreen * dominant.g + tintBlue * dominant.b;
}

float bright(float2 p) {
  float4 pixel = image.eval(p);
  return smoothstep(.65, 1.0, dot(pixel.rgb, luma));
}

float3 compressGamut(float3 rgb) {
  float y = dot(rgb, luma);
  float shoulder = max(y - .92, 0.0);
  float toe = max(.05 - y, 0.0);
  float mapped = y - shoulder * shoulder / (.08 + shoulder) + toe * toe / (.05 + toe);
  float3 chroma = rgb - y;
  float positive = max(max(chroma.r, chroma.g), chroma.b);
  float negative = -min(min(chroma.r, chroma.g), chroma.b);
  float room = min((1.0-mapped) / max(positive, .0001), mapped / max(negative, .0001));
  return mapped + chroma * clamp(room, 0.0, 1.0);
}

half4 main(float2 p) {
  half4 src = image.eval(p);
  if (src.a <= 0.0 || gradeParams.x <= 0.0) return src;
  float3 c = clamp(float3(src.rgb) / src.a, 0.0, 1.0);
  float y = dot(c, luma);
  // Restrict skin protection to plausible hues, chroma and exposure.
  float skin = smoothstep(.012,.085,c.r-c.b) * smoothstep(-.035,.025,c.r-c.g)
    * smoothstep(-.045,.015,c.g-c.b) * (1.0-smoothstep(.28,.52,c.r-c.g))
    * smoothstep(.04,.20,y) * (1.0-smoothstep(.84,1.0,y));
  float3 rgb = grade(c, y);
  rgb += gradeParams.z * y * (1.0-y) * (2.0*y-1.0);
  if (gradeParams.y < .5) {
    // Reduce hue shifts without undoing the grade's exposure or contrast.
    float3 originalChromaAtGradedLuma = c + (dot(rgb, luma)-y);
    rgb = mix(rgb, originalChromaAtGradedLuma, gradeParams.w * skin);
  }

  float scale = max(bounds.z, bounds.w) / 1500.0;
  if (textureParams.y + textureParams.z > 0.0) {
    float2 dx = float2(max(1.0,scale*3.0),0.0), dy = dx.yx;
    float glow = (bright(p+dx)+bright(p-dx)+bright(p+dy)+bright(p-dy)
      + bright(p+dx+dy)+bright(p-dx-dy)+bright(p+dx-dy)+bright(p-dx+dy)) * .125;
    rgb += glow * (1.0-c) * (textureParams.y + textureParams.z * float3(1.0,.16,.035));
  }
  if (textureParams.w > 0.0) {
    float2 uv = (p-bounds.xy) / bounds.zw - .5;
    rgb *= 1.0 - textureParams.w * smoothstep(.055,.5,dot(uv,uv));
  }
  if (textureParams.x > 0.0) {
    float2 cell = floor((p-bounds.xy) / max(1.0,scale));
    float noise = fract(52.982 * fract(dot(cell,float2(.06711056,.00583715)))) - .5;
    rgb += noise * textureParams.x * (.35 + 2.6*y*(1.0-y)) * (1.0-.45*skin);
  }
  if (gradeParams.y > .5) rgb = float3(dot(rgb, luma));
  return half4(mix(c, clamp(compressGamut(rgb), 0.0, 1.0), gradeParams.x) * src.a, src.a);
}`;

export function filmUniforms(film: Film, width: number, height: number, x = 0, y = 0) {
  const {matrix, curvature, tint, texture, mono, contrast, skinProtection} = film.stock;
  return {
    redRow: [matrix[0], matrix[1], matrix[2], matrix[4]],
    greenRow: [matrix[5], matrix[6], matrix[7], matrix[9]],
    blueRow: [matrix[10], matrix[11], matrix[12], matrix[14]],
    curvature, tintRed: tint.red ?? neutral, tintGreen: tint.green ?? neutral, tintBlue: tint.blue ?? neutral,
    textureParams: texture,
    bounds: [x, y, Math.max(width, 1), Math.max(height, 1)],
    gradeParams: [film.strength, mono ? 1 : 0, contrast, skinProtection],
  };
}
