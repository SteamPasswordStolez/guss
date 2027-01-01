# Changelog

## 2.0.1 (2027-01-01)

Two faults found in a review of 2.0.0, and what turned up when we looked for more of the kind.

- GUSS 2 forgot where something had moved. Many pixels mark their square in one pass for the next frame's choice, the last of them had the word, and a pixel that was only new wiped out the mark of one that moved: in the example three squares in ten with something moving in them lost it, and squares beside them rested that should have been drawn. Each mark has a place of its own now, where everybody writes the same. Four frames repeated 150 times each give the same marks every time, and every one that any pixel made. In the example the picture within 24 pixels of what moves is 0.2 % nearer to the truth; the time is the same (UHD 630, 1728 x 972: 5.50 ms for choosing, sorting and the large picture, before and after).
- `half: true` on a device without `shader-f16`: with `tiles` nothing was drawn. It is whole precision there now, as it was without `tiles`, and `guss.options` says so.
- `kinds: false` asks nothing more of the small picture's alpha. Two places still did.
- `choose` without `tiles` went on with pictures that had been replaced by others of the same size.
- README: which options reach which shader, what the learned numbers are worth outside our game, that distances are in metres, and that GUSS 2 is not the same to the last bit when a frame is drawn twice.

## 2.0.0 (2027-01-01)

The first public version, taken out of the game it was made for.

- GUSS 1: the large picture in one render pass, out of a small one and the large ones before it.
- GUSS 2: squares of the small picture rest by turns, and the large one is drawn square by square, each by a shader of its kind.
- `Overlay`, for a first-person weapon drawn at four samples a pixel.
- An example in plain WebGPU.
