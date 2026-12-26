# Build your own with any model

Paste this into Claude Opus 5.6, GPT-6.3 Astra or whatever you use. It describes this project.

```
Build a tornado I can steer, as one HTML file that opens with a double click.
Use Three.js, bundled into the file. No downloaded models, no image files. Write everything in code.

Scene: a farm at dusk. Golden wheat, a round grove of red autumn trees, a pond,
a small village with lit windows, a windmill and a few cows. Dark clouds above.

The tornado:
- Ray-march the funnel through 3D noise. Thin at the ground, wide at the clouds, slowly swaying.
- One shared function gives its centre and radius at any height. Everything that spins uses it.
- I drag on the field and it follows with some weight, the top lagging behind the base.

What it touches must react:
- Wheat bends in rings around it and stays flat behind it, so I can draw crop circles.
- Trees lose their leaves. The leaves wrap around the funnel like one red ribbon.
- Over the pond it pulls up a column of white water.
- Houses shake, lose the roof, then fly around the funnel and crash. Cows fly too.
  After a while everything grows back.

Lightning: branching bolts around the funnel that light up the whole scene for a moment.
Thunder plays at the same moment as the flash.

X-ray button: a glowing line wipes across the screen. Behind it the same scene is drawn
as cyan lines, with the wind shown as moving streamlines.

Controls: size, spin, lightning, dusk or day, strike, x-ray, sound, record, hide.
It must work on a phone and lower its own resolution on slow machines.

Before you call it done: render the wheat, the forest, the pond, the village and the x-ray view.
Look at each picture, name what looks fake, fix it, and look again.
```

Then change one thing: snow instead of wheat, a city instead of a farm, fire instead of wind.
