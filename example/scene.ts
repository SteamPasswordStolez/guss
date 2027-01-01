/**
 * Something to draw: a yard with what an upscaler is good and bad at. Wires and bars thinner than a pixel, a floor that runs to the
 * horizon, bricks, letters, grass in the wind, and boxes that move by themselves. All of it made of numbers, nothing is loaded.
 *
 * What GUSS asks of it (README.md): colours as the screen shows them, in the alpha what each sample is of (`KINDS`), its textures as
 * sharp as in the large picture (`share`), and where what moves by itself was a frame ago (`moves`).
 */
import { KINDS } from '../src/index.js';
import type { Camera, Mat } from './camera.js';

const DEPTH = 'depth24plus';
/** Numbers of a box in the buffer. */
const BOX = 20;
const LOOKS = { plain: 0, floor: 1, brick: 2, windows: 3, sign: 4, mover: 5 };
type Three = readonly [number, number, number];

const WGSL = /* wgsl */ `
struct Look {
  viewProj: mat4x4f, before: mat4x4f, back: mat4x4f,
  eye: vec3f, time: f32,
  // How far the whole picture is laid aside (clip space); the small picture's share of the large one's width; rays to the sun a pixel.
  jitter: vec2f, share: f32, rays: f32,
}
struct Box {
  at: vec3f, look: f32,
  size: vec3f, kind: f32,
  // Cosine and sine of its turn about the upright axis, now and a frame ago, and where it stood then.
  turn: vec2f, turned: vec2f,
  stood: vec3f, spare: f32,
  colour: vec4f,
}
@group(0) @binding(0) var<uniform> u: Look;
@group(0) @binding(1) var<storage, read> boxes: array<Box>;
@group(0) @binding(2) var letters: texture_2d<f32>;
@group(0) @binding(3) var smooth_: sampler;

fn rotate(v: vec3f, t: vec2f) -> vec3f { return vec3f(t.x * v.x + t.y * v.z, v.y, t.x * v.z - t.y * v.x); }
fn aside(p: vec4f) -> vec4f { return vec4f(p.xy + u.jitter * p.w, p.zw); }
fn hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(12.9898, 78.233))) * 43758.5453); }

struct Corner { own: vec3f, normal: vec3f }
fn corner(i: u32) -> Corner {
  var square = array<vec2f, 6>(vec2f(-1.0, -1.0), vec2f(1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, -1.0), vec2f(1.0, 1.0), vec2f(-1.0, 1.0));
  let side = (i / 6u) & 1u;
  let s = f32(side) * 2.0 - 1.0;
  let p = vec3f(s, square[i % 6u] * vec2f(s, 1.0));
  let n = vec3f(s, 0.0, 0.0);
  let axis = i / 12u;
  if (axis == 0u) { return Corner(p, n); }
  if (axis == 1u) { return Corner(p.zxy, n.zxy); }
  return Corner(p.yzx, n.yzx);
}

struct Seen {
  @invariant @builtin(position) at: vec4f,
  @location(0) place: vec3f,
  @location(1) own: vec3f,
  @location(2) @interpolate(flat) normal: vec3f,
  @location(3) @interpolate(flat) which: u32,
}
@vertex fn box(@builtin(vertex_index) i: u32, @builtin(instance_index) which: u32) -> Seen {
  let b = boxes[which];
  let c = corner(i);
  let place = b.at + rotate(c.own * b.size, b.turn);
  return Seen(aside(u.viewProj * vec4f(place, 1.0)), place, c.own * b.size, c.normal, which);
}

/** Whether the sun reaches a point: a ray against the boxes that throw a shadow. */
fn lit(p: vec3f, sun: vec3f) -> f32 {
  for (var i = 0u; i < CASTERS; i++) {
    let t = boxes[i].turn * vec2f(1.0, -1.0);
    let way = 1.0 / rotate(sun, t);
    let middle = -rotate(p - boxes[i].at, t) * way;
    let wide = abs(boxes[i].size * way);
    let near = middle - wide;
    let far = middle + wide;
    if (max(max(near.x, near.y), max(near.z, 0.02)) < min(min(far.x, far.y), far.z)) { return 0.0; }
  }
  return 1.0;
}
/** How much of it the bars of the fence let through: worked out, not asked ray by ray. */
fn bars(p: vec3f) -> f32 {
  let t = (FENCE.x - p.x) / SUN.x;
  let q = p + SUN * t;
  if (t < 0.05 || q.y > 1.5 || q.z > FENCE.y || q.z < FENCE.z) { return 1.0; }
  let away = distance(p, u.eye);
  return 1.0 - lines(vec2f(q.z / FENCE.w - 0.44), vec2f((0.02 * t + 0.0009 * away * away) / FENCE.w), vec2f(0.12)).x;
}
fn sunlight(p: vec3f, n: vec3f) -> f32 {
  let falls = dot(n, SUN);
  if (falls <= 0.0) { return 0.0; }
  // (The sun's disc, a little large: shadows with soft edges.)
  var sum = 0.0;
  for (var k = 0.0; k < u.rays; k += 1.0) {
    let a = k * 2.4;
    let r = 0.014 * sqrt((k + 0.5) / u.rays);
    sum += lit(p + n * 0.01, normalize(SUN + r * (cos(a) * vec3f(0.67, 0.0, -0.74) + sin(a) * vec3f(-0.6, 0.57, -0.56))));
  }
  return falls * sum / u.rays * bars(p);
}

const HAZE = vec3f(0.5, 0.6, 0.72);
/** What the screen shows of a light: tone mapped and in sRGB's steps, as GUSS wants it; and what it is of. */
fn shown(light: vec3f, far: f32, kind: f32) -> vec4f {
  let c = mix(HAZE, light, exp(-far * 0.005));
  return vec4f(pow(c * (1.0 + c * 0.2) / (1.0 + c * 0.9) * 1.25, vec3f(1.0 / 2.2)), kind);
}

/** How much of a stretch round x, w wide, lies on lines of width t, one at every whole number (the mean over a pixel: I. Quilez, "Filterable procedurals"). */
fn lines(x: vec2f, w: vec2f, t: vec2f) -> vec2f {
  let a = x - 0.5 * w;
  let b = x + 0.5 * w;
  return saturate((floor(b) * t + min(fract(b), t) - floor(a) * t - min(fract(a), t)) / w);
}
fn checker(x: vec2f, w: vec2f) -> f32 {
  let c = lines(x * 0.5, w * 0.5, vec2f(0.5));
  return c.x * c.y + (1.0 - c.x) * (1.0 - c.y);
}

@fragment fn boxes_(v: Seen) -> @location(0) vec4f {
  let b = boxes[v.which];
  let flat_ = abs(v.normal);
  let at = select(select(v.own.xy, v.own.xz, flat_.y > 0.5), v.own.zy, flat_.x > 0.5);
  // (A pixel of the large picture, not of the small one: what a mip bias of log2(share) is for a texture.)
  let w = max(abs(dpdx(at)), abs(dpdy(at))) * u.share + 1e-5;
  let words = textureSampleBias(letters, smooth_, vec2f(0.5, 0.5) + vec2f(0.5, -0.5) * v.own.xy / b.size.xy, log2(u.share)).rgb;
  var c = b.colour.rgb;
  switch u32(b.look) {
    case ${LOOKS.floor}: {
      let joint = lines(at, w, vec2f(0.025));
      c *= mix(0.55, 1.0, checker(at, w)) * (1.0 - 0.6 * max(joint.x, joint.y));
    }
    case ${LOOKS.brick}: {
      let brick = vec2f(0.25, 0.085);
      let p = at / brick;
      let q = vec2f(p.x + 0.5 * (floor(p.y) - 2.0 * floor(p.y * 0.5)), p.y);
      let joint = lines(q, w / brick, vec2f(0.05, 0.14));
      let tone = mix(0.75 + 0.5 * hash(floor(q)), 1.0, saturate(2.0 * max(w.x / brick.x, w.y / brick.y)));
      c = mix(c * tone, vec3f(0.5, 0.48, 0.45), max(joint.x, joint.y));
    }
    case ${LOOKS.windows}: {
      let window = vec2f(1.6, 2.2);
      let glass = lines(at / window, w / window, vec2f(0.5, 0.55));
      c = mix(c, vec3f(0.05, 0.07, 0.1), glass.x * glass.y);
    }
    case ${LOOKS.sign}: { if (v.normal.z > 0.5) { c = words; } }
    case ${LOOKS.mover}: { c *= mix(0.25, 1.0, checker(at / 0.14, w / 0.14)); }
    default: {}
  }
  let normal = rotate(v.normal, b.turn);
  let light = c * (sunlight(v.place, normal) * vec3f(1.75, 1.6, 1.35) + vec3f(0.14, 0.18, 0.25) * (0.75 + 0.25 * normal.y));
  return shown(light, distance(v.place, u.eye), b.kind);
}

// Grass: tufts of two squares crossed, most of each cut away. The wind moves it in this shader, and nobody is told where it was.
struct Blade { @builtin(position) at: vec4f, @location(0) uv: vec2f, @location(1) place: vec3f, @location(2) @interpolate(flat) seed: f32 }
@vertex fn grass(@builtin(vertex_index) i: u32, @builtin(instance_index) which: u32) -> Blade {
  let n = f32(which);
  let seed = hash(vec2f(n, 1.0));
  let uv = vec2f(f32(i == 1u || i == 2u || i == 4u || i == 7u || i == 8u || i == 10u), f32(i == 2u || i == 4u || i == 5u || i == 8u || i == 10u || i == 11u));
  let a = seed * 6.28 + select(0.0, 1.57, i > 5u);
  let root = vec3f(-6.6 + 3.2 * hash(vec2f(n, 2.0)), 0.0, 4.0 - 40.0 * hash(vec2f(n, 3.0)));
  let bend = 0.07 * sin(u.time * 2.1 + root.x * 1.7 + root.z) * uv.y * uv.y;
  let place = root + vec3f((uv.x - 0.5) * 0.7 * cos(a) + bend, uv.y * (0.35 + 0.3 * seed), (uv.x - 0.5) * 0.7 * sin(a) + 0.4 * bend);
  return Blade(aside(u.viewProj * vec4f(place, 1.0)), uv, place, seed);
}
@fragment fn blades(v: Blade) -> @location(0) vec4f {
  var out = true;
  for (var k = 0.0; k < 9.0; k += 1.0) {
    let h = hash(vec2f(v.seed * 91.0, k));
    let middle = (k + 0.5 + 0.6 * (h - 0.5)) / 9.0 + (fract(h * 7.0) - 0.5) * 0.3 * v.uv.y * v.uv.y;
    if (v.uv.y < 0.5 + 0.5 * h && abs(v.uv.x - middle) < 0.028 * (1.0 - v.uv.y / (0.5 + 0.5 * h))) { out = false; }
  }
  if (out) { discard; }
  let light = mix(vec3f(0.02, 0.05, 0.015), vec3f(0.17, 0.32, 0.07), v.uv.y) * (0.35 + 1.5 * lit(v.place, SUN));
  return shown(light, distance(v.place, u.eye), ${KINDS.loose});
}

struct Sky { @builtin(position) at: vec4f, @location(0) way: vec4f }
@vertex fn sky(@builtin(vertex_index) i: u32) -> Sky {
  let p = vec2f(f32(i & 1u) * 4.0 - 1.0, f32(i >> 1u) * 4.0 - 1.0);
  return Sky(vec4f(p, 1.0, 1.0), u.back * vec4f(p - u.jitter, 1.0, 1.0));
}
@fragment fn air(v: Sky) -> @location(0) vec4f {
  let way = normalize(v.way.xyz / v.way.w - u.eye);
  let c = mix(HAZE, vec3f(0.07, 0.17, 0.42), pow(saturate(way.y), 0.55)) + vec3f(0.9, 0.7, 0.4) * pow(saturate(dot(way, SUN)), 60.0);
  return shown(c, 0.0, ${KINDS.sky});
}

// Where what moves by itself was a frame ago: texture coordinates from the bottom left, less where it is now, both without the jitter.
struct Moved { @invariant @builtin(position) at: vec4f, @location(0) now: vec3f, @location(1) was: vec3f }
@vertex fn moving(@builtin(vertex_index) i: u32, @builtin(instance_index) which: u32) -> Moved {
  let b = boxes[which];
  let own = corner(i).own * b.size;
  let now = u.viewProj * vec4f(b.at + rotate(own, b.turn), 1.0);
  let was = u.before * vec4f(b.stood + rotate(own, b.turned), 1.0);
  return Moved(aside(now), now.xyw, was.xyw);
}
@fragment fn moved(v: Moved) -> @location(0) vec4f {
  return vec4f(0.5 * (v.was.xy / v.was.z - v.now.xy / v.now.z), 1.0, 1.0);
}
`;

