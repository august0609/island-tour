import * as THREE from 'three';
import { makeToonGradient } from '../src/utils.js';
import {
  createTerrain, createHeightTexture, islandHeight, findShoreZ,
  HOUSE_X, HOUSE_Z, PLATEAU_HEIGHT, WORLD_HALF, WORLD_SIZE, HEIGHT_MIN, HEIGHT_MAX,
} from '../src/terrain.js';
import { createSky } from '../src/sky.js';
import { createHouse } from '../src/house.js';
import { createWater } from '../src/water.js';
import { createNature } from '../src/nature.js';
import { createClouds } from '../src/clouds.js';
import { createSmoke } from '../src/smoke.js';

function checkGeometry(geo, label) {
  const pos = geo.attributes.position;
  if (!pos) return;
  const arr = pos.array;
  for (let i = 0; i < arr.length; i++) {
    if (!Number.isFinite(arr[i])) throw new Error('NaN/Inf in ' + label);
  }
  if (!geo.attributes.normal) throw new Error('missing normals in ' + label);
}

function stats(obj) {
  let meshes = 0;
  let tris = 0;
  obj.traverse((o) => {
    if (o.isMesh) {
      meshes++;
      checkGeometry(o.geometry, o.name || 'mesh');
      const idx = o.geometry.index;
      const pos = o.geometry.attributes.position;
      tris += idx ? idx.count / 3 : pos.count / 3;
    }
  });
  return { meshes, tris: Math.round(tris) };
}

const g = makeToonGradient();
const terrain = createTerrain(g);
console.log('terrain', stats(terrain));

const heightTex = createHeightTexture();
console.log('heightmap', heightTex.image.width, heightTex.image.data.length);

const house = createHouse(g);
console.log('house', stats(house), 'pos', house.position.toArray().map((v) => +v.toFixed(2)));
console.log('house smoke anchor', house.userData.smokeAnchor.toArray().map((v) => +v.toFixed(2)));

const nature = createNature(g);
console.log('nature', stats(nature), 'dock shore z', findShoreZ(1.9, 4.2, 12).toFixed(2));

const sunDir = new THREE.Vector3(-0.42, 0.52, 0.72).normalize();
const sky = createSky({ top: 0x3f86d8, horizon: 0xd4ecfb, sunColor: 0xfff0c8, sunDir });
console.log('sky', stats(sky));

const water = createWater({
  heightTexture: heightTex, heightMin: HEIGHT_MIN, heightSpan: HEIGHT_MAX - HEIGHT_MIN,
  heightRect: new THREE.Vector4(-WORLD_HALF, -WORLD_HALF, WORLD_SIZE, 0),
  deepColor: 0x1c6ea6, shallowColor: 0x3fc6bd, foamColor: 0xf7fbff, sunColor: 0xfff1c4,
  sunDir, fogColor: 0xd4ecfb, fogNear: 32, fogFar: 115,
});
console.log('water', stats(water), 'rt', water.getRenderTarget().width, water.getRenderTarget().height);

const clouds = createClouds(g);
console.log('clouds', stats(clouds.group));

const smoke = createSmoke(house.userData.smokeAnchor);
smoke.setScale(1200);
smoke.update(3.0);
console.log('smoke points', smoke.points.geometry.attributes.position.count);

const spots = [
  [-3.2, -1.0], [-4.0, 1.4], [-2.0, 3.2], [3.5, 2.8], [4.4, -1.3], [2.0, -3.9],
  [-1.2, -4.2], [-4.0, -2.3], [4.4, 1.0], [-1.1, 4.5], [0.7, -4.4], [-3.4, 4.3],
  [6.3, 2.9], [-6.4, 1.2], [2.2, 6.5], [-1.8, -6.4], [5.9, -3.0],
];
for (const [x, z] of spots) {
  console.log('height', x, z, islandHeight(x, z).toFixed(2));
}

console.log('house plateau', islandHeight(HOUSE_X, HOUSE_Z).toFixed(3), 'expected', PLATEAU_HEIGHT);
console.log('SMOKE TEST OK');
