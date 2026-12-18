import * as THREE from 'three';
import { PartBatch, toon, transformGeometry } from './utils.js';
import { islandHeight, findShoreZ } from './terrain.js';

const TREES = [
  { x: -3.2, z: -1.0, s: 1.12, type: 'round', shade: 'A', rot: 0.4 },
  { x: -4.0, z: 1.4, s: 0.95, type: 'pine', shade: 'B', rot: 1.1 },
  { x: -2.0, z: 3.2, s: 1.0, type: 'round', shade: 'C', rot: 2.0 },
  { x: 4.8, z: 2.4, s: 0.86, type: 'round', shade: 'B', rot: 0.9 },
  { x: 4.4, z: -1.3, s: 1.05, type: 'pine', shade: 'A', rot: 0.2 },
  { x: 2.0, z: -3.9, s: 1.02, type: 'round', shade: 'C', rot: 1.7 },
  { x: -1.2, z: -4.2, s: 0.95, type: 'pine', shade: 'B', rot: 2.5 },
  { x: -4.0, z: -2.3, s: 0.8, type: 'round', shade: 'A', rot: 0.1 },
  { x: 4.4, z: 1.0, s: 0.75, type: 'round', shade: 'C', rot: 3.0 },
  { x: -1.1, z: 4.5, s: 0.78, type: 'pine', shade: 'C', rot: 1.3 },
  { x: 0.7, z: -4.4, s: 0.7, type: 'round', shade: 'B', rot: 2.2 },
  { x: -3.4, z: 4.3, s: 0.72, type: 'pine', shade: 'A', rot: 0.6 },
];

const BUSHES = [
  { x: 0.2, z: 3.5, s: 1.0, shade: 'A' },
  { x: 2.7, z: 2.5, s: 0.85, shade: 'C' },
  { x: 3.2, z: -0.4, s: 0.9, shade: 'B' },
  { x: 1.2, z: -2.7, s: 0.95, shade: 'A' },
  { x: -1.3, z: 1.2, s: 0.8, shade: 'C' },
];

const ROCKS = [
  { x: 6.3, z: 2.9, s: [0.8, 0.55, 0.7], rot: 0.5 },
  { x: -6.4, z: 1.2, s: [0.7, 0.5, 0.8], rot: 2.1 },
  { x: 2.2, z: 6.5, s: [0.6, 0.4, 0.6], rot: 1.0 },
  { x: -1.8, z: -6.4, s: [0.65, 0.5, 0.6], rot: 3.3 },
  { x: 5.9, z: -3.0, s: [0.5, 0.4, 0.5], rot: 4.2 },
];

const PETALS = ['flowerPink', 'flowerYellow', 'flowerWhite'];

