/**
 * GUSS by squares: what a pixel of the large picture needs is found out for each square of 8 x 8 pixels of the small one, and the
 * large picture is drawn square by square, each kind by a shader that does that and no more.
 *
 * On a UHD 630 the pass over the whole picture was bound mostly by sums: seven hundred instructions a pixel, sixteen pixels at a time in
 * two beats each, on 24 units at 1.1 GHz, are 5.6 ms of 1.7 million pixels, and 5.9 to 7.0 were measured.
 * Branches in one shader help little: the card works on sixteen pixels together, and where a square of twelve pixels that is drawn
 * lies beside one that is not, more than half of those sixteens touch both and run both ways. Squares drawn by themselves are packed
 * into sixteens of their own kind.
 *
 * (Methods: tiles sorted by what they need and drawn by a shader for each kind: R. El Garawany, "Deferred Lighting in Uncharted
 * 4", SIGGRAPH 2016; the lists written and drawn by the card itself: indirect draws, as AMD's FidelityFX denoisers sort their tiles.)
 *
 * On a face a depth is straight across the screen: a square's four corners say where every pixel of it is and was, the card's own
 * interpolation does the rest, and the large picture's depth comes out of the rasterizer. Where it is bumpy (window sills, cobbles)
 * each pixel asks its own depth. Only where one thing shows beside another all is asked. What moves by itself is found by the pixels it
 * shows in: the sample's alpha says that it may (`moved`).
 *
 * Bound to no engine, like guss.ts.
 */
import { GUN_DEPTH, GUSS_NUMBERS, LOOSE, SQUARE, UNIFORMS, f, gussWgsl, type GussOptions } from './guss.js';
import { NET_WGSL } from './gussNet.js';
import { Rests } from './gussRests.js';

/** The kinds, in the order their squares lie in the list. */
export const TILES = ['face', 'bumpy', 'edge', 'on', 'onBumpy', 'onEdge', 'sky', 'gun', 'rest'] as const;
export type TileKind = (typeof TILES)[number];

/** Numbers of a square in the list: which it is, what lies round it, the depth at its corners (left and right above, then below). */
const WORDS = 6;

/**
 * What is written down of every square for the next frame's choice, each thing in a layer of its own (`stirred`). The first is the sorting's
 * (`sort`). The other two are marks, 1 where it is so: something moved by itself there; some of it is too young to go on from. The pixels that
 * find it so set them, many of them in one pass and in no order: so all that write one place write the same, and whoever comes last changes
 * nothing. (As two bits of one number the later word wiped out the earlier: three squares in ten with a mover in them
 * forgot it.)
 */
export const STIRRED = { tells: 0, moved: 1, young: 2 } as const;

/** Darker than about this a red's or a blue's share of the green says nothing. */
const DARK = 0.02;

/** Kinds that ask what was learned: those drawn in this frame. */
const LEARNS = (kind: TileKind, o: GussOptions): boolean => o.learned && (kind === 'face' || kind === 'bumpy' || kind === 'edge');

/** Kinds whose pixels ask for their own depth: of this frame, or as it was laid aside where nothing was drawn. */
const ASKS: Partial<Record<TileKind, 'depth' | 'laid'>> = { bumpy: 'depth', edge: 'depth', onBumpy: 'laid', onEdge: 'laid' };
/** Kinds in which something may show that moves by itself. */
const MOVES = (kind: TileKind): boolean => kind === 'face' || kind === 'bumpy' || kind === 'edge';

/** What every one of them reads (the same places as guss.ts has them), and how a square is laid on the large picture. */
const HEAD = (kind: TileKind, o: GussOptions): string => /* wgsl */ `${UNIFORMS}@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var color: texture_2d<f32>;
${ASKS[kind] === 'depth' ? '@group(0) @binding(2) var depth: texture_depth_2d;\n' : ASKS[kind] ? '@group(0) @binding(8) var laid: texture_2d<f32>;\n' : ''}${MOVES(kind) ? '@group(0) @binding(3) var mv: texture_2d<f32>;\n@group(0) @binding(11) var stirred: texture_storage_2d_array<r32uint, write>;\n' : ''}@group(0) @binding(4) var past: texture_2d<f32>;
@group(0) @binding(5) var known: texture_2d<u32>;
@group(0) @binding(6) var nearest: sampler;
@group(0) @binding(7) var linear: sampler;
@group(0) @binding(10) var<storage, read> tiles: array<u32>;
${corners()}${LEARNS(kind, o) ? NET_WGSL : ''}
struct V {
  @builtin(position) at: vec4f,
  /** Where it lies in the small picture (px of that, less how far aside this frame's samples fell). */
  @location(5) px: vec2f,
  /** What the noise goes by there: straight across the picture, so the corners' own. */
  @location(8) grain: f32,
  /** The first and the last of the samples' corners there are to ask round. */
  @location(6) @interpolate(flat) rim: vec4f,
${ASKS[kind] ? `  /** Where it was but for its depth's part (guss.ts). */
  @location(0) was: vec3f,
` : `  /** Where it was (0 to 1). */
  @location(0) uv: vec2f,
  /** One over how far off it is, and was; and how far off it is (all but straight across a square: RUNS_OFF). */
  @location(1) near: vec3f,
`}  /** The middle of the first sample there is to ask for the square's pixels, and all but the end of the last. */
  @location(2) @interpolate(flat) room: vec4f,
  /** How far it moves (px a frame, squared); 1 in a still picture, 0 in one that moves; the most the history counts; by how much less for its haste. */
  @location(3) @interpolate(flat) pace: vec4f,
${LEARNS(kind, o) && kind !== 'edge' ? `  /** What was learned goes by how fast the picture moves, too: the cells' part of that, on a face, and the answer's (gussNet.ts). */
  @location(4) @interpolate(flat) lean: vec4f,
  @location(9) @interpolate(flat) says: vec4f,
