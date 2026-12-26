# Tornado

Steer a tornado across a farm. It flattens the wheat, strips the trees, drinks the pond and steals the houses.

## ▶ [PLAY IT NOW](https://xbtnoah.github.io/tornado/)

Opens in your browser, on a computer or a phone. Nothing to install.

[![Tornado](media/tornado.gif)](https://xbtnoah.github.io/tornado/)

Or download `index.html` and double-click it. It is one file and it works offline.

## Controls

| Do this | And this happens |
|---|---|
| Drag on the field | The tornado follows |
| Right-drag, or two fingers | Look around |
| Scroll, or pinch | Zoom |
| `L` | Lightning strike |
| `X` | X-ray: see the wind as lines |
| `M` | Sound |
| `H` | Hide the buttons for a clean picture |

**Record 12 s** saves a video of your tornado, with sound. Computers only.

## Try this

- Draw a crop circle in the wheat.
- Steal every house in the village.
- Find the cows. Then apologise to the cows.

## Make your own

The full prompt is in [PROMPT.md](PROMPT.md). Paste it into any model and compare.

To change this one, edit `src/main.js` and rebuild:

```bash
npm install
npm run build
```

Good places to start: `MOOD` for the colours, `HOUSES` and `COWS` for what gets stolen, `rad()` in `src/glsl.js` for the shape of the funnel.

## How it works

Everything is code: no 3D models, no image files. The funnel is ray-marched through 3D noise. The leaves, the water, the straw and the x-ray lines all follow the same `axis()` and `rad()` functions, so they stay glued to it.

It was inspired by an Opus 5.6 vs GPT-6.3 Astra tornado video. It is a new build, not the code from that video.

Sounds are real CC0 recordings, listed in [audio/CREDITS.md](audio/CREDITS.md). Code is MIT.
