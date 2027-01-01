import {
  BufferAttribute,
  BufferGeometry,
  GLSL3,
  Matrix4,
  PerspectiveCamera,
  Points,
  Quaternion,
  RawShaderMaterial,
  Scene,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderer,
  Euler,
} from "three";
import * as shapes from "./shapes";

type ShapeName = "name" | "stack" | "infinity" | "network" | "globe" | "wave" | "quote" | "hello";

type Look = {
  base: string;
  accent: string;
  alpha: number;
  /** How much the far side darkens, 0 to 1 */
  depth: number;
  /** Particle size multiplier */
  size?: number;
};

const LOOKS: Record<ShapeName, Look> = {
  name: { base: "#ffe3c2", accent: "#ff7a4d", alpha: 0.95, depth: 0, size: 1.4 },
  stack: { base: "#8fb8ff", accent: "#ffe3c2", alpha: 0.9, depth: 0.45 },
  infinity: { base: "#ff7a4d", accent: "#7fe0c3", alpha: 0.85, depth: 0.5 },
  network: { base: "#c9a6ff", accent: "#ffd28a", alpha: 0.9, depth: 0.55 },
  globe: { base: "#9fc4ff", accent: "#ff7a4d", alpha: 0.95, depth: 0.94 },
  wave: { base: "#8fb8ff", accent: "#ff7a4d", alpha: 0.42, depth: 0 },
  quote: { base: "#ff7a4d", accent: "#ffe3c2", alpha: 0.4, depth: 0 },
  hello: { base: "#ffe3c2", accent: "#ff7a4d", alpha: 0.95, depth: 0, size: 1.4 },
};

const vertexShader = /* glsl */ `
precision highp float;
uniform mat4 projectionMatrix, viewMatrix, uFromMatrix, uToMatrix;
uniform vec3 uFromBase, uFromAccent, uToBase, uToAccent;
uniform vec4 uLook; // alpha from/to, depth from/to
uniform vec2 uWave, uPointer, uScale;
uniform float uMix, uTime, uIntro, uSize, uPush;
in vec4 position, aTo, aSeed;
out vec4 vColor;

vec3 roll(vec3 p, float amount) {
  p.y += amount * (sin(p.x * .8 + uTime * .5) * .35 + cos(p.z * 1.1 + p.x * .3 - uTime * .7) * .3);
  return p;
}
vec3 tint(vec3 base, vec3 accent, float w) { return mix(base, accent, max(w, 0.)); }

void main() {
  // Each particle leaves at its own moment, so shapes dissolve, not slide
  float m = smoothstep(aSeed.x * .45, aSeed.x * .45 + .55, uMix);
  vec3 a = (uFromMatrix * vec4(roll(position.xyz, uWave.x), 1.)).xyz;
  vec3 b = (uToMatrix * vec4(roll(aTo.xyz, uWave.y), 1.)).xyz;
  vec3 p = mix(a, b, m);

  float flight = m * (1. - m) * 4.;
  vec3 phase = aSeed.yzw * 6.283;
  p += flight * .6 * vec3(
    sin(p.y * 1.7 + phase.x + uTime * .5),
    cos(p.x * 1.4 + phase.y + uTime * .4),
    sin(p.x + phase.z));
  p += .012 * sin(uTime * 1.3 + phase);

  float arrive = smoothstep(aSeed.x * .5, aSeed.x * .5 + .5, uIntro);
  p = mix((aSeed.yzw - .5) * vec3(18., 11., 9.), p, arrive);

  vec2 away = p.xy - uPointer;
  float push = uPush * exp(-dot(away, away) * 3.);
  p += vec3(normalize(away + 1e-4) * push * .45, push * .5);

  float w = mix(position.w, aTo.w, m);
  float shade = mix(1. - mix(uLook.z, uLook.w, m), 1., smoothstep(-.9, 1.1, p.z));
  float alpha = mix(uLook.x, uLook.y, m) * shade * (1. + min(w, 0.) * .72);
  vColor = vec4(mix(tint(uFromBase, uFromAccent, position.w), tint(uToBase, uToAccent, aTo.w), m), alpha * arrive);

  vec4 view = viewMatrix * vec4(p, 1.);
  gl_Position = projectionMatrix * view;
  gl_PointSize = uSize * mix(uScale.x, uScale.y, m) * (.65 + aSeed.y * .7 + max(w, 0.) * .25) / -view.z;
}`;

