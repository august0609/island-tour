import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function clamp(v, a, b) {
  return Math.min(b, Math.max(a, v));
}

export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Tiny 1D toon ramp: the green channel is what MeshToonMaterial reads. */
export function makeToonGradient(steps = [0.3, 0.52, 0.8, 1.0]) {
  const data = new Uint8Array(steps.length * 4);
  steps.forEach((v, i) => {
    const c = Math.round(clamp(v, 0, 1) * 255);
    data[i * 4] = c;
    data[i * 4 + 1] = c;
    data[i * 4 + 2] = c;
    data[i * 4 + 3] = 255;
  });
  const tex = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function toon(color, gradientMap, extra = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap, ...extra });
}

export function transformGeometry(geo, { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1 } = {}) {
  const s = typeof scale === 'number' ? [scale, scale, scale] : scale;
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(pos[0], pos[1], pos[2]),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rot[0], rot[1], rot[2])),
    new THREE.Vector3(s[0], s[1], s[2])
  );
  geo.applyMatrix4(m);
  return geo;
}

/** Non-indexed copy so different primitive types can be merged together. */
export function nonIndexed(geo) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) {
    const count = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(count * 2), 2));
  }
  return g;
}

/** Scale a geometry around its own bounding-box center (anime outline hull). */
export function inflateGeometry(geo, factor) {
  geo.computeBoundingBox();
  const c = geo.boundingBox.getCenter(new THREE.Vector3());
  const m = new THREE.Matrix4()
    .makeTranslation(c.x, c.y, c.z)
    .multiply(new THREE.Matrix4().makeScale(factor, factor, factor))
    .multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
  geo.applyMatrix4(m);
  return geo;
}

/**
 * Collects geometries by material key, and builds one merged mesh per key plus
 * a single inverted-hull outline mesh (dark back faces), which gives the whole
 * scene a hand-drawn anime edge without extra render passes.
 */
export class PartBatch {
  constructor(outlineColor = 0x272334) {
    this.batches = new Map();
    this.outlines = [];
    this.outlineColor = outlineColor;
  }

  addPrepared(key, geo, { outline = true, outlineScale = 1.04 } = {}) {
    const g = nonIndexed(geo);
    if (!this.batches.has(key)) this.batches.set(key, []);
    this.batches.get(key).push(g);
    if (outline) this.outlines.push(inflateGeometry(g.clone(), outlineScale));
    return g;
  }

  add(key, geo, transform = {}, opts = {}) {
    transformGeometry(geo, transform);
    return this.addPrepared(key, geo, opts);
  }

  build(materials, { castShadow = true, receiveShadow = true } = {}) {
    const group = new THREE.Group();
    for (const [key, list] of this.batches) {
      const material = materials[key];
      if (!material) {
        console.warn('PartBatch: missing material ' + key);
        continue;
      }
      const merged = mergeGeometries(list, false);
      if (!merged) {
        console.warn('PartBatch: merge failed for ' + key);
        continue;
      }
      const mesh = new THREE.Mesh(merged, material);
      const lit = material.isMeshToonMaterial === true;
      mesh.castShadow = castShadow && lit;
      mesh.receiveShadow = receiveShadow && lit;
      group.add(mesh);
    }
    if (this.outlines.length) {
      const mergedOutline = mergeGeometries(this.outlines, false);
      if (mergedOutline) {
        const outlineMat = new THREE.MeshBasicMaterial({
          color: this.outlineColor,
          side: THREE.BackSide,
        });
        const outline = new THREE.Mesh(mergedOutline, outlineMat);
        outline.castShadow = false;
        outline.receiveShadow = false;
        group.add(outline);
      }
    }
    return group;
  }
}
