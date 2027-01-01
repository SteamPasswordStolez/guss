/**
 * GUSS 2: which squares of 8 x 8 pixels of the small picture rest this frame (are not drawn, and go on from the history). They take
 * turns, as in guss.ts; this says which of those whose turn it isn't may really rest, by what that costs the picture:
 *
 * - by parallax, not by depth. Another thing than was there a frame ago, or an edge, matters only where the view's own movement takes
 *   the two apart by more than a fraction of a pixel. A head that turns takes nothing apart, and far things hardly part;
 * - an edge is where a depth leaves its plane: a road that runs away under the horizon is none, however fast it goes;
 * - what stands in the picture but not in the depth that is drawn first (parked cars, window frames, the ground) is as far off as the
 *   last large picture's depth says. By the first depth alone all of it was "another thing" and never rested, and it is the dearest
 *   there is to draw;
 * - by how much neighbouring pixels differ as the screen shows them, not as a share of how bright they are: what a resting square loses
 *   is steps of that (measured square by square: two thirds of what is lost lies in the fifth of them that differ most).
 *
 * What it costs is what it touches of the memory, not its sums nor how often it reads (a UHD 630 shares the processor's: some 18 GB a
 * second. A choice that asked the last picture at sixteen places of every square and one that asked it at four took the same 0.7 ms:
 * both had half of its lines through the cache). So it asks of a square one place of this frame's depth, one of what is known of the
 * history and one line of its colours, another every frame; what those say goes along with the square from frame to frame (`kept`), and
 * what leaves its plane, how far off the nearest was and what moved the sorting of the squares knew of the last frame anyway (`told`).
 *
 * (Whose ideas: guss.ts, GUSS 2. That what a coarser rate loses goes by contrast and movement: L. Yang et al., "Visually Lossless Content
 * and Motion Adaptive Shading in Games", I3D 2019; that the last frame's numbers of a square decide this one's rate: there, and M. Drobot,
 * "Software-based Variable Rate Shading in Call of Duty: Modern Warfare", SIGGRAPH 2020. That a history is held against by how far two
 * depths part on the screen: "disocclusion" of any temporal upscaler, here as AMD's FidelityFX Super Resolution 2 describes it.)
 *
 * Bound to no engine, like guss.ts.
 */
import { GUN_DEPTH, GUSS_NUMBERS as N, SQUARE, UNIFORMS, f } from './guss.js';
import { DEPTH, INTO, LAYERS, NEAREST, READ, STIRRED, STORE, Step, UNIFORM, WHOLE, type ChoiceFrame } from './gussTiles.js';

export const RESTS = {
  /** Two things part where the view's movement takes them apart by more than this (px of the large picture a frame, squared). */
  part: 0.02,
  /** How much neighbouring pixels differ (0 to 1, as shown; the mean of four by four of them). From the second on a square is always drawn,
   * in a still picture too: the bars of a window blink where they rest. Under it, it rests three frames of four in a still picture, and up
   * to the first in one that moves. */
  plain: 0.015,
  rich: 0.055,
  /** Of the most it has been found to differ by so much stays from one frame to the next. */
  stays: 0.85,
};

/** What `sort` (gussTiles.ts) writes down of a square for the next frame: one over how far off its nearest and its farthest are, so many
 * steps a doubling and so much added; how far its depth leaves its plane, the same. */
const FAR = [16, 176] as const;
const BENT = [8, 160] as const;

/** Why a square is drawn: sky or the gun; its turn; something the first depth doesn't know ends in it, and parts; its pixels differ too much;
 * an edge in it parts; the second of its turns; it has rested for long enough; something moved by itself; there is no history to trust; a wire
 * or a bar stands before what is behind it. */
export const WHY = ['', 'turn', 'ends', 'rich', 'edge', 'second', 'run', 'mover', 'young', 'thin'] as const;
const why = (word: (typeof WHY)[number]): string => `${WHY.indexOf(word) << 12}u`;

