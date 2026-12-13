# The Cat Is Innocent — Roomba King

[![make.fun](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c.svg)](https://make.fun)
[![rank](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/hioraeriska/cat-is-innocent-roomba-king/rank.svg)](https://make.fun)
[![reward](https://make.fun/badge/u-ikancesi-one-image-the-cat-is-innocent-12088b7c/hioraeriska/cat-is-innocent-roomba-king/reward.svg)](https://make.fun)

A single deterministic image entry for [make.fun](https://make.fun):
the cat sits like a king atop a robot vacuum, crown crooked, paws
neatly together, eyes wide with innocence — while the vacuum drags a
red table runner behind it, and at the far end of the runner lies the
one piece of evidence: a tipped blue vase with its flowers spilled.
The roomba did it, obviously.

## How it works

`main.ts` renders the scene procedurally to a 1024×1024 PNG with no
external assets and no randomness: every run produces the identical
image, byte for byte.

## Run

```bash
node main.ts
```

Output is written to the directory given by `MAKEFUN_OUTPUT_DIR`
(falling back to `/output`).