const fragmentShader = /* glsl */ `
precision highp float;
in vec4 vColor;
out vec4 color;
void main() {
  float d = length(gl_PointCoord - .5);
  float a = smoothstep(.5, .28, d) * vColor.a;
  if (a < .01) discard;
  color = vec4(vColor.rgb, a);
}`;

const rgb = (hex: string) =>
  new Vector3(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255));
const clamp = (v: number, min = 0, max = 1) => Math.min(max, Math.max(min, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export default async function startScene(canvas: HTMLCanvasElement) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const small = Math.min(innerWidth, innerHeight) < 700;
  const count = small ? 10000 : 22000;

  // Throws when WebGL is unavailable; the caller shows the flat fallback
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: false });
  renderer.sortObjects = false;
  let ratio = Math.min(devicePixelRatio, small ? 1.5 : 1.75);

  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-display") || "sans-serif";
  await Promise.race([
    document.fonts.load(`800 100px ${family}`).catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);

  const placeButtons = [...document.querySelectorAll<HTMLElement>("[data-globe-place]")];
  const places = placeButtons.map((el) => ({
    lat: Number(el.dataset.lat),
    lng: Number(el.dataset.lng),
  }));

  const makers: Record<ShapeName, () => Float32Array> = {
    name: () => shapes.text(count, "ARVIND", family),
    stack: () => shapes.stack(count),
    infinity: () => shapes.infinity(count),
    network: () => shapes.network(count),
    globe: () => shapes.globe(count, places),
    wave: () => shapes.wave(count),
    quote: () => shapes.text(count, "“", family),
    hello: () => shapes.text(count, "SAY HI", family),
  };

  const sections = [...document.querySelectorAll<HTMLElement>("[data-shape]")];
  const stops = (sections.length ? sections : [document.body]).map((el) => {
    const name = (el.dataset.shape ?? "wave") as ShapeName;
    const { base, accent, alpha, depth, size = 1 } = LOOKS[name];
    return {
      el,
      name,
      side: el.dataset.side ?? "center",
      points: new BufferAttribute(makers[name](), 4),
      base: rgb(base),
      accent: rgb(accent),
      alpha,
      depth,
      size,
    };
  });
  type Stop = (typeof stops)[number];

  const geometry = new BufferGeometry();
  geometry.setAttribute(
    "aSeed",
    new BufferAttribute(Float32Array.from({ length: count * 4 }, Math.random), 4)
  );

  const u = {
    uFromMatrix: { value: new Matrix4() },
    uToMatrix: { value: new Matrix4() },
    uFromBase: { value: new Vector3() },
    uFromAccent: { value: new Vector3() },
    uToBase: { value: new Vector3() },
    uToAccent: { value: new Vector3() },
    uLook: { value: new Vector4() },
    uWave: { value: new Vector2() },
    uScale: { value: new Vector2(1, 1) },
    uPointer: { value: new Vector2(99, 99) },
    uMix: { value: 0 },
    uTime: { value: 0 },
    uIntro: { value: reduced ? 1 : 0 },
    uSize: { value: 1 },
    uPush: { value: 0 },
  };
  const points = new Points(
    geometry,
    new RawShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: u,
      glslVersion: GLSL3,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    })
  );
  points.frustumCulled = false;
  const scene = new Scene();
  scene.add(points);

  const camera = new PerspectiveCamera(35, 1, 0.1, 50);
  camera.position.z = 10;

  let W = 1;
  let H = 1;
  let wide = true;
  const resize = () => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    H = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
    W = H * camera.aspect;
    wide = innerWidth >= 768;
    u.uSize.value = ratio * innerHeight * (small ? 0.042 : 0.034);
  };
  resize();
  addEventListener("resize", resize);

  // Pointer, in world units on the z = 0 plane
  const pointer = { x: 0, y: 0, px: -999, py: -999, inside: false };
  const look = { x: 0, y: 0 };
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    pointer.px = e.clientX;
    pointer.py = e.clientY;
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = 1 - (e.clientY / innerHeight) * 2;
    pointer.inside = true;
  });
  document.documentElement.addEventListener("pointerleave", () => (pointer.inside = false));

  // Globe: spins slowly until a place is chosen or a marker is hovered
  const spin = { x: 0.35, y: 1.6 };
  const label = document.querySelector<HTMLElement>("[data-globe-label]");
  let chosen = -1;
  let hovered = -1;
  let shown = -1;
  const choose = (i: number) => {
    chosen = i;
    placeButtons.forEach((el, k) => el.setAttribute("aria-pressed", String(k === i)));
  };
  placeButtons.forEach((el, i) => {
    el.addEventListener("click", () => choose(chosen === i ? -1 : i));
  });

  const position = new Vector3();
  const rotation = new Euler();
  const quaternion = new Quaternion();
  const facing = new Quaternion();
  const scale = new Vector3();
  const place = (stop: Stop, time: number, target: Matrix4) => {
    const r = wide ? Math.min(W * 0.2, H * 0.34) : Math.min(W * 0.36, H * 0.2);
    const x = wide ? { left: -0.23, right: 0.23 }[stop.side] ?? 0 : 0;
    position.set(x * W, wide ? 0 : H * 0.2, 0);
    scale.setScalar(r);
    rotation.set(look.y * 0.15, look.x * 0.3, 0);

    switch (stop.name) {
      case "name":
      case "hello":
        position.set(0, H * (wide ? 0.14 : 0.16), 0);
        scale.setScalar(Math.min(W * 0.86, 10.5));
        rotation.set(-look.y * 0.14, look.x * 0.22, 0);
        break;
      case "quote":
        position.set(0, 0, -1);
        scale.setScalar(W * (wide ? 0.85 : 1));
        break;
      case "wave":
        position.set(0, -H * 0.36, 0);
        scale.setScalar(1);
        rotation.set(0.12, look.x * 0.06, 0);
        break;
      case "stack":
        rotation.set(0.5 + look.y * 0.1, 0.7 + time * 0.18 + look.x * 0.3, 0);
        break;
      case "infinity":
        if (!wide) scale.multiplyScalar(0.9);
        rotation.set(0.15 + look.y * 0.2, Math.sin(time * 0.4) * 0.55 + look.x * 0.3, 0);
        break;
      case "network":
        rotation.set(time * 0.16, -0.45 + look.x * 0.4, 0);
        break;
      case "globe":
        rotation.set(spin.x, spin.y, 0);
        scale.setScalar(r * (wide ? 1.12 : 1));
        break;
    }
    quaternion.setFromEuler(rotation);
    if (stop.name === "globe") {
      // It sits off-centre, so turn its front towards the camera
      rotation.set(Math.atan(position.y / camera.position.z), -Math.atan(position.x / camera.position.z), 0);
      quaternion.premultiply(facing.setFromEuler(rotation));
    }
    return target.compose(position, quaternion, scale);
  };

  const marker = new Vector3();
  const updateLabel = (stop: Stop | undefined, matrix: Matrix4, visible: boolean) => {
    if (!label) return;
    const spots = places.map((p) => {
      marker.fromArray(shapes.onSphere(p, 1.09)).applyMatrix4(matrix);
      const front = marker.z > 0.15;
      marker.project(camera);
      return {
        x: ((marker.x + 1) / 2) * innerWidth,
        y: ((1 - marker.y) / 2) * innerHeight,
        front,
      };
    });

    hovered = -1;
    if (visible && stop && pointer.inside) {
      let best = 26;
      spots.forEach((s, i) => {
        const d = Math.hypot(s.x - pointer.px, s.y - pointer.py);
        if (s.front && d < best) [best, hovered] = [d, i];
      });
    }

    const active = hovered >= 0 ? hovered : chosen;
    const on = visible && active >= 0 && spots[active].front;
    label.classList.toggle("is-on", on);
    if (!on) return;
    if (shown !== active) {
      shown = active;
      const { globePlace = "", names = "" } = placeButtons[active].dataset;
      label.replaceChildren(
        ...[globePlace, ...names.split("|")].map((line, i) => {
          const p = document.createElement(i ? "span" : "strong");
          p.textContent = line;
          return p;
        })
      );
    }
    const left = clamp(spots[active].x + 16, 8, innerWidth - label.offsetWidth - 8);
    label.style.transform = `translate(${left}px, ${spots[active].y + 12}px)`;
  };

  // Where we are in the list of shapes: 1.5 is halfway from shape 1 to 2
  const progress = () => {
    let p = 0;
    for (let i = 1; i < stops.length; i++) {
      p += clamp((innerHeight * 0.85 - stops[i].el.getBoundingClientRect().top) / (innerHeight * 0.7));
    }
    return p;
  };

  let current = progress();
  let index = -1;
  let last = performance.now();
  let time = 0;
  let frames = 0;
  let slow = 0;

  // On phones the text sits over the shape, so fade it once you read on
  const alphaOf = (stop: Stop) => {
    if (wide || stop.name === "wave" || stop.name === "quote") return stop.alpha;
    const read = clamp(-stop.el.getBoundingClientRect().top / (innerHeight * 0.4));
    return stop.alpha * lerp(1, 0.2, read);
  };

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    const delta = (now - last) / 1000;
    last = now;
    const dt = Math.min(delta, 0.1);
    const ease = (speed: number) => (reduced ? 1 : 1 - Math.exp(-speed * dt));

    // Drop resolution once if the device can't keep up
    if (ratio > 1 && frames < 150 && delta < 0.5) {
      frames++;
      if (frames > 30 && delta > 0.03) slow++;
      if (slow > 50) {
        ratio = 1;
        frames = 150;
        resize();
      }
    }

    if (!reduced) {
      time += dt;
      u.uIntro.value = Math.min(1, u.uIntro.value + dt / 2.2);
      look.x = lerp(look.x, pointer.inside ? pointer.x : 0, ease(3));
      look.y = lerp(look.y, pointer.inside ? pointer.y : 0, ease(3));
      u.uPointer.value.set((pointer.x * W) / 2, (pointer.y * H) / 2);
    }
    u.uTime.value = time;

    const target = progress();
    current = reduced ? Math.round(target) : lerp(current, target, ease(5));
    const i = clamp(Math.floor(current + 1e-3), 0, Math.max(0, stops.length - 2));
    const from = stops[i];
    const to = stops[Math.min(i + 1, stops.length - 1)];
    if (i !== index) {
      index = i;
      geometry.setAttribute("position", from.points);
      geometry.setAttribute("aTo", to.points);
      u.uFromBase.value = from.base;
      u.uFromAccent.value = from.accent;
      u.uToBase.value = to.base;
      u.uToAccent.value = to.accent;
      u.uScale.value.set(from.size, to.size);
      u.uWave.value.set(Number(from.name === "wave"), Number(to.name === "wave"));
    }
    const mix = clamp(current - i);
    u.uMix.value = mix;
    u.uLook.value.set(alphaOf(from), alphaOf(to), from.depth, to.depth);

    if (chosen >= 0) {
      const { lat, lng } = places[chosen];
      const goal = (-lng * Math.PI) / 180;
      const turn = Math.atan2(Math.sin(goal - spin.y), Math.cos(goal - spin.y));
      spin.y += turn * ease(4);
      spin.x = lerp(spin.x, (lat * Math.PI) / 180, ease(4));
    } else if (hovered < 0 && !reduced) {
      spin.y += dt * 0.16;
      spin.x = lerp(spin.x, 0.35, ease(1));
    }

    place(from, time, u.uFromMatrix.value);
    place(to, time, u.uToMatrix.value);

    const near = mix < 0.5 ? from : to;
    const settled = mix < 0.15 || mix > 0.85;
    const onGlobe = near.name === "globe" && settled;
    updateLabel(
      onGlobe ? near : undefined,
      mix < 0.5 ? u.uFromMatrix.value : u.uToMatrix.value,
      onGlobe && alphaOf(near) > 0.5
    );
    // Keep the globe still under the cursor so its markers can be hovered
    const push = pointer.inside && !reduced && near.name !== "globe" && near.name !== "quote" ? 1 : 0;
    u.uPush.value = lerp(u.uPush.value, push, ease(5));

    renderer.render(scene, camera);
  };
  requestAnimationFrame(frame);
}