/**
 * `swift`: the faster it goes the more its pixels may differ. A frame stands on the screen until the next one, and to an eye that follows
 * what moves it is smeared by as far as that goes in a frame (L. Yang et al., above, equation 20). To be looked at: by the numbers, which
 * know nothing of eyes, it flickers more.
 *
 * `young` false: where the history is too young to go on from is asked at one place of a square alone. `thin` false: squares with a wire or
 * a bar in them rest like others.
 *
 * (Written out flat: the browser guards every loop against running for ever, and none of the compilers behind it unrolls one then.)
 */
export const restWgsl = (swift = false, young = true, thin = true): string => /* wgsl */ `
${UNIFORMS}
struct Args { corners: u32, squares: atomic<u32>, first: u32, base: u32 }
@group(0) @binding(0) var<uniform> u: U;
@group(0) @binding(1) var depth: texture_depth_2d;
@group(0) @binding(2) var known: texture_2d<u32>;
@group(0) @binding(3) var nearest: sampler;
@group(0) @binding(4) var before: texture_depth_2d;
@group(0) @binding(5) var told: texture_2d_array<u32>;
@group(0) @binding(6) var last: texture_2d<u32>;
@group(0) @binding(7) var<storage, read_write> args: Args;
@group(0) @binding(8) var<storage, read_write> list: array<u32>;
@group(0) @binding(9) var laid: texture_storage_2d<r32float, write>;
@group(0) @binding(10) var chosen: texture_storage_2d<r32uint, write>;
@group(0) @binding(11) var past: texture_2d<f32>;
@group(0) @binding(12) var kept: texture_storage_2d<r32uint, write>;
fn over(z: f32) -> f32 { return fma(z, u.over.x, u.over.y); }
fn deep(over: f32) -> f32 { return (over - u.over.y) / u.over.x; }
fn within(at: vec2f) -> vec2i { return vec2i(clamp(at, vec2f(0.0), vec2f(0.99999)) * u.size); }
fn least(v: vec4f) -> f32 { return min(min(v.x, v.y), min(v.z, v.w)); }
fn most(v: vec4f) -> f32 { return max(max(v.x, v.y), max(v.z, v.w)); }
/** Where a point of this picture (0 to 1, rows from the top) lay in the last one but for its depth's part, and with it. */
fn placed(uv: vec2f) -> vec3f { return fma(u.last[0], vec3f(fma(uv.x, 2.0, -1.0)), fma(u.last[1], vec3f(fma(uv.y, -2.0, 1.0)), u.last[3])); }
fn sunk(still: vec3f, z: f32) -> vec3f { return fma(u.last[2], vec3f(z), still); }

/** What was written down a frame ago of the squares that this one lay over, its middle at so and so (0 to 1 of the picture). */
struct Under {
  /** One over how far off the nearest and the farthest in them were, and by how much their depth leaves its plane, at most. */
  near: f32,
  far: f32,
  bent: f32,
  /** Of the one it lay over most: how much its pixels have been found to differ (0 to 1), and how many frames in a row it has rested. */
  peak: f32,
  run: u32,
  /** Whether some of it was too young to go on from, by its own pixels' word (\`STIRRED\`). */
  young: bool,
  /** Whether something thin stood before what was behind it. */
  thin: bool,
}
fn under(at: vec2f) -> Under {
  let c = at * u.small * ${f(1 / SQUARE)};
  let place = c / vec2f(textureDimensions(told));
  let t = textureGather(0, told, nearest, place, ${STIRRED.tells}u);
  let y = textureGather(0, told, nearest, place, ${STIRRED.young}u);
  let r = textureGather(0, last, nearest, place);
  // (One that it only touches by a pixel doesn't count.)
  let share = fract(c - 0.5);
  let on = vec4<bool>(share.x < 0.875 && share.y > 0.125, share.x > 0.125 && share.y > 0.125, share.x > 0.125 && share.y < 0.875, share.x < 0.875 && share.y < 0.875);
  let near = most(select(vec4f(0.0), vec4f((t >> vec4u(16u)) & vec4u(255u)), on));
  let far = least(select(vec4f(255.0), vec4f(t >> vec4u(24u)), on));
  let bent = most(select(vec4f(0.0), vec4f((t >> vec4u(8u)) & vec4u(255u)), on));
  // (What goes along with a square is that of the one it lay over most, or it would spread by a square a frame.)
  let most4 = vec4<bool>(share.x < 0.5 && share.y >= 0.5, share.x >= 0.5 && share.y >= 0.5, share.x >= 0.5 && share.y < 0.5, share.x < 0.5 && share.y < 0.5);
  let peak = most(select(vec4f(0.0), vec4f((r >> vec4u(2u)) & vec4u(1023u)), most4));
  let runs = select(vec4u(0u), r & vec4u(3u), most4);
  return Under(exp2(fma(near, ${f(1 / FAR[0])}, ${f(-FAR[1] / FAR[0])})), exp2(fma(far, ${f(1 / FAR[0])}, ${f(-FAR[1] / FAR[0])})), exp2(fma(bent, ${f(1 / BENT[0])}, ${f(-BENT[1] / BENT[0])})),
    peak * ${(1 / 1023).toFixed(9)}, max(max(runs.x, runs.y), max(runs.z, runs.w)), any(on & (y != vec4u(0u))), any(on & ((t & vec4u(1u)) != vec4u(0u))));
}

/** How much the pixels round there differ: one of the four by fours that lie in a line of the cache, another of nine every frame. */
fn found(at: vec2f) -> f32 {
  let turn = u32(u.frame) % 9u;
  let row = (turn * 11u) >> 5u;
  let own = (floor(clamp(at, vec2f(0.0), vec2f(0.99999)) * u.size * 0.25) + vec2f(f32(turn - 3u * row), f32(row)) - 1.0) * 4.0;
  let a = textureGather(1, past, nearest, (own + 1.0) * u.texel);
  let b = textureGather(1, past, nearest, (own + vec2f(3.0, 1.0)) * u.texel);
  let c = textureGather(1, past, nearest, (own + vec2f(1.0, 3.0)) * u.texel);
  let d = textureGather(1, past, nearest, (own + 3.0) * u.texel);
  return 0.25 * (most(a) - least(a) + most(b) - least(b) + most(c) - least(c) + most(d) - least(d));
}

struct Answer {
  /** 0: it is drawn; 1: it rests; 2: and something may stand in it that the first depth doesn't know. */
  how: u32,
  /** What goes along with it: how many frames in a row it has rested then (bits 0, 1), and how much its pixels have been found to differ
   * (2 to 11). And for whoever wants to know what had it drawn (12 to 15: \`WHY\`). */
  keeps: u32,
}
fn asked(square: vec2u) -> Answer {
  // One place of it stands for all, beside its middle: four pixels that lie in one line of the cache.
  let c = vec2f(square * ${SQUARE}u) + ${f(SQUARE / 2 - 1)};
  let q = textureGather(depth, nearest, c * u.perSmall);
  let front = least(q);
  // (Sky is all but free to draw, and a pixel of it drawn costs the large picture less than one that goes on.)
  if (front < ${f(GUN_DEPTH)}) { return Answer(0u, 0u); }
  let uv = (c + u.jitter) * u.perSmall;
  let still = placed(uv);
  let middle = u.perSmall;
  var was = sunk(still, front);
  // (Chrome has shaders built to the letter on Windows: a quotient costs a UHD 630 seven products, and none is made one that isn't.)
  var part = 1.0 / was.z;
  var at = was.xy * part;
  // How many pixels two things here part by, for so much between one over how far off the one is and the other (squared).
  let eye = u.eye.xy - at * u.size * u.eye.z;
  let eyes = dot(eye, eye);
  let here = over(front);
  // (What was written down comes in steps of a twentieth.)
  let near = fma(here, ${f(N.sameNear)}, ${f(1.05 + N.sameWithin)});
  // The nearest there can be in the squares it lay over, if this goes on as it leans here.
  let leans = (abs(q.y - q.x + q.z - q.w) + abs(q.x - q.w + q.y - q.z)) * -u.over.x * ${f(0.5 * 1.5 * SQUARE)};
  var mine = here * part;
  var a = under(at + middle);
  var how = 1u;
  if (a.near > (here + min(leans, 0.5 * here)) * part * near) {
    // Something nearer stood there than the first depth has here: one of its edges beside this place, or something that isn't in it.
    how = 2u;
    if ((a.near - mine) * (a.near - mine) * eyes > ${f(RESTS.part)}) {
      // And it parts from what is behind. All of it must be of that thing, then, where that was (as far off as it is, or nearly).
      let there = a.near * was.z;
      was = sunk(still, deep(there));
      part = 1.0 / was.z;
      at = was.xy * part;
      mine = there * part;
      a = under(at + middle);
      if (a.near > mine * 1.35 || a.far * 1.35 < mine) { how = 0u; }
    }
  } else if (front == 1.0) { return Answer(0u, 0u); }
  let peak = max(found(at + middle), a.peak * ${f(RESTS.stays)});
  let keeps = u32(min(peak, 1.0) * 1023.0 + 0.5) << 2u;
  // Whose turn it is: of two by two squares one a frame, and the one across from it two frames later.
  let turn = (((square.x + square.y) & 1u) + 2u * (square.y & 1u) + u32(u.frame)) & 3u;
  if (turn == 0u) { return Answer(0u, keeps | ${why('turn')}); }
  if (how == 0u) { return Answer(0u, keeps | ${why('ends')}); }
  let gone = (at - uv) * u.size;
  let went = dot(gone, gone);
  let stands = went < ${f(N.stands)};
  let shows = peak${swift ? ' * exp2(log2(1.0 + exp2(log2(1.1025 * went + 1e-6) * 1.55)) * -0.35)' : ''};
  let easy = stands || shows < ${f(RESTS.plain)};
  if (shows >= ${f(RESTS.rich)}) { return Answer(0u, keeps | ${why('rich')}); }
  if (a.bent * a.bent * eyes > ${f(RESTS.part)}) { return Answer(0u, keeps | ${why('edge')}); }
${thin ? `  // (A pole that every fourth frame knows nothing of thins out and breaks where a square ends.)
  if (a.thin) { return Answer(0u, keeps | ${why('thin')}); }