/** Every box: those that move first, then what throws a shadow, then the rest. */
function yard(): { numbers: Float32Array<ArrayBuffer>; movers: number; casters: number; all: number } {
  const list: number[] = [];
  const box = (at: Three, size: Three, colour: Three, look = LOOKS.plain, kind: number = KINDS.solid, turn = 0): number =>
    list.push(...at, look, ...size, kind, Math.cos(turn), Math.sin(turn), Math.cos(turn), Math.sin(turn), ...at, 0, ...colour, 1) / BOX;
  // What moves by itself: placed anew every frame (`place`).
  box([0, 0, 0], [0.5, 0.5, 0.5], [0.9, 0.35, 0.12], LOOKS.mover, KINDS.mover);
  box([0, 0, 0], [0.28, 0.28, 0.28], [0.95, 0.8, 0.2], LOOKS.mover, KINDS.mover);
  box([0, 0, 0], [0.9, 0.5, 0.45], [0.2, 0.55, 0.85], LOOKS.mover, KINDS.mover);
  const movers = box([0, 0, 0], [0.04, 1.3, 0.04], [0.9, 0.9, 0.9], LOOKS.plain, KINDS.mover);
  box([-7, 2.2, -14], [0.2, 2.2, 20], [0.46, 0.2, 0.13], LOOKS.brick);
  box([-2.3, 1.75, -4.5], [1.7, 1.1, 0.04], [0.7, 0.7, 0.68], LOOKS.sign, KINDS.solid, 0.18);
  for (const x of [-3.9, -0.7]) box([x, 0.9, -4.58 - (x + 2.3) * 0.18], [0.05, 0.9, 0.05], [0.2, 0.2, 0.2]);
  for (let k = 0; k < 6; k++) box([8.2, 3.6, 1 - k * 13], [0.09, 3.6, 0.09], [0.3, 0.24, 0.18]);
  const casters = box([-4, 7, -88], [26, 7, 6], [0.62, 0.55, 0.45], LOOKS.windows);
  // Wires: 2 cm thick, along the poles and across the yard.
  for (const y of [6.3, 6.6, 6.9]) box([8.2 + (y - 6.6) * 1.5, y, -32], [0.01, 0.01, 34], [0.05, 0.05, 0.05]);
  for (let k = 0; k < 5; k++) for (const y of [5.9, 6.15]) box([0.6, y, 1 - k * 13], [7.6, 0.01, 0.01], [0.05, 0.05, 0.05]);
  // The fence: bars 2.4 cm thick, a hand's width apart.
  for (const y of [0.15, 1.5]) box([5.5, y, -20], [0.02, 0.025, 25], [0.12, 0.14, 0.13]);
  for (let k = 0; k < 240; k++) box([5.5, 0.78, 4.9 - k * 0.2], [0.012, 0.72, 0.012], [0.12, 0.14, 0.13]);
  const all = box([0, -0.5, -180], [220, 0.5, 220], [0.5, 0.47, 0.42], LOOKS.floor);
  return { numbers: new Float32Array(list), movers, casters, all };
}

