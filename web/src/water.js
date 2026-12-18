import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';

/**
 * Stylised anime sea:
 *  - planar reflection rendered by three's Reflector
 *  - animated sine waves (vertex displacement + analytic normals)
 *  - fresnel blend, sun sparkle
 *  - island heightmap used for shallow-water tint and animated shore foam
 */
const WaterShader = {
  name: 'AnimeWater',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0 },
    uHeight: { value: null },
    uHeightMin: { value: 0 },
    uHeightSpan: { value: 1 },
    uHeightRect: { value: new THREE.Vector4() },
    uDeep: { value: new THREE.Color() },
    uShallow: { value: new THREE.Color() },
    uFoam: { value: new THREE.Color() },
    uSunColor: { value: new THREE.Color() },
    uSunDir: { value: new THREE.Vector3() },
    uFogColor: { value: new THREE.Color() },
    uFogNear: { value: 0 },
    uFogFar: { value: 1 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    uniform float uTime;
    varying vec4 vRefl;
    varying vec3 vWorld;

    float waveH(vec2 p, float t) {
      float h = 0.055 * sin(p.x * 0.55 + t * 0.9);
      h += 0.040 * sin(p.y * 0.80 - t * 0.65 + p.x * 0.18);
      h += 0.022 * sin((p.x + p.y) * 1.60 + t * 1.5);
      return h;
    }

    void main() {
      // The mesh is rotated -90° about X: local (x, y, 0) → world (x, 0, -y)
      vec2 wxz = vec2(position.x, -position.y);
      vec3 p = position;
      p.z += waveH(wxz, uTime);
      vec4 wp = modelMatrix * vec4(p, 1.0);
      vWorld = wp.xyz;
      vRefl = textureMatrix * vec4(p, 1.0);
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform sampler2D uHeight;
    uniform vec3 color;
    uniform vec3 uDeep;
    uniform vec3 uShallow;
    uniform vec3 uFoam;
    uniform vec3 uSunColor;
    uniform vec3 uSunDir;
    uniform vec3 uFogColor;
    uniform float uFogNear;
    uniform float uFogFar;
    uniform float uTime;
    uniform float uHeightMin;
    uniform float uHeightSpan;
    uniform vec4 uHeightRect;
    varying vec4 vRefl;
    varying vec3 vWorld;

    float hash21(vec2 p) {
      p = fract(p * vec2(123.34, 345.45));
      p += dot(p, p + 34.345);
      return fract(p.x * p.y);
    }

    float vnoise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      f = f * f * (3.0 - 2.0 * f);
      float a = hash21(i);
      float b = hash21(i + vec2(1.0, 0.0));
      float c = hash21(i + vec2(0.0, 1.0));
      float d = hash21(i + vec2(1.0, 1.0));
      return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
    }

    vec3 waveNormal(vec2 p, float t) {
      float dx = 0.055 * 0.55 * cos(p.x * 0.55 + t * 0.9)
               + 0.040 * 0.18 * cos(p.y * 0.80 - t * 0.65 + p.x * 0.18)
               + 0.022 * 1.60 * cos((p.x + p.y) * 1.60 + t * 1.5)
               + 0.030 * cos(p.x * 2.1 + p.y * 1.3 + t * 2.0)
               + 0.020 * cos(p.y * 3.3 - t * 2.4);
      float dz = 0.040 * 0.80 * cos(p.y * 0.80 - t * 0.65 + p.x * 0.18)
               + 0.022 * 1.60 * cos((p.x + p.y) * 1.60 + t * 1.5)
               + 0.031 * cos(p.y * 2.6 - t * 2.2)
               + 0.022 * cos(p.x * 2.4 + t * 1.8);
      return normalize(vec3(-dx, 1.0, -dz));
    }

    void main() {
      vec3 V = normalize(cameraPosition - vWorld);
      vec3 N = waveNormal(vWorld.xz, uTime);

      // Planar reflection with a little wave distortion
      vec4 ruv = vRefl;
      ruv.xy += N.xz * 0.045 * ruv.w;
      vec3 refl = texture2D(tDiffuse, ruv.xy / ruv.w).rgb;

      // Island height → water depth → shallow tint + foam
      vec2 huv = (vWorld.xz - uHeightRect.xy) / uHeightRect.z;
      float inside = step(0.0, huv.x) * step(huv.x, 1.0) * step(0.0, huv.y) * step(huv.y, 1.0);
      float landH = mix(-5.0, uHeightMin + texture2D(uHeight, huv).r * uHeightSpan, inside);
      float depth = max(-landH, 0.0);

      float shallow = 1.0 - smoothstep(0.0, 1.9, depth);
      vec3 base = mix(uDeep, uShallow, shallow);

      float ndv = clamp(dot(N, V), 0.0, 1.0);
      float fres = clamp(0.18 + 0.72 * pow(1.0 - ndv, 2.2), 0.0, 0.95);
      vec3 col = mix(base, refl, fres);

      // Sun glints
      vec3 L = normalize(uSunDir);
      vec3 H = normalize(L + V);
      float nh = max(dot(N, H), 0.0);
      col += uSunColor * (pow(nh, 160.0) * 1.5 + pow(nh, 24.0) * 0.10);

      // Shore foam (only where there is land under water)
      vec2 wxz = vWorld.xz;
      float n1 = vnoise(wxz * 1.4 + vec2(uTime * 0.22, uTime * 0.11));
      float n2 = vnoise(wxz * 3.1 - vec2(uTime * 0.28, uTime * 0.18));
      float waveEdge = 0.11 * sin(uTime * 1.1 + wxz.x * 0.7 + wxz.y * 0.45);
      float edge = 0.24 + waveEdge + 0.10 * n1;
      float under = step(landH, 0.05);
      float foam = (1.0 - smoothstep(0.0, edge + 0.16, depth)) * under * (0.62 + 0.38 * n2);
      foam += (1.0 - smoothstep(0.0, 0.06, abs(depth - (0.40 + 0.10 * n1)))) * 0.38 * under * smoothstep(0.35, 0.65, n2);
      foam = clamp(foam, 0.0, 1.0);
      col = mix(col, uFoam, foam);

      // Distance fog
      float dist = length(cameraPosition - vWorld);
      float fogF = smoothstep(uFogNear, uFogFar, dist);
      col = mix(col, uFogColor, fogF);

      float alpha = mix(0.56, 0.94, smoothstep(0.1, 1.5, depth));
      alpha = max(alpha, foam);

      gl_FragColor = vec4(col, alpha);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `,
};

export function createWater(options) {
  const geometry = new THREE.PlaneGeometry(280, 280, 140, 140);

  const shader = {
    ...WaterShader,
    uniforms: {
      ...WaterShader.uniforms,
      uHeight: { value: options.heightTexture },
      uHeightMin: { value: options.heightMin },
      uHeightSpan: { value: options.heightSpan },
      uHeightRect: { value: options.heightRect.clone() },
      uDeep: { value: new THREE.Color(options.deepColor) },
      uShallow: { value: new THREE.Color(options.shallowColor) },
      uFoam: { value: new THREE.Color(options.foamColor) },
      uSunColor: { value: new THREE.Color(options.sunColor) },
      uSunDir: { value: new THREE.Vector3().copy(options.sunDir).normalize() },
      uFogColor: { value: new THREE.Color(options.fogColor) },
      uFogNear: { value: options.fogNear },
      uFogFar: { value: options.fogFar },
    },
  };

  const mesh = new Reflector(geometry, {
    clipBias: 0.003,
    textureWidth: 1024,
    textureHeight: 512,
    color: 0xffffff,
    shader,
    multisample: 4,
  });

  mesh.name = 'water';
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0;
  mesh.material.transparent = true;
  mesh.material.depthWrite = false;
  mesh.material.side = THREE.FrontSide;
  mesh.renderOrder = 1;
  mesh.frustumCulled = false;

  return mesh;
}
