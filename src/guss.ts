/**
 * GUSS 1 (Guided Update Super Sampling): a large picture out of a small one and of the large ones before it, in one pass,
 * for cards that share the processor's memory (measured by: Intel UHD 630).
 *
 * The world is drawn small, by shaders that end in what the screen shows (tone and colours done, 8 bits a channel), a
 * fraction of a pixel aside each frame. One pass over the large picture then does everything else at once: it takes the
 * nearest sample, finds where what shows there stood in the last large picture, holds that to what is there now, joins the
 * two, and writes the screen, the next history (10 bits a channel) and the depth the effects are drawn against. Nothing is
 * read twice, nothing is written to be read once.
 *
 * Whose ideas they are (methods, no code of theirs):
 * - history looked up where the nearest thing beside a pixel stood, held to the range of the pixel's neighbours: B. Karis,
 *   "High Quality Temporal Supersampling", SIGGRAPH 2014; L. Pedersen, "Temporal Reprojection Anti-Aliasing in INSIDE",
 *   GDC 2016. That range of brightness and depth out of two `textureGather`, four samples a read: the same talk by Pedersen
 *   for the idea, M. Drobot, "Hybrid Reconstruction Anti-Aliasing", SIGGRAPH 2014, for gathers in this place;
 * - samples weighed by how far off the pixel's middle they fell, more phases of jitter the smaller the picture, thin things
 *   that a frame's samples missed kept while nothing can have uncovered what is behind them: AMD, FidelityFX Super Resolution
 *   2 (its published documentation: "reactive" and "lock" passes; here distance and the way two things slide apart tell);
 * - the history through a cubic filter in five bilinear reads, the corners left out: J. Jimenez, "Filmic SMAA", SIGGRAPH 2016;
 *   its weights those that lay a picture aside by a fraction of a pixel with the least wrong, by least squares over what a picture is
 *   made of: T. Laakso et al., "Splitting the Unit Delay", IEEE Signal Processing Magazine, 1996;
 * - a sample that fell beside the pixel's middle corrects the history by what is wrong with it there, not by how the picture
 *   differs from there to here: M. Irani, S. Peleg, "Improving Resolution by Image Registration", 1991 (back-projection);
 * - how much each of the two counts, moved a little pixel by pixel by a net of four cells (gussNet.ts): ARM, Neural Super Sampling,
 *   2025, for what is learned (weights, no colours);
 * - a history of few bits needs noise when it is written, or small steps are rounded away for good: any text on dithering;
 *   the pattern is J. Jimenez's interleaved gradient noise ("Next Generation Post Processing in Call of Duty: Advanced
 *   Warfare", SIGGRAPH 2014);
 * - what the player's own hands hide is not drawn, and its history goes on behind them: "history resurrection", Epic, TSR.
 *
 * GUSS 2 (`skip`): squares of 8 x 8 pixels of the small picture are left out by turns where the history can be trusted for a
 * frame or three, and go on with the view as what the gun hides does: G. Wihlidal, "4K Checkerboard in Battlefield 1 and Mass Effect
 * Andromeda", GDC 2017 (every other sample a frame, the rest from the last one), by squares of pixels and by how much each needs,
 * as variable rate shading does it (M. Drobot, "Software-based Variable Rate Shading in Call of Duty: Modern Warfare",
 * SIGGRAPH 2020), more often the more there is to lose in them (L. Yang et al., "Visually Lossless Content and Motion Adaptive
 * Shading in Games", I3D 2019). A near depth laid over them has the card's own depth test leave them out.
 *
 * Bound to no engine: WebGPU, numbers and matrices in, a picture out. ("The gun" in all of these files is the first-person layer of a
 * shooter, the game this was made for: what is drawn in front of everything and hides part of the world. Who has none has nothing to do.)
 */
import { NET_ROWS, NET_WGSL, netRows } from './gussNet.js';
import { Tiles } from './gussTiles.js';

/**
 * Every number picked by hand. Brightness is what the screen shows (sRGB, tone mapped): a step there is some two fifths of the
 * same step of light, and so are the shares below.
 */
export const GUSS_NUMBERS = {
  /** How wide the rim is over which a sample's say falls from all to nothing, round the pixel's own square (px of the small frame). */
  rim: 0.9,
  /** So many frames old a pixel goes by its samples alone; a younger one by what lies between the frame's. */
  grown: 4,
  /** What the history counts at most: frames in a still picture, samples times the share in one that moves; and how soon it counts as moving. */
  still: 96,
  moving: 7,
  settles: 30,
  /** Less of it where the picture moves fast: at most this share, half of it at so many pixels a frame (squared). */
  haste: 0.37,
  hasteAt: 175,
  /** Neighbours further apart than this share of the brighter one: something to lose, or an edge. */
  busy: 0.02,
  /**
   * Sharpness of the history's cubic (0.5: Lagrange's own; past 0.65 it swells what it reads, frame upon frame); and with what was
   * learned. (Keys' cubic made as sharp would not do: anywhere but at a half that one lays the picture aside by up to 0.02 pixels
   * a frame, and the longer the memory, the farther from the truth.)
   */
  cubic: 0.6,
  cubicLearned: 0.6,
  /** How much of what the range takes off is given back where the same thing stood there, and how far off (share of the brightness) none. */
  trust: 0.9,
  trustWithin: 0.16,
  /** So much more in a still picture. */
  calmTrust: 0.6,
  /** As far off as before: within this share, and so much more a metre away. */
  sameWithin: 0.06,
  sameNear: 0.05,
  /** What is loose is remembered for so many frames a metre off: in about that time the wind takes a blade of grass by a pixel. */
  sways: 0.35,
  /** What moves by itself by more than this (px a frame, squared) uncovers what is behind it. */
  stride: 0.06,
  /** As far as this (px a frame, squared) the view's own movement takes two things apart and nothing new comes out between them. */
  slip: 0.06,
  /** Out of range by less than this share is not out of range. */
  off: 0.004,
  /** From this much out of range on it is another light (a shadow has come or gone), and past the second nothing the history has
   * counted holds: held on to, the way of a running man's shadow stayed on the road, line upon line. (Told by surfaces alone: beside an
   * edge it is as often a rail or a wire that the frame's samples fell beside, and a still picture blinked with them.) */
  light: 0.08,
  lightAll: 0.16,
  /** What a miss takes off the frames counted; how much of them a history out of range loses at once, and at what share all of that. */
  miss: 2,
  missLearned: 1,
  forget: 0.9,
  forgetAt: 0.08,
  /** A square is left out only where every point asked in it has so many frames behind it (`skip`). */
  trusted: 4,
  /** ... but for so many of the sixteen. */
  outOf16: 2,
  /** A thing nearer than what stands two pixels to either side of it by this much is thin: its square is always drawn. */
  thin: 1.1,
  /** So many frames in a row any part of it may go without (its turn comes sooner; what moves along with the turns is caught by
   * this): in a picture that moves, and in one that moves by less than this (px a frame, squared). */
  runs: 2,
  runsStill: 3,
  stands: 0.0025,
  /** In a picture that moves: how much neighbouring pixels differ in a square, as a share of how bright it is. Up to the first
   * it has as little to lose as a still one, past the second it is always drawn. */
  plain: 0.02,
  rich: 0.12,
  /** A sample that fell beside the pixel is held against what the history has there: by this share of it. */
  back: 0.6,
  /** How far a history's tint may differ from the sample's: so much, and this share of how wide the brightness beside it ranges. */
  tint: 0.02,
  tintWide: 0.5,
  /** What the screen shows stands out so much more than the history from what lies round it, at two thirds of the width; so much
   * more a width narrower; and at most so far. The history doesn't: it would go on by itself. */
  keen: 0.08,
  keenNarrow: 1.2,
  keenMost: 0.08,
  /** Two things show side by side where the nearest sample is nearer than the farthest by this much. */
  apart: 1.1,
};

/**
 * What of the pass can be told apart for measuring.
 *
 * `cubic`, `cross`, `deep`, `sky`, `keen`, `dither` and `half` are switches of the one shader that can do everything. With `tiles` that one draws
 * the squares of the kind `rest` alone: all of the first picture after a beginning or a cut, later those along the edge of the gun. The shaders of the
 * other kinds have them built in, in whole precision. `kinds` and `learned` reach every kind that was drawn in the frame (`face`, `bumpy`, `edge`, `rest`).
 */
