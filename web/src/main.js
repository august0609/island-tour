import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { clamp, makeToonGradient } from './utils.js';
import {
  createTerrain,
  createHeightTexture,
  WORLD_HALF,
  WORLD_SIZE,
  HEIGHT_MIN,
  HEIGHT_MAX,
} from './terrain.js';
import { createSky } from './sky.js';
import { createWater } from './water.js';
import { createHouse } from './house.js';
import { createNature } from './nature.js';
import { createClouds } from './clouds.js';
import { createSmoke } from './smoke.js';

const loaderEl = document.getElementById('loader');
const errEl = document.getElementById('err');

function showError(message) {
  if (errEl) {
    errEl.textContent = String(message).slice(0, 500);
    errEl.style.display = 'block';
  }
  if (loaderEl) loaderEl.classList.add('hide');
}

window.addEventListener('error', (event) => {
  const line = event.lineno ? '（行 ' + event.lineno + '）' : '';
  showError('运行出错：' + (event.message || '未知错误') + line);
});
window.addEventListener('unhandledrejection', (event) => {
  const r = event.reason;
  showError('运行出错：' + (r && r.message ? r.message : String(r)));
});

function start() {
  let canvas = document.getElementById('scene');
  if (!canvas) throw new Error('找不到画布元素');

  // ------------------------------------------------------------------ renderer
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
  } catch (firstError) {
    // Some WebView/GPU combinations reject the first context request.
    // Retry once on a brand-new canvas with conservative attributes.
    const fresh = canvas.cloneNode(false);
    canvas.parentNode.replaceChild(fresh, canvas);
    canvas = fresh;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false });
  }

  const DPR_CAP = 2;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, DPR_CAP);
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(window.innerWidth, Math.max(1, window.innerHeight), false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  // ------------------------------------------------------------------ palette
  const FOG_COLOR = 0xb7def8;
  const FOG_NEAR = 36;
  const FOG_FAR = 130;
  const SUN_DIR = new THREE.Vector3(-0.42, 0.52, 0.72).normalize();

  // ------------------------------------------------------------------ scene
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(FOG_COLOR);
  scene.fog = new THREE.Fog(FOG_COLOR, FOG_NEAR, FOG_FAR);

  const camera = new THREE.PerspectiveCamera(
    42,
    window.innerWidth / Math.max(1, window.innerHeight),
    0.1,
    600
  );
  camera.position.set(11.5, 6.2, 14.5);
  camera.layers.enable(1); // layer 1 = smoke (main view only)

  const gradientMap = makeToonGradient([0.28, 0.52, 0.8, 1.0]);

  // ------------------------------------------------------------------ lights
  const sun = new THREE.DirectionalLight(0xfff2d8, 3.3);
  sun.position.copy(SUN_DIR).multiplyScalar(45).add(new THREE.Vector3(0, 1.0, 0));
  sun.target.position.set(0, 1.0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -16;
  sc.right = 16;
  sc.top = 16;
  sc.bottom = -16;
  sc.near = 15;
  sc.far = 90;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun);
  scene.add(sun.target);

  scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x788c68, 1.0));

  // soft cool fill from the opposite side so shaded walls stay readable
  const fill = new THREE.DirectionalLight(0xbfe0ff, 0.75);
  fill.position.set(12, 5, -18);
  scene.add(fill);

  // ------------------------------------------------------------------ world
  const sky = createSky({ top: 0x2e76d0, horizon: FOG_COLOR, sunColor: 0xfff0c4, sunDir: SUN_DIR });
  scene.add(sky);

  scene.add(createTerrain(gradientMap));

  const water = createWater({
    heightTexture: createHeightTexture(),
    heightMin: HEIGHT_MIN,
    heightSpan: HEIGHT_MAX - HEIGHT_MIN,
    heightRect: new THREE.Vector4(-WORLD_HALF, -WORLD_HALF, WORLD_SIZE, 0),
    deepColor: 0x125a96,
    shallowColor: 0x38c4bb,
    foamColor: 0xf7fbff,
    sunColor: 0xfff1c4,
    sunDir: SUN_DIR,
    fogColor: FOG_COLOR,
    fogNear: FOG_NEAR,
    fogFar: FOG_FAR,
  });
  scene.add(water);

  const house = createHouse(gradientMap);
  scene.add(house);

  scene.add(createNature(gradientMap));

  const clouds = createClouds(gradientMap);
  scene.add(clouds.group);

  const smoke = createSmoke(house.userData.smokeAnchor);
  scene.add(smoke.points);

  // ------------------------------------------------------------------ controls
  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0.3, 1.8, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enablePan = false;
  controls.minDistance = 6.0;
  controls.maxDistance = 34;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.autoRotate = false;
  controls.autoRotateSpeed = 0.7;
  controls.rotateSpeed = 0.6;
  controls.zoomSpeed = 0.75;
  controls.update();

  let lastUserInteraction = -1e9;
  controls.addEventListener('start', () => {
    lastUserInteraction = performance.now();
  });
  controls.addEventListener('end', () => {
    lastUserInteraction = performance.now();
  });

  // ------------------------------------------------------------------ UI
  const VIEWS = {
    wide: { pos: [12.5, 7.6, 16.5], target: [0.3, 1.8, 0] },
    house: { pos: [6.6, 4.4, 8.4], target: [1.2, 3.3, 0.9] },
    sea: { pos: [9.2, 2.9, -12.2], target: [0.2, 1.9, 0] },
  };

  let tween = null;
  let spin = true;

  const viewButtons = Array.from(document.querySelectorAll('[data-view]'));
  const setActive = (name) => {
    viewButtons.forEach((b) => b.classList.toggle('active', b.dataset.view === name));
  };

  function goToView(name) {
    const v = VIEWS[name];
    if (!v) return;
    tween = {
      t0: performance.now(),
      dur: 1500,
      fromPos: camera.position.clone(),
      toPos: new THREE.Vector3(v.pos[0], v.pos[1], v.pos[2]),
      fromTarget: controls.target.clone(),
      toTarget: new THREE.Vector3(v.target[0], v.target[1], v.target[2]),
    };
    controls.enabled = false;
    controls.autoRotate = false;
    setActive(name);
  }

  viewButtons.forEach((btn) => {
    btn.addEventListener('click', () => goToView(btn.dataset.view));
  });

  const spinBtn = document.getElementById('spin');
  if (spinBtn) {
    spinBtn.classList.add('on');
    spinBtn.addEventListener('click', () => {
      spin = !spin;
      spinBtn.classList.toggle('on', spin);
      if (spin) lastUserInteraction = -1e9;
    });
  }

  // ------------------------------------------------------------------ sizing
  function updateSizes() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(w, h, false);
    const bufferHeight = h * pixelRatio;
    const fovRad = THREE.MathUtils.degToRad(camera.fov);
    smoke.setScale(bufferHeight / (2 * Math.tan(fovRad / 2)));
  }
  window.addEventListener('resize', updateSizes);
  window.addEventListener('orientationchange', () => setTimeout(updateSizes, 120));
  updateSizes();

  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    // Three.js rebuilds its GL state when the context comes back.
    if (errEl) {
      errEl.textContent = '画面重新连接中…';
      errEl.style.display = 'block';
    }
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (errEl) errEl.style.display = 'none';
    renderer.shadowMap.needsUpdate = true;
  });

  // ------------------------------------------------------------------ loop
  let lastFrame = performance.now();
  let fpsFrames = 0;
  let fpsTime = 0;
  let renderedFrames = 0;

  renderer.shadowMap.needsUpdate = true;

  renderer.setAnimationLoop((now) => {
    const rawDt = Math.max(0.001, (now - lastFrame) / 1000);
    lastFrame = now;
    const dt = Math.min(rawDt, 0.05);
    const t = now / 1000;

    // adaptive resolution: drop the pixel ratio in small steps if the device struggles
    if (rawDt < 0.5) {
      fpsFrames++;
      fpsTime += rawDt;
      if (fpsTime > 3.0) {
        const fps = fpsFrames / fpsTime;
        fpsFrames = 0;
        fpsTime = 0;
        if (fps < 30 && pixelRatio > 1.0) {
          pixelRatio = Math.max(1.0, pixelRatio - 0.25);
          updateSizes();
        }
      }
    }

    water.material.uniforms.uTime.value = t;
    clouds.update(dt);
    smoke.update(t);

    if (tween) {
      const u = clamp((now - tween.t0) / tween.dur, 0, 1);
      const e = u * u * (3 - 2 * u);
      camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
      controls.target.lerpVectors(tween.fromTarget, tween.toTarget, e);
      camera.lookAt(controls.target);
      if (u >= 1) {
        tween = null;
        controls.enabled = true;
        controls.update();
        lastUserInteraction = now - 1500;
      }
    } else {
      controls.autoRotate = spin && now - lastUserInteraction > 3500;
      controls.update();
    }

    renderer.render(scene, camera);

    renderedFrames++;
    if (renderedFrames === 2 && loaderEl) loaderEl.classList.add('hide');
  });
}

try {
  start();
} catch (error) {
  showError('启动失败：' + (error && error.message ? error.message : error));
}