` : ''}${MOVES(kind) ? '  /** Which square it is. */\n  @location(7) @interpolate(flat) square: u32,\n' : ''}}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> V {
  let t = (${TILES.indexOf(kind)}u * u32(u.squares) + k) * ${WORDS}u;
  let square = vec2u(tiles[t] & 0xffffu, tiles[t] >> 16u);
  let c = vec2u(i & 1u, i >> 1u);
  let e = sides(square, tiles[t + 1u]);
  let p = select(e.xy, e.zw, c == vec2u(1u));
  let z = bitcast<f32>(tiles[t + 2u + c.x + 2u * c.y]);
  var o: V;
  o.at = vec4f(p.x * u.texel.x * 2.0 - 1.0, 1.0 - p.y * u.texel.y * 2.0, z, 1.0);
${ASKS[kind] ? '  o.was = u.last * vec4f(o.at.xy, 0.0, 1.0);' : `  let was = u.last * vec4f(o.at.xy, z, 1.0);
  o.uv = was.xy / was.z;
  let over = z * u.over.x + u.over.y;
  o.near = vec3f(over, over / was.z, 1.0 / over);`}
  let own = vec2f(square * ${SQUARE}u);
  let beside = (vec4u(tiles[t + 1u]) >> vec4u(0u, 1u, 2u, 3u)) & vec4u(1u);
  o.rim = vec4f(max(own - vec2f(beside.xy), vec2f(0.0)) + 1.0, min(own + ${f(SQUARE - 1)} + vec2f(beside.zw), u.small - 1.0));
  o.room = o.rim + vec4f(-0.5, -0.5, 0.4999, 0.4999);
  o.px = p * u.step - u.jitter;
  o.grain = dot(o.px, u.grain) + u.strew;
  // (What hardly changes over a square is worked out once, for its middle.)
  let m = (e.xy + e.zw) * 0.5;
  let mz = 0.25 * (bitcast<f32>(tiles[t + 2u]) + bitcast<f32>(tiles[t + 3u]) + bitcast<f32>(tiles[t + 4u]) + bitcast<f32>(tiles[t + 5u]));
  let mw = u.last * vec4f(m.x * u.texel.x * 2.0 - 1.0, 1.0 - m.y * u.texel.y * 2.0, mz, 1.0);
  let gone = (mw.xy / mw.z - m * u.texel) * u.size;
  let went = dot(gone, gone);
  let calm = exp2(-went * ${f(GUSS_NUMBERS.settles * Math.LOG2E)});
  o.pace = vec4f(went, calm, mix(u.cap, ${f(GUSS_NUMBERS.still)} * u.share, calm), 1.0 - ${f(GUSS_NUMBERS.haste)} * went / (went + ${f(GUSS_NUMBERS.hasteAt)}));
${LEARNS(kind, o) && kind !== 'edge' ? '  let pace = paceOf(went);\n  o.lean = leanOf(pace);\n  o.says = saysOf(pace);\n' : ''}${MOVES(kind) ? '  o.square = tiles[t];\n' : ''}  return o;
}

fn least(v: vec4f) -> f32 { return min(min(v.x, v.y), min(v.z, v.w)); }
fn most(v: vec4f) -> f32 { return max(max(v.x, v.y), max(v.z, v.w)); }
fn told(uv: vec2f) -> vec3f { return textureSampleLevel(past, linear, uv, 0.0).rgb; }
// The same, and how many frames in a row (thirds) what lies there has gone without being drawn.
var<private> rested = 0.0;
fn kept(uv: vec2f) -> vec3f {
  let t = textureSampleLevel(past, linear, uv, 0.0);
  rested = t.a;
  return t.rgb;
}
// (Half a step at most to either side, another pattern every frame: 10 bits hold more over the frames.)
fn strewn(grain: f32) -> f32 {
  return fract(52.9829189 * fract(grain)) * ${(1 / 1023).toFixed(9)} - ${(0.5 / 1023).toFixed(9)};
}
${MOVES(kind) ? `// Says of its square what the next frame's choice is to know (\`STIRRED\`).
fn mark(v: V, what: u32) { textureStore(stirred, vec2u(v.square & 0xffffu, v.square >> 16u), what, vec4u(1u, 0u, 0u, 0u)); }
// Where what shows here stood a frame ago if it may move by itself (the small picture's alpha says so) and did: written where it shows, in the
// picture of the motions. The square is marked for the next frame's choice. (Found out here, where few pixels ask: to look all of the small
// picture or of the motions over for it beforehand cost a UHD 630 half a millisecond.)
fn moved(v: V, at: vec2f, here: vec2f) -> vec3f {
  let m = textureLoad(mv, vec2i(at), 0);
  if (m.a <= 0.5 || m.b != u.moves) { return vec3f(0.0); }
  mark(v, ${STIRRED.moved}u);
  mark(v, ${STIRRED.young}u);
  return vec3f(here + vec2f(m.x, -m.y), 1.0);
}
// Along the border of a square that rests no sample of this frame may tell of the nearer of two things: its last ones have rested with it. So
// what stood at this pixel a frame ago is moved on as the view moves it: if it still covers the pixel, how far off that is (else 0), and its
// colour. (Without this the farther thing's colour stood there for a frame, spots of four pixels by five along the edges of walls.)
fn stays(v: V, far: f32) -> vec4f {
  let rests = fract(v.rim * 0.125) > vec4f(0.1);
  let first = v.px < v.rim.xy + 0.5;
  let last = v.px > v.rim.zw - 0.5;
  if (!any(rests & vec4<bool>(first, last))) { return vec4f(0.0); }
  // (Not what moves by itself: that has gone.)
  let bits = textureLoad(known, vec2i(v.at.xy), 0).r;
  let own = unpack2x16float(bits & 0x7ff0u).x;
  if (bits >= 0x8000u || (bits & 15u) == 0u || own <= 0.0 || own > 0.9 * far) { return vec4f(0.0); }
  let was = u.last * vec4f(v.at.xy * u.texel * vec2f(2.0, -2.0) + vec2f(-1.0, 1.0), saturate((1.0 / own - u.over.y) / u.over.x), 1.0);
  let uv = was.xy / was.z;
  if (any(uv != clamp(uv, vec2f(0.0), vec2f(0.99999)))) { return vec4f(0.0); }
  let there = unpack2x16float(textureLoad(known, vec2i(uv * u.size), 0).r & 0x7ff0u).x;
  return select(vec4f(0.0), vec4f(told(uv), own), abs(there / own - 1.0) < ${f(GUSS_NUMBERS.sameWithin)} + ${f(GUSS_NUMBERS.sameNear)} / own);
}
` : ''}// How far off (to 1 %), in the last four bits how many frames.
fn remember(far: f32, frames: f32) -> u32 { return ((pack2x16float(vec2f(far, 0.0)) + 8u) & 0x7ff0u) | u32(clamp(frames, 1.0, 15.0)); }

// The history there, and how much more it is to stand out from what lies round it: guss.ts, \`finer\`. The four outer reads of the cubic
// tell of the green alone; what they add to it or take away goes for red and blue by the share they have of it (brick is as red in its
// light as in its dark). With the middle's red and blue as they were the picture lost a hundredth of its fine contrast.
fn finer(uv: vec2f, went: f32) -> vec4f {
  var own: vec3f;
  var bright: f32;
  var about: f32;
  if (went > 1e-4) {
    let p = uv * u.size;
    let f = fract(p - 0.5);
    let s = ${f(GUSS_NUMBERS.cubicLearned)} * f * (1.0 - f);
    let w = 1.0 + s;
    let c = p - f;
    let lo = c * u.texel - u.texel;
    let hi = c * u.texel + 2.0 * u.texel;
    own = kept(uv);
    let round = vec4f(told(vec2f(uv.x, lo.y)).y, told(vec2f(uv.x, hi.y)).y, told(vec2f(lo.x, uv.y)).y, told(vec2f(hi.x, uv.y)).y);
    // What lies beyond on either side, both weighed so that a slope cancels: the cubic takes a share of it away, and the picture
    // shown stands out from it.
    let beside = mix(round.zx, round.wy, f * ${f(1 / 3)} + ${f(1 / 3)});
    // (One over 1 - x is 1 + x + x x for the hundredth x is.)
    let k = s.x * s.y;
    bright = clamp((w.x * (own.y * w.y - beside.y * s.y) - beside.x * w.y * s.x) * (1.0 + k + k * k), 0.0, 1.0);
    about = bright - 0.5 * (beside.x + beside.y);
  } else {
    let a = textureGather(1, past, nearest, uv + 0.5 * u.texel);
    let b = textureGather(1, past, nearest, uv - 0.5 * u.texel);
    own = kept(uv);
    bright = own.y;
    about = bright - 0.25 * (a.x + a.z + b.x + b.z);
  }
  // (Tint: red and blue less green.)
  let by = 1.0 / (own.y + ${f(DARK)});
  let tint = (own.xz - own.yy) * ((bright + ${f(DARK)}) * by);
  return vec4f(tint.x, bright, tint.y, clamp(u.keen * about * clamp(abs(about) * 50.0 * by - 0.5, 0.0, 1.0), ${f(-GUSS_NUMBERS.keenMost)}, ${f(GUSS_NUMBERS.keenMost)}));
}
struct O {
  @location(0) shown: vec4f,
  @location(1) past: vec4f,
  @location(2) known: u32,
${ASKS[kind] ? '  @builtin(frag_depth) depth: f32,\n' : ''}}
// Where a pixel was, and one over how far off it is and was.
struct W { uv: vec2f, near: vec3f${ASKS[kind] ? ', depth: f32' : ''} }
${ASKS[kind] ? `fn depths(corner: vec2f) -> vec4f { return ${ASKS[kind] === 'depth' ? 'textureGather(depth, nearest, corner * u.perSmall)' : 'textureGather(0, laid, nearest, corner * u.perSmall)'}; }
fn placed(v: V, px: vec2f, corner: vec2f) -> W {
  // (As the four samples round it have it: straight between them. guss.ts, \`face\`.)
  let z = depths(corner);
  let t = saturate(px - corner + 0.5);
  let d = mix(mix(z.w, z.z, t.x), mix(z.x, z.y, t.x), t.y);
  let was = v.was + u.last[2] * d;
  let iw = 1.0 / was.z;
  let over = d * u.over.x + u.over.y;
  // (Not all of an uneven square need have been in the last picture.)
  return W(min(saturate(was.xy * iw), vec2f(0.99999)), vec3f(over, over * iw, 1.0 / over), d);
}` : 'fn placed(v: V, px: vec2f, corner: vec2f) -> W { return W(v.uv, v.near); }'}
`;

/**
 * A square's sides in the large picture (left, top, right, bottom): at every second pixel, so that no four pixels the card shades
 * together belong to two. Between one that was drawn and one that wasn't the border gives way to the first: every pixel a sample of
 * this frame fell nearest to is the drawn one's (or a pixel in sixteen lost its sample and the picture some of its sharpness). Where
 * four meet none of them can leave a hole: for that two would have to be drawn and not drawn at once. But two that were drawn and meet across
 * a corner of one that was not both reach over it, two by two pixels, and the last in the list has those, which is written in no order: the same
 * frame drawn twice comes out different in about a hundred pixels of 1280 x 720. Each is right up to one frame's sample, and against the truth it
 * makes no difference; to draw them in an order cost a UHD 630 0.23 ms, to leave each to the square its sample lies in (`discard`) 0.85.
 */
const corners = (): string => /* wgsl */ `// \`how\`: which of the four beside it were drawn (bits 0 to 3), which are the other sort (4 to 7), whether it wasn't drawn itself
// (8).
fn sides(square: vec2u, how: u32) -> vec4f {
  let other = vec4f((vec4u(how) >> vec4u(4u, 5u, 6u, 7u)) & vec4u(1u)) * select(0.4999, -0.4999, (how & 256u) != 0u);
  let first = vec2f(square) * ${f(SQUARE)};
  // (Over two of the large picture's pixels: \`step\` is \`small\` over \`size\`. Direct3D keeps a quotient a quotient, which costs this card eight sums.)
  let at = 2.0 * floor((vec4f(first, first + ${f(SQUARE)}) + u.jitter.xyxy) * (0.5 * u.size.xyxy * u.perSmall.xyxy) + 0.5 + vec4f(-other.xy, other.zw));
  return select(select(at, vec4f(0.0), vec4<bool>(square == vec2u(0u), vec2<bool>(false))), u.size.xyxy, vec4<bool>(vec2<bool>(false), first + ${f(SQUARE)} >= u.small));
}`;

