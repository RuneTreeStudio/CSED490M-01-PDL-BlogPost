# CSED490M-01-PDL-BlogPost

The role &amp; geometry of ReLU activation

**Counting the pieces** is an interactive BlogPost on how a one-layer ReLU
network cuts the plane into flat pieces with straight lines.

**[Read the BlogPost here →](https://runetreestudio.github.io/CSED490M-01-PDL-BlogPost/)**

[![The "Sculpting a surface" section: a six-neuron network, its output as a faceted bowl, and the same lines seen from above](docs/preview.png)](https://runetreestudio.github.io/CSED490M-01-PDL-BlogPost/)

## How to run it locally

Clone the repo and serve from the root folder:

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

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

## AI Collaboration

This BlogPost was developped with help of AI agents, please find the detailed [AI collaboration report here](docs/AI%20Collaboration%20Report.pdf)