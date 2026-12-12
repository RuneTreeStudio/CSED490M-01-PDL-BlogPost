# CSED490M-01-PDL-BlogPost

The role &amp; geometry of ReLU activation

**Counting the pieces** is an interactive blog post on how a one-layer ReLU
network cuts the plane into flat pieces with straight lines.

**[Read the blog post here →](https://runetreestudio.github.io/CSED490M-01-PDL-BlogPost/)**

[![The "Sculpting a surface" section: a six-neuron network, its output as a faceted bowl, and the same lines seen from above](docs/preview.png)](https://runetreestudio.github.io/CSED490M-01-PDL-BlogPost/)

## Run it locally

The page uses native ES modules, which browsers will not load from `file://`.
Serve the folder instead:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

## Publish

There is no build step. On GitHub: **Settings → Pages → Deploy from a branch →
`main` / root**. The empty `.nojekyll` file tells Pages to serve the files as they are.

## Layout

```
index.html            the story's text and figure markup
favicon.svg
css/
  tokens.css          colours, type scale, spacing; responsive density lives here
  base.css            reset, type, inline maths (.m, .code, .binom, .marker)
  layout.css          the scroll of sections, the two-column spread, the trail
  controls.css        tasks, replies, buttons, segmented choices, the slider, the theme switch
  figures.css         every figure: plan, lift, network, ReLU, line, chart, census
  motion.css          section rise, marker draw-in, small flourishes; reduced-motion
js/
  main.js             entry point: builds pages, binds figures, wires observers
  lib/                dom helpers, theme colours, size cache, the frame loop
  math/               geometry engine, starting arrangements, the one-input model
  figures/            each figure's drawing plus its pointer / keyboard handling
  story/              page state, captions & replies, controls, morphs, the cover
  ui/                 scroll reveal and section tracking, the treasure-map trail, the theme switch
```

### How rendering works

- One `requestAnimationFrame` loop (`js/lib/loop.js`) drives every redraw and
  animation, and sleeps when nothing moves.
- Changes mark only the views they affect (`invalidate(page, V.lift)`), so a
  turning surface doesn't rebuild the network diagram or caption every frame.
- Sections far off screen aren't drawn until they come near the viewport.
- Element sizes come from one shared `ResizeObserver`, so drawing never forces
  a synchronous layout.
- When lines change wholesale (adding a neuron, switching arrangement, moving
  the D slider, bowl ↔ ridges), they glide to their new places
  (`js/story/morph.js`); counts and tasks update immediately.
