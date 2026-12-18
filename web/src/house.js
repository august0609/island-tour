import * as THREE from 'three';
import { PartBatch, toon } from './utils.js';
import { PLATEAU_HEIGHT, HOUSE_X, HOUSE_Z } from './terrain.js';

/**
 * A cosy anime cottage: cream walls, red gabled roof, brick chimney,
 * wooden deck, flower boxes and glowing windows. Everything is merged into
 * a handful of meshes + one outline hull to keep draw calls low.
 */
export function createHouse(gradientMap) {
  const batch = new PartBatch(0x2a2636);
  const add = (key, geo, pos, rot = [0, 0, 0], scale = 1, opts = {}) =>
    batch.add(key, geo, { pos, rot, scale }, opts);

  // ---------- foundation, deck & steps ----------
  add('stone', new THREE.BoxGeometry(3.2, 0.35, 2.6), [0, 0.175, 0], [0, 0, 0], 1, { outlineScale: 1.03 });
  add('wood', new THREE.BoxGeometry(1.8, 0.14, 0.95), [0, 0.28, 1.72], [0, 0, 0], 1, { outlineScale: 1.04 });
  add('wood', new THREE.BoxGeometry(1.1, 0.18, 0.42), [0, 0.17, 2.35], [0, 0, 0], 1, { outlineScale: 1.05 });
  add('wood', new THREE.BoxGeometry(1.3, 0.15, 0.45), [0, 0.07, 2.72], [0, 0, 0], 1, { outlineScale: 1.05 });

  // ---------- walls ----------
  add('wall', new THREE.BoxGeometry(2.7, 1.65, 2.1), [0, 1.175, 0], [0, 0, 0], 1, { outlineScale: 1.035 });
  add('wood', new THREE.BoxGeometry(2.76, 0.11, 2.16), [0, 0.42, 0], [0, 0, 0], 1, { outlineScale: 1.04 });

  // ---------- gabled roof (ridge runs front-to-back) ----------
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-1.75, 0);
  roofShape.lineTo(1.75, 0);
  roofShape.lineTo(0, 1.25);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 2.65,
    bevelEnabled: false,
    curveSegments: 1,
  });
  roofGeo.translate(0, 0, -1.325);
  add('roof', roofGeo, [0, 2.0, 0], [0, 0, 0], 1, { outlineScale: 1.035 });
  add('roofDark', new THREE.BoxGeometry(0.14, 0.12, 2.7), [0, 3.225, 0], [0, 0, 0], 1, { outlineScale: 1.1 });

  // ---------- chimney ----------
  add('stone', new THREE.BoxGeometry(0.36, 0.9, 0.36), [-0.9, 2.85, -0.55], [0, 0, 0], 1, { outlineScale: 1.06 });
  add('brick', new THREE.BoxGeometry(0.46, 0.1, 0.46), [-0.9, 3.33, -0.55], [0, 0, 0], 1, { outlineScale: 1.08 });

  // ---------- door ----------
  add('cream', new THREE.BoxGeometry(0.72, 1.06, 0.06), [0, 0.88, 1.075], [0, 0, 0], 1, { outlineScale: 1.05 });
  add('woodDark', new THREE.BoxGeometry(0.58, 0.95, 0.07), [0, 0.835, 1.10], [0, 0, 0], 1, { outlineScale: 1.05 });
  add('knob', new THREE.SphereGeometry(0.035, 8, 6), [0.18, 0.85, 1.15], [0, 0, 0], 1, { outline: false });

  // ---------- front windows + flower boxes ----------
  for (const x of [-0.82, 0.82]) {
    add('cream', new THREE.BoxGeometry(0.52, 0.56, 0.06), [x, 1.32, 1.075], [0, 0, 0], 1, { outlineScale: 1.05 });
    add('glass', new THREE.BoxGeometry(0.40, 0.44, 0.05), [x, 1.32, 1.10], [0, 0, 0], 1, { outline: false });
    add('woodDark', new THREE.BoxGeometry(0.03, 0.44, 0.035), [x, 1.32, 1.13], [0, 0, 0], 1, { outline: false });
    add('woodDark', new THREE.BoxGeometry(0.40, 0.03, 0.035), [x, 1.32, 1.13], [0, 0, 0], 1, { outline: false });

    add('wood', new THREE.BoxGeometry(0.44, 0.13, 0.16), [x, 0.985, 1.17], [0, 0, 0], 1, { outlineScale: 1.06 });
    const petals = ['flowerPink', 'flowerYellow', 'flowerWhite'];
    for (let i = 0; i < 3; i++) {
      add(
        petals[(i + (x > 0 ? 1 : 0)) % 3],
        new THREE.SphereGeometry(0.05, 6, 5),
        [x - 0.14 + i * 0.14, 1.075, 1.18],
        [0, 0, 0],
        1,
        { outline: false }
      );
    }
  }

  // ---------- back window (seen from the sea side) ----------
  add('cream', new THREE.BoxGeometry(0.52, 0.56, 0.06), [0, 1.32, -1.075], [0, 0, 0], 1, { outlineScale: 1.05 });
  add('glass', new THREE.BoxGeometry(0.40, 0.44, 0.05), [0, 1.32, -1.10], [0, 0, 0], 1, { outline: false });
  add('woodDark', new THREE.BoxGeometry(0.03, 0.44, 0.035), [0, 1.32, -1.13], [0, 0, 0], 1, { outline: false });
  add('woodDark', new THREE.BoxGeometry(0.40, 0.03, 0.035), [0, 1.32, -1.13], [0, 0, 0], 1, { outline: false });

  // ---------- side windows ----------
  for (const sx of [-1, 1]) {
    add('cream', new THREE.BoxGeometry(0.06, 0.56, 0.52), [sx * 1.35, 1.32, 0.1], [0, 0, 0], 1, { outlineScale: 1.05 });
    add('glass', new THREE.BoxGeometry(0.05, 0.44, 0.40), [sx * 1.375, 1.32, 0.1], [0, 0, 0], 1, { outline: false });
    add('woodDark', new THREE.BoxGeometry(0.03, 0.44, 0.035), [sx * 1.405, 1.32, 0.1], [0, 0, 0], 1, { outline: false });
    add('woodDark', new THREE.BoxGeometry(0.03, 0.03, 0.40), [sx * 1.405, 1.32, 0.1], [0, 0, 0], 1, { outline: false });
  }

  // ---------- potted plants on the deck ----------
  for (const sx of [-1, 1]) {
    add('brick', new THREE.CylinderGeometry(0.11, 0.08, 0.2, 8), [sx * 0.68, 0.45, 1.55], [0, 0, 0], 1, { outlineScale: 1.08 });
    add('leafB', new THREE.IcosahedronGeometry(0.14, 1), [sx * 0.68, 0.63, 1.55], [0, 0, 0], 1, { outlineScale: 1.1 });
    add('flowerYellow', new THREE.SphereGeometry(0.045, 6, 5), [sx * 0.68 + 0.06, 0.75, 1.56], [0, 0, 0], 1, { outline: false });
    add('flowerWhite', new THREE.SphereGeometry(0.04, 6, 5), [sx * 0.68 - 0.06, 0.72, 1.52], [0, 0, 0], 1, { outline: false });
  }

  const materials = {
    wall: toon('#f6ead1', gradientMap),
    roof: toon('#e2604e', gradientMap),
    roofDark: toon('#9c3c3a', gradientMap),
    wood: toon('#b1804f', gradientMap),
    woodDark: toon('#6b4630', gradientMap),
    stone: toon('#c8c1b5', gradientMap),
    brick: toon('#b9634d', gradientMap),
    cream: toon('#e7d3ad', gradientMap),
    leafB: toon('#74c468', gradientMap),
    glass: new THREE.MeshBasicMaterial({ color: '#c9efff' }),
    knob: new THREE.MeshBasicMaterial({ color: '#ffd470' }),
    flowerPink: new THREE.MeshBasicMaterial({ color: '#ff9fb6' }),
    flowerYellow: new THREE.MeshBasicMaterial({ color: '#ffe072' }),
    flowerWhite: new THREE.MeshBasicMaterial({ color: '#fff7ea' }),
  };

  const group = batch.build(materials);
  group.name = 'house';

  const rotation = 0.55;
  group.position.set(HOUSE_X, PLATEAU_HEIGHT, HOUSE_Z);
  group.rotation.y = rotation;

  // Where chimney smoke should start (world space)
  const anchor = new THREE.Vector3(-0.9, 3.42, -0.55)
    .applyEuler(new THREE.Euler(0, rotation, 0))
    .add(group.position);
  group.userData.smokeAnchor = anchor;

  return group;
}
