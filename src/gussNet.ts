/**
 * What GUSS has learned from frames drawn sixteen times over: pixel by pixel, how much more or less than by the numbers picked by hand
 * this frame's sample counts, the history is trusted where it is out of range, how long it is remembered, and how much of what lies
 * between the samples goes in. It says no colour, only what each of what was seen is worth (as ARM's Neural Super Sampling does, 2025).
 *
 * It is a net so small that it is worked out where it is asked: four cells, each a sum held between 0 and 1, thirty-two products in all.
 * (Before it there were three tables that were only read: on a UHD 630 those reads were a third of what a pixel of the pass cost, and
 * these sums do as well by the picture.) What goes by the whole square is worked out at the square's corners.
 *
 * The numbers are fitted to the pass itself, frame after frame, by its own slopes: README.md, "What was learned".
 */
import { NETS } from './gussNumbers.js';

export type Four = [number, number, number, number];
const FOUR = [0, 1, 2, 3] as const;
const four = (at: (k: number) => number): Four => [at(0), at(1), at(2), at(3)];

/** A net as the shader has it: columns of four, one number a cell (`asks`, `lean`) or a word (`cells`, `says`). */
export interface Net {
  /** The cells' weights of the four things asked. */
  asks: [Four, Four, Four, Four];
  /** The cells' part of how fast the picture moves; and of what stood there: something missed, an edge, a surface. */
  lean: { pace: Four; missed: Four; edge: Four; face: Four };
  /** What each cell says; and what is said whatever they say. */
  cells: [Four, Four, Four, Four];
  says: { pace: Four; missed: Four; edge: Four; face: Four };
}

/**
 * The net for a picture of this share of the width. As it was learned a cell has eight numbers: weights of how wide the range is, how far
 * off the sample lies, how far out of the range the history (both 1 less a fourth power), how far beside the pixel the sample fell (1: as
 * far as one can), how fast the picture moves; and one for each of what may have stood there. The shader has the fourth powers
 * themselves at hand, and the distance in pixels of the small picture, squared: turned round here.
 */
export function netFor(share: number): Net {
  const [own, n] = Object.entries(NETS).map(([s, v]) => [Number(s), v] as const).reduce((a, b) => (Math.abs(b[0] - share) < Math.abs(a[0] - share) ? b : a));
  const cell = (j: number, i: number): number => n[j * 8 + i]!;
  const word = (m: number, i: number): number => n[(4 + m) * 8 + i]!;
  const stood = (i: number): Four => four((j) => cell(j, i) + cell(j, 1) + cell(j, 2));
  return {
    asks: [four((j) => cell(j, 0)), four((j) => -cell(j, 1)), four((j) => -cell(j, 2)), four((j) => (cell(j, 3) * 0.5) / (own * own))],
    lean: { pace: four((j) => cell(j, 4)), missed: stood(5), edge: stood(6), face: stood(7) },
    cells: [four((m) => word(m, 0)), four((m) => word(m, 1)), four((m) => word(m, 2)), four((m) => word(m, 3))],
    says: { pace: four((m) => word(m, 4)), missed: four((m) => word(m, 5)), edge: four((m) => word(m, 6)), face: four((m) => word(m, 7)) },
  };
}

/** Rows of four the net takes in the uniform block. */
export const NET_ROWS = 16;
/** ... in the order `NET_WGSL` has them. */
export function netRows(share: number): number[] {
  const { asks, lean, cells, says } = netFor(share);
  const less = (a: Four, b: Four): Four => four((k) => a[k]! - b[k]!);
  return [...asks, ...cells, lean.pace, lean.face, says.pace, says.face, less(lean.missed, lean.face), less(says.missed, says.face), less(lean.edge, lean.face), less(says.edge, says.face)].flat();
}

/**
 * Its WGSL (`u.net`: `netRows`; numbers of the uniform block lie in registers of their own, where those written into the text would have
 * to be put into some first). `learned(asks, lean, says)`: what it says, to be added to the sample's say and to the trust, two to the
 * power of it times the frames, and added to what lies between. asks: how wide the range of the neighbours is (a share of its
 * brightest), how near the sample lies to the history and the history to the range (1: there; fourth powers), how far off the pixel's
 * middle the sample fell (squared, px of the small picture). `lean`, `says`: from `leanOf` and `saysOf` the part of how fast the picture
 * moves, where a surface stood; where the samples missed what stood there, or beside an edge, with u.net[12] and [13] added, or [14] and [15].
 * (One product and one sum at a time, said to be one: on Windows a browser's shaders are built to the letter otherwise.)
 */
export const NET_WGSL = /* wgsl */ `
fn paceOf(went: f32) -> f32 { return min(log2(1.0 + 8.0 * sqrt(went)) * 0.125, 1.0); }
fn leanOf(pace: f32) -> vec4f { return fma(vec4f(pace), u.net[8], u.net[9]); }
fn saysOf(pace: f32) -> vec4f { return fma(vec4f(pace), u.net[10], u.net[11]); }
fn learned(asks: vec4f, lean: vec4f, says: vec4f) -> vec4f {
  let c = saturate(fma(vec4f(asks.w), u.net[3], fma(vec4f(asks.z), u.net[2], fma(vec4f(asks.y), u.net[1], fma(vec4f(asks.x), u.net[0], lean)))));
  return fma(vec4f(c.w), u.net[7], fma(vec4f(c.z), u.net[6], fma(vec4f(c.y), u.net[5], fma(vec4f(c.x), u.net[4], says))));
}
`;