/** Where a drawn pixel was and what stood there, where no two things show side by side. */
const ALONE = (o: GussOptions): string => /* wgsl */ `  let w = placed(v, px, corner);
  var uv = w.uv;
  var strides = false;
  var went = v.pace.x;
  var gone = false;
  if (${o.kinds ? 'sample.a > 0.5' : 'u.moves > 0.0'}) {
    let here = v.at.xy * u.texel;
    let to = moved(v, n, here);
    if (to.z > 0.0) {
      let own = (to.xy - uv) * u.size;
      strides = dot(own, own) > ${f(GUSS_NUMBERS.stride)};
      uv = clamp(to.xy, vec2f(0.0), vec2f(0.99999));
      gone = any(uv != to.xy);
      let way = (to.xy - here) * u.size;
      went = dot(way, way);
    }
  }
  let bits = textureLoad(known, vec2i(uv * u.size), 0).r;
  var age = select(f32(bits & 15u), 0.0, gone);
  // How far off what stood there was, as a share of how far off this was.
  // (Less than nought where something moved by itself: the sign of a half is the bit that says so.)
  let stored = unpack2x16float(bits & 0xfff0u).x;
  let far = stored * w.near.y;
  var stood = 3.0;
  var away = w.near.z;
  if (abs(far - 1.0) > ${f(GUSS_NUMBERS.sameWithin)} + ${f(GUSS_NUMBERS.sameNear)} * w.near.x && !strides) {
    // Another thing than is here. Can the view's own movement have brought this out? If not, a wire or a slat that the frame's samples fell beside.
    let slip = (u.eye.xy - uv * u.size * u.eye.z) * (1.0 / max(stored, 0.05) - w.near.y);
    if (age > 1.5 && stored > 0.0 && dot(slip, slip) < ${f(GUSS_NUMBERS.slip)}) {
      stood = 1.0;
      if (far < 1.0) {
        away *= far;
        stood = 0.0;
      }
    } else {
      age = 0.0;
    }
  }
`;

/** The same where they do: the nearer of what shows here takes the history along, and what moves by itself says where it was. */
const BESIDE = (o: GussOptions): string => /* wgsl */ `  let z = depths(corner);
  let z2 = depths(across);
  let front = min(least(z), least(z2));
  let behind = max(most(z), most(z2));
  let over = vec2f(front, behind) * u.over.x + u.over.y;
  let edge = over.x > over.y * ${f(GUSS_NUMBERS.apart)};
  // On a face the depth right at the pixel, beside an edge the nearer thing's. (The large picture's: the nearest sample's there.)
  let t = saturate(px - corner + 0.5);
  let which = n - corner + 1.0;
  let row = select(z.wz, z.xy, which.y > 0.5);
  let face = mix(mix(z.w, z.z, t.x), mix(z.x, z.y, t.x), t.y);
  let depth = select(face, select(row.x, row.y, which.x > 0.5), edge);
  let was = v.was + u.last[2] * select(face, front, edge);
  let iw = 1.0 / was.z;
  let here = v.at.xy * u.texel;
  var uv = was.xy * iw;
  var strides = false;
  if (front < 1.0 && (edge || ${o.kinds ? 'sample.a > 0.5' : 'u.moves > 0.0'})) {
    // The nearest sample of all is of something that may move by itself?
    let other = front != least(z);
    let q = select(z, z2, other);
    let at = select(corner, across, other) - select(vec2f(0.0), vec2f(1.0), vec2<bool>(front == q.w || front == q.x, front == q.w || front == q.z));
    if (${o.kinds ? 'textureLoad(color, vec2i(at), 0).a > 0.5' : 'true'}) {
      let to = moved(v, at, here);
      if (to.z > 0.0) {
        let own = (to.xy - uv) * u.size;
        strides = dot(own, own) > ${f(GUSS_NUMBERS.stride)};
        uv = to.xy;
      }
    }
  }
  let gone = (uv - here) * u.size;
  let went = dot(gone, gone);
  let w = W(uv, vec3f(over.x, over.x * iw, 1.0 / over.x), depth);
  var age = 0.0;
  var stood = select(3.0, 2.0, edge);
  var away = w.near.z;
  if (was.z > 0.0 && all(uv == clamp(uv, vec2f(0.0), vec2f(0.99999)))) {
    let bits = textureLoad(known, vec2i(uv * u.size), 0).r;
    age = f32(bits & 15u);
    if (bits >= 0x8000u && !strides) { age = 0.0; }
    let stored = max(unpack2x16float(bits & 0x7ff0u).x, 0.05);
    // As far off as one of the two things that show here would have been?
    let far = stored * iw;
    let share = abs(over * far - 1.0);
${o.kinds ? `    // (Grass, which moves and tells nobody how: guss.ts.)
    if (${LOOSE('sample.a')}) { age = min(age, max(${f(GUSS_NUMBERS.sways)} * w.near.z, 1.0)); }
` : ''}    if (!strides && min(share.x, share.y) >= ${f(GUSS_NUMBERS.sameWithin)} + ${f(GUSS_NUMBERS.sameNear)} * over.x) {
      let slip = (u.eye.xy - uv * u.size * u.eye.z) * (1.0 / far - over.x) * iw;
      if (age > 1.5 && dot(slip, slip) < ${f(GUSS_NUMBERS.slip)}) {
        stood = 1.0;
        if (far * over.x < 1.0) {
          away = far;
          stood = 0.0;
        }
      } else {
        age = 0.0;
      }
    }
  }
`;

/**
 * A face, drawn in this frame: guss.ts's sums where nothing moves by itself and no two things show side by side.
 *
 * (What it holds while the history is read decides how many pixels the card works on together: a Gen9 has 128 registers a thread, and at
 * sixteen pixels a number takes two of them. So as little as can be is worked out before those reads and used after them. \`stood\`: 3 a
 * face, 2 an edge, 1 something else that the samples fell beside, 0 something nearer than what shows. Mesa's compiler for
 * the same chip says how many are held.)
 */
const face = (kind: TileKind, o: GussOptions): string => /* wgsl */ `
@fragment fn fs(v: V) -> O {
  var o: O;
  let px = v.px;
  let strew = strewn(v.grain);
  // The sample nearest to the pixel (of those that were drawn), and the cross of samples round it.
  let within = clamp(px, v.room.xy, v.room.zw);
  let n = floor(within);
  let off = px - n;
  let sample = textureLoad(color, vec2i(n), 0);
  var own = sample.rgb;
  let corner = floor(within + 0.5);
  let ga = textureGather(1, color, nearest, corner * u.perSmall);
  // (What lies between the samples right here: worked out now, for the four of them would be in the way as long as the history is read.)
  let to = px - corner + 0.5;
  let amid = mix(mix(ga.w, ga.z, to.x), mix(ga.x, ga.y, to.x), to.y);
  let across = clamp(2.0 * n + 1.0 - corner, v.rim.xy, v.rim.zw);
  let gb = textureGather(1, color, nearest, across * u.perSmall);
  // Its nearest sample was not drawn (a pixel at the border): none of this frame's say anything of it, it goes on with its history.
  // (Nearer than that: the sample is its own, but nothing may be mixed from between it and one that wasn't drawn.)
  let aside = abs(px - within);
  let out = max(aside.x, aside.y);
  let beyond = out > 0.5;
  let lo = select(min(least(ga), least(gb)), 0.0, beyond);
  let hi = select(max(most(ga), most(gb)), 1.0, beyond);
${kind === 'edge' ? BESIDE(o) : ALONE(o)}  // Come out from behind something: nothing of the history is of this.
  if (age <= 0.0) {
    own = textureSampleLevel(color, linear, within * u.perSmall, 0.0).rgb;
    let still = stays(v, away);
    if (still.w > 0.0) {
      own = still.rgb;
      away = still.w;
    }
  }
  var c = own;
  var relief = 0.0;
  let rich = hi - lo > ${f(GUSS_NUMBERS.busy)} * hi;
  if (age > 0.0) {
    var h: vec4f;
    if (rich) { h = finer(uv, went); } else { let there = kept(uv); h = vec4f(there.x - there.y, there.y, there.z - there.y, 0.0); }
${kind === 'edge' ? `    let calm = select(exp2(-went * ${f(GUSS_NUMBERS.settles * Math.LOG2E)}), 0.0, edge);
    let cap = mix(u.cap, ${f(GUSS_NUMBERS.still)} * u.share, calm);
    let slow = ${f(1 - GUSS_NUMBERS.haste)} + ${f(GUSS_NUMBERS.haste * GUSS_NUMBERS.hasteAt)} * (1.0 / (went + ${f(GUSS_NUMBERS.hasteAt)}));
` : `    // (The whole square's, but where something moves by itself.)
    var calm = v.pace.y;
    var cap = v.pace.z;
    var slow = v.pace.w;
    if (went != v.pace.x) {
      calm = exp2(-went * ${f(GUSS_NUMBERS.settles * Math.LOG2E)});
      cap = mix(u.cap, ${f(GUSS_NUMBERS.still)} * u.share, calm);
      slow = ${f(1 - GUSS_NUMBERS.haste)} + ${f(GUSS_NUMBERS.haste * GUSS_NUMBERS.hasteAt)} * (1.0 / (went + ${f(GUSS_NUMBERS.hasteAt)}));
    }
