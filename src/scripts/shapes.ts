import { worldGrid } from "@/data/worldGrid";

/**
 * Every shape is a list of [x, y, z, w] points, one per particle.
 * w picks the colour: 1 = accent, 0 = base, -1 = dimmed base.
 * Shapes fit in a radius of about 1, except text, which is 1 unit wide.
 */
export type LatLng = { lat: number; lng: number };

const TAU = Math.PI * 2;
const rand = (min = 0, max = 1) => min + Math.random() * (max - min);
const pick = <T>(list: T[]) => list[Math.floor(Math.random() * list.length)];

const build = (count: number, point: (i: number) => number[]) => {
  const out = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) out.set(point(i), i * 4);
  return out;
};

export const onSphere = ({ lat, lng }: LatLng, r = 1) => {
  const phi = (lat * Math.PI) / 180;
  const theta = (lng * Math.PI) / 180;
  return [
    Math.cos(phi) * Math.sin(theta) * r,
    Math.sin(phi) * r,
    Math.cos(phi) * Math.cos(theta) * r,
  ];
};

export const text = (count: number, value: string, font: string) => {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  const size = 200;
  ctx.font = `800 ${size}px ${font}`;
  canvas.width = Math.ceil(ctx.measureText(value).width) + 20;
  canvas.height = size * 1.4;
  ctx.font = `800 ${size}px ${font}`;
  ctx.textBaseline = "middle";
  ctx.fillText(value, 10, canvas.height / 2);

  const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const filled: number[][] = [];
  let top = height;
  let bottom = 0;
  for (let y = 0; y < height; y += 2) {
    for (let x = 0; x < width; x += 2) {
      if (data[(y * width + x) * 4 + 3] > 128) {
        filled.push([x, y]);
        top = Math.min(top, y);
        bottom = Math.max(bottom, y);
      }
    }
  }
  const middle = (top + bottom) / 2;

  return build(count, (i) => {
    const [x, y] = filled.length ? pick(filled) : [0, 0];
    // A bright front face, with dimmer points behind it for thickness
    const front = i % 10 < 7;
    return [
      (x + rand(0, 2)) / width - 0.5,
      (middle - y + rand(0, 2)) / width,
      front ? 0 : rand(-0.09, 0),
      // Accent colour rises from the foot of the letters
      front ? Math.max(0, (y - top) / (bottom - top) + rand(-0.25, 0.15)) ** 2 : -0.8,
    ];
  });
};

/** Three stacked slabs: interface, server, database */
export const stack = (count: number) => {
  const half = 0.85;
  return build(count, (i) => {
    const layer = i % 3;
    const y = (1 - layer) * 0.62;
    if (Math.random() < 0.28) {
      const edge = rand(-half, half);
      const side = pick([-half, half]);
      const [x, z] = Math.random() < 0.5 ? [edge, side] : [side, edge];
      return [x, y + rand(-0.06, 0.06), z, 1];
    }
    const cells = 26;
    const snap = () => (Math.floor(rand(0, cells)) / (cells - 1)) * 2 * half - half;
    const x = snap();
    const z = snap();
    const raised = Math.abs(x) < 0.45 && Math.abs(z) < 0.45;
    return [x, y + (raised ? 0.06 : 0), z, raised ? 1 : 0];
  });
};

/** The DevOps loop, one half in each colour */
export const infinity = (count: number) =>
  build(count, () => {
    const t = rand(0, TAU);
    const d = 1 + Math.sin(t) ** 2;
    const a = rand(0, TAU);
    const r = 0.17 * Math.sqrt(rand(0.55, 1));
    return [
      (1.2 * Math.cos(t)) / d + Math.cos(a) * r * 0.6,
      (1.35 * Math.sin(t) * Math.cos(t)) / d + Math.sin(a) * r,
      Math.sin(t) * 0.3 + Math.cos(a) * r,
      Math.cos(t) > 0 ? 1 : 0,
    ];
  });

/** Layers of nodes, with particles strung along the connections */
export const network = (count: number) => {
  const layers = [5, 8, 8, 4].map((nodes, l) =>
    Array.from({ length: nodes }, (_, n) => {
      const angle = (n / nodes) * TAU + l * 0.5;
      const radius = nodes > 5 ? 0.85 : 0.55;
      return [(l - 1.5) * 0.72, Math.sin(angle) * radius, Math.cos(angle) * radius];
    })
  );
  const nodes = layers.flat();
  return build(count, () => {
    if (Math.random() < 0.38) {
      const [x, y, z] = pick(nodes);
      const [dx, dy, dz] = onSphere(
        { lat: (Math.asin(rand(-1, 1)) * 180) / Math.PI, lng: rand(0, 360) },
        0.075
      );
      return [x + dx, y + dy, z + dz, 1];
    }
    const l = Math.floor(rand(0, layers.length - 1));
    const from = pick(layers[l]);
    const to = pick(layers[l + 1]);
    const t = Math.random();
    return [...from.map((v, k) => v + (to[k] - v) * t), -0.35];
  });
};

const isLand = ({ lat, lng }: LatLng) => {
  const { rows, step, north, west } = worldGrid;
  const row = rows[Math.round((north - lat) / step)];
  return row?.[Math.round((lng - west + 360) % 360 / step)] === "#";
};

export const globe = (count: number, places: LatLng[]) =>
  build(count, (i) => {
    if (places.length && i % 12 === 0) {
      const { lat, lng } = pick(places);
      const spread = 1.9 * Math.sqrt(Math.random());
      const angle = rand(0, TAU);
      const stretch = Math.cos((lat * Math.PI) / 180);
      return [
        ...onSphere(
          {
            lat: lat + Math.sin(angle) * spread,
            lng: lng + (Math.cos(angle) * spread) / stretch,
          },
          rand(1, 1.09)
        ),
        1,
      ];
    }
    const wantLand = i % 10 < 8;
    let point: LatLng;
    do {
      point = { lat: (Math.asin(rand(-1, 1)) * 180) / Math.PI, lng: rand(-180, 180) };
    } while (wantLand && !isLand(point));
    return [...onSphere(point), wantLand ? 0 : -1];
  });

/** A wide floor; the shader makes it roll */
export const wave = (count: number) =>
  build(count, () => [
    rand(-9, 9),
    0,
    rand(-7, 4),
    Math.random() < 0.06 ? 1 : -0.3,
  ]);
