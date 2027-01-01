/** GUSS, a temporal upscaler for WebGPU. What it is and what it asks of a renderer: README.md; whose ideas it is made of: guss.ts. */
import { GUSS_DEFAULTS, type GussOptions } from './guss.js';

export { GUN_DEPTH, GUSS_DEFAULTS, GUSS_NUMBERS, Guss, KINDS, Overlay, SQUARE, type GussFrame, type GussOptions } from './guss.js';
export { TILES, Tiles, type TileKind } from './gussTiles.js';

/**
 * GUSS 2: squares of the small picture rest by turns where the history can go on, and the large one is drawn square by square, each by
 * a shader of its kind. Its renderer draws the still world's depth first and calls `choose` and `leaveOut`. (`GUSS_DEFAULTS`: GUSS 1.)
 */
export const GUSS_2: GussOptions = { ...GUSS_DEFAULTS, skip: true, tiles: true };