`}    let g1 = clamp(h.y, lo, hi);
    let gap = abs(h.y - g1);
    var trust = 0.0;
    let bright = 1.0 / (hi + 0.01);
    if (gap > ${f(GUSS_NUMBERS.off)} * hi) {
      let by = gap * bright;
      if (strides) {
        // (Its own light changes from step to step.)
        age *= 1.0 - ${f(GUSS_NUMBERS.forget)} * min(${f(1 / GUSS_NUMBERS.forgetAt)} * by, 1.0);
      } else {
      if (stood > 2.0) { age = min(age, 15.0 - 14.0 * saturate((by - ${f(GUSS_NUMBERS.light)}) * ${f(1 / (GUSS_NUMBERS.lightAll - GUSS_NUMBERS.light))})); }
      trust = ${f(GUSS_NUMBERS.trust)} - by * ${f(GUSS_NUMBERS.trust / GUSS_NUMBERS.trustWithin)} + ${f(GUSS_NUMBERS.calmTrust)} * calm;
      }
    }
    var held = min(select(age, ${f(GUSS_NUMBERS.still)}, age > 14.5) * u.share, cap) * slow;
    let inside = saturate(u.reach.x - abs(off - 0.5) * u.reach.y);
    let young = saturate(1.0 - age * ${f(1 / GUSS_NUMBERS.grown)});
    var say = select(mix(inside.x * inside.y, 0.5, young), 0.0, beyond);
    var between = young;
${o.learned ? `    if (rich && calm < 0.99 && !strides && !beyond) {
      let aside = off - 0.5;
      var near = saturate(1.0 - vec2f(abs(h.y - own.y), gap) * bright);
      near *= near;
      near *= near;
${kind === 'edge' ? `      let pace = paceOf(went);
      let missed = vec4f(f32(stood < 2.0));
      let split = vec4f(f32(stood == 2.0));
      let lean = fma(missed, u.net[12], fma(split, u.net[14], leanOf(pace)));
      let says = fma(missed, u.net[13], fma(split, u.net[15], saysOf(pace)));
` : `      let missed = vec4f(f32(stood < 2.0));
      let lean = fma(missed, u.net[12], v.lean);
      let says = fma(missed, u.net[13], v.says);
`}      let more = learned(vec4f((hi - lo) * bright, near, dot(aside, aside)), lean, says) * (1.0 - calm);
      say = max(say + more.x, 0.0) + 1e-6;
      trust += more.y;
      held *= exp2(more.z);
      between = clamp(between + more.w, 0.0, 1.0);
    }
` : ''}${o.skip && o.counts !== false ? `    // A sample counts for as many frames as its square went without, or what moves comes late and soft.
    say *= fma(3.0 * rested, 1.0 - calm, 1.0);
` : ''}    relief = h.w * (1.0 - young);
    var g2 = mix(g1, h.y, saturate(trust));
    let tint = own.xz - own.yy;
    let wide = (hi - lo) * ${f(GUSS_NUMBERS.tintWide)} + ${f(GUSS_NUMBERS.tint)};
    var ht = h.xz;
${GUSS_NUMBERS.back > 0 ? `    if (rich && age > 3.5 && !strides && !beyond) {
      // The sample didn't fall on the pixel but beside it: what the history has there is held against it (guss.ts, \`back\`).
      let amends = clamp((h.y - told(uv + (0.5 - off) * u.perSmall).y) * ${f(GUSS_NUMBERS.back)}, lo - hi, hi - lo) * say * (1.0 / (max(held, 0.1) * (h.y + ${f(DARK)})));
      g2 += amends * (h.y + ${f(DARK)});
      ht += ht * amends;
    }
` : ''}    // The mean of the two by what each counts, as the sample and so much of the way from it to the history. (A quotient costs this card
    // as much as eight sums, three of them, one a colour, a thirtieth of all a pixel does.)
    let counts = held * (1.0 / (say + held));
    let way = clamp(ht - tint, vec2f(-wide), vec2f(wide));
    let rise = g2 - own.y;
    // (As bright as it is between the samples, its tint the nearest one's.)
    c += (amid - own.y) * select(between * (1.0 - counts), 0.0, out > 0.0);
    c += vec3f(way.x + rise, rise, way.y + rise) * counts;
    if (!beyond) { age += select(1.0, ${f(1 - (o.learned ? GUSS_NUMBERS.missLearned : GUSS_NUMBERS.miss))}, stood < 1.0); }
  }
  o.known = remember(away, age) | select(0u, 0x8000u, strides);
  // Too young to go on from: its square is not to rest in the next frame. (Asked of one place of a square, its age missed the strip a
  // soldier had just left, and his trail grew by a seventh.)
  if (age < ${f(GUSS_NUMBERS.trusted)} && (!beyond || age <= 0.0)) { mark(v, ${STIRRED.young}u); }
  o.shown = vec4f(c + relief, 1.0);
  o.past = vec4f(c + strew, 0.0);${ASKS[kind] ? '\n  o.depth = w.depth;' : ''}
  return o;
}`;

/** Something else stood there: begun anew as soon as the square is drawn; but not where a wire was that the samples keep falling beside.
 * (Nor does it forget a frame of it: no sample of this one fell there to miss it. With three rests of four in a still picture it forgot
 * faster than it learned, and the bars of a window came apart into dashes; `holds` false: as it was.) */
const LOST = (near: string, stored: string, far: string, o: GussOptions): string => `    let slip = (u.eye.xy - uv * u.size * u.eye.z) * (1.0 / max(${stored}, 0.05) - ${near}.y);
    if (age > 1.5 && ${stored} > 0.0 && dot(slip, slip) < ${f(GUSS_NUMBERS.slip)}) {
      if (${far} < 1.0) {
        away *= ${far};
${o.holds === false ? '        age -= 1.0;\n' : ''}      }
    } else {
      age = 1.0;
    }
`;

/** A face that goes without being drawn this frame: the history as it lies there, in the last two bits of it how many frames in a row that makes. */
const on = (kind: TileKind, o: GussOptions): string => /* wgsl */ `
@fragment fn fs(v: V) -> O {
  var o: O;
${ASKS[kind] ? `  let px = v.px;
  let w = placed(v, px, clamp(floor(px + 0.5), v.rim.xy, v.rim.zw));` : '  let w = placed(v, vec2f(0.0), vec2f(0.0));'}
  let uv = w.uv;
  let there = vec2i(uv * u.size);
  let bits = textureLoad(known, there, 0).r;
  let h = finer(uv, v.pace.x);
  let c = vec3f(h.x + h.y, h.y, h.z + h.y);
  let stored = unpack2x16float(bits & 0xfff0u).x;
  let far = stored * w.near.y;
  var age = f32(bits & 15u);
  var away = w.near.z;
  if (abs(far - 1.0) > ${f(GUSS_NUMBERS.sameWithin)} + ${f(GUSS_NUMBERS.sameNear)} * w.near.x) {
${LOST('w.near', 'stored', 'far', o)}  }
  o.known = remember(away, age);
  o.shown = vec4f(c + h.w, 1.0);
  o.past = vec4f(c + strewn(v.grain), rested + ${f(1 / 3)});${ASKS[kind] ? '\n  o.depth = w.depth;' : ''}
  return o;
}`;

/** The same where one thing shows beside another. */
const onEdge = (o: GussOptions): string => /* wgsl */ `
@fragment fn fs(v: V) -> O {
  var o: O;
  let px = v.px;
  let within = clamp(px, v.room.xy, v.room.zw);
  let n = floor(within);
  let corner = floor(within + 0.5);
  let z = depths(corner);
  let z2 = depths(clamp(2.0 * n + 1.0 - corner, v.rim.xy, v.rim.zw));
  let front = min(least(z), least(z2));
  let over = vec2f(front, max(most(z), most(z2))) * u.over.x + u.over.y;
  let edge = over.x > over.y * ${f(GUSS_NUMBERS.apart)};
  let t = saturate(px - corner + 0.5);
  let which = n - corner + 1.0;
  let row = select(z.wz, z.xy, which.y > 0.5);
  let face = mix(mix(z.w, z.z, t.x), mix(z.x, z.y, t.x), t.y);
  o.depth = select(face, select(row.x, row.y, which.x > 0.5), edge);
  let was = v.was + u.last[2] * select(face, front, edge);
  let iw = 1.0 / was.z;
  let uv = min(saturate(was.xy * iw), vec2f(0.99999));
  let gone = uv * u.size - v.at.xy;
  let there = vec2i(uv * u.size);
  let bits = textureLoad(known, there, 0).r;
  let h = finer(uv, dot(gone, gone));
  let c = vec3f(h.x + h.y, h.y, h.z + h.y);
  let stored = unpack2x16float(bits & 0xfff0u).x;
  let near = vec3f(over.x, over.x * iw, 1.0 / over.x);
  let share = abs(over * stored * iw - 1.0);
  var age = f32(bits & 15u);
  var away = near.z;
  if (min(share.x, share.y) > ${f(GUSS_NUMBERS.sameWithin)} + ${f(GUSS_NUMBERS.sameNear)} * over.x) {
${LOST('near', 'stored', '(stored * near.y)', o)}  }
  o.known = remember(away, age);
  o.shown = vec4f(c + h.w, 1.0);
  o.past = vec4f(c + strewn(v.grain), rested + ${f(1 / 3)});
  return o;
}`;

/** Sky: as it lies between the frame's samples, nothing in it is finer than they are. But a pole that all of them fell beside stands there still. */
const sky = (): string => /* wgsl */ `
@fragment fn fs(v: V) -> O {
  var o: O;
  let uv = v.uv;
  let bits = textureLoad(known, vec2i(uv * u.size), 0).r;
  let stored = unpack2x16float(bits & 0x7ff0u).x;
  let slip = (u.eye.xy - uv * u.size * u.eye.z) * (1.0 / max(stored, 0.05) - v.near.y);
  var c: vec3f;
  if (stored * v.near.y < 0.9 && (bits & 15u) > 1u && bits < 0x8000u && dot(slip, slip) < ${f(GUSS_NUMBERS.slip)}) {
    c = told(uv);
    o.known = remember(stored * v.near.y * v.near.z, f32(bits & 15u) - 1.0);
  } else {
    c = textureSampleLevel(color, linear, clamp(v.px, v.room.xy, v.room.zw) * u.perSmall, 0.0).rgb;
    o.known = remember(v.near.z, 1.0);
  }
  o.shown = vec4f(c, 1.0);
  o.past = vec4f(c + strewn(v.grain), 0.0);
  return o;
}`;

