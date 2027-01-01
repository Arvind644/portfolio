---
title: "How I Built a Scroll-Driven 3D Portfolio with Three.js and Astro"
publishedAt: 2027-01-01
description: "One cloud of 22,000 particles that turns into a new shape as you scroll. The full technique, with code you can run."
slug: "3d-portfolio-threejs-astro"
isPublish: true
tags: ["threejs", "webgl", "astro"]
---

The homepage of this site is one cloud of 22,000 particles. At the top it spells my name. As you scroll, the same particles become stacked layers, an infinity loop, a neural network, and a globe with the companies I've worked for.

![The homepage, with the name ARVIND made of particles](/img/posts/3d-portfolio-hero.webp)

It looks like a lot is going on, but the idea is small: **store every shape as a list of points, and let the GPU blend between two lists.** This post builds a working version with two shapes, then covers what it took to make it fast, and two bugs that taught me something.

I built the site with Claude Code, and researched other 3D portfolios first. The lesson from the good ones was to pick one technique and make it mean something, which is why each shape here stands for the section it sits behind.

## The setup

You need a canvas fixed behind the page, and one section per shape:

```html
<canvas id="scene"></canvas>
<main>
  <section data-shape="text">...</section>
  <section data-shape="infinity">...</section>
</main>
```

```css
#scene { position: fixed; inset: 0; width: 100vw; height: 100vh; }
main { position: relative; }
section { min-height: 100vh; }
```

Install three.js with `npm install three`, then set up the scene. Everything from here goes in one script.

```ts
import * as THREE from "three";

const COUNT = 22000;
const canvas = document.querySelector<HTMLCanvasElement>("#scene")!;
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true });
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 50);
camera.position.z = 10;

function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
}
resize();
addEventListener("resize", resize);
```

## Step 1: turn shapes into points

A shape is a `Float32Array` with an x, y and z for each particle. For an infinity loop, that's a formula plus a little randomness to give it thickness:

```ts
function infinity() {
  const points = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const t = Math.random() * Math.PI * 2;
    const d = 1 + Math.sin(t) ** 2;
    const spread = () => (Math.random() - 0.5) * 0.35;
    points[i * 3] = (2.6 * Math.cos(t)) / d + spread();
    points[i * 3 + 1] = (2.8 * Math.sin(t) * Math.cos(t)) / d + spread();
    points[i * 3 + 2] = Math.sin(t) * 0.6 + spread();
  }
  return points;
}
```

Text needs no formula and no 3D font. Draw the word on a hidden 2D canvas, read the pixels back, and place particles where there is ink:

```ts
function text(value: string) {
  const size = 200;
  const ctx = document.createElement("canvas").getContext("2d")!;
  ctx.font = `800 ${size}px sans-serif`;
  ctx.canvas.width = ctx.measureText(value).width;
  ctx.canvas.height = size * 1.4;
  // Resizing a canvas resets it, so set the font again
  ctx.font = `800 ${size}px sans-serif`;
  ctx.textBaseline = "middle";
  ctx.fillText(value, 0, ctx.canvas.height / 2);

  const { data, width, height } = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height);
  const ink: [number, number][] = [];
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (data[(y * width + x) * 4 + 3] > 128) ink.push([x, y]);
    }
  }

  const points = new Float32Array(COUNT * 3);
  for (let i = 0; i < COUNT; i++) {
    const [x, y] = ink[Math.floor(Math.random() * ink.length)];
    points[i * 3] = (x / width - 0.5) * 7;
    points[i * 3 + 1] = ((height / 2 - y) / width) * 7;
    points[i * 3 + 2] = (Math.random() - 0.5) * 0.3;
  }
  return points;
}
```

If you use a web font, wait for `document.fonts.load()` first. Otherwise the canvas quietly draws your word in a fallback font.

## Step 2: blend on the GPU

Moving 22,000 points in JavaScript every frame is slow. Instead, send the GPU both shapes once, and change a single number, `uMix`, from 0 to 1.