export interface GussOptions {
  /** Read the history through a cubic where the picture moves (else as it lies between four of its pixels: softer). */
  cubic: boolean;
  /** Range of the neighbours from two gathers (the cross round the sample), else one (four samples, the pixel among them). */
  cross: boolean;
  /** With `cross`: the nearest thing is looked for among all of those too, not among the four alone. */
  deep: boolean;
  /** Sky that was sky is taken as it lies between the frame's samples: nothing in it is finer than they are. */
  sky: boolean;
  /** The small picture's alpha says what each sample is of (`KINDS`): only what may move by itself is asked where it was. */
  kinds: boolean;
  /** The screen's picture a little sharper than the history (an unsharp mask from what the cubic has read anyway). */
  keen: boolean;
  /** Noise into the history's 10 bits. */
  dither: boolean;
  /** Colour arithmetic in half precision (where the device was made with `shader-f16`; whole precision elsewhere). */
  half: boolean;
  /** GUSS 2: squares of the small picture are not drawn where the history is good for a frame: by turns, half of them in a picture
   * that moves, three of four in a still one. */
  skip: boolean;
  /** The numbers picked by hand are moved a little, pixel by pixel, by what was learned from frames drawn many times over (gussNet.ts). */
  learned: boolean;
  /** The large picture is drawn square by square, each by a shader of its kind (gussTiles.ts); else all of it by the one that can do everything. */
  tiles: boolean;
  /** With `skip` and `tiles`: what rests is chosen by parallax and by contrast as it shows (gussRests.ts); `false`: as chooseWgsl has it. */
  rests?: boolean;
  /** With `skip` and `tiles`: a sample counts for as many frames as its square went without; `false`: for one. */
  counts?: boolean;
  /** With `skip` and `tiles`: a pixel that rests keeps its age where what is there lies nearer than what it remembers; `false`: it loses a frame of it. */
  holds?: boolean;
  /** With `rests`: a square some of which is too young to go on from is drawn, by its own pixels' word; `false`: one place of it is asked. */
  young?: boolean;
  /** With `rests`: squares in which something thin stands before what is behind it are drawn; `false`: they rest like others. */
  thin?: boolean;
  /** With `rests`: the faster the picture moves the more of it rests (gussRests.ts). */
  swift?: boolean;
}

export const GUSS_DEFAULTS: GussOptions = { cubic: true, cross: true, deep: true, sky: true, kinds: true, keen: true, dither: true, half: false, skip: false, learned: true, tiles: false, rests: true };

/** Where the first-person gun lies in the small frame's depth: nearer than this, nothing of the world is there. */
export const GUN_DEPTH = 0.3;

/** What the small picture's alpha says of a sample. From a half on: what may move by itself, and says where it was. `loose`: it moves and doesn't say (grass). */
export const KINDS = { none: 0, sky: 0.0625, solid: 0.125, cut: 0.25, loose: 0.4375, swaying: 0.625, mover: 0.75 };
/** Whether an alpha is of what is loose. */
export const LOOSE = (alpha: string): string => `(abs(${alpha} - ${f(KINDS.loose)}) < 0.05)`;

/** Pixels of the small picture along a side of a square (`skip`, `tiles`), and the depth laid over those that are not drawn. */
export const SQUARE = 8;
const LEFT_OUT = GUN_DEPTH / 2;

const N = GUSS_NUMBERS;
export const f = (v: number): string => (Number.isInteger(v) ? v.toFixed(1) : String(+v.toFixed(5)));

export const UNIFORMS = /* wgsl */ `struct U {
  /** Where a point of this picture (x, y of clip space, depth, 1) lay in the last one: its place there (0 to 1, rows from the top) times w, and w. */
  last: mat4x3f,
  /** Large picture: pixels, one over them. */
  size: vec2f,
  texel: vec2f,
  /** Small one: the same, and how far aside of its pixels' middles it was sampled (px of its own). */
  small: vec2f,
  perSmall: vec2f,
  jitter: vec2f,
  /** How much more the shown picture stands out from what lies round it. */
  keen: f32,
  /** This frame's turn of the noise (tiles). */
  strew: f32,
  /** One over how far off a depth is: depth * x + y. */
  over: vec2f,
  /** The eye now, seen from where it was: px of the large picture times w, and w. */
  eye: vec3f,
  /** A sample's say by how far off it fell, to either side: x - y * distance, 0 to 1. */
  reach: vec2f,
  /** Samples a frame brings a pixel; the most a history counts where the picture moves. */
  share: f32,
  cap: f32,
  keep: f32,
  /** What the pictures of the motions holds in blue where it was written in this frame; 0: nothing moves. */
  moves: f32,
  frame: f32,
  /** Pixels of the small picture a pixel of the large one is wide and high; how many squares there are (tiles). */
  step: vec2f,
  squares: f32,
  spare: f32,
  /** What the noise goes by across the small picture's pixels, and down (tiles). */
  grain: vec2f,
  /** What was learned (netRows in gussNet.ts). */
  net: array<vec4f, ${NET_ROWS}>,
}
`;