/** All of it before the gun: what lay there goes on with the view, as far off as it was, and shows again when the gun is gone. */
const gun = (): string => /* wgsl */ `
struct G {
  @location(0) shown: vec4f,
  @location(1) past: vec4f,
  @location(2) known: u32,
  @builtin(frag_depth) depth: f32,
}
fn depthAt(far: f32) -> f32 { return clamp((1.0 / far - u.over.y) / u.over.x, 0.0, 1.0); }
@fragment fn fs(v: V) -> G {
  var o: G;
  let clip = vec4f(v.at.x * u.texel.x * 2.0 - 1.0, 1.0 - v.at.y * u.texel.y * 2.0, 0.0, 1.0);
  let still = u.last * clip;
  let far = unpack2x16float(textureLoad(known, vec2i(v.at.xy), 0).r & 0x7ff0u).x;
  var was = still + u.last[2] * depthAt(max(far, 0.05));
  let there = textureLoad(known, vec2i(clamp(was.xy * (1.0 / was.z), vec2f(0.0), vec2f(0.99999)) * u.size), 0).r;
  let z = depthAt(max(unpack2x16float(there & 0x7ff0u).x, 0.05));
  was = still + u.last[2] * z;
  let c = told(was.xy * (1.0 / was.z));
  o.shown = vec4f(c, 1.0);
  o.past = vec4f(c, 0.0);
  o.known = there & 0x7fffu;
  o.depth = z;
  return o;
}`;

/** Everything else: guss.ts's own shader, whose picture is laid out square by square. */
const rest = (o: GussOptions): string => gussWgsl(o).replace('@vertex fn vs(@builtin(vertex_index) i: u32) -> V {', /* wgsl */ `@group(0) @binding(10) var<storage, read> tiles: array<u32>;
${corners()}
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> V {
  let t = (${TILES.indexOf('rest')}u * u32(u.squares) + k) * ${WORDS}u;
  let s = sides(vec2u(tiles[t] & 0xffffu, tiles[t] >> 16u), tiles[t + 1u]);
  let e = select(s.xy, s.zw, vec2u(i & 1u, i >> 1u) == vec2u(1u)) * u.texel;`).replace('let p = vec2f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0);', 'let p = vec2f(e.x * 2.0 - 1.0, 1.0 - e.y * 2.0);');

export function tileWgsl(kind: TileKind, o: GussOptions): string {
  if (kind === 'rest') return rest(o);
  return HEAD(kind, o) + { face: () => face(kind, o), bumpy: () => face(kind, o), edge: () => face(kind, o), on: () => on(kind, o), onBumpy: () => on(kind, o), onEdge: () => onEdge(o), sky, gun }[kind]();
}

/**
 * Which kind each square is. One thread does all of one, and none waits for another: with memory shared by sixteen of them (to have sixteen
 * squares of plain sky drawn as one, which earned nothing) it took a UHD 630 0.83 ms for 0.52. Its own samples and those beside them it may
 * ask, by fours, a row of five fours at a time: do they lie on a plane, does one thing show beside another, does the gun stand before some
 * of them?
 *
 * What it costs a card that shares the processor's memory is what it walks over of it, not its sums (UHD 630: with the sums
 * left out it took as long): one picture of depths, once.
 */
export const sortWgsl = (kinds = true, thin = true): string => /* wgsl */ `
${UNIFORMS}
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var mv: texture_2d<f32>;
@group(0) @binding(2) var depth: texture_depth_2d;
@group(0) @binding(3) var laid: texture_2d<f32>;
@group(0) @binding(4) var nearest: sampler;
@group(0) @binding(5) var<storage, read_write> args: array<atomic<u32>>;
@group(0) @binding(6) var<storage, read_write> tiles: array<u32>;
@group(0) @binding(7) var stirred: texture_storage_2d_array<r32uint, write>;
@group(0) @binding(8) var chosen: texture_2d<u32>;
@group(0) @binding(9) var color: texture_2d<f32>;
${corners()}
fn least(v: vec4f) -> f32 { return min(min(v.x, v.y), min(v.z, v.w)); }
fn most(v: vec4f) -> f32 { return max(max(v.x, v.y), max(v.z, v.w)); }
/** Whether what shows at a pixel of the large picture, so deep, was in the last one. */
fn lay(at: vec2f, z: f32) -> bool {
  let was = u.last * vec4f(at.x * u.texel.x * 2.0 - 1.0, 1.0 - at.y * u.texel.y * 2.0, z, 1.0);
  return was.z > 0.0 && all(was.xy >= vec2f(0.0)) && all(was.xy < vec2f(was.z));
}

struct Found { kind: u32, how: u32, level: vec4f, tells: u32, moved: u32 }
@compute @workgroup_size(4, 4) fn sort(@builtin(global_invocation_id) id: vec3u) {
  if (any(id.xy >= vec2u(ceil(u.small * ${f(1 / SQUARE)})))) { return; }
  let a = find(id.xy);
  // (The marks begin anew: the pixels set them after this.)
  textureStore(stirred, id.xy, ${STIRRED.tells}u, vec4u(a.tells, 0u, 0u, 0u));
  textureStore(stirred, id.xy, ${STIRRED.moved}u, vec4u(a.moved, 0u, 0u, 0u));
  textureStore(stirred, id.xy, ${STIRRED.young}u, vec4u(0u));
  let t = (a.kind * u32(u.squares) + atomicAdd(&args[a.kind * 4u + 1u], 1u)) * ${WORDS}u;
  tiles[t] = id.x | (id.y << 16u);
  tiles[t + 1u] = a.how;
  tiles[t + 2u] = bitcast<u32>(a.level.x);
  tiles[t + 3u] = bitcast<u32>(a.level.y);
  tiles[t + 4u] = bitcast<u32>(a.level.z);
  tiles[t + 5u] = bitcast<u32>(a.level.w);
}

fn find(square: vec2u) -> Found {
  let o = vec2f(square * ${SQUARE}u);
  let ps = u.perSmall;
  // Which go without, of it and the eight round it (as the choice has written it down: the gun may stand before the mark in the
  // depth, and two that knew different things of each other would leave a hole between them).
  let middle = (vec2f(square) + 0.5) / vec2f(textureDimensions(chosen));
  let by = 0.5 / vec2f(textureDimensions(chosen));
  let ca = textureGather(0, chosen, nearest, middle - by);
  let cb = textureGather(0, chosen, nearest, middle + by);
  let ne = textureGather(0, chosen, nearest, middle + vec2f(by.x, -by.y)).z;
  let sw = textureGather(0, chosen, nearest, middle + vec2f(-by.x, by.y)).x;
  let left = ca.y != 0u;
  // Left, above, right, below.
  var drawn = vec4u(ca.x, ca.z, cb.z, cb.x) == vec4u(0u);
  let how = dot(vec4u(drawn == vec4<bool>(left)), vec4u(16u, 32u, 64u, 128u)) | select(0u, 256u, left);
  // One across a corner that wasn't drawn is not to be asked: neither are those above and below then. And one that was not drawn itself
  // asks none beside it.
  if ((ca.w | ne) != 0u) { drawn.y = false; }
  if ((cb.y | sw) != 0u) { drawn.w = false; }
  if (left) { drawn = vec4<bool>(false); }
  // So what counts is its own samples and one more to every side whose square may be asked; to the others the outer fours are moved in
  // by one, over its own. All of them are of one picture then: the world's depth, or what was laid aside.
  let first = o + 1.0 - vec2f(drawn.xy);
  let last = o + ${f(SQUARE - 1)} + vec2f(drawn.zw);
  // How far off it is at four places inside it: that makes a plane.
  let in0 = (o + 1.0) * ps;
  let in1 = (o + ${f(SQUARE - 1)}) * ps;
  var z: vec4f;
  if (left) {
    z = vec4f(${QUARTERS('textureGather(0, laid, nearest, ')});
  } else {
    z = vec4f(${QUARTERS('textureGather(depth, nearest, ')});
  }
  let across = (z.y - z.x) * ${(1 / (SQUARE - 2)).toFixed(9)};
  let down = (z.z - z.x) * ${(1 / (SQUARE - 2)).toFixed(9)};
  let twist = (z.x - z.y - z.z + z.w) * ${(1 / (SQUARE - 2) ** 2).toFixed(9)};
  // (A depth z is 1 / (z over.x + over.y) off, and over.x is less than nought: "farther from the plane than a share s of its
  // distance" is |z - on| + s on > s over.y / -over.x, "nearer by s than the farthest" (1 + s) farthest - nearest > the same.
  // So one number each is kept, the greatest, and nothing is divided.)
  var off = 0.0;
  var beside = 0.0;
  var nearestOf = 1.0;
  var farthestOf = 0.0;
${thin ? `  // How far one of its own four fours in a row stands before what shows to both sides of it, or above and below: a wire, a pole, a bar.
  // (They lie across the fours that are asked for: two pixels of one, two of the next, the lower ones of the last row and the upper of this.)
  var slim = vec4f(-1.0);
  var above = vec4f(1.0);
  var lately = vec4f(1.0);
  var lower = vec4f(1.0);
  var rim = vec2f(1.0);
