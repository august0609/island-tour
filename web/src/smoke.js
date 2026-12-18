import * as THREE from 'three';

/**
 * Soft chimney smoke puffs. Rendered as round point sprites so it is a single
 * draw call. Kept on layer 1 so the planar reflection pass (layer 0) skips it.
 */
export function createSmoke(origin) {
  const COUNT = 22;
  const positions = new Float32Array(COUNT * 3);
  const seeds = new Float32Array(COUNT * 4);

  for (let i = 0; i < COUNT; i++) {
    seeds[i * 4] = i / COUNT; // phase
    seeds[i * 4 + 1] = 0.7 + 0.6 * Math.abs(Math.sin(i * 12.9898));
    seeds[i * 4 + 2] = Math.abs(Math.sin(i * 78.233 + 1.3));
    seeds[i * 4 + 3] = 0.35 + 0.65 * Math.abs(Math.sin(i * 39.425 + 0.7));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 4));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    depthTest: true,
    uniforms: {
      uTime: { value: 0 },
      uScale: { value: 1200 },
    },
    vertexShader: /* glsl */ `
      attribute vec4 aSeed;
      uniform float uTime;
      uniform float uScale;
      varying float vAlpha;

      void main() {
        float t = fract(aSeed.x + uTime * (0.085 + 0.045 * aSeed.y));
        vec3 p = position;
        p.x += sin(t * 6.2831 + aSeed.z * 6.2831) * (0.08 + 0.55 * t);
        p.z += cos(t * 5.0 + aSeed.w * 6.2831) * (0.06 + 0.35 * t);
        p.y += t * 3.1;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float size = (0.30 + aSeed.w * 0.28) * (1.0 + t * 2.6);
        gl_PointSize = size * uScale / max(1.0, -mv.z);
        vAlpha = smoothstep(0.0, 0.12, t) * (1.0 - t) * 0.42;
      }
    `,
    fragmentShader: /* glsl */ `
      varying float vAlpha;

      void main() {
        vec2 c = gl_PointCoord - 0.5;
        float a = smoothstep(0.5, 0.12, length(c)) * vAlpha;
        if (a < 0.003) discard;
        gl_FragColor = vec4(0.93, 0.94, 0.95, a);
      }
    `,
  });

  const points = new THREE.Points(geo, material);
  points.position.copy(origin);
  points.frustumCulled = false;
  points.layers.set(1);
  points.renderOrder = 2;
  points.name = 'smoke';

  return {
    points,
    update(time) {
      material.uniforms.uTime.value = time;
    },
    /** uScale = drawing-buffer height / (2 * tan(fov/2)) */
    setScale(value) {
      material.uniforms.uScale.value = value;
    },
  };
}