```ts
const shapes = [text("HELLO"), infinity()].map((points) => new THREE.BufferAttribute(points, 3));

const geometry = new THREE.BufferGeometry();
geometry.setAttribute("position", shapes[0]);
geometry.setAttribute("aTo", shapes[1]);
geometry.setAttribute(
  "aSeed",
  new THREE.BufferAttribute(Float32Array.from({ length: COUNT * 3 }, Math.random), 3)
);

const material = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  uniforms: {
    uMix: { value: 0 },
    uSize: { value: 30 * renderer.getPixelRatio() },
  },
  vertexShader: /* glsl */ `
    attribute vec3 aTo, aSeed;
    uniform float uMix, uSize;
    void main() {
      // Each particle leaves at its own moment
      float m = smoothstep(aSeed.x * 0.45, aSeed.x * 0.45 + 0.55, uMix);
      vec3 p = mix(position, aTo, m);

      // Scatter while in flight: 0 at both ends, 1 halfway
      float flight = m * (1.0 - m) * 4.0;
      p += flight * 0.6 * sin(p.yzx * 1.7 + aSeed * 6.283);

      vec4 view = modelViewMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * view;
      gl_PointSize = uSize / -view.z;
    }`,
  fragmentShader: /* glsl */ `
    void main() {
      float d = length(gl_PointCoord - 0.5);
      gl_FragColor = vec4(1.0, 0.89, 0.76, smoothstep(0.5, 0.28, d));
    }`,
});

const cloud = new THREE.Points(geometry, material);
cloud.frustumCulled = false;
scene.add(cloud);
```

Two lines do most of the visual work. Giving each particle a random start makes the shape *dissolve* instead of sliding across as a block. The `flight` term pushes particles off their straight path, but only mid-journey, so both shapes stay crisp.

## Step 3: connect it to scroll

I expected to need a scroll library here. I didn't. This counts how many sections have come into view, as a decimal, so `1.5` means halfway between shape 1 and shape 2:

```ts
const sections = [...document.querySelectorAll<HTMLElement>("[data-shape]")];

function progress() {
  return sections.slice(1).reduce((total, section) => {
    const top = section.getBoundingClientRect().top;
    const entered = (innerHeight * 0.85 - top) / (innerHeight * 0.7);
    return total + Math.min(1, Math.max(0, entered));
  }, 0);
}
```

The change happens as a section enters the screen, and then the shape holds still while you read.

Finally, the loop. The position eases towards the scroll target instead of jumping to it, which is what makes a mouse wheel feel smooth:

```ts
let current = progress();
let last = performance.now();

function frame(now: number) {
  const delta = Math.min((now - last) / 1000, 0.1);
  last = now;
  current += (progress() - current) * (1 - Math.exp(-5 * delta));

  const from = Math.min(Math.floor(current), shapes.length - 2);
  geometry.setAttribute("position", shapes[from]);
  geometry.setAttribute("aTo", shapes[from + 1]);
  material.uniforms.uMix.value = current - from;

  cloud.rotation.y = Math.sin(now / 2000) * 0.25;
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

That's the whole effect. To add a shape, write another function, add it to the `shapes` list, and add a section. Swapping attributes is cheap, because each shape is uploaded to the GPU only once.

## Two bugs worth knowing about

**Half of Russia disappeared.** The globe places particles on land using a small grid that I generated from [Natural Earth](https://www.naturalearthdata.com/) map data. Two rows near the Arctic came out empty. Russia's outline crosses the 180° line, where longitude jumps from 180 to -180, so the "is this point inside the shape?" test saw an edge running across the entire world. The fix was to unwrap each outline first, so longitude keeps counting past 180.

**The globe wouldn't face you.** Clicking a place should turn it to the centre of the globe, but it always stopped too far to the right. The rotation was correct. The globe sits to the right of the camera, so you see it slightly from the side. I had to turn it a little further, towards the camera:

```js
const angle = -Math.atan(globe.position.x / camera.position.z);
```

![The globe, with company locations marked in orange](/img/posts/3d-portfolio-globe.webp)

## Making it fast, and fair

A 3D site that drains your battery or hides the content isn't a good portfolio. What helped:

- **Load three.js separately.** It's about 137 KB compressed, so I load it with a dynamic `import()`. The text appears without waiting for it.
- **Cap the pixel ratio.** Drawing at a phone's full 3x resolution costs far more than it shows. I stop at 1.75, or 1.5 on small screens.
- **Use fewer particles on phones.** 10,000 is plenty on a small screen.
- **Respect reduced motion.** If a visitor has `prefers-reduced-motion` on, the shapes don't spin, drift or fly.
- **Plan for no WebGL.** If the scene can't start, the page still has all its text, and the globe is replaced by a flat map.

On my laptop's integrated Intel graphics, the homepage runs at 59 frames per second.

Keep the content in normal HTML, too. The canvas is only decoration behind it, so search engines and screen readers get the full page.

## Try it

Start with the two shapes above, then swap in your own. Formulas are good for loops and spheres, and the text trick works for anything you can draw on a canvas, including a logo.

You can see the finished version on [the homepage](/), and the [full source is on GitHub](https://github.com/Arvind644/portfolio).