/** Where the boxes that move stand at a time (s), and how far they have turned. */
const place = (t: number): [Three, number][] => [
  [[2.4, 1.1, -5], t * 0.9],
  [[2.4 + 1.5 * Math.cos(t * 1.6), 1.1 + 0.3 * Math.sin(t * 2.3), -5 + 1.5 * Math.sin(t * 1.6)], -t * 2],
  [[3.4 * Math.sin(t * 0.55), 0.5, -13], 0],
  [[1.2 + 2 * Math.sin(t * 0.8), 1.3, -8.5], 0],
];

/** What stands on the sign, and smaller copies of it, each pixel the mean of four of the one before. */
function letters(device: GPUDevice): GPUTexture {
  const [w, h, levels] = [1280, 832, 7];
  const texture = device.createTexture({ size: [w, h], mipLevelCount: levels, format: 'rgba8unorm-srgb', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT });
  let canvas = new OffscreenCanvas(w, h);
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#e9e4d6';
  c.fillRect(0, 0, w, h);
  c.fillStyle = '#15181c';
  let y = 20;
  for (const [size, text] of [[190, 'GUSS  67 59 50'], [110, 'a large picture out of'], [84, 'a small one and the ones before'], [60, 'The quick brown fox jumps over the lazy dog'], [44, '0123456789  How vexingly quick daft zebras jump  (&%$#@)'], [32, 'Sphinx of black quartz, judge my vow. Pack my box with five dozen liquor jugs. 1lI| 0O 8B 5S']] as const) {
    y += size * 1.08;
    c.font = `600 ${size}px "Segoe UI", system-ui, sans-serif`;
    c.fillText(text, 48, y, w - 96);
  }
  for (let k = 0; k < 90; k++) c.fillRect(48 + k * 13, y + 34, 1 + k / 15, 60);
  // The quick brown fox of Korean: a squirrel that would like a ride on its old wheel, each of the fourteen consonants once.
  c.font = '600 64px "Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';
  c.fillText('다람쥐 헌 쳇바퀴에 타고파', 48, y + 178, w - 96);
  for (let mipLevel = 0; mipLevel < levels; mipLevel++) {
    device.queue.copyExternalImageToTexture({ source: canvas }, { texture, mipLevel }, [canvas.width, canvas.height]);
    const half = new OffscreenCanvas(canvas.width >> 1, canvas.height >> 1);
    half.getContext('2d')!.drawImage(canvas, 0, 0, half.width, half.height);
    canvas = half;
  }
  return texture;
}