` : ''}  // (Every row written out: a loop here keeps its guard and its array in Direct3D's hands.)
${[0, 1, 2, 3].map((x) => `  var before${x} = vec2f(1.0, 0.0);`).join('\n')}
${[0, 1, 2, 3, 4].map((y) => `  {
    let row = ${y === 0 ? 'first.y' : y === 4 ? 'last.y' : `o.y + ${f(y * 2)}`};
${FIVE((x) => `    var z${x}: vec4f;`)}
    if (left) {
${FIVE((x) => `      z${x} = textureGather(0, laid, nearest, vec2f(${COLUMN(x)}, row) * ps);`)}
    } else {
${FIVE((x) => `      z${x} = textureGather(depth, nearest, vec2f(${COLUMN(x)}, row) * ps);`)}
    }
    // The plane along the two rows of pixels.
    let py = ${y === 0 || y === 4 ? 'row - o.y - vec2f(0.5, 1.5)' : `vec2f(${f(y * 2 - 0.5)}, ${f(y * 2 - 1.5)})`};
    let from0 = z.x + py * down;
    let slope = across + py * twist;
${FIVE((x) => `    let on${x} = from0.xxyy + slope.xxyy * ${x === 0 || x === 4 ? `(${COLUMN(x)} - o.x - vec4f(1.5, 0.5, 0.5, 1.5))` : `vec4f(${f(x * 2 - 1.5)}, ${f(x * 2 - 0.5)}, ${f(x * 2 - 0.5)}, ${f(x * 2 - 1.5)})`};
    off = max(off, most(abs(z${x} - on${x}) + ${f(FLAT)} * on${x}));
    let e${x} = vec2f(least(z${x}), most(z${x}));`)}
    // Whatever a pixel asks round its nearest sample lies in two fours by two.
${[0, 1, 2, 3].map((x) => `    let p${x} = vec2f(min(e${x}.x, e${x + 1}.x), max(e${x}.y, e${x + 1}.y));
${y > 0 ? `    beside = max(beside, ${f(GUSS_NUMBERS.apart)} * max(p${x}.y, before${x}.y) - min(p${x}.x, before${x}.x));\n` : ''}    before${x} = p${x};`).join('\n')}
${thin ? SLIM(y) : ''}    nearestOf = min(nearestOf, min(min(p0.x, p2.x), p3.x));
    farthestOf = max(farthestOf, max(max(p0.y, p2.y), p3.y));
  }`).join('\n')}
${thin ? `  slim = max(slim, ${f(GUSS_NUMBERS.thin)} * min(above, lower) - lately);
` : ''}  let unit = u.over.y / -u.over.x;
  let plane = off <= ${f(FLAT)} * unit;
  // (A plane that runs far off within a square, a road under the horizon, is one thing all the same. But how far off it is isn't
  // straight across the square then: that is worked out pixel by pixel.)
  let whole = plane || beside <= ${f(GUSS_NUMBERS.apart - 1)} * unit;
  let level = plane && ${f(RUNS_OFF)} * farthestOf - nearestOf <= ${f(RUNS_OFF - 1)} * unit;
  // The depth at its corners in the large picture; does all of it come from inside the last one?
  let e = sides(square, how);
  let begins = (e.xy * u.step - u.jitter) - (o + 1.0);
  let ends = (e.zw * u.step - u.jitter) - (o + 1.0);
  let cx = vec4f(begins.x, ends.x, begins.x, ends.x);
  let cy = vec4f(begins.y, begins.y, ends.y, ends.y);
  let cz = clamp(z.x + cx * across + cy * down + cx * cy * twist, vec4f(0.0), vec4f(1.0));
  let inside = lay(e.xy, cz.x) & lay(e.zy, cz.y) & lay(e.xw, cz.z) & lay(e.zw, cz.w);
  var kind = ${TILES.indexOf('rest')}u;
  if (u.keep > 0.0) {
    // (Squares all of which lie behind the gun were laid aside like the others.)
    if (farthestOf < ${f(GUN_DEPTH)}) { kind = ${TILES.indexOf('gun')}u; }
    else if (nearestOf >= ${f(GUN_DEPTH)}) {
      if (!whole || !inside) { kind = select(${TILES.indexOf('edge')}u, ${TILES.indexOf('onEdge')}u, left); }
      else if (!level) { kind = select(${TILES.indexOf('bumpy')}u, ${TILES.indexOf('onBumpy')}u, left); }
      else { kind = select(select(${TILES.indexOf('face')}u, ${TILES.indexOf('sky')}u, least(z) == 1.0), ${TILES.indexOf('on')}u, left); }
    }
  }
  // What the next frame's choice goes by (\`STIRRED\`), so that it needn't walk over the large pictures for it: bit 0, something thin stands
  // before what is behind it; 8 to 15, by how much what shows lies off one plane at the most, in one over
  // metres, eight steps to a doubling; 16 to 23 and 24 to 31, one over how far off the nearest and the farthest are, sixteen steps to one.
  let uneven = max(off - ${f(FLAT)} * nearestOf, 0.0) * -u.over.x;
  let steps = clamp(vec3f(log2(max(uneven, 1e-6)) * 8.0 + 160.0, log2(max(vec2f(nearestOf, farthestOf) * u.over.x + u.over.y, vec2f(1e-4))) * 16.0 + 176.0), vec3f(0.0), vec3f(255.0));
  let tells = ${thin ? `select(0u, 1u, most(slim) > ${f(GUSS_NUMBERS.thin - 1)} * unit && nearestOf >= ${f(GUN_DEPTH)}) | ` : ''}(u32(steps.x) << 8u) | (u32(steps.y) << 16u) | (u32(steps.z) << 24u);
  // (Where the gun's edge is, guss.ts's own shader draws, which marks nothing: there it is looked for here.)
  var moved = 0u;
  if (kind == ${TILES.indexOf('rest')}u && u.moves > 0.0) {
    var mover = false;
${[0, 1, 2, 3, 4].map((y) => FIVE((x) => `    if (${kinds ? `most(textureGather(3, color, nearest, ${FOUR(x, y)})) > 0.5 && ` : ''}!mover) { mover = any(textureGather(2, mv, nearest, ${FOUR(x, y)}) == vec4f(u.moves)); }`)).join('\n')}
    moved = u32(mover);
  }
  return Found(kind, dot(vec4u(drawn), vec4u(1u, 2u, 4u, 8u)) | how, cz, tells, moved);
}
`;

/** A square's four quarters' middles, asked for four pixels each and averaged. */
const QUARTERS = (ask: string): string => ['in0', 'vec2f(in1.x, in0.y)', 'vec2f(in0.x, in1.y)', 'in1'].map((p) => `dot(${ask}${p}), vec4f(0.25))`).join(', ');
const FIVE = (line: (x: number) => string): string => [0, 1, 2, 3, 4].map(line).join('\n');
/** What a row of the five fours (`z0` to `z4`, bigger is farther) says of thin things. */
const SLIM = (y: number): string => `    let upper = min(vec4f(z0.z, z1.z, z2.z, z3.z), vec4f(z1.w, z2.w, z3.w, z4.w));
${y === 0 ? '    above = upper;\n' : `    let own = min(lower, upper);
    let ends = min(rim, vec2f(z0.w, z4.z));
    slim = max(slim, ${f(GUSS_NUMBERS.thin)} * min(vec4f(ends.x, own.xyz), vec4f(own.yzw, ends.y)) - own);
${y > 1 ? `    slim = max(slim, ${f(GUSS_NUMBERS.thin)} * min(above, own) - lately);
    above = lately;
` : ''}    lately = own;
`}    lower = min(vec4f(z0.y, z1.y, z2.y, z3.y), vec4f(z1.x, z2.x, z3.x, z4.x));
    rim = vec2f(z0.x, z4.y);
`;
/** Where a four of a square is asked for, or one that lies a pixel beside it (0 and 4). */
const FOUR = (x: number, y: number): string => `(o + vec2f(${f(x * 2)}, ${f(y * 2)})) * ps`;
/** Where the five fours of a row are asked for. */
const COLUMN = (x: number): string => (x === 0 ? 'first.x' : x === 4 ? 'last.x' : `o.x + ${f(x * 2)}`);

/** As far off its plane as this share of its distance a sample may be, and its square is still a face. */
const FLAT = 0.006;
/** Its farthest sample at most so many times as far off as its nearest (then a distance between its corners is a hundredth wrong at most). */
const RUNS_OFF = 1.25;

/**
 * GUSS 2's choice of the squares that go without (guss.ts, `chooseWgsl`: whose rules these are), without its waiting: sixteen
 * pixels' worth of card for every square, which shared memory and waited for each other, let few of a UHD 630's threads run (0.8 to
 * 0.96 ms). Here a quarter of a square is felt out by itself and written down in one number; then each square is picked by its four.
 */
