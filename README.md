# GUSS

*Guided Update Super Sampling*, a temporal upscaler for WebGPU. [한국어](README.ko.md)

The world is drawn small, a fraction of a pixel aside each frame, and one render pass makes the large picture out of it and of the large pictures before it. It is made for graphics cards that **share their memory with the processor** (the ones inside most laptops), where what a pass touches in memory costs more than what it computes. It asks for WebGPU and numbers, no engine: textures and matrices in, a picture out. No dependencies.

There are two of it, in one class:

- **GUSS 1**: one pass over the large picture, after a world drawn small with its depth and its motion vectors.
- **GUSS 2**: besides, squares of 8 x 8 pixels of the small picture are not drawn at all in some frames, where the last picture can go on for a frame or three, and the large picture is drawn square by square, each by a shader of its kind. It asks for the depth of the still world first and two more calls.

![The same moment three ways: stretched, GUSS 2, and drawn in full size](docs/compare.webp)

**[Open the example in your browser](https://steampasswordstolez.github.io/guss/)**: native, stretched, GUSS 1 and GUSS 2, side by side.

*The example in this repository while its camera moves, 1280 x 720, enlarged by two. The last row is what it is bad at: wires thinner than a pixel.*

It was made for [Strikegy](https://strikegy.xyz), a first-person shooter in the browser.

## Try it

```bash
npm install
npm run dev
```

The page draws a yard out of numbers alone (wires, a fence, letters, a floor to the horizon, grass, boxes that move) in full size, stretched, with GUSS 1 and with GUSS 2, and shows what the card takes for each pass where the browser tells. On a laptop with two cards the browser decides which one it gets; Windows lets you choose for each program under Settings, System, Display, Graphics. The page names the card it runs on.

`npm run build` makes the library (`dist/guss.js`, an ES module, and its types), `npm run check` checks the types. It is not on npm: take the folder `src` into your project as it is (it imports nothing but itself), or make a package of it with `npm run build && npm pack`.

## How to use it

This is [example/upscale.ts](example/upscale.ts), shortened:

```ts
import { GUSS_DEFAULTS, GUSS_2, Guss } from 'guss-upscaler';

// The format of the canvas, and GUSS_2 for the second kind.
const guss = new Guss(device, navigator.gpu.getPreferredCanvasFormat(), GUSS_DEFAULTS);

function frame() {
  // Pixels of the large picture and of the small one. True: they are others than before, nothing of the old pictures holds.
  if (guss.resize(w, h, sw, sh)) makeTextures();

  // 1. The world, small. Every frame samples it a fraction of a pixel aside.
  const jitter = guss.jitter();
  scene.look(camera, time, [(-2 * jitter[0]) / sw, (2 * jitter[1]) / sh], sw / w);
  drawWorld(enc, color, depth);

  // 2. Where what moves by itself was a frame ago.
  drawMotion(enc, moves, depth);

  // 3. The large picture.
  guss.pour(enc, {
    screen: context.getCurrentTexture().createView(),
    color, depth, moves, stamp: 1, depthOut: large, jitter,
    toLast: mul(mul(last.viewProj, camera.viewProjInverse), TO_01),
    // (TO_01: a depth of -1 to 1 made one of 0 to 1, for projections that have WebGPU's.)
    eye: [x, y, w],                       // camera.position through last.viewProj
    over: [1 / far - 1 / near, 1 / near],
    fresh: isFirstFrameOrCut,
  });
  device.queue.submit([enc.finish()]);
}
```

GUSS 2 puts two calls between the depth of what stands still and the colours:

```ts
drawDepthOfWhatStandsStill(enc, depth);            // a pass of its own, nothing that moves by itself
guss.choose(enc, depth, color, 0, large);          // picks the squares that rest
const pass = enc.beginRenderPass({ /* color: clear, depth: load */ });
guss.leaveOut(pass);                               // lays a near depth over them: the card's own test does the rest
drawWorld(pass);                                   // depthCompare: 'less-equal'
```

The pass has one colour attachment, of the canvas' format, one sample a pixel and `depth24plus`. Send all of a frame to the card in one `submit`: `pour` writes the frame's numbers, and `choose` reads them. What the first depth leaves out (leaves, grass) is drawn with the rest and may rest as well. Each view needs a `Guss` of its own. The types name those of WebGPU, which TypeScript 6 brings along; before that add `@webgpu/types`. (`color` and `0` in `choose` are only read with `tiles: false`: the last small picture, and which of two taken by turns it is.)

## What it asks of your renderer

| | |
|---|---|
| `color` | The small picture **as the screen shows it**: exposed, tone mapped and in sRGB's steps, 8 bits a channel, in the canvas' format (not an `-srgb` one). There is no exposure to hand over. Its alpha says what each sample is of, see below. |
| `depth` | The small picture's, WebGPU's 0 (near) to 1 (far), not reversed, `depth24plus` for GUSS 2. Cleared to 1, and only sky stays there. What is nearer than 0.3 (`GUN_DEPTH`) counts as a first-person layer that hides the world: with an ordinary projection that is whatever is within 1.4 times the near plane. |
| jitter | `guss.jitter()` is in pixels of the small picture, to the right and down: that far from its middle each pixel is sampled. So clip space moves by `-2 x / width` and `+2 y / height`. Everything else you hand over is without it. |
| textures | Read as sharply as in the large picture: a mip bias of `log2(small width / large width)`. |
| `moves` | `rgba16float`, as large as the small picture, written only where something shows that **moves by itself**. Red and green: where that point was a frame ago less where it is now, as a share of the picture, x to the right and **y up** (half the difference of the two positions in normalised device coordinates). Blue: the stamp. Alpha: 1. The camera's own movement is found from the depth. `null` if nothing moves. |
| `stamp` | The number in blue. Cleared every frame, it is always 1. Who counts it up instead (1 to 2047) need not clear. |
| `toLast` | The matrix from this frame's clip space to the last one's, both without jitter, by columns. It takes a depth of **-1 to 1**; with a projection of 0 to 1 put `z / 2 + w / 2` in front of it, as the example does. |
| `eye` | Where the camera is now, seen through the last frame's matrix: its x, y and w. |
| `over` | Two numbers that make one over the distance (along the view) out of a depth: `depth * over[0] + over[1]`. In metres, as `eye` is: some of the numbers go by them. |
| `depthOut` | A depth texture as large as the large picture. It is written along with it, for what you draw over it in full size: smoke, glass, particles. GUSS 2 reads it again in the next frame. |
| `fresh` | True for the first frame and after a cut. |

The small picture's alpha (`KINDS`): `sky` 1/16, `solid` 1/8, `cut` 1/4 (leaves and the like, cut out), `loose` 7/16 (moves but does not say so, grass in the wind: it is remembered for a shorter time), `swaying` 5/8 and `mover` 3/4 (they say where they were, in `moves`). If you have none of this, pass the options with `kinds: false`: then every pixel asks `moves`.

It needs no feature of the card and no limit beyond WebGPU's own, but the whole of that: in the compatibility mode (`featureLevel: 'compatibility'`) it does not run. `timestamp-query` is used if you pass `timing`.

### The options

`GUSS_DEFAULTS` is GUSS 1 and `GUSS_2` is GUSS 2. The single switches are there to take it apart and see what each part is worth, and not all of them reach every shader:

| | GUSS 1, one pass | by squares (`tiles`, so GUSS 2 too) |
|---|---|---|
| `learned`, `kinds` | yes | every kind of square that was drawn in the frame (`face`, `bumpy`, `edge`, `rest`) |
| `cubic`, `cross`, `deep`, `sky`, `keen`, `dither`, `half` | yes | the kind `rest` alone: all of the first picture after a beginning or a cut, later the squares along the edge of a first-person layer. The other kinds have these parts built in, in whole precision |
| `rests`, `counts`, `holds`, `young`, `thin`, `swift` | no | with `skip`: which squares rest, and how their pixels go on |

So with GUSS 2 `keen: false` does not make the picture softer, nor `half: true` the pass quicker. `half` counts where the device was made with the feature `shader-f16`; elsewhere it is left out.

For a weapon in the hands there is `Overlay`: it draws something at four samples a pixel in a small picture of its own and lays it over the large one. Put the weapon's depth into the small picture first, at less than 0.3, and nothing behind it is drawn; what it hides goes on by itself and shows again when it is gone.

## What it brings and what it costs

All of these were measured **in our game**, not in the example: the map Iron Gate at the medium preset, drawn at 67 % of the width and height. Yours will differ.

Milliseconds a frame while the camera turns, on a street with the weapon in the hands / on a square:

| | Intel UHD 630, 1728 x 972 | Nvidia GTX 1660 Ti, 1920 x 1080 |
|---|---|---|
| full size | 25.6 / 20.5 | 3.2 / 2.7 |
| the temporal upscaler the game had before | 23.3 / 18.6 | 2.3 / 2.0 |
| **GUSS 2** (on the GTX without resting squares) | **19.7 / 15.7** | 2.4 / 1.9 |

Of this GUSS 2 itself is about 6.3 ms on the UHD 630 (on the square, turning): 5.4 for the large picture, 0.5 for sorting its squares, 0.4 for choosing which rest.

Flicker (in steps of 255, less is better) and sharpness (1: the same frame drawn sixteen times over in full size), 1920 x 1080 at 67 %, on an RTX 3060:

| | full size, 4 samples a pixel | the upscaler before | GUSS 2 |
|---|---|---|---|
| street, walking | 1.11, 1.15 | 1.46, 0.83 | 1.49, 0.93 |
| street, looking round | 1.28, 1.15 | 1.31, 0.84 | 1.25, 0.94 |
| street, standing still | 0 | 0.12, 0.91 | 0.18, 1.04 |
| square, walking | 0.96, 1.16 | 1.26, 0.81 | 1.32, 0.89 |
| square, looking round | 1.06, 1.16 | 1.10, 0.83 | 1.03, 0.90 |
| square, standing still | 0 | 0.11, 0.90 | 0.14, 1.00 |

## What it is not good at

- **A still picture flickers** a little more than one drawn in full size, which doesn't at all (the table above).
- While the picture moves it is about a fifth less sharp than in full size at 67 %, about a quarter at 50 %.
- **GUSS 2's gain is on integrated cards.** On a GTX 1660 Ti it takes about what the game's other upscaler does, and there you would use GUSS 1, or its squares without the rests: `{ ...GUSS_DEFAULTS, tiles: true }`.
- It costs what it costs however cheap your world is. Where drawing the world takes a few milliseconds on an integrated card, nothing is won.
- Wires and bars thinner than a pixel of the small picture come apart when the camera moves past them. While it only turns they hold but grow pale, with GUSS 2 unevenly; in a still picture they are whole.
- What moves and tells nobody (shadows that wander, water, moving textures) is found by its colours alone and comes a little late. What is seen through belongs over the large picture, not into the small one.
- No phone and no Apple card has run it yet.
- A frame drawn twice by GUSS 2 is not the same to the last bit. Where two squares that were drawn meet across a corner of one that rests, both reach over the corner, and which of them is the last there is left to the card: about a hundred pixels of 1280 x 720. Against the truth it makes no difference, but a test that compares pictures has to allow for it. GUSS 1 comes out the same.
- 8 bits a channel in and out: no HDR.
- The API is not frozen: a minor version may change it.

## What was learned

How much this frame's sample counts, how far the history is trusted where it is out of range, how long it is remembered and how much of what lies between the samples goes in: numbers picked by hand say that, and while the picture moves, and along the edges of things in a still one too, a very small net moves them a little, pixel by pixel. It looks at differences of brightness and says no colour. It is four cells and 64 numbers ([src/gussNumbers.ts](src/gussNumbers.ts)), worked out right in the shader:

- what goes in, of each pixel: how wide the range of its neighbours' brightness is, how far the sample lies from the history, how far the history lies out of the range, how far off the pixel's middle the sample fell; and of its square: how fast the picture moves, and what stood there (something the samples missed, an edge, a surface);
- what comes out: a little more or less of each of the four above.

It was fitted to the pass itself, written once more as a compute shader that also works out its slopes, on some 300 pieces of 192 x 192 pixels from seven maps of our game (walking, running, looking round, standing, wind, running soldiers), against the same frames drawn sixteen times over in full size. That code feeds on pictures only the game can draw, so it is not in this repository. It was fitted at 67 % alone: one set of 64 numbers serves all three scales, and the source has it three times.

**It knows our game, not your scene.** On moving pieces of the game's frames, in the copy of the pass it was fitted with, it was 4 % less wrong and flickered 9 % less than the learned tables whose place it took; against no learning at all we have not measured it there. In this repository's example, which it has never seen, the picture is nearer to the truth **without** it. In dB (PSNR, more is better) against the same frames at 36 samples a pixel, with the net / with its 64 numbers set to 0, at 1280 x 720 on a GTX 1660 Ti, each the mean of 18 frames:

| | 67 % | 59 % | 50 % |
|---|---|---|---|
| GUSS 1, the example's camera | 31.5 / 32.1 | 31.2 / 31.6 | 30.7 / 31.0 |
| GUSS 1, four times as fast | 31.9 / 32.0 | 31.5 / 31.5 | 30.8 / 30.8 |
| GUSS 1, standing still | 33.5 / 34.1 | 33.0 / 33.5 | 32.2 / 32.6 |
| GUSS 2, the example's camera | 31.4 / 31.9 | 31.2 / 31.5 | 30.6 / 30.7 |
| GUSS 2, four times as fast | 31.8 / 31.8 | 31.3 / 31.3 | 30.6 / 30.5 |
| GUSS 2, standing still | 33.3 / 34.0 | 32.8 / 33.3 | 31.9 / 32.1 |

What it gives there is calm: standing still the picture flickers about a fifth less with it. So try `learned: false` on scenes of your own, and look.

## Whose ideas these are

Methods, no code of theirs; the full list, with what each is for, stands at the head of [src/guss.ts](src/guss.ts), [src/gussTiles.ts](src/gussTiles.ts) and [src/gussRests.ts](src/gussRests.ts). B. Karis (SIGGRAPH 2014) and L. Pedersen (GDC 2016) for the history and how it is held to the neighbours; M. Drobot (SIGGRAPH 2014 and 2020); AMD's documentation of FidelityFX Super Resolution 2; J. Jimenez (SIGGRAPH 2014 and 2016); T. Laakso et al. (1996) for the filter; M. Irani and S. Peleg (1991) for back-projection; ARM's Neural Super Sampling (2025) for learning weights and not colours; Epic's TSR; G. Wihlidal (GDC 2017) and L. Yang et al. (I3D 2019) for leaving squares out; R. El Garawany (SIGGRAPH 2016) for a shader a kind of square.

There is no code of FSR, XeSS, DLSS or any other upscaler in it.

## Licence

[MIT](LICENSE), © 2026-2027 GlitchedSpell.
