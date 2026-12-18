import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { nonIndexed, transformGeometry } from './utils.js';

/** One puffy cloud built from a handful of stretched spheres. */
function cloudGeometry(x, y, z, seed) {
  const parts = [];
  const base = new THREE.SphereGeometry(1, 16, 12);
  const count = 7;
  for (let i = 0; i < count; i++) {
    const g = base.clone();
    const ang = i * 2.399 + seed * 1.7;
    const rad = i === 0 ? 0 : 1.25 + (i % 2) * 0.55;
    const size = i === 0 ? 1.5 : 0.72 + (((i * 37 + seed * 13) % 10) / 25);
    transformGeometry(g, {
      pos: [
        Math.cos(ang) * rad * 1.5,
        i === 0 ? 0 : Math.sin(ang * 2.0) * 0.22,
        Math.sin(ang) * rad * 0.75,
      ],
      scale: [size * 1.2, size * 0.72, size],
    });
    g.translate(x, y, z);
    parts.push(nonIndexed(g));
  }
  return mergeGeometries(parts, false);
}

const CLOUD_GROUPS = [
  {
    speed: 0.55,
    clouds: [
      [-26, 12, -28, 1],
      [8, 15, -34, 2],
      [22, 12, -27, 7],
    ],
  },
  {
    speed: 0.38,
    clouds: [
      [26, 10, 4, 3],
      [33, 13, -18, 4],
    ],
  },
  {
    speed: 0.65,
    clouds: [
      [-30, 14, 14, 5],
      [-8, 17, -40, 6],
    ],
  },
  {
    speed: 0.45,
    clouds: [
      [-8, 11, 30, 8],
      [18, 15, 24, 9],
    ],
  },
];

/**
 * Toon-shaded puffy clouds drifting slowly around the island. They are part
 * of the normal scene, so they show up in the water reflection for free.
 */
export function createClouds(gradientMap) {
  const material = new THREE.MeshToonMaterial({
    color: 0xffffff,
    gradientMap,
    emissive: 0x9ec4e6,
    emissiveIntensity: 0.22,
    fog: false,
  });

  const group = new THREE.Group();
  group.name = 'clouds';
  const layers = [];

  CLOUD_GROUPS.forEach((def, gi) => {
    const geos = [];
    def.clouds.forEach(([x, y, z, seed]) => {
      const g = cloudGeometry(x, y, z, seed);
      if (g) geos.push(g);
    });
    if (!geos.length) return;
    const merged = mergeGeometries(geos, false);
    if (!merged) return;
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;
    group.add(mesh);
    layers.push({ mesh, speed: def.speed, phase: gi * 17.3 });
  });

  return {
    group,
    update(dt) {
      for (const layer of layers) {
        layer.mesh.position.x += layer.speed * dt;
        // wrap around so clouds keep drifting forever
        if (layer.mesh.position.x > 55) layer.mesh.position.x -= 110;
      }
    },
  };
}