` : ''}  if (turn == 2u && !easy) { return Answer(0u, keeps | ${why('second')}); }
  if (a.run >= select(${N.runs}u, ${N.runsStill}u, easy)) { return Answer(0u, keeps | ${why('run')}); }
  // Something moved by itself here or in one of the squares round it, a frame ago?
  let one = 1.0 / vec2f(textureDimensions(told));
  let own = (vec2f(square) + 0.5) * one;
  let round = textureGather(0, told, nearest, own - 0.5 * one, ${STIRRED.moved}u) | textureGather(0, told, nearest, own + 0.5 * one, ${STIRRED.moved}u) | textureGather(0, told, nearest, own + vec2f(0.5, -0.5) * one, ${STIRRED.moved}u) | textureGather(0, told, nearest, own + vec2f(-0.5, 0.5) * one, ${STIRRED.moved}u);
  if ((round.x | round.y | round.z | round.w) != 0u) { return Answer(0u, keeps | ${why('mover')}); }
  // Does the history hold there: with some frames behind it, inside the picture, and nothing that moved by itself? (All of it: what a soldier
  // has just left is a strip of a square, and one place of it says nothing of that. At one place even so: a square that rested marks nothing.)
${young ? `  if (a.young) { return Answer(0u, keeps | ${why('young')}); }
` : ''}  let bits = textureLoad(known, within(at), 0).r;
  if (was.z <= 0.0 || any(at != clamp(at, vec2f(0.0), vec2f(1.0))) || (bits & 15u) < ${N.trusted}u || bits >= 0x8000u) { return Answer(0u, keeps | ${why('young')}); }
  return Answer(how, keeps | min(a.run + 1u, 3u));
}

/** The depth of what shows at a pixel: of the still world's (\`z\`), or of what stood before that in the last picture. */
fn standing(p: vec2i, z: f32) -> f32 {
  let still = placed((vec2f(p) + 0.5 + u.jitter) * u.perSmall);
  let was = sunk(still, z);
  let here = over(z);
  var there = over(textureLoad(before, within(was.xy / was.z), 0)) * was.z;
  if (there <= here * (1.0 + ${f(N.sameWithin)} + ${f(N.sameNear)} * here)) { return z; }
  // (Where it stood, as far off as it is: once more. Past its edge what was found stays.)
  let at = sunk(still, deep(there));
  let again = over(textureLoad(before, within(at.xy / at.z), 0)) * at.z;
  if (abs(again - there) < 0.1 * there) { there = again; }
  return deep(there);
}

@compute @workgroup_size(16) fn rest(@builtin(global_invocation_id) id: vec3u) {
  let row = u32(ceil(u.small.x * ${f(1 / SQUARE)}));
  if (id.x >= u32(u.squares)) { return; }
  let square = vec2u(id.x % row, id.x / row);
  var a = Answer(0u, 0u);
  if (u.keep > 0.0) { a = asked(square); }
  textureStore(chosen, vec2i(square), vec4u(a.how, 0u, 0u, 0u));
  textureStore(kept, vec2i(square), vec4u(a.keeps, 0u, 0u, 0u));
  if (a.how == 0u) { return; }
  list[atomicAdd(&args.squares, 1u)] = square.x | (square.y << 16u);
  // The depth of one that rests is laid aside: what isn't drawn is looked up by it.
  for (var i = 0; i < 16; i++) {
    let p = vec2i(square) * ${SQUARE} + vec2i(i & 3, i >> 2u) * 2;
    var z = textureGather(depth, nearest, (vec2f(p) + 1.0) * u.perSmall);
    if (a.how == 2u) { z = vec4f(standing(p + vec2i(0, 1), z.x), standing(p + 1, z.y), standing(p + vec2i(1, 0), z.z), standing(p, z.w)); }
    textureStore(laid, p + vec2i(0, 1), vec4f(z.x));
    textureStore(laid, p + 1, vec4f(z.y));
    textureStore(laid, p + vec2i(1, 0), vec4f(z.z));
    textureStore(laid, p, vec4f(z.w));
  }
}
`;