export const feelWgsl = (): string => /* wgsl */ `
${UNIFORMS}
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var depth: texture_depth_2d;
@group(0) @binding(2) var known: texture_2d<u32>;
@group(0) @binding(3) var past: texture_2d<f32>;
@group(0) @binding(4) var nearest: sampler;
@group(0) @binding(5) var felt: texture_storage_2d<r32uint, write>;
fn least(v: vec4f) -> f32 { return min(min(v.x, v.y), min(v.z, v.w)); }
fn most(v: vec4f) -> f32 { return max(max(v.x, v.y), max(v.z, v.w)); }
fn z(at: vec2f) -> vec4f { return textureGather(depth, nearest, at * u.perSmall); }

@compute @workgroup_size(4, 4) fn feel(@builtin(global_invocation_id) id: vec3u) {
  let square = id.xy >> vec2u(1u);
  let turn = (((square.x + square.y) & 1u) + 2u * (square.y & 1u) + u32(u.frame)) & 3u;
  if (u.keep == 0.0 || turn == 0u || any(vec2f(square * ${SQUARE}u) >= u.small)) { return; }
  // Its four fours of pixels, and those two pixels to every side.
  let o = vec2f(id.xy * 4u) + 1.0;
  let own = array<vec4f, 4>(z(o), z(o + vec2f(2.0, 0.0)), z(o + vec2f(0.0, 2.0)), z(o + 2.0));
  let l = array<vec4f, 2>(z(o - vec2f(2.0, 0.0)), z(o + vec2f(-2.0, 2.0)));
  let r = array<vec4f, 2>(z(o + vec2f(4.0, 0.0)), z(o + vec2f(4.0, 2.0)));
  let a = array<vec4f, 2>(z(o - vec2f(0.0, 2.0)), z(o + vec2f(2.0, -2.0)));
  let b = array<vec4f, 2>(z(o + vec2f(0.0, 4.0)), z(o + vec2f(2.0, 4.0)));
  var out = 0u;
  var need = 0u;
  var goes = 0u;
  var without = 0u;
  var rough = 0.0;
  var bright = 0.0;
  let sky = select(0u, 128u, min(min(least(own[0]), least(own[1])), min(least(own[2]), least(own[3]))) == 1.0);
  for (var i = 0u; i < 4u; i++) {
    let x = i & 1u;
    let y = i >> 1u;
    let q = own[i];
    let zl = select(own[y * 2u], l[y], x == 0u);
    let zr = select(r[y], own[y * 2u + 1u], x == 0u);
    let zu = select(own[x], a[x], y == 0u);
    let zd = select(b[x], own[2u + x], y == 0u);
    let front = least(q);
    // (The gun's: nothing is drawn there anyway. Its edge is.)
    if (most(q) < ${f(GUN_DEPTH)}) { continue; }
    let wide = min(zl, zr) * u.over.x + u.over.y;
    let high = min(zu, zd) * u.over.x + u.over.y;
    if (any(((q * u.over.x + u.over.y) * ${f(1 / GUSS_NUMBERS.thin)} > min(wide, high)) & (q >= vec4f(${f(GUN_DEPTH)})))) { need = 1u; }
    let uv = (o + vec2f(f32(x), f32(y)) * 2.0 + u.jitter) * u.perSmall;
    let was = u.last * vec4f(uv.x * 2.0 - 1.0, 1.0 - uv.y * 2.0, front, 1.0);
    let at = was.xy / was.z;
    let held = clamp(at, vec2f(0.0), vec2f(0.99999));
    let there = vec2i(held * u.size);
    let gone = (at - uv) * u.size;
    if (dot(gone, gone) >= ${f(GUSS_NUMBERS.stands)}) { goes = 1u; }
    let bits = textureLoad(known, there, 0).r;
    // (What was kept there is the nearest thing round it, or what lies behind that.)
    let over = vec3f(front, most(q), min(front, min(least(min(zl, zr)), least(min(zu, zd))))) * u.over.x + u.over.y;
    let far = max(unpack2x16float(bits & 0x7ff0u).x, 0.05);
    let off = abs(over * far / was.z - 1.0);
    var same = min(off.x, min(off.y, off.z)) < ${f(GUSS_NUMBERS.sameWithin)} + ${f(GUSS_NUMBERS.sameNear)} * over.x && (bits & 15u) >= ${GUSS_NUMBERS.trusted}u && bits < 0x8000u;
    if (front == 1.0) { same = far * over.x > 0.9; }
    if (!same || front < ${f(GUN_DEPTH)} || was.z <= 0.0 || any(at != clamp(at, vec2f(0.0), vec2f(1.0)))) { out += 1u; }
    let shown = textureGather(1, past, nearest, held);
    rough += most(shown) - least(shown);
    bright += dot(shown, vec4f(0.25));
    without = max(without, u32(textureLoad(past, there, 0).a * 3.0 + 0.5));
  }
  textureStore(felt, vec2i(id.xy), vec4u(out | (need << 3u) | (goes << 4u) | (without << 5u) | sky | (u32(rough * 1023.0 + 0.5) << 8u) | (u32(bright * 1023.0 + 0.5) << 20u), 0u, 0u, 0u));
}
`;

export const pickWgsl = (): string => /* wgsl */ `
${UNIFORMS}
struct Args { corners: u32, squares: atomic<u32>, first: u32, base: u32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var depth: texture_depth_2d;
@group(0) @binding(2) var felt: texture_2d<u32>;
@group(0) @binding(3) var stirred: texture_2d_array<u32>;
@group(0) @binding(4) var nearest: sampler;
@group(0) @binding(5) var<storage, read_write> args: Args;
@group(0) @binding(6) var<storage, read_write> list: array<u32>;
@group(0) @binding(7) var laid: texture_storage_2d<r32float, write>;
@group(0) @binding(8) var chosen: texture_storage_2d<r32uint, write>;
@compute @workgroup_size(16) fn pick(@builtin(global_invocation_id) id: vec3u) {
  let row = u32(ceil(u.small.x / ${f(SQUARE)}));
  if (id.x >= u32(u.squares)) { return; }
  let square = vec2u(id.x % row, id.x / row);
  let goes = u.keep > 0.0 && without(square);
  textureStore(chosen, vec2i(square), vec4u(select(0u, 1u, goes), 0u, 0u, 0u));
  if (!goes) { return; }
  list[atomicAdd(&args.squares, 1u)] = square.x | (square.y << 16u);
  // Its depth is laid aside: what isn't drawn is looked up by it.
  for (var i = 0; i < 16; i++) {
    let p = vec2i(square) * ${SQUARE} + vec2i(i & 3, i >> 2u) * 2;
    let z = textureGather(depth, nearest, (vec2f(p) + 1.0) * u.perSmall);
    textureStore(laid, p + vec2i(0, 1), vec4f(z.x));
    textureStore(laid, p + 1, vec4f(z.y));
    textureStore(laid, p + vec2i(1, 0), vec4f(z.z));
    textureStore(laid, p, vec4f(z.w));
  }
}

fn without(square: vec2u) -> bool {
  let turn = (((square.x + square.y) & 1u) + 2u * (square.y & 1u) + u32(u.frame)) & 3u;
  if (turn == 0u) { return false; }
  let q = vec2i(square) * 2;
  let four = vec4u(textureLoad(felt, q, 0).r, textureLoad(felt, q + vec2i(1, 0), 0).r, textureLoad(felt, q + vec2i(0, 1), 0).r, textureLoad(felt, q + 1, 0).r);
  let any4 = four.x | four.y | four.z | four.w;
  // (Sky is all but free to draw, and a pixel of it drawn costs the large picture less than one that goes on.)
  if ((four.x & four.y & four.z & four.w & 128u) != 0u) { return false; }
  let out = dot(four & vec4u(7u), vec4u(1u));
  let runs = (four >> vec4u(5u)) & vec4u(3u);
  let run = max(max(runs.x, runs.y), max(runs.z, runs.w));
  let rough = f32(dot((four >> vec4u(8u)) & vec4u(4095u), vec4u(1u)));
  let bright = f32(dot(four >> vec4u(20u), vec4u(1u)));
  // (L. Yang et al., "Visually Lossless Content and Motion Adaptive Shading in Games", I3D 2019: what a coarser square loses goes
  // by how much its pixels differ, held against how bright they are.)
  let differ = rough / (bright + ${f(0.05 * 16 * 1023)});
  let stands = (any4 & 16u) == 0u;
  let easy = stands || differ < ${f(GUSS_NUMBERS.plain)};
  if ((any4 & 8u) != 0u || out > ${GUSS_NUMBERS.outOf16}u || (turn == 2u && !easy) || (!stands && differ >= ${f(GUSS_NUMBERS.rich)}) || run >= select(${GUSS_NUMBERS.runs}u, ${GUSS_NUMBERS.runsStill}u, easy)) { return false; }
  // Something moved by itself here or in one of the squares round it, a frame ago?
  let middle = (vec2f(square) + 0.5) / vec2f(textureDimensions(stirred));
  let by = 0.5 / vec2f(textureDimensions(stirred));
  let round = textureGather(0, stirred, nearest, middle - by, ${STIRRED.moved}u) | textureGather(0, stirred, nearest, middle + by, ${STIRRED.moved}u) | textureGather(0, stirred, nearest, middle + vec2f(by.x, -by.y), ${STIRRED.moved}u) | textureGather(0, stirred, nearest, middle + vec2f(-by.x, by.y), ${STIRRED.moved}u);
  return (round.x | round.y | round.z | round.w) == 0u;
}
`;

/** Words of the list for so many squares, and its bytes. */
export const listBytes = (squares: number): number => squares * TILES.length * WORDS * 4;
/** What each kind's draw begins with: four corners, no squares yet. */
export const noSquares = (): Uint32Array<ArrayBuffer> => new Uint32Array(TILES.flatMap(() => [4, 0, 0, 0]));

/** What a frame of them is made of; the picture's own bindings (guss.ts) are its. */
export interface TileFrame {
  numbers: GPUBuffer;
  /** Where what moves by itself was: alpha 1 where it is. */
  moves: GPUTextureView;
  depth: GPUTextureView;
  /** How far off the still world is where nothing was drawn. */
  laid: GPUTextureView;
  /** The small picture itself: its alpha says what may move. */
  color: GPUTextureView;
  timing?: GPUComputePassTimestampWrites;
}