export class Scene {
  private readonly pipes: Record<'first' | 'boxes' | 'grass' | 'sky' | 'moves', GPURenderPipeline>;
  private readonly group: GPUBindGroup;
  private readonly numbers: GPUBuffer;
  private readonly boxes: GPUBuffer;
  private readonly yard = yard();
  private time: number | null = null;
  private before: Mat | null = null;

  /** `samples` a pixel: 4 for a picture drawn in full size, 1 for a small one that is to be made large. */
  constructor(private readonly device: GPUDevice, format: GPUTextureFormat, samples = 1) {
    const both = GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT;
    const layout = device.createBindGroupLayout({
      entries: [
        { binding: 0, visibility: both, buffer: { type: 'uniform' } },
        { binding: 1, visibility: both, buffer: { type: 'read-only-storage' } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, texture: {} },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, sampler: {} },
      ],
    });
    const { numbers, casters } = this.yard;
    const code = `const CASTERS = ${casters}u;\nconst FENCE = vec4f(5.5, 5.0, -43.0, 0.2);\nconst SUN = vec3f(0.4634, 0.7723, 0.4344);\n${WGSL}`;
    const module = device.createShaderModule({ code });
    const pipe = (vs: string, fs: string | null, depthWriteEnabled: boolean, target = format, cullMode: GPUCullMode = 'back'): GPURenderPipeline => device.createRenderPipeline({
      layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
      vertex: { module, entryPoint: vs },
      fragment: fs ? { module, entryPoint: fs, targets: [{ format: target }] } : undefined,
      primitive: { topology: 'triangle-list', cullMode },
      depthStencil: { format: DEPTH, depthWriteEnabled, depthCompare: 'less-equal' },
      multisample: { count: samples },
    });
    this.pipes = {
      first: pipe('box', null, true),
      boxes: pipe('box', 'boxes_', true),
      grass: pipe('grass', 'blades', true, format, 'none'),
      sky: pipe('sky', 'air', false, format, 'none'),
      moves: pipe('moving', 'moved', false, 'rgba16float'),
    };
    this.numbers = device.createBuffer({ size: 224, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.boxes = device.createBuffer({ size: numbers.byteLength, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    device.queue.writeBuffer(this.boxes, 0, numbers);
    const sampler = device.createSampler({ magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear', maxAnisotropy: 4 });
    this.group = device.createBindGroup({ layout, entries: [{ buffer: this.numbers }, { buffer: this.boxes }, letters(device).createView(), sampler].map((resource, binding) => ({ binding, resource })) });
  }

  /**
   * The next picture's view and time (s). `jitter`: how far all of it is laid aside (clip space); `share`: the picture's width as a share
   * of the one that is made of it; `rays`: what a pixel costs.
   */
  look(camera: Camera, time: number, jitter: readonly [number, number], share: number, rays: number): void {
    const { device, yard: { numbers, movers } } = this;
    const last = place(this.time ?? time);
    place(time).forEach(([at, turn], k) => {
      const [stood, turned] = last[k]!;
      numbers.set(at, k * BOX);
      numbers.set([Math.cos(turn), Math.sin(turn), Math.cos(turned), Math.sin(turned), ...stood], k * BOX + 8);
    });
    device.queue.writeBuffer(this.boxes, 0, numbers, 0, movers * BOX);
    device.queue.writeBuffer(this.numbers, 0, new Float32Array([...camera.viewProj, ...(this.before ?? camera.viewProj), ...camera.back, ...camera.eye, time, ...jitter, share, rays]));
    this.time = time;
    this.before = camera.viewProj;
  }

  /** The depth of what stands still. (Not the grass: what is missing here is only drawn a little dearer.) */
  first(pass: GPURenderPassEncoder): void {
    const { movers, all } = this.yard;
    pass.setBindGroup(0, this.group);
    pass.setPipeline(this.pipes.first);
    pass.draw(36, all - movers, 0, movers);
  }

  /** Everything, in its colours. */
  shade(pass: GPURenderPassEncoder): void {
    pass.setBindGroup(0, this.group);
    pass.setPipeline(this.pipes.boxes);
    pass.draw(36, this.yard.all);
    pass.setPipeline(this.pipes.grass);
    pass.draw(12, 2600);
    pass.setPipeline(this.pipes.sky);
    pass.draw(3);
  }

  /** Where what moves by itself was, into a picture of its own (`rgba16float`). */
  moves(pass: GPURenderPassEncoder): void {
    pass.setBindGroup(0, this.group);
    pass.setPipeline(this.pipes.moves);
    pass.draw(36, this.yard.movers);
  }
}