/** The computation, its answer, and what goes along with the squares from frame to frame. */
export class Rests {
  private readonly step: Step;
  private readonly nearest: GPUSampler;
  private squares = 0;
  private answer: { texture: GPUTexture; view: GPUTextureView } | null = null;
  /** (For whoever wants to look into it: the last answer's is `kept[at]`.) */
  private kept: { texture: GPUTexture; view: GPUTextureView }[] = [];
  private at = 0;

  constructor(private readonly device: GPUDevice, swift: boolean, young: boolean, thin: boolean) {
    this.step = new Step(device, restWgsl(swift, young, thin), 'rest', [UNIFORM, DEPTH, WHOLE, NEAREST, DEPTH, LAYERS, WHOLE, STORE, STORE, INTO('r32float'), INTO('r32uint'), READ, INTO('r32uint')]);
    this.nearest = device.createSampler();
  }

  /** So many squares side by side, and one below the other. */
  resize(across: number, down: number): void {
    this.dispose();
    this.squares = across * down;
    const made = () => {
      const texture = this.device.createTexture({ size: [across, down], format: 'r32uint', usage: GPUTextureUsage.STORAGE_BINDING | GPUTextureUsage.TEXTURE_BINDING });
      return { texture, view: texture.createView() };
    };
    this.answer = made();
    this.kept = [made(), made()];
    this.step.forget();
  }

  /** Which squares rest this frame (0: drawn). */
  get chosen(): GPUTextureView {
    return this.answer!.view;
  }

  /** `told`: what the sorting wrote down of every square a frame ago. */
  choose(pass: GPUComputePassEncoder, c: ChoiceFrame, told: GPUTextureView): void {
    this.at = 1 - this.at;
    this.step.run(pass, [c.numbers, c.depth, c.known, this.nearest, c.before, told, this.kept[1 - this.at]!.view, c.args, c.list, c.laid, this.chosen, c.past, this.kept[this.at]!.view], Math.ceil(this.squares / 16));
  }

  dispose(): void {
    for (const t of [this.answer, ...this.kept]) t?.texture.destroy();
    this.answer = null;
    this.kept = [];
  }
}
