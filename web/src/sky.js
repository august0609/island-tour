import * as THREE from 'three';

/**
 * Gradient sky dome with a soft sun glow and a crisp sun disc.
 * Rendered first, no fog. Clouds are separate toon meshes so they get
 * reflected in the water automatically.
 */
export function createSky({ top, horizon, sunColor, sunDir }) {
  const uniforms = {
    uTop: { value: new THREE.Color(top) },
    uHorizon: { value: new THREE.Color(horizon) },
    uSunColor: { value: new THREE.Color(sunColor) },
    uSunDir: { value: sunDir.clone().normalize() },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        vDir = world.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uSunColor;
      uniform vec3 uSunDir;
      varying vec3 vDir;

      void main() {
        vec3 dir = normalize(vDir);
        float up = clamp(dir.y, 0.0, 1.0);
        float t = pow(1.0 - up, 3.2);
        vec3 col = mix(uTop, uHorizon, t);

        float sd = max(dot(dir, normalize(uSunDir)), 0.0);
        // wide warm halo, then a tighter glow, then the disc
        col += uSunColor * pow(sd, 5.0) * 0.10;
        col += uSunColor * pow(sd, 48.0) * 0.30;
        float disc = smoothstep(0.9988, 0.9995, sd);
        col = mix(col, uSunColor * 1.8, disc);

        // below the horizon: keep it close to the fog band so the sea blends in
        if (dir.y < 0.0) {
          col = mix(uHorizon, uHorizon * 0.82 + uTop * 0.18, clamp(-dir.y * 4.0, 0.0, 1.0));
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.SphereGeometry(300, 48, 24), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  mesh.name = 'sky';
  return mesh;
}
