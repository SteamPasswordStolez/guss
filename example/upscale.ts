/** How GUSS is called, all of it: a renderer that draws a scene small and has the large picture made. */
import { GUSS_2, GUSS_DEFAULTS, Guss } from '../src/index.js';
import { FAR, NEAR, mul, type Camera, type Mat } from './camera.js';
import type { Clock } from './clock.js';
import type { Scene } from './scene.js';

/** Clip space whose depth goes from -1 to 1 (what `toLast` is asked in) to that of WebGPU, 0 to 1. */
const TO_01: Mat = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.5, 0, 0, 0, 0.5, 1];

export class Upscaled {
  private readonly guss: Guss;
  private views: { color: GPUTextureView; depth: GPUTextureView; moves: GPUTextureView; large: GPUTextureView } | null = null;
  private textures: GPUTexture[] = [];
  /** The last picture's camera; null: there is none to go on from. */
  private last: Camera | null = null;

  /** `two`: GUSS 2, which leaves squares of the small picture out. `format`: the screen's, and the small picture's too. */
  constructor(private readonly device: GPUDevice, private readonly format: GPUTextureFormat, private readonly two: boolean) {
    this.guss = new Guss(device, format, two ? GUSS_2 : GUSS_DEFAULTS);
  }

  draw(screen: GPUTextureView, [w, h]: readonly [number, number], share: number, scene: Scene, camera: Camera, time: number, rays: number, clock: Clock): void {
    const { guss, two, device } = this;
    const [sw, sh] = [Math.round(w * share), Math.round(h * share)];
    // Other sizes: other pictures, and nothing of the old ones holds.
    if (guss.resize(w, h, sw, sh) || !this.views) this.make(w, h, sw, sh);
    const { color, depth, moves, large } = this.views!;

    // 1. The world, small. Each frame samples it a fraction of a pixel aside (px of the small picture, right and down).
    const jitter = guss.jitter();
    scene.look(camera, time, [(-2 * jitter[0]) / sw, (2 * jitter[1]) / sh], share, rays);
    const enc = device.createCommandEncoder();
    const first = enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: depth, depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'store' }, timestampWrites: clock.of('world') });
    scene.first(first);
    first.end();
    // (GUSS 2 picks the squares that rest by the still world's depth...)
    if (two) guss.choose(enc, depth, color, 0, large, clock.of('choose'));
    const world = enc.beginRenderPass({
      colorAttachments: [{ view: color, loadOp: 'clear', storeOp: 'store' }],
      depthStencilAttachment: { view: depth, depthLoadOp: 'load', depthStoreOp: 'store' },
      timestampWrites: clock.of('world'),
    });
    // (... and lays a near depth over them, so that the card's own test leaves out what would be drawn there.)
    if (two) guss.leaveOut(world);
    scene.shade(world);
    world.end();

    // 2. Where what moves by itself was a frame ago. (Cleared every time here, so every pixel written in this frame has a 1 in blue. Who
    // writes the frame's number there instead, and gives it as `stamp`, need not clear.)
    const motion = enc.beginRenderPass({
      colorAttachments: [{ view: moves, loadOp: 'clear', storeOp: 'store' }],
      depthStencilAttachment: { view: depth, depthReadOnly: true },
      timestampWrites: clock.of('motion'),
    });
    scene.moves(motion);
    motion.end();

    // 3. The large picture, out of these and of the large ones before.
    const before = this.last ?? camera;
    const [x, y, z] = camera.eye;
    const m = before.viewProj;
    guss.pour(enc, {
      screen, color, depth, moves, stamp: 1, depthOut: large, jitter,
      toLast: mul(mul(before.viewProj, camera.back), TO_01),
      eye: [m[0]! * x + m[4]! * y + m[8]! * z + m[12]!, m[1]! * x + m[5]! * y + m[9]! * z + m[13]!, m[3]! * x + m[7]! * y + m[11]! * z + m[15]!],
      over: [1 / FAR - 1 / NEAR, 1 / NEAR],
      fresh: !this.last,
      timing: clock.of('pour'),
      sorting: two ? clock.of('sort') : undefined,
    });
    // (All of it in one `submit`: `pour` has written this frame's numbers, and `choose` reads them too.)
    clock.submit(enc);
    this.last = camera;
  }

  private make(w: number, h: number, sw: number, sh: number): void {
    this.textures.forEach((t) => t.destroy());
    const usage = GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING;
    const [color, depth, moves, large] = this.textures = [
      this.device.createTexture({ size: [sw, sh], format: this.format, usage }),
      this.device.createTexture({ size: [sw, sh], format: 'depth24plus', usage }),
      this.device.createTexture({ size: [sw, sh], format: 'rgba16float', usage }),
      this.device.createTexture({ size: [w, h], format: 'depth24plus', usage }),
    ] as [GPUTexture, GPUTexture, GPUTexture, GPUTexture];
    this.views = { color: color.createView(), depth: depth.createView(), moves: moves.createView(), large: large.createView() };
    this.last = null;
  }

  dispose(): void {
    this.guss.dispose();
    this.textures.forEach((t) => t.destroy());
  }
}
