/** The page round it: buttons, the camera's way, and the scene drawn in one of four ways (upscale.ts is the one that matters). */
import { Bilinear } from './bilinear.js';
import { camera, type Camera } from './camera.js';
import { Clock } from './clock.js';
import { Scene } from './scene.js';
import { Upscaled } from './upscale.js';

/** What is picked: by the buttons, or in the address (`?way=guss2&share=50&camera=still`). */
const query = new URLSearchParams(location.search);
const picked = { way: 'guss2', share: '67', camera: 'moves', world: 'costly', left: 'none', ...Object.fromEntries(query) };
type Key = keyof typeof picked;
/** `?frames=240`: so many frames of a sixtieth of a second each, then it stands still, and every way shows the same moment. */
const most = Number(query.get('frames') ?? Infinity);

const at = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = at<HTMLCanvasElement>('screen');
const split = at<HTMLInputElement>('split');

async function start(): Promise<void> {
  // (It is for the card that shares memory with the processor: that one is asked for. `?fast`: the other one, where there are two.)
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: query.has('fast') ? 'high-performance' : 'low-power' });
  if (!adapter) throw new Error('This browser has no WebGPU, or no graphics card to run it on.');
  const device = await adapter.requestDevice({ requiredFeatures: adapter.features.has('timestamp-query') ? ['timestamp-query'] : [] });
  device.addEventListener('uncapturederror', (e) => console.error(e.error.message));
  const format = navigator.gpu.getPreferredCanvasFormat();
  const context = canvas.getContext('webgpu')!;
  context.configure({ device, format, alphaMode: 'opaque', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_DST });
  at('card').textContent = `${adapter.info.vendor} ${adapter.info.architecture}`;

  const full = new Scene(device, format, 4);
  const small = new Scene(device, format);
  const bilinear = new Bilinear(device, format);
  const clock = new Clock(device);
  const silent = { of: () => undefined, submit: (enc: GPUCommandEncoder) => device.queue.submit([enc.finish()]) } as unknown as Clock;
  let guss: { upscaled: Upscaled; way: string } | null = null;

  /** Pictures that are made anew when their size changes. */
  const kept = new Map<string, GPUTexture>();
  const picture = (name: string, w: number, h: number, pictureFormat: GPUTextureFormat, sampleCount = 1): GPUTexture => {
    let t = kept.get(name);
    if (t?.width !== w || t.height !== h) {
      t?.destroy();
      t = device.createTexture({ size: [w, h], format: pictureFormat, sampleCount, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | (sampleCount === 1 && pictureFormat === format ? GPUTextureUsage.COPY_SRC : 0) });
      kept.set(name, t);
    }
    return t;
  };

  /** The scene as it is, straight into a picture: of one sample a pixel, or the mean of four. */
  const plain = (enc: GPUCommandEncoder, scene: Scene, target: GPUTextureView, size: readonly [number, number], samples: number, time: Clock): void => {
    const view = samples > 1 ? picture('four', ...size, format, samples).createView() : target;
    const depth = picture(`depth${samples}`, ...size, 'depth24plus', samples).createView();
    const first = enc.beginRenderPass({ colorAttachments: [], depthStencilAttachment: { view: depth, depthLoadOp: 'clear', depthClearValue: 1, depthStoreOp: 'store' }, timestampWrites: time.of('world') });
    scene.first(first);
    first.end();
    const pass = enc.beginRenderPass({
      colorAttachments: [{ view, resolveTarget: samples > 1 ? target : undefined, loadOp: 'clear', storeOp: samples > 1 ? 'discard' : 'store' }],
      depthStencilAttachment: { view: depth, depthLoadOp: 'load', depthStoreOp: 'discard' },
      timestampWrites: time.of('world'),
    });
    scene.shade(pass);
    pass.end();
  };

  const draw = (way: string, screen: GPUTextureView, size: [number, number], eye: Camera, now: number, time: Clock): void => {
    const share = Number(picked.share) / 100;
    const rays = picked.world === 'costly' ? 6 : 1;
    if (way.startsWith('guss')) {
      if (guss?.way !== way) {
        guss?.upscaled.dispose();
        guss = { upscaled: new Upscaled(device, format, way === 'guss2'), way };
      }
      return guss.upscaled.draw(screen, size, share, small, eye, now, rays, time);
    }
    const enc = device.createCommandEncoder();
    if (way === 'native') {
      full.look(eye, now, [0, 0], 1, rays);
      plain(enc, full, screen, size, 4, time);
    } else {
      const own = [Math.round(size[0] * share), Math.round(size[1] * share)] as const;
      const target = picture('small', ...own, format).createView();
      small.look(eye, now, [0, 0], share, rays);
      plain(enc, small, target, own, 1, time);
      bilinear.stretch(enc, target, screen, time.of('stretch'));
    }
    time.submit(enc);
  };

  const buttons = [...document.querySelectorAll<HTMLButtonElement>('button[data-key]')];
  const show = (): void => {
    for (const b of buttons) b.classList.toggle('on', picked[b.dataset.key as Key] === b.value);
    document.body.classList.toggle('split', picked.left !== 'none');
    clock.clear();
  };
  for (const b of buttons) b.onclick = () => { picked[b.dataset.key as Key] = b.value; show(); };
  show();

  let [frames, walked, then, since] = [0, 0, performance.now(), performance.now()];
  const frame = (now: number): void => {
    const step = most < Infinity ? 1 / 60 : Math.min((now - then) / 1000, 0.1);
    then = now;
    if (picked.camera === 'moves') walked += step;
    const time = most < Infinity ? frames / 60 : now / 1000;
    const size: [number, number] = [Math.max(8, Math.round(canvas.clientWidth * devicePixelRatio)), Math.max(8, Math.round(canvas.clientHeight * devicePixelRatio))];
    if (canvas.width !== size[0] || canvas.height !== size[1]) [canvas.width, canvas.height] = size;
    const eye = camera([0.9 * Math.sin(walked * 0.27), 1.7, 4 - 2 * Math.sin(walked * 0.19)], 0.16 * Math.sin(walked * 0.37), 0.04, 1, size[0] / size[1]);
    const screen = context.getCurrentTexture();
    draw(picked.way, screen.createView(), size, eye, time, clock);
    // Another way to its left: drawn by itself, and so much of it laid over. (Its time is not counted.)
    const left = Math.round(size[0] * Number(split.value));
    if (picked.left !== 'none' && left > 0) {
      const other = picture('other', ...size, format);
      draw(picked.left, other.createView(), size, eye, time, silent);
      const enc = device.createCommandEncoder();
      enc.copyTextureToTexture({ texture: other }, { texture: screen }, [left, size[1]]);
      device.queue.submit([enc.finish()]);
    }
    if (++frames % 30 === 0) {
      const all = [...clock.ms].reduce((sum, [, v]) => sum + v, 0);
      at('told').textContent = `${size[0]} x ${size[1]}, ${((30 * 1000) / (now - since)).toFixed(0)} frames a second\n` + (clock.ms.size ? `${[...clock.ms].map(([name, v]) => `${name} ${v.toFixed(2)}`).join('  ')}\nthe card's passes together: ${all.toFixed(1)} ms` : 'this browser does not tell what the card takes');
      since = now;
    }
    if (frames < most) requestAnimationFrame(frame);
    else document.body.dataset.done = 'yes';
  };
  // (H: nothing but the picture.)
  window.onkeydown = (e) => { if (e.key === 'h') document.body.classList.toggle('bare'); };
  split.oninput = () => document.body.style.setProperty('--split', split.value);
  requestAnimationFrame(frame);
}

start().catch((e: Error) => { at('told').textContent = e.message; });
