import * as THREE from 'three';
import { clamp, smoothstep } from './utils.js';

export const WORLD_HALF = 15;
export const WORLD_SIZE = 30;
export const HEIGHT_MIN = -3.0;
export const HEIGHT_MAX = 4.5;
export const HEIGHT_RES = 256;

export const PLATEAU_HEIGHT = 1.85;
export const HOUSE_X = 1.0;
export const HOUSE_Z = 0.4;

function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

function valueNoise(x, y) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash2(xi, yi);
  const b = hash2(xi + 1, yi);
  const c = hash2(xi, yi + 1);
  const d = hash2(xi + 1, yi + 1);
  return a * (1 - u) * (1 - v) + b * u * (1 - v) + c * (1 - u) * v + d * u * v;
}

export function fbm(x, y) {
  return (
    0.55 * valueNoise(x, y) +
    0.3 * valueNoise(x * 2.1 + 5.2, y * 2.1 + 1.3) +
    0.15 * valueNoise(x * 4.3 + 9.1, y * 4.3 + 7.7)
  );
}

function baseHeight(x, z) {
  const r = Math.hypot(x, z);
  // Main dome — shoreline lands around r ≈ 7
  let h = 3.55 * Math.exp(-(r * r) / 54.0) - 1.35;
  // A couple of soft knolls so the silhouette is not a perfect circle
  h += 0.55 * Math.exp(-((x + 3.0) ** 2 + (z + 2.6) ** 2) / 8.0);
  h += 0.42 * Math.exp(-((x - 4.2) ** 2 + (z - 1.6) ** 2) / 7.0);
  // Rolling noise
  const n = fbm(x * 0.35 + 3.1, z * 0.35 - 1.7) - 0.5;
  h += n * 0.85;
  // Drop off into the sea beyond the island
  h -= smoothstep(8.5, 14.5, r) * 1.4;
  return h;
}

export function islandHeight(x, z) {
  const d = Math.hypot(x - HOUSE_X, z - HOUSE_Z);
  const blend = 1 - smoothstep(2.0, 3.4, d);
  return baseHeight(x, z) * (1 - blend) + PLATEAU_HEIGHT * blend;
}

function slopeAt(x, z) {
  const e = 0.2;
  const dx = (islandHeight(x + e, z) - islandHeight(x - e, z)) / (2 * e);
  const dz = (islandHeight(x, z + e) - islandHeight(x, z - e)) / (2 * e);
  return Math.hypot(dx, dz);
}

function distToSegment(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz;
  const t = clamp(((px - ax) * abx + (pz - az) * abz) / len2, 0, 1);
  return Math.hypot(px - (ax + abx * t), pz - (az + abz * t));
}

export function createTerrain(gradientMap) {
  const seg = 150;
  const geo = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, seg, seg);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const cSand = new THREE.Color('#f0deb0');
  const cWet = new THREE.Color('#d8c48f');
  const cUnder = new THREE.Color('#a2a87e');
  const cGrassA = new THREE.Color('#7fcb5f');
  const cGrassB = new THREE.Color('#62b357');
  const cGrassC = new THREE.Color('#4f9e51');
  const cRock = new THREE.Color('#9c9891');
  const cPath = new THREE.Color('#dcc290');
  const col = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = islandHeight(x, z);
    pos.setY(i, y);

    if (y < 0) {
      col.copy(cUnder).lerp(cWet, clamp((y + 1.4) / 1.4, 0, 1) * 0.6);
    } else if (y < 0.55) {
      col.copy(cWet).lerp(cSand, smoothstep(0.03, 0.42, y));
    } else {
      const n = fbm(x * 0.6 + 11.3, z * 0.6 - 7.1);
      col.copy(cGrassB).lerp(cGrassA, smoothstep(0.25, 0.75, n));
      col.lerp(cGrassC, smoothstep(1.9, 3.2, y) * 0.7);

      // Dirt path from the house porch down to the dock
      const pd = distToSegment(x, z, 1.5, 2.2, 1.8, 6.2);
      const pm = (1 - smoothstep(0.2, 0.48, pd)) * smoothstep(0.5, 0.72, y);
      col.lerp(cPath, pm * 0.88);

      // Rocky faces on steep slopes
      const rm = smoothstep(0.62, 1.12, slopeAt(x, z)) * 0.85 * (1 - pm);
      col.lerp(cRock, rm);

      // Soft sand → grass transition just above the beach
      col.lerp(cSand, 1 - smoothstep(0.55, 0.85, y));
    }

    colors[i * 3] = col.r;
    colors[i * 3 + 1] = col.g;
    colors[i * 3 + 2] = col.b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();

  const material = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap });
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = 'terrain';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/** Island heightmap given to the water shader (for shallow tint + shore foam). */
export function createHeightTexture() {
  const res = HEIGHT_RES;
  const data = new Uint8Array(res * res * 4);
  for (let j = 0; j < res; j++) {
    const z = -WORLD_HALF + ((j + 0.5) / res) * WORLD_SIZE;
    for (let i = 0; i < res; i++) {
      const x = -WORLD_HALF + ((i + 0.5) / res) * WORLD_SIZE;
      const v = Math.round(clamp((islandHeight(x, z) - HEIGHT_MIN) / (HEIGHT_MAX - HEIGHT_MIN), 0, 1) * 255);
      const k = (j * res + i) * 4;
      data[k] = v;
      data[k + 1] = v;
      data[k + 2] = v;
      data[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, res, res, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** First z (at the given x) where the ground dips below the waterline. */
export function findShoreZ(x, from = 4.4, to = 12) {
  for (let z = from; z < to; z += 0.04) {
    if (islandHeight(x, z) < 0.1) return z;
  }
  return 7.2;
}