export function createNature(gradientMap) {
  const batch = new PartBatch(0x272334);

  // ---------------- trees ----------------
  for (const spec of TREES) {
    const ground = islandHeight(spec.x, spec.z);
    if (ground < 0.5) continue;

    const M = new THREE.Matrix4().compose(
      new THREE.Vector3(spec.x, ground - 0.05, spec.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, spec.rot || 0, 0)),
      new THREE.Vector3(spec.s, spec.s, spec.s)
    );
    const leaf = 'leaf' + spec.shade;
    const part = (key, geo, transform = {}, opts = {}) => {
      transformGeometry(geo, transform);
      geo.applyMatrix4(M);
      batch.addPrepared(key, geo, opts);
    };

    part('trunk', new THREE.CylinderGeometry(0.075, 0.14, 0.95, 7), { pos: [0, 0.47, 0] }, { outlineScale: 1.12 });

    if (spec.type === 'pine') {
      part(leaf, new THREE.ConeGeometry(0.66, 1.0, 9), { pos: [0, 1.18, 0] }, { outlineScale: 1.05 });
      part(leaf, new THREE.ConeGeometry(0.5, 0.82, 9), { pos: [0, 1.75, 0] }, { outlineScale: 1.06 });
      part(leaf, new THREE.ConeGeometry(0.34, 0.62, 9), { pos: [0, 2.28, 0] }, { outlineScale: 1.07 });
    } else {
      part(leaf, new THREE.IcosahedronGeometry(0.62, 2), { pos: [0, 1.3, 0], scale: [1.05, 0.95, 1.05] }, { outlineScale: 1.06 });
      part(leaf, new THREE.IcosahedronGeometry(0.45, 2), { pos: [0.42, 1.08, 0.14] }, { outlineScale: 1.07 });
      part(leaf, new THREE.IcosahedronGeometry(0.42, 2), { pos: [-0.4, 1.18, -0.1] }, { outlineScale: 1.07 });
      part(leaf, new THREE.IcosahedronGeometry(0.36, 2), { pos: [0.06, 1.72, -0.02] }, { outlineScale: 1.08 });
    }
  }

  // ---------------- bushes + tiny flowers ----------------
  for (const spec of BUSHES) {
    const ground = islandHeight(spec.x, spec.z);
    const s = spec.s;
    const leaf = 'leaf' + spec.shade;
    const y = ground - 0.02;

    const puff = (dx, dy, dz, r) => {
      const geo = new THREE.IcosahedronGeometry(r * s, 1);
      transformGeometry(geo, { pos: [spec.x + dx * s, y + dy * s, spec.z + dz * s], scale: [1, 0.82, 1] });
      batch.addPrepared(leaf, geo, { outlineScale: 1.09 });
    };
    puff(0, 0.24, 0, 0.36);
    puff(0.28, 0.17, 0.08, 0.26);
    puff(-0.24, 0.16, -0.06, 0.24);

    const petals = [
      [0.08, 0.47, 0.14],
      [-0.16, 0.42, -0.1],
      [0.3, 0.36, 0.2],
    ];
    petals.forEach((p, i) => {
      const geo = new THREE.SphereGeometry(0.055, 6, 5);
      transformGeometry(geo, { pos: [spec.x + p[0] * s, y + p[1] * s, spec.z + p[2] * s] });
      batch.addPrepared(PETALS[(i + (spec.shade === 'B' ? 1 : 0)) % 3], geo, { outline: false });
    });
  }

  // ---------------- shore rocks ----------------
  for (const spec of ROCKS) {
    const ground = islandHeight(spec.x, spec.z);
    const geo = new THREE.DodecahedronGeometry(0.6, 0);
    transformGeometry(geo, {
      pos: [spec.x, Math.max(ground, -0.15) + 0.12, spec.z],
      rot: [0.2, spec.rot, 0.1],
      scale: spec.s,
    });
    batch.addPrepared('rock', geo, { outlineScale: 1.06 });
  }

  // ---------------- little wooden dock ----------------
  const dockX = 1.9;
  const z0 = findShoreZ(dockX, 4.2, 12);
  for (let i = 0; i < 8; i++) {
    batch.add(
      'wood',
      new THREE.BoxGeometry(1.1, 0.07, 0.3),
      { pos: [dockX, 0.27, z0 - 0.3 + i * 0.36] },
      { outlineScale: 1.08 }
    );
  }
  for (const off of [-0.45, 0.45]) {
    batch.add(
      'woodDark',
      new THREE.BoxGeometry(0.1, 0.12, 2.7),
      { pos: [dockX + off, 0.13, z0 + 0.9] },
      { outlineScale: 1.08 }
    );
  }
  for (const sx of [-0.52, 0.52]) {
    for (const zz of [0.35, 2.15]) {
      batch.add(
        'woodDark',
        new THREE.CylinderGeometry(0.07, 0.085, 1.8, 6),
        { pos: [dockX + sx, -0.2, z0 + zz] },
        { outlineScale: 1.1 }
      );
    }
  }

  const materials = {
    trunk: toon('#8a5a3c', gradientMap),
    leafA: toon('#5db454', gradientMap),
    leafB: toon('#4b9b54', gradientMap),
    leafC: toon('#7cc664', gradientMap),
    rock: toon('#9d9aa1', gradientMap),
    wood: toon('#b1804f', gradientMap),
    woodDark: toon('#6b4630', gradientMap),
    flowerPink: new THREE.MeshBasicMaterial({ color: '#ff9fb6' }),
    flowerYellow: new THREE.MeshBasicMaterial({ color: '#ffe072' }),
    flowerWhite: new THREE.MeshBasicMaterial({ color: '#fff7ea' }),
  };

  const group = batch.build(materials);
  group.name = 'nature';
  return group;
}