/** The pass's text. */
export function gussWgsl(o: GussOptions): string {
  const F = o.half ? 'f16' : 'f32';
  const V3 = o.half ? 'vec3h' : 'vec3f';
  const V2 = o.half ? 'vec2h' : 'vec2f';
  const V4 = o.half ? 'vec4h' : 'vec4f';
  const n = (v: number): string => (o.half ? `${f(v)}h` : f(v));
  return /* wgsl */ `${o.half ? 'enable f16;\n' : ''}
${UNIFORMS}@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var color: texture_2d<f32>;
@group(0) @binding(2) var depth: texture_depth_2d;
@group(0) @binding(3) var mv: texture_2d<f32>;
@group(0) @binding(4) var past: texture_2d<f32>;
@group(0) @binding(5) var known: texture_2d<u32>;
@group(0) @binding(6) var nearest: sampler;
@group(0) @binding(7) var linear: sampler;
${o.skip ? '@group(0) @binding(8) var laid: texture_2d<f32>;\n' : ''}${o.learned ? NET_WGSL : ''}
struct V { @builtin(position) at: vec4f, @location(0) uv: vec2f, @location(1) was: vec3f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let p = vec2f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0);
  var o: V;
  o.at = vec4f(p, 0.0, 1.0);
  o.uv = vec2f(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5);
  // (Linear over the picture: worked out at its corners, a depth's part added in each pixel.)
  o.was = u.last * vec4f(p, 0.0, 1.0);
  return o;
}

struct O {
  @location(0) shown: vec4f,
  @location(1) past: vec4f,
  @location(2) known: u32,
  @builtin(frag_depth) depth: f32,
}

fn least(v: vec4f) -> f32 { return min(min(v.x, v.y), min(v.z, v.w)); }
fn most(v: vec4f) -> f32 { return max(max(v.x, v.y), max(v.z, v.w)); }
fn told(uv: vec2f) -> ${V3} { return ${V3}(textureSampleLevel(past, linear, uv, 0.0).rgb); }

// The history there, and how much more it is to stand out from what lies round it (brightness; nothing of what hardly does):
// read between its pixels, 4 x 4 of them in five reads, one after another (all five waited for at once are more than an
// integrated card has room for).
fn finer(uv: vec2f, went: f32) -> ${V4} {
  var own: ${V3};
  var about: ${F};
  if (went > 1e-4) {
    // What lies between two pixels, and so much more of it as it stands out from the two beyond them: those weighed so that a
    // slope cancels, wherever between the pixels it is asked for (Lagrange's cubic is this with a half for the sharpness).
    let p = uv * u.size - 0.5;
    let c = floor(p);
    let f = p - c;
    let s = ${f(o.learned ? N.cubicLearned : N.cubic)} * f * (1.0 - f);
    let w12 = 1.0 + s;
    let far = f * ${f(1 / 3)} + ${f(1 / 3)};
    let near = 1.0 - far;
    // (What they add up to: (1 + x) (1 + y) - (1 + x) y - (1 + y) x.)
    let k = 1.0 / (1.0 - s.x * s.y);
    own = told(uv) * ${F}(w12.x * w12.y * k);
    var t = told(vec2f(uv.x, (c.y - 0.5) * u.texel.y));
    own -= t * ${F}(w12.x * s.y * near.y * k);
    about = t.y * ${F}(near.y);
    t = told(vec2f(uv.x, (c.y + 2.5) * u.texel.y));
    own -= t * ${F}(w12.x * s.y * far.y * k);
    about += t.y * ${F}(far.y);
    t = told(vec2f((c.x - 0.5) * u.texel.x, uv.y));
    own -= t * ${F}(w12.y * s.x * near.x * k);
    about += t.y * ${F}(near.x);
    t = told(vec2f((c.x + 2.5) * u.texel.x, uv.y));
    own -= t * ${F}(w12.y * s.x * far.x * k);
    about += t.y * ${F}(far.x);
    own = clamp(own, ${V3}(${n(0)}), ${V3}(${n(1)}));
    about = own.y - about * ${n(0.5)};
  } else {
    // In a still picture the pixel as it is${o.keen ? `, and the four beside it in two gathers.
    let a = ${V4}(textureGather(1, past, nearest, uv + 0.5 * u.texel));
    let b = ${V4}(textureGather(1, past, nearest, uv - 0.5 * u.texel));
    own = told(uv);
    about = own.y - ${n(0.25)} * (a.x + a.z + b.x + b.z);` : `.
    own = told(uv);
    about = ${n(0)};`}
  }
  return ${V4}(own, clamp(${F}(u.keen) * about * clamp(abs(about) * ${n(50)} / (own.y + ${n(0.01)}) - ${n(0.5)}, ${n(0)}, ${n(1)}), ${n(-N.keenMost)}, ${n(N.keenMost)}));
}

// How far off a thing is (one over it), to 1 %, in the last four bits how many frames it has; the sign: it moves by itself.
fn remember(near: f32, frames: f32, strides: bool) -> u32 {
  return ((pack2x16float(vec2f(1.0 / near, 0.0)) + 8u) & 0x7ff0u) | u32(clamp(frames, 1.0, 15.0)) | select(0u, 0x8000u, strides);
}

fn depthAt(far: f32) -> f32 { return clamp((1.0 / far - u.over.y) / u.over.x, 0.0, 1.0); }

@fragment fn fs(v: V) -> O {
  var o: O;
  // (In this order for the card's sake: what is held while the history is read costs registers, and past 128 of them an
  // integrated card works on eight pixels at once instead of sixteen. So the frame's own colour comes last.)
  // Where this pixel lies in the small picture, the sample nearest to it, and the corner of its square nearest to the pixel:
  // round that corner lie the four samples that say something of it.
  let px = v.uv * u.small - u.jitter;
  let n = floor(px);
  let side = step(n + 0.5, px);
  let corner = (n + side) * u.perSmall;
${o.skip ? `  var z = textureGather(depth, nearest, corner);
  // Some were not drawn: the still world is as far off there as it was found to be when they were left out.
  let drawn = abs(z - ${f(LEFT_OUT)}) > vec4f(1e-5);
  if (!all(drawn)) { z = select(textureGather(0, laid, nearest, corner), z, drawn); }
  let pair = select(drawn.xy, drawn.wz, side.y > 0.5);
  let left = !select(pair.y, pair.x, side.x > 0.5);
` : `  let z = textureGather(depth, nearest, corner);
`}  let row = select(z.xy, z.wz, side.y > 0.5);
  let d = select(row.y, row.x, side.x > 0.5);
  // Some of the four were not drawn: nothing may be mixed from between them.
  var beside = ${o.skip ? '!all(drawn)' : 'false'};
  // On a face the depth right at the pixel (it is straight across the screen there).
  let t = px - n - side + 0.5;
  var face = mix(mix(z.w, z.z, t.x), mix(z.x, z.y, t.x), t.y);
  let g = ${V4}(textureGather(1, color, nearest, corner));
  // (What lies between them right here: worked out now, for all four would be in the way as long as the history is read.)
  let amid = mix(mix(g.w, g.z, ${F}(t.x)), mix(g.x, g.y, ${F}(t.x)), ${F}(t.y));
${o.learned ? `  let two = select(g.xy, g.wz, side.y > 0.5);
  let mine = select(two.y, two.x, side.x > 0.5);
` : ''}  var front = least(z);
  var behind = most(z);
${o.skip ? `  var lo = ${F}(least(select(vec4f(1.0), vec4f(g), drawn)));
  var hi = ${F}(most(select(vec4f(0.0), vec4f(g), drawn)));
` : `  var lo = min(min(g.x, g.y), min(g.z, g.w));
  var hi = max(max(g.x, g.y), max(g.z, g.w));
`}${o.cross ? `  // The three samples on the other side as well: the whole cross round the nearest one.
  let across = (n + 1.0 - side) * u.perSmall;
${o.deep && !o.skip ? '' : '  var z2 = vec4f(1.0);\n'}  let g2 = ${V4}(textureGather(1, color, nearest, across));
${o.skip ? `  z2 = textureGather(depth, nearest, across);
  let drawn2 = abs(z2 - ${f(LEFT_OUT)}) > vec4f(1e-5);
  if (!all(drawn2)) { z2 = select(textureGather(0, laid, nearest, across), z2, drawn2); }
  lo = min(lo, ${F}(least(select(vec4f(1.0), vec4f(g2), drawn2))));
  hi = max(hi, ${F}(most(select(vec4f(0.0), vec4f(g2), drawn2))));
` : `  lo = min(lo, min(min(g2.x, g2.y), min(g2.z, g2.w)));
  hi = max(hi, max(max(g2.x, g2.y), max(g2.z, g2.w)));
`}${o.deep ? `  // (As far as the range reaches, so far the nearer thing takes the history along: where it reached further, a pixel beside
  // an edge that moved took what the edge had left there for its own.)
${o.skip ? '' : '  let z2 = textureGather(depth, nearest, across);\n'}  front = min(front, least(z2));
  behind = max(behind, most(z2));
` : ''}` : ''}  if (front < ${f(GUN_DEPTH)}) {
    // The gun stands before some of them: nothing of the world was drawn there.
    let open = z >= vec4f(${f(GUN_DEPTH)});
    front = least(select(vec4f(1.0), z, open));
    behind = most(select(vec4f(0.0), z, open));
    face = front;
    let seen = open${o.skip ? ' & drawn' : ''};
    beside = !all(seen);
    lo = ${F}(least(select(vec4f(1.0), vec4f(g), seen)));
    hi = ${F}(most(select(vec4f(0.0), vec4f(g), seen)));
    if (d < ${f(GUN_DEPTH)}) {
      // Before this one. What lay here goes on with the view, as far off as it was, and shows again when the gun is gone.
      let far = unpack2x16float(textureLoad(known, vec2i(v.at.xy), 0).r & 0x7ff0u).x;
      var was = v.was + u.last[2] * depthAt(max(far, 0.05));
      let there = textureLoad(known, vec2i(clamp(was.xy / was.z, vec2f(0.0), vec2f(0.99999)) * u.size), 0).r;
      let z1 = depthAt(max(unpack2x16float(there & 0x7ff0u).x, 0.05));
      was = v.was + u.last[2] * z1;
      let uv = was.xy / was.z;
      if (u.keep > 0.0 && (there & 15u) != 0u && all(uv == clamp(uv, vec2f(0.0), vec2f(1.0)))) {
        let c = vec4f(vec3f(told(uv)), 1.0);
        o.shown = c;
        o.past = c;
        o.known = there & 0x7fffu;
        o.depth = z1;
        return o;
      }
      // Nothing is known of it: whatever is drawn beside the gun.
    }
  }
${o.skip ? `  if (left) {
    lo = ${n(0)};
    hi = ${n(1)};
  }
` : ''}  let over = vec2f(front, behind) * u.over.x + u.over.y;
  let edge = over.x > over.y * ${f(N.apart)} || d < ${f(GUN_DEPTH)};
  // The large picture's depth. (Behind the gun and nothing known of it: as far off as what shows beside it.)
  o.depth = select(face, select(d, front, d < ${f(GUN_DEPTH)}), edge);
  let was = v.was + u.last[2] * select(face, front, edge);
  let iw = 1.0 / was.z;
  var uv = was.xy * iw;
  var strides = false;
  var asked = u.moves > 0.0 && front < 1.0${o.skip ? ' && !left' : ''};
${o.kinds ? `  // (Its colour is read once more at the end: held until then it would take the room of eight registers.)
  if (asked && !edge) { asked = textureLoad(color, vec2i(clamp(px, vec2f(0.0), u.small - 1.0)), 0).a > 0.5; }
` : ''}  if (asked) {
    // What moves by itself: where it was, written where it shows.
${o.cross && o.deep ? `    let other = front != least(z);
    let q = select(z, z2, other);
    let at = select(n + side, n + 1.0 - side, other);
` : `    let q = z;
    let at = n + side;
`}    let which = select(vec2f(0.0), vec2f(1.0), vec2<bool>(front == q.w || front == q.x, front == q.w || front == q.z));
    let m = textureLoad(mv, vec2i(clamp(at - which, vec2f(0.0), u.small - 1.0)), 0);
    if (m.a > 0.5 && m.b == u.moves) {
      let to = v.uv + vec2f(m.x, -m.y);
      let own = (to - uv) * u.size;
      strides = dot(own, own) > ${f(N.stride)};
      uv = to;
    }
  }
  // How many frames of the history count here (none: 0), what they are worth, and the history.
  var age = 0.0;
  var held = 0.0;
  o.known = remember(over.x, 1.0, strides);
  var h = ${V3}(${n(0)});
${o.keen ? '  var relief = 0.0;\n' : ''}  // What the frame's own sample says of this pixel, and how much of it is what lies between the samples: half, and all of it, where
  // there is nothing yet to fill up from.
  var say = 0.5;
  var between = 1.0;
  if (u.keep > 0.0 && was.z > 0.0 && all(uv == clamp(uv, vec2f(0.0), vec2f(1.0)))) {
    let there = vec2i(uv * u.size * 0.99999);
    let bits = textureLoad(known, there, 0).r;
    age = f32(bits & 15u);
    if (bits >= 0x8000u && !strides) { age = 0.0; }
    let far = max(unpack2x16float(bits & 0x7ff0u).x, 0.05) * iw;
${o.sky ? `    // Sky that was sky. (Asked of the history too: a pole that all four samples fell beside stands there still.)
    if (front == 1.0 && far * was.z * over.x > 0.9) {
      age = 0.0;
    }
` : ''}    if (age > 0.0) {
      // As far off as one of the two things that show here would have been?
      let share = abs(over * far - 1.0);
      let same = min(share.x, share.y) < ${f(N.sameWithin)} + ${f(N.sameNear)} * over.x;
      var missed = false;
      if (!same && age > 1.5 && !strides) {
        // Another thing than was here. Can the view's own movement have brought it out (have the two gone apart on the screen)?
        // If not, a wire or a slat that this frame's samples fell beside.
        let slip = (u.eye.xy - uv * u.size * u.eye.z) * (1.0 / far - over.x) * iw;
        missed = dot(slip, slip) < ${f(N.slip)};
      }
      if (same || missed || strides) {
${o.kinds ? `        // A blade of grass in the wind tells nobody where it was: held against a long memory it comes apart.
        let kind = textureLoad(color, vec2i(clamp(px, vec2f(0.0), u.small - 1.0)), 0).a;
        if (${LOOSE('kind')}) { age = min(age, max(${f(N.sways)} / over.x, 1.0)); }
` : ''}        let gone = (uv - v.uv) * u.size;
        let went = dot(gone, gone);
        // (Settled before the history is read, and in few numbers: every one that is held meanwhile costs two registers.)
        // What stood there: something else, what was missed, an edge, a surface.
        let stood = select(select(0.0, 1.0, missed), select(3.0, 2.0, edge), same);
        // 1 in a still picture, 0 in one that moves by more than a fifth of a pixel, or where two things show side by side.
        let calm = select(exp2(-went * ${f(N.settles * Math.LOG2E)}), 0.0, edge);
        // The nearest thing stays in mind while it is missed (minus), a little less every time.
        let near = select(over.x, -1.0 / far, missed && far * over.x < 1.0);
        ${o.cubic ? `if (hi - lo > ${n(N.busy)} * hi) {
          let own = finer(uv, went);
          h = own.rgb;${o.keen ? '\n          relief = f32(own.a);' : ''}
        } else {
          h = told(uv);
        }` : 'h = told(uv);'}
        let g1 = clamp(h.y, lo, hi);
        let gap = abs(h.y - g1);
        // How much of what the range takes off is given back.
        var trust = ${n(0)};
        if (gap > ${n(N.off)} * hi) {
          let by = gap / (hi + ${n(0.01)});
          if (!strides) {
            if (stood > 2.0) { age = min(age, mix(15.0, 1.0, clamp((f32(by) - ${f(N.light)}) * ${f(1 / (N.lightAll - N.light))}, 0.0, 1.0))); }
            trust = ${n(N.trust)} - by * ${n(N.trust / N.trustWithin)} + ${F}(${f(N.calmTrust)} * calm);
          } else {
            age *= 1.0 - ${f(N.forget)} * min(${f(1 / N.forgetAt)} * f32(by), 1.0);
            trust = ${n(-9)};
          }
        }
        o.known = remember(abs(near), age + ${o.skip ? 'select(1.0, 0.0, left)' : '1.0'} - select(0.0, ${f(o.learned ? N.missLearned : N.miss)}, near < 0.0), strides);
        held = min(select(age, ${f(N.still)}, age > 14.5) * u.share, mix(u.cap, ${f(N.still)} * u.share, calm)) * (1.0 - ${f(N.haste)} * went / (went + ${f(N.hasteAt)}));
${o.learned ? `        // What was learned (of a picture that moves: in a still one it held on to what had changed).
        var more = vec4f(0.0);
        if (hi - lo > ${n(N.busy)} * hi && !strides${o.skip ? ' && !left' : ''}) {
          let bright = 1.0 / (f32(hi) + 0.01);
          let pace = paceOf(went);
          let aside = fract(px) - 0.5;
          var near = saturate(1.0 - vec2f(f32(abs(h.y - mine)), f32(gap)) * bright);
          near *= near;
          near *= near;
          let lean = leanOf(pace) + select(select(vec4f(0.0), u.net[14], stood == 2.0), u.net[12], stood == 1.0);
          let says = saysOf(pace) + select(select(vec4f(0.0), u.net[15], stood == 2.0), u.net[13], stood == 1.0);
          more = learned(vec4f(f32(hi - lo) * bright, near, dot(aside, aside)), lean, says) * (1.0 - calm);
        }
` : ''}        let g2 = mix(g1, h.y, clamp(trust${o.learned ? ` + ${F}(more.y)` : ''}, ${n(0)}, ${n(1)}));
${o.learned ? '        held *= exp2(more.z);\n' : ''}        // By how far off it fell: all, or nothing. (A young pixel fills up from what lies between them.)
        let inside = clamp(u.reach.x - abs(fract(px) - 0.5) * u.reach.y, vec2f(0.0), vec2f(1.0));
        let young = clamp(1.0 - age * ${f(1 / N.grown)}, 0.0, 1.0);
        say = ${o.learned ? 'max(mix(inside.x * inside.y, 0.5, young) + more.x, 0.0) + 1e-6' : 'mix(inside.x * inside.y, 0.5, young)'};
        between = ${o.learned ? 'clamp(young + more.w, 0.0, 1.0)' : 'young'};
${o.keen ? '        relief *= 1.0 - young;\n' : ''}${N.back > 0 ? `        var amends = ${V3}(${n(0)});
        if (hi - lo > ${n(N.busy)} * hi && age > 3.5 && !strides${o.skip ? ' && !left' : ''}) {
          // The sample didn't fall on the pixel but beside it. What the history has there is held against it, not what it has here:
          // M. Irani, S. Peleg, "Improving Resolution by Image Registration", 1991 (the back-projection of what is still wrong).
          let there = told(uv + (0.5 - fract(px)) * u.perSmall);
          amends = clamp((h - there) * ${n(N.back)}, ${V3}(lo - hi), ${V3}(hi - lo));
        }
` : ''}        h = ${V3}(h.x - h.y, g2, h.z - h.y);
${N.back > 0 ? `        h += ${V3}(amends.x - amends.y, amends.y, amends.z - amends.y) * ${F}(say / max(held, 0.1));
` : ''}      } else {
        // Come out from behind something: nothing of the history is of this.
        age = 0.0;
      }
    }
  }
  var c = ${V3}(${n(0)});
${o.skip ? `  var count = 0.0;
  if (left) {
    // Nothing of this frame: the history as it lies there, and in its last two bits how many frames in a row that makes.
    // (Where it knew nothing of it, whatever it has.)
    if (age > 0.0) { c = ${V3}(h.x + h.y, h.y, h.z + h.y); } else { c = told(uv); }
    count = textureLoad(past, vec2i(clamp(uv, vec2f(0.0), vec2f(0.99999)) * u.size), 0).a + ${f(1 / 3)};
  } else {
` : ''}  if (held > 0.0 || beside) {
    c = ${V3}(textureLoad(color, vec2i(clamp(px, vec2f(0.0), u.small - 1.0)), 0).rgb);
    // The history's tint, as far from the sample's as the range beside it is wide.
    let own = c.xz - c.yy;
    let wide = ${V2}((hi - lo) * ${n(N.tintWide)} + ${n(N.tint)});
    h = ${V3}(h.y + own.x + clamp(h.x - own.x, -wide.x, wide.x), h.y, h.y + own.y + clamp(h.z - own.y, -wide.y, wide.y));
  }
  if (!beside) {
    // What lies between the samples: by the four greens round the pixel, its tint the nearest one's; where there is nothing yet, all of it.
    if (held > 0.0) { c += (amid - c.y) * ${F}(between); }
    else { c = ${V3}(textureSampleLevel(color, linear, px * u.perSmall, 0.0).rgb); }
  }
  c = (c * ${F}(say) + h * ${F}(held)) / ${F}(say + held);
${o.skip ? '  }\n' : ''}  o.shown = vec4f(vec3f(c)${o.keen ? ' + relief' : ''}, 1.0);
${o.dither ? `  // (Half a step at most to either side, another pattern every frame: 10 bits hold more over the frames.)
  let q = fract(52.9829189 * fract(dot(v.at.xy + u.frame * 5.588238, vec2f(0.06711056, 0.00583715))));
  o.past = vec4f(vec3f(c) + (q - 0.5) * ${f(1 / 1023)}, ${o.skip ? 'count' : '1.0'});` : `  o.past = vec4f(vec3f(c), ${o.skip ? 'count' : '1.0'});`}
  return o;
}
`;
}

/**
 * GUSS 2: which squares go without being drawn this frame. They take turns (one of two is drawn in a picture that moves, one of
 * four in a still one), and one goes without only where the last frame says that all of it can go on with the view: what is as
 * far off as the still world is there now (its depth is in the picture already) was there, with some frames behind it; it has
 * not gone without too often in a row (what moves along with the turns would never be drawn: a turn of the head by a square a
 * frame); nothing in it is thin (a pole that every second frame knows nothing of blinks); and nothing that moves by itself was
 * near. Its depth is kept: the history is looked up by it, or everything in it swims.
 */
export const chooseWgsl = (kinds = true): string => /* wgsl */ `
${UNIFORMS}
struct Args { corners: u32, squares: atomic<u32>, first: u32, base: u32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var depth: texture_depth_2d;
@group(0) @binding(2) var known: texture_2d<u32>;
@group(0) @binding(3) var before: texture_2d<f32>;
@group(0) @binding(4) var nearest: sampler;
@group(0) @binding(5) var<storage, read_write> args: Args;
@group(0) @binding(6) var<storage, read_write> list: array<u32>;
@group(0) @binding(7) var past: texture_2d<f32>;
@group(0) @binding(8) var laid: texture_storage_2d<r32float, write>;

// Of a square: how many of its sixteen fours of pixels fall out, whether it is to be drawn whatever they say, how far its
// picture moves (px a frame, squared, times 4096), how many frames in a row a part of it has gone without, and the answer.
var<workgroup> out: atomic<u32>;
var<workgroup> need: atomic<u32>;
var<workgroup> moved: atomic<u32>;
var<workgroup> without: atomic<u32>;
// How much its pixels differ from their neighbours, and how bright they are (sums, times 4096).
var<workgroup> rough: atomic<u32>;
var<workgroup> bright: atomic<u32>;
var<workgroup> leave: u32;

fn least(v: vec4f) -> f32 { return min(min(v.x, v.y), min(v.z, v.w)); }
fn most(v: vec4f) -> f32 { return max(max(v.x, v.y), max(v.z, v.w)); }
fn moves(at: vec2f) -> bool {
  let p = at * u.perSmall;
${kinds ? `  // What may move by itself was there: did it? (A car that is parked goes on like a house.)
  if (most(textureGather(3, before, nearest, p)) < 0.7) { return false; }
` : ''}  return textureLoad(known, vec2i(clamp(p, vec2f(0.0), vec2f(0.9999)) * u.size), 0).r >= 0x8000u;
}

@compute @workgroup_size(4, 4) fn choose(@builtin(workgroup_id) square: vec3u, @builtin(local_invocation_id) at: vec3u, @builtin(local_invocation_index) i: u32) {
  // Whose turn it is: of two by two squares one a frame, and the one across from it two frames later.
  let turn = (((square.x + square.y) & 1u) + 2u * (square.y & 1u) + u32(u.frame)) & 3u;
  if (u.keep == 0.0 || turn == 0u) { return; }
  // Four pixels each: how far off they are, and those two pixels to every side.
  let q = vec2i((square.xy * 4u + at.xy) * 2u);
  let c = vec2f(q) + 1.0;
  let z = textureGather(depth, nearest, c * u.perSmall);
  let zl = textureGather(depth, nearest, (c - vec2f(2.0, 0.0)) * u.perSmall);
  let zr = textureGather(depth, nearest, (c + vec2f(2.0, 0.0)) * u.perSmall);
  let zu = textureGather(depth, nearest, (c - vec2f(0.0, 2.0)) * u.perSmall);
  let zd = textureGather(depth, nearest, (c + vec2f(0.0, 2.0)) * u.perSmall);
  let front = least(z);
  // (The gun's: nothing is drawn there anyway. Its edge is.)
  if (most(z) >= ${f(GUN_DEPTH)}) {
    let own = (z * u.over.x + u.over.y) * ${f(1 / N.thin)};
    let wide = min(zl, zr) * u.over.x + u.over.y;
    let high = min(zu, zd) * u.over.x + u.over.y;
    // (Bigger is nearer. The gun's own pixels are nobody's thin thing.)
    if (any((own > min(wide, high)) & (z >= vec4f(${f(GUN_DEPTH)})))) { atomicAdd(&need, 1u); }
    let uv = (c + u.jitter) * u.perSmall;
    let was = u.last * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, front, 1.0);
    let to = was.xy / was.z;
    let there = vec2i(clamp(to, vec2f(0.0), vec2f(0.99999)) * u.size);
    let gone = (to - uv) * u.size;
    atomicMax(&moved, u32(min(dot(gone, gone), 1e5) * 4096.0));
    let bits = textureLoad(known, there, 0).r;
    // (What was kept there is the nearest thing round it, or what lies behind that.)
    let over = vec3f(front, most(z), min(front, min(least(min(zl, zr)), least(min(zu, zd))))) * u.over.x + u.over.y;
    let far = max(unpack2x16float(bits & 0x7ff0u).x, 0.05);
    let off = abs(over * far / was.z - 1.0);
    var same = min(off.x, min(off.y, off.z)) < ${f(N.sameWithin)} + ${f(N.sameNear)} * over.x && (bits & 15u) >= ${N.trusted}u && bits < 0x8000u;
    if (front == 1.0) { same = far * over.x > 0.9; }
    if (!same || front < ${f(GUN_DEPTH)} || was.z <= 0.0 || any(to != clamp(to, vec2f(0.0), vec2f(1.0)))) { atomicAdd(&out, 1u); }
    let shown = textureGather(1, past, nearest, clamp(to, vec2f(0.0), vec2f(1.0)));
    atomicAdd(&rough, u32((most(shown) - least(shown)) * 4096.0));
    atomicAdd(&bright, u32(dot(shown, vec4f(1024.0))));
    if ((i & 5u) == 0u) { atomicMax(&without, u32(textureLoad(past, there, 0).a * 3.0 + 0.5)); }
  }
  // Over the square and as much again round it, for what is some pixels wide.
  let round = vec2f(square.xy * ${SQUARE}u) - ${f(SQUARE)} + vec2f(at.xy) * 6.0 + 2.0;
  if (moves(round) || moves(round + 3.0)) { atomicAdd(&need, 1u); }
  workgroupBarrier();
  if (i == 0u) {
    let differ = f32(atomicLoad(&rough)) / (f32(atomicLoad(&bright)) + ${f(0.05 * 16 * 4096)});
    // (L. Yang et al., "Visually Lossless Content and Motion Adaptive Shading in Games", I3D 2019: what a coarser square loses goes
    // by how much its pixels differ, held against how bright they are.)
    let stands = atomicLoad(&moved) < ${Math.round(N.stands * 4096)}u;
    let easy = stands || differ < ${f(N.plain)};
    // (All of a square: with none allowed a pixel in twenty-five that falls out holds back half of them.)
    if (atomicLoad(&need) == 0u && atomicLoad(&out) <= ${N.outOf16}u && (turn != 2u || easy) && (stands || differ < ${f(N.rich)})
      && atomicLoad(&without) < select(${N.runs}u, ${N.runsStill}u, easy)) {
      leave = 1u;
      list[atomicAdd(&args.squares, 1u)] = square.x | (square.y << 16u);
    }
  }
  if (workgroupUniformLoad(&leave) == 1u) {
    textureStore(laid, q + vec2i(0, 1), vec4f(z.x));
    textureStore(laid, q + 1, vec4f(z.y));
    textureStore(laid, q + vec2i(1, 0), vec4f(z.z));
    textureStore(laid, q, vec4f(z.w));
  }
}
`;

/** Their near depth, so that the card's own test leaves out whatever would be drawn there. */
export const LEAVE_WGSL = /* wgsl */ `
${UNIFORMS}
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var<storage, read> list: array<u32>;
@vertex fn vs(@builtin(vertex_index) v: u32, @builtin(instance_index) i: u32) -> @builtin(position) vec4f {
  let s = vec2f(f32(list[i] & 0xffffu), f32(list[i] >> 16u));
  let c = vec2f(f32(v == 1u || v == 3u || v == 4u), f32(v == 2u || v == 4u || v == 5u));
  let p = min((s + c) * ${SQUARE}.0, u.small) * u.perSmall;
  return vec4f(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, ${f(LEFT_OUT)}, 1.0);
}
@fragment fn fs() {}
`;

/** What a frame of the pass is made of. */
export interface GussFrame {
  screen: GPUTextureView;
  /** The small picture (its alpha: `KINDS`, where that is asked for) and its depth, in WebGPU's 0 to 1 (`GUN_DEPTH` and nearer: the gun). */
  color: GPUTextureView;
  depth: GPUTextureView;
  /** Where what moves by itself was last frame (texture coordinates from the bottom, less where it is), alpha 1 where written... */
  moves: GPUTextureView | null;
  /** ... in this frame, if its blue is this (1 and up): the rest is of frames before. */
  stamp: number;
  /** What becomes of the stencil beside `depthOut`, where its format has one. */
  beside?: Pick<GPURenderPassDepthStencilAttachment, 'stencilLoadOp' | 'stencilStoreOp' | 'stencilClearValue'>;
  /** The large picture's depth, written with the small one's. */
  depthOut: GPUTextureView;
  /** From clip space of this frame (x, y, z -1 to 1, 1; no jitter) to the last one's. Column-major. */
  toLast: ArrayLike<number>;
  /** This frame's eye in the last frame's clip space. */
  eye: readonly [number, number, number];
  /** One over the distance from the eye, in metres, by the depth (0 to 1): depth * x + y. (Some of the numbers go by metres.) */
  over: readonly [number, number];
  /** The small picture's jitter (its pixels, from the top left). */
  jitter: readonly [number, number];
  /** Begin anew: nothing of the history holds. */
  fresh: boolean;
  timing?: GPURenderPassTimestampWrites;
  /** ... and of the sorting of the squares (`tiles`). */
  sorting?: GPUComputePassTimestampWrites;
}

/** Halton's sequence, `i` from 1. */
function halton(i: number, base: number): number {
  let v = 0;
  for (let k = 1 / base; i > 0; k /= base, i = Math.floor(i / base)) v += k * (i % base);
  return v;
}

/** Bytes of the uniform block (mat4x3 as four padded columns, then the rest as laid out in `U`), and where the net begins in it. */
const NET_AT = 208;
const BYTES = NET_AT + NET_ROWS * 16;

export class Guss {
  private readonly pipe: GPURenderPipeline;
  private readonly layout: GPUBindGroupLayout;
  private readonly nearest: GPUSampler;
  private readonly linear: GPUSampler;
  private readonly buffer: GPUBuffer;
  private readonly data = new Float32Array(BYTES / 4);
  private readonly still: GPUTexture;
  private pasts: { colour: GPUTexture; known: GPUTexture; colourView: GPUTextureView; knownView: GPUTextureView }[] = [];
  private groups = new Map<GPUTextureView, GPUBindGroup>();
  private groupsFor: unknown[] = [];
  private at = 0;
  private frame = 0;
  private phases = 8;
  private w = 0;
  private h = 0;
  private sw = 0;
  private sh = 0;
  /** GUSS 2: how far off the still world is where nothing of it is drawn this frame. */
  private laid: { texture: GPUTexture; view: GPUTextureView } | null = null;
  private readonly tiles: Tiles | null = null;
  /** ... how the squares are chosen and left out, and which they are this frame (their count in `args`). */
  private readonly skip: { choose: GPUComputePipeline; leave: GPURenderPipeline; args: GPUBuffer; list: GPUBuffer | null; groups: Map<string, { group: GPUBindGroup; depth: GPUTextureView; before: GPUTextureView }>; leaves: GPUBindGroup | null } | null = null;

  /** What it was asked to do, less what this card cannot. */
  readonly options: GussOptions;

  /** `out`: what `GussFrame.depthOut` is kept in. */
  constructor(private readonly device: GPUDevice, screen: GPUTextureFormat, asked: GussOptions = GUSS_DEFAULTS, out: GPUTextureFormat = 'depth24plus') {
    // (Not every card has half precision: whole then, the same picture. Settled here, once for every shader.)
    const options = (this.options = { ...asked, half: asked.half && device.features.has('shader-f16') });
    const tex = (binding: number, sampleType: GPUTextureSampleType): GPUBindGroupLayoutEntry => ({ binding, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType } });
    this.layout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: 'uniform', minBindingSize: BYTES } },
        tex(1, 'float'),
        tex(2, 'depth'),
        tex(3, 'float'),
        tex(4, 'float'),
        tex(5, 'uint'),
        { binding: 6, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'non-filtering' } },
        { binding: 7, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        ...(options.skip ? [tex(8, 'unfilterable-float')] : []),
        ...(options.tiles ? [{ binding: 10, visibility: GPUShaderStage.VERTEX, buffer: { type: 'read-only-storage' as const } }, { binding: 11, visibility: GPUShaderStage.FRAGMENT, storageTexture: { access: 'write-only' as const, format: 'r32uint' as const, viewDimension: '2d-array' as const } }] : []),
      ],
    });
    this.begins = /^(arm|qualcomm|img-tec|apple|samsung|broadcom)$/.test(device.adapterInfo?.vendor ?? '') ? 'clear' : 'load';
    const targets: GPUColorTargetState[] = [{ format: screen }, { format: 'rgb10a2unorm' }, { format: 'r16uint' }];
    const module = device.createShaderModule({ code: gussWgsl(options) });
    this.pipe = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.layout] }),
      vertex: { module, entryPoint: 'vs' },
      fragment: { module, entryPoint: 'fs', targets },
      primitive: { topology: 'triangle-list' },
      depthStencil: { format: out, depthWriteEnabled: true, depthCompare: 'always' },
    });
    this.nearest = device.createSampler({ magFilter: 'nearest', minFilter: 'nearest' });
    this.linear = device.createSampler({ magFilter: 'linear', minFilter: 'linear' });
    this.buffer = device.createBuffer({ size: BYTES, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.still = device.createTexture({ size: [1, 1], format: 'rgba16float', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
    if (options.tiles) this.tiles = new Tiles(device, this.layout, targets, options, out);
    if (!options.skip) return;
    const near = device.createShaderModule({ code: LEAVE_WGSL });
    this.skip = {
      choose: device.createComputePipeline({ layout: 'auto', compute: { module: device.createShaderModule({ code: chooseWgsl(options.kinds) }), entryPoint: 'choose' } }),
      // (The small picture is of the screen's kind.)
      leave: device.createRenderPipeline({
        layout: 'auto', vertex: { module: near, entryPoint: 'vs' }, fragment: { module: near, entryPoint: 'fs', targets: [{ format: screen, writeMask: 0 }] },
        primitive: { topology: 'triangle-list' }, depthStencil: { format: 'depth24plus', depthWriteEnabled: true, depthCompare: 'always' },
      }),
      args: device.createBuffer({ size: 16, usage: GPUBufferUsage.INDIRECT | GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC }),
      list: null, groups: new Map(), leaves: null,
    };
  }

  /**
   * GUSS 2: the still world's depth is in `depth`, what the last small picture's samples were of in the alpha of `before`: finds
   * the squares that need not be drawn. (Of this frame's numbers, which `pour` writes: all of it is sent to the card together.)
   * `large`: the large picture's depth as the last frame left it.
   */
  choose(enc: GPUCommandEncoder, depth: GPUTextureView, before: GPUTextureView, turn: number, large: GPUTextureView, timing?: GPUComputePassTimestampWrites): void {
    const { skip, device } = this;
    if (!skip) return;
    const [nx, ny] = [Math.ceil(this.sw / SQUARE), Math.ceil(this.sh / SQUARE)];
    if (!skip.list || skip.list.size < nx * ny * 4) {
      skip.list?.destroy();
      skip.list = device.createBuffer({ size: nx * ny * 4, usage: GPUBufferUsage.STORAGE });
      skip.groups.clear();
      skip.leaves = device.createBindGroup({ layout: skip.leave.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: this.buffer } }, { binding: 1, resource: { buffer: skip.list } }] });
    }
    device.queue.writeBuffer(skip.args, 0, new Uint32Array([6, 0, 0, 0]));
    if (this.tiles) {
      const { knownView: known, colourView: past } = this.pasts[this.at]!;
      this.tiles.choose(enc, { numbers: this.buffer, depth, known, past, before: large, laid: this.laid!.view, args: skip.args, list: skip.list, timing });
      return;
    }
    const key = `${turn},${this.at}`;
    let own = skip.groups.get(key);
    if (own?.depth !== depth || own.before !== before) {
      const resources: GPUBindingResource[] = [{ buffer: this.buffer }, depth, this.pasts[this.at]!.knownView, before, this.nearest, { buffer: skip.args }, { buffer: skip.list }, this.pasts[this.at]!.colourView, this.laid!.view];
      // (Without `kinds` its text asks nothing of `before`, and the layout made from the text has no place for it.)
      const entries = resources.map((resource, binding) => ({ binding, resource })).filter((e) => this.options.kinds || e.binding !== 3);
      own = { group: device.createBindGroup({ layout: skip.choose.getBindGroupLayout(0), entries }), depth, before };
      skip.groups.set(key, own);
    }
    const pass = enc.beginComputePass({ timestampWrites: timing });
    pass.setPipeline(skip.choose);
    pass.setBindGroup(0, own.group);
    pass.dispatchWorkgroups(nx, ny);
    pass.end();
  }

  /** Lays the near depth over them, in the pass that draws the rest. */
  leaveOut(pass: GPURenderPassEncoder): void {
    const { skip } = this;
    if (!skip?.leaves) return;
    pass.setPipeline(skip.leave);
    pass.setBindGroup(0, skip.leaves);
    pass.drawIndirect(skip.args, 0);
  }

  /** Sizes of the large picture and the small one (px); true: the history begins anew. */
  resize(w: number, h: number, sw: number, sh: number): boolean {
    if (w === this.w && h === this.h && sw === this.sw && sh === this.sh) return false;
    [this.w, this.h, this.sw, this.sh] = [w, h, sw, sh];
    const share = sw / w;
    this.phases = Math.ceil(8 / (share * share));
    this.data.set(netRows(share), NET_AT / 4);
    for (const p of this.pasts) {
      p.colour.destroy();
      p.known.destroy();
    }
    this.pasts = [0, 1].map(() => {
      const make = (format: GPUTextureFormat) => this.device.createTexture({ size: [w, h], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
      const [colour, known] = [make('rgb10a2unorm'), make('r16uint')];
      return { colour, known, colourView: colour.createView(), knownView: known.createView() };
    });
    this.laid?.texture.destroy();
    if (this.skip || this.tiles) {
      const texture = this.device.createTexture({ size: this.skip ? [sw, sh] : [1, 1], format: 'r32float', usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING });
      this.laid = { texture, view: texture.createView() };
    }
    this.tiles?.resize(Math.ceil(sw / SQUARE), Math.ceil(sh / SQUARE));
    this.groups.clear();
    this.skip?.groups.clear();
    return true;
  }

  /** Where the next small picture is to be sampled: so far aside of its pixels' middles (px of its own, right and down). */
  jitter(): [number, number] {
    if (this.options.skip) {
      // A square may be drawn every second or every fourth frame, and out of one sequence of base 2 it would get the places of
      // one side only. So four in a row go round the four quarters of the pixel, each with the whole sequence to itself.
      const [k, turn] = [((this.frame >> 2) % 16) + 1, this.frame & 3];
      return [((halton(k, 2) + (turn === 1 || turn === 2 ? 0.5 : 0)) % 1) - 0.5, ((halton(k, 3) + (turn > 1 ? 0.5 : 0)) % 1) - 0.5];
    }
    const i = (this.frame % this.phases) + 1;
    return [halton(i, 2) - 0.5, halton(i, 3) - 0.5];
  }

  pour(enc: GPUCommandEncoder, f: GussFrame): void {
    this.write(f);
    const from = this.pasts[this.at]!;
    const to = this.pasts[1 - this.at]!;
    const moves = f.moves ?? this.stillView;
    const given = [f.color, f.depth, moves];
    if (given.some((v, i) => v !== this.groupsFor[i])) {
      this.groups.clear();
      this.groupsFor = given;
    }
    let group = this.groups.get(from.colourView);
    if (!group) {
      group = this.device.createBindGroup({
        layout: this.layout,
        entries: [
          ...[{ buffer: this.buffer }, f.color, f.depth, moves, from.colourView, from.knownView, this.nearest, this.linear].map((resource, binding) => ({ binding, resource })),
          ...(this.skip ? [{ binding: 8, resource: this.laid!.view }] : []),
          ...(this.tiles ? [{ binding: 10, resource: { buffer: this.tiles.list! } }, { binding: 11, resource: this.tiles.stirred!.view }] : []),
        ],
      });
      this.groups.set(from.colourView, group);
    }
    this.tiles?.sort(enc, { numbers: this.buffer, moves, depth: f.depth, laid: this.laid!.view, color: f.color, timing: f.sorting });
    const pass = enc.beginRenderPass({
      colorAttachments: [
        { view: f.screen, loadOp: 'clear', storeOp: 'store' },
        { view: to.colourView, loadOp: this.begins, storeOp: 'store' },
        { view: to.knownView, loadOp: this.begins, storeOp: 'store' },
      ],
      depthStencilAttachment: { view: f.depthOut, depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'store', ...f.beside },
      timestampWrites: f.timing,
    });
    pass.setBindGroup(0, group);
    if (this.tiles) this.tiles.draw(pass);
    else {
      pass.setPipeline(this.pipe);
      pass.draw(3);
    }
    pass.end();
    this.at = 1 - this.at;
    this.frame++;
  }

  /**
   * How the history's two pictures begin: every pixel of them is written, so nothing has to be cleared, and on a UHD 630 clearing them
   * was 0.3 ms before the pass. But a phone's card, which draws tile by tile, would read them in first: those clear.
   */
  readonly begins: GPULoadOp;

  private stillViewKept: GPUTextureView | null = null;
  private get stillView(): GPUTextureView {
    return (this.stillViewKept ??= this.still.createView());
  }

  private write(f: GussFrame): void {
    const { data: d, w, h, sw, sh } = this;
    const m = f.toLast;
    // Clip space to places (0 to 1, rows from the top) times w; depth 0 to 1 instead of -1 to 1.
    const row = (r: number, c: number): number => m[c * 4 + r]!;
    const col = (c: number): [number, number, number] => {
      // (Column 2 takes twice the old one, column 3 the old third less the old second: z = 2 depth - 1.)
      const at = (r: number): number => (c === 2 ? 2 * row(r, 2) : c === 3 ? row(r, 3) - row(r, 2) : row(r, c));
      const [x, y, w3] = [at(0), at(1), at(3)];
      return [0.5 * x + 0.5 * w3, -0.5 * y + 0.5 * w3, w3];
    };
    for (let c = 0; c < 4; c++) d.set(col(c), c * 4);
    const share = sw / w;
    const rim = N.rim * share;
    const [ex, ey, ew] = f.eye;
    d.set([w, h, 1 / w, 1 / h, sw, sh, 1 / sw, 1 / sh, f.jitter[0], f.jitter[1], N.keen + N.keenNarrow * Math.max(0, 2 / 3 - share), ((this.frame % 64) * 5.588238 * (0.06711056 + 0.00583715)) % 1, f.over[0], f.over[1]], 16);
    d.set([(0.5 * ex + 0.5 * ew) * w, (-0.5 * ey + 0.5 * ew) * h, ew, 0, 0.5 + 0.5 / rim, 1 / (rim * share), share * share, N.moving * share, f.fresh ? 0 : 1, f.moves ? f.stamp : 0, this.frame % 64, 0, sw / w, sh / h, Math.ceil(sw / SQUARE) * Math.ceil(sh / SQUARE), 0, (0.06711056 * w) / sw, (0.00583715 * h) / sh], 32);
    this.device.queue.writeBuffer(this.buffer, 0, d);
  }

  dispose(): void {
    for (const p of this.pasts) {
      p.colour.destroy();
      p.known.destroy();
    }
    this.buffer.destroy();
    this.still.destroy();
    this.laid?.texture.destroy();
    this.tiles?.dispose();
    this.skip?.args.destroy();
    this.skip?.list?.destroy();
  }
}

/** What is laid over the large picture from a picture of its own, drawn at four samples a pixel (the gun in the hands). */
const OVER_WGSL = /* wgsl */ `
struct R { rect: vec4f, size: vec2f }
@group(0) @binding(0) var<uniform> r: R;
@group(0) @binding(1) var own: texture_2d<f32>;
struct V { @builtin(position) at: vec4f, @location(0) px: vec2f }
@vertex fn vs(@builtin(vertex_index) i: u32) -> V {
  let c = vec2f(f32(i & 1u), f32(i >> 1u));
  var o: V;
  o.px = c * r.rect.zw;
  let p = (r.rect.xy + o.px) / r.size;
  o.at = vec4f(p.x * 2.0 - 1.0, 1.0 - p.y * 2.0, 0.0, 1.0);
  return o;
}
@fragment fn fs(v: V) -> @location(0) vec4f {
  let c = textureLoad(own, vec2i(v.px), 0);
  if (c.a == 0.0) { discard; }
  return c;
}
`;

/** A picture so many times as large as need be is still taken. */
const SPARE = 1.4;

interface OverTarget {
  colour: GPUTexture;
  depth: GPUTexture;
  whole: GPUTexture;
  views: { colour: GPUTextureView; depth: GPUTextureView; whole: GPUTextureView };
  group: GPUBindGroup;
}

/**
 * Draws something in a small picture of its own at four samples a pixel and lays it over the large one: only where it is. (The
 * card's own mean of the four is all but free on a UHD 630; taken in this shader instead it cost 0.65 ms more.)
 */
export class Overlay {
  private readonly pipe: GPURenderPipeline;
  private readonly layout: GPUBindGroupLayout;
  private readonly buffer: GPUBuffer;
  private readonly data = new Float32Array(8);
  private readonly kept: OverTarget[] = [];

  constructor(private readonly device: GPUDevice, private readonly format: GPUTextureFormat) {
    this.layout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: GPUShaderStage.VERTEX, buffer: { type: 'uniform', minBindingSize: 32 } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'unfilterable-float' } },
      ],
    });
    const module = device.createShaderModule({ code: OVER_WGSL });
    this.pipe = device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [this.layout] }),
      vertex: { module, entryPoint: 'vs' },
      fragment: {
        module,
        entryPoint: 'fs',
        targets: [{ format, blend: { color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha' }, alpha: { srcFactor: 'zero', dstFactor: 'one' } } }],
      },
      primitive: { topology: 'triangle-strip' },
    });
    this.buffer = device.createBuffer({ size: 32, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  }

  /**
   * Targets of at least so many pixels. One a little too large does (what is cleared and resolved of it for nothing is less than
   * making another), and two are kept: a thing that sways, is raised and lowered goes to and fro between them.
   */
  target(w: number, h: number, step = 128): OverTarget {
    const [tw, th] = [Math.ceil(w / step) * step, Math.ceil(h / step) * step];
    const fits = this.kept.filter((k) => k.colour.width >= w && k.colour.height >= h && k.colour.width * k.colour.height <= SPARE * tw * th);
    let t = fits.sort((a, b) => a.colour.width * a.colour.height - b.colour.width * b.colour.height)[0];
    if (t) {
      this.kept.push(...this.kept.splice(this.kept.indexOf(t), 1));
      return t;
    }
    const make = (sampleCount: number, format: GPUTextureFormat, usage: number) => this.device.createTexture({ size: [tw, th], sampleCount, format, usage });
    const colour = make(4, this.format, GPUTextureUsage.RENDER_ATTACHMENT);
    const depth = make(4, 'depth24plus', GPUTextureUsage.RENDER_ATTACHMENT);
    const whole = make(1, this.format, GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING);
    const views = { colour: colour.createView(), depth: depth.createView(), whole: whole.createView() };
    const group = this.device.createBindGroup({ layout: this.layout, entries: [{ binding: 0, resource: { buffer: this.buffer } }, { binding: 1, resource: views.whole }] });
    t = { colour, depth, whole, views, group };
    this.kept.push(t);
    if (this.kept.length > 2) this.drop(this.kept.shift()!);
    return t;
  }

  /** Lays `t`'s rect (px of the screen: its left, top, width, height) over the screen. (Once a `submit`: the rect is written when the commands are sent.) */
  lay(enc: GPUCommandEncoder, screen: GPUTextureView, t: OverTarget, rect: readonly [number, number, number, number], size: readonly [number, number], timing?: GPURenderPassTimestampWrites): void {
    this.data.set([...rect, ...size, 0, 0]);
    this.device.queue.writeBuffer(this.buffer, 0, this.data);
    const pass = enc.beginRenderPass({ colorAttachments: [{ view: screen, loadOp: 'load', storeOp: 'store' }], timestampWrites: timing });
    pass.setPipeline(this.pipe);
    pass.setBindGroup(0, t.group);
    pass.draw(4);
    pass.end();
  }

  private drop(t: OverTarget): void {
    t.colour.destroy();
    t.depth.destroy();
    t.whole.destroy();
  }

  dispose(): void {
    for (const t of this.kept) this.drop(t);
    this.kept.length = 0;
    this.buffer.destroy();
  }
}