/** What the choice is made of: the still world's depth of this frame, what is known of the last ones, and where the answer goes. */
export interface ChoiceFrame {
  numbers: GPUBuffer;
  depth: GPUTextureView;
  known: GPUTextureView;
  past: GPUTextureView;
  /** The large picture's depth as the last frame left it. */
  before: GPUTextureView;
  laid: GPUTextureView;
  args: GPUBuffer;
  list: GPUBuffer;
  timing?: GPUComputePassTimestampWrites;
}

type Bind = Omit<GPUBindGroupLayoutEntry, 'binding' | 'visibility'>;
export const UNIFORM: Bind = { buffer: { type: 'uniform' } };
export const STORE: Bind = { buffer: { type: 'storage' } };
export const READ: Bind = { texture: { sampleType: 'float' } };
export const WHOLE: Bind = { texture: { sampleType: 'uint' } };
/** `stirred`, read. */
export const LAYERS: Bind = { texture: { sampleType: 'uint', viewDimension: '2d-array' } };
export const DEPTH: Bind = { texture: { sampleType: 'depth' } };
const RAW: Bind = { texture: { sampleType: 'unfilterable-float' } };
export const NEAREST: Bind = { sampler: { type: 'non-filtering' } };
export const INTO = (format: GPUTextureFormat, viewDimension: GPUTextureViewDimension = '2d'): Bind => ({ storageTexture: { access: 'write-only', format, viewDimension } });

/** One of the computations: its pipeline, and the groups of what it was given (made anew when that is another). */
export class Step {
  private readonly layout: GPUBindGroupLayout;
  private readonly pipe: GPUComputePipeline;
  private kept: { key: unknown[]; group: GPUBindGroup }[] = [];

  /** (`code`: for measuring, when another is tried beside it.) */
  constructor(private readonly device: GPUDevice, readonly code: string, entryPoint: string, binds: Bind[]) {
    this.layout = device.createBindGroupLayout({ entries: binds.map((b, binding) => ({ binding, visibility: GPUShaderStage.COMPUTE, ...b })) });
    this.pipe = device.createComputePipeline({ layout: device.createPipelineLayout({ bindGroupLayouts: [this.layout] }), compute: { module: device.createShaderModule({ code }), entryPoint } });
  }

  run(pass: GPUComputePassEncoder, given: (GPUBuffer | GPUTextureView | GPUSampler)[], x: number, y = 1): void {
    let own = this.kept.find((k) => k.key.every((v, i) => v === given[i]));
    if (!own) {
      own = { key: given, group: this.device.createBindGroup({ layout: this.layout, entries: given.map((g, binding) => ({ binding, resource: 'size' in g && 'usage' in g ? { buffer: g } : (g as GPUTextureView | GPUSampler) })) }) };
      // (The histories and the small pictures take turns: four of them.)
      this.kept = [own, ...this.kept.slice(0, 7)];
    }
    pass.setPipeline(this.pipe);
    pass.setBindGroup(0, own.group);
    pass.dispatchWorkgroups(x, y);
  }

  forget(): void {
    this.kept.length = 0;
  }
}

/** Sorts the squares and draws them, kind by kind. */
export class Tiles {
  private readonly sorter: Step;
  /** GUSS 2: which squares go without. */
  private readonly feels: Step | null = null;
  private readonly picks: Step | null = null;
  private readonly rests: Rests | null = null;
  private readonly nearest: GPUSampler;
  private readonly pipes: readonly { kind: TileKind; pipe: GPURenderPipeline; code: string }[];
  /** (`code` and this: for measuring, when a kind's shader is tried with its text changed.) */
  private readonly make: (code: string, kind?: TileKind) => GPURenderPipeline;
  /** (For measuring: how many of each kind.) */
  readonly args: GPUBuffer;
  /** The squares, a stretch for each kind. */
  list: GPUBuffer | null = null;
  /** (For measuring: this kind is drawn so many times, all but the last by `tried` if there is one: the picture stays as it is.) */
  again: TileKind | null = null;
  times = 2;
  tried: GPURenderPipeline | null = null;
  private squares = 0;
  private readonly none = noSquares();
  private across = 0;
  /** What was felt of each quarter of a square; and what is written down of every square for the next frame (`STIRRED`). */
  private felt: { texture: GPUTexture; view: GPUTextureView } | null = null;
  stirred: { texture: GPUTexture; view: GPUTextureView } | null = null;
  /** The squares that go without this frame; and a texel that says none does, for a frame in which nothing was chosen. */
  private chosen: { texture: GPUTexture; view: GPUTextureView } | null = null;
  private nobody: { texture: GPUTexture; view: GPUTextureView } | null = null;
  private asked = false;

  constructor(private readonly device: GPUDevice, layout: GPUBindGroupLayout, targets: GPUColorTargetState[], options: GussOptions, out: GPUTextureFormat = 'depth24plus') {
    this.sorter = new Step(device, sortWgsl(options.kinds, options.skip && options.rests !== false && options.thin !== false), 'sort', [UNIFORM, READ, DEPTH, RAW, NEAREST, STORE, STORE, INTO('r32uint', '2d-array'), WHOLE, READ]);
    if (options.skip && options.rests !== false) this.rests = new Rests(device, !!options.swift, options.young !== false, options.thin !== false);
    else if (options.skip) {
      this.feels = new Step(device, feelWgsl(), 'feel', [UNIFORM, DEPTH, WHOLE, READ, NEAREST, INTO('r32uint')]);
      this.picks = new Step(device, pickWgsl(), 'pick', [UNIFORM, DEPTH, WHOLE, LAYERS, NEAREST, STORE, STORE, INTO('r32float'), INTO('r32uint')]);
    }
    this.nearest = device.createSampler();
    const own = device.createPipelineLayout({ bindGroupLayouts: [layout] });
    this.make = (code, kind) => {
      const module = device.createShaderModule({ code });
      return device.createRenderPipeline({
        layout: own, vertex: { module, entryPoint: 'vs' }, fragment: { module, entryPoint: 'fs', targets }, primitive: { topology: 'triangle-strip' },
        // (Sky is as far off as the picture was cleared to.)
        depthStencil: { format: out, depthWriteEnabled: kind !== 'sky', depthCompare: 'always' },
      });
    };
    this.pipes = TILES.filter((kind) => options.skip || !kind.startsWith('on')).map((kind) => {
      const code = tileWgsl(kind, options);
      return { kind, code, pipe: this.make(code, kind) };
    });
    this.args = device.createBuffer({ size: this.none.byteLength, usage: GPUBufferUsage.INDIRECT | GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC });
  }

  /** So many squares side by side, and one below the other. */
  resize(across: number, down: number): void {
    this.list?.destroy();
    this.felt?.texture.destroy();
    this.stirred?.texture.destroy();
    this.chosen?.texture.destroy();
    this.nobody?.texture.destroy();
    this.across = across;
    this.squares = across * down;
    this.list = this.device.createBuffer({ size: listBytes(this.squares), usage: GPUBufferUsage.STORAGE });
    const made = (w: number, h: number, layers = 1) => {
      const texture = this.device.createTexture({ size: [w, h, layers], format: 'r32uint', usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING });
      return { texture, view: texture.createView() };
    };
    this.felt = this.feels && made(across * 2, down * 2);
    this.rests?.resize(across, down);
    this.stirred = made(across, down, Object.keys(STIRRED).length);
    this.chosen = made(across, down);
    this.nobody = made(1, 1);
    for (const s of [this.sorter, this.feels, this.picks]) s?.forget();
  }

  /** GUSS 2: which squares go without (their list and its count: guss.ts, `leaveOut`), and how far off they are. */
  choose(enc: GPUCommandEncoder, f: ChoiceFrame): void {
    const pass = enc.beginComputePass({ timestampWrites: f.timing });
    if (this.rests) this.rests.choose(pass, f, this.stirred!.view);
    else this.feels!.run(pass, [f.numbers, f.depth, f.known, f.past, this.nearest, this.felt!.view], Math.ceil(this.across / 2), Math.ceil(this.squares / this.across / 2));
    this.picks?.run(pass, [f.numbers, f.depth, this.felt!.view, this.stirred!.view, this.nearest, f.args, f.list, f.laid, this.chosen!.view], Math.ceil(this.squares / 16));
    pass.end();
    this.asked = true;
  }

  sort(enc: GPUCommandEncoder, f: TileFrame): void {
    this.device.queue.writeBuffer(this.args, 0, this.none);
    const pass = enc.beginComputePass({ timestampWrites: f.timing });
    this.sorter.run(pass, [f.numbers, f.moves, f.depth, f.laid, this.nearest, this.args, this.list!, this.stirred!.view, this.asked ? (this.rests?.chosen ?? this.chosen!.view) : this.nobody!.view, f.color], Math.ceil(this.across / 4), Math.ceil(this.squares / this.across / 4));
    pass.end();
    this.asked = false;
  }

  /** (The picture's bindings are set.) */
  draw(pass: GPURenderPassEncoder): void {
    for (const { kind, pipe } of this.pipes) {
      const at = TILES.indexOf(kind) * 16;
      if (this.again === kind) {
        pass.setPipeline(this.tried ?? pipe);
        for (let i = 1; i < this.times; i++) pass.drawIndirect(this.args, at);
      }
      pass.setPipeline(pipe);
      pass.drawIndirect(this.args, at);
    }
  }

  dispose(): void {
    this.args.destroy();
    this.list?.destroy();
    this.felt?.texture.destroy();
    this.stirred?.texture.destroy();
    this.rests?.dispose();
    this.chosen?.texture.destroy();
    this.nobody?.texture.destroy();
  }
}
