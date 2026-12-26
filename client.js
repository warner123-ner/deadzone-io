import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * ============================================================================
 * KONFIGURASI GAME, SETTINGS & SPESIFIKASI SENJATA
 * ============================================================================
 */
const SETTINGS_STORAGE_KEY = 'deadzone_settings_v1';
const DEFAULT_SETTINGS = {
  sensitivity: 1.0,
  fov: 78,
  volume: 0.8,
  quality: 'medium',
};

const HEADSHOT_MULTIPLIER = 2.5;

const CONFIG = {
  arenaSize: 72,
  player: {
    radius: 0.45,
    standHeight: 1.8,
    standEyeHeight: 1.62,
    crouchHeight: 1.05,
    crouchEyeHeight: 0.9,
    walkSpeed: 7.6,
    sprintSpeed: 11.8,
    crouchSpeed: 4.3,
    adsSpeedFactor: 0.62,
    slideInitialSpeed: 15.8,
    slideDuration: 0.62,
    slideCooldown: 0.72,
    slideFriction: 2.35,
    maxBhopSpeed: 18.2,
    groundAccel: 58.0,
    airStrafeAccel: 42.0,
    airWishCap: 2.85,
    groundFriction: 11.2,
    jumpVelocity: 8.85,
    jumpBufferWindow: 0.13,
    gravity: -24.5,
    stepHeight: 0.36,
    baseFov: 78,
  },
  mouseBaseSensitivity: 0.0021,
  networkSendRateMs: 40,
};

const WEAPONS = {
  ar: {
    id: 'ar',
    name: 'M4A1 TACTICAL',
    shortName: 'M4A1',
    fireModeLabel: 'AUTO',
    automatic: true,
    damage: 26,
    maxRange: 130,
    fireInterval: 0.096,
    magSize: 30,
    reloadTime: 1.55,
    adsFov: 54,
    hipSpread: 0.011,
    adsSpread: 0.0014,
    cameraRecoilPitch: 0.022,
    cameraRecoilYaw: 0.009,
    shakeAmount: 0.016,
    vmRecoilZ: 0.055,
    vmRecoilRotX: 0.08,
    speedMult: 1.0,
    hasScopeOverlay: false,
    hipPos: new THREE.Vector3(0.24, -0.21, -0.44),
    adsPos: new THREE.Vector3(0.0, -0.135, -0.31),
    muzzleLocal: new THREE.Vector3(0.0, 0.035, -0.46),
  },
  sniper: {
    id: 'sniper',
    name: 'AWP-X PRECISION',
    shortName: 'AWP-X',
    fireModeLabel: 'BOLT',
    automatic: false,
    damage: 100,
    maxRange: 220,
    fireInterval: 1.15,
    magSize: 5,
    reloadTime: 2.1,
    adsFov: 20,
    hipSpread: 0.048,
    adsSpread: 0.0001,
    cameraRecoilPitch: 0.075,
    cameraRecoilYaw: 0.018,
    shakeAmount: 0.052,
    vmRecoilZ: 0.13,
    vmRecoilRotX: 0.16,
    speedMult: 0.94,
    hasScopeOverlay: true,
    hipPos: new THREE.Vector3(0.26, -0.23, -0.46),
    adsPos: new THREE.Vector3(0.0, -0.145, -0.26),
    muzzleLocal: new THREE.Vector3(0.0, 0.035, -0.68),
  },
  smg: {
    id: 'smg',
    name: 'VECTOR-9 SMG',
    shortName: 'VECTOR-9',
    fireModeLabel: 'AUTO',
    automatic: true,
    damage: 18,
    maxRange: 85,
    fireInterval: 0.064,
    magSize: 36,
    reloadTime: 1.2,
    adsFov: 62,
    hipSpread: 0.018,
    adsSpread: 0.0042,
    cameraRecoilPitch: 0.014,
    cameraRecoilYaw: 0.011,
    shakeAmount: 0.011,
    vmRecoilZ: 0.038,
    vmRecoilRotX: 0.055,
    speedMult: 1.07,
    hasScopeOverlay: false,
    hipPos: new THREE.Vector3(0.23, -0.20, -0.40),
    adsPos: new THREE.Vector3(0.0, -0.125, -0.28),
    muzzleLocal: new THREE.Vector3(0.0, 0.03, -0.34),
  },
};

/**
 * ============================================================================
 * 1. RENDERER, SCENE, EFFECTCOMPOSER (BLOOM) & PENCAHAYAAN
 * ============================================================================
 */
const container = document.getElementById('game-container');

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.autoClear = false;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x7ca7cc);
scene.fog = new THREE.FogExp2(0x7ca7cc, 0.0082);

const camera = new THREE.PerspectiveCamera(
  CONFIG.player.baseFov,
  window.innerWidth / window.innerHeight,
  0.1,
  220
);
camera.rotation.order = 'YXZ';

const viewmodelScene = new THREE.Scene();
const viewmodelCamera = new THREE.PerspectiveCamera(
  62,
  window.innerWidth / window.innerHeight,
  0.03,
  10
);

const composer = new EffectComposer(renderer);
const mainRenderPass = new RenderPass(scene, camera);
const vmRenderPass = new RenderPass(viewmodelScene, viewmodelCamera);
vmRenderPass.clear = false;
vmRenderPass.clearDepth = true;

const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight),
  0.42,
  0.35,
  0.88
);
const outputPass = new OutputPass();

composer.addPass(mainRenderPass);
composer.addPass(vmRenderPass);
composer.addPass(bloomPass);
composer.addPass(outputPass);

function setupProceduralEnvironment() {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x88b3d6);
  envScene.add(new THREE.HemisphereLight(0xdbeafe, 0x4b463f, 1.4));
  const envRT = pmrem.fromScene(envScene, 0.04);
  scene.environment = envRT.texture;
  viewmodelScene.environment = envRT.texture;
  pmrem.dispose();
}
setupProceduralEnvironment();

let sunLight = null;
function setupLighting() {
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x4a4640, 0.72);
  hemiLight.position.set(0, 40, 0);
  scene.add(hemiLight);

  sunLight = new THREE.DirectionalLight(0xfff4e0, 2.35);
  sunLight.position.set(34, 52, 26);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 10;
  sunLight.shadow.camera.far = 140;
  const d = 48;
  sunLight.shadow.camera.left = -d;
  sunLight.shadow.camera.right = d;
  sunLight.shadow.camera.top = d;
  sunLight.shadow.camera.bottom = -d;
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  scene.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.42);
  rimLight.position.set(-30, 25, -28);
  scene.add(rimLight);

  viewmodelScene.add(new THREE.HemisphereLight(0xe0f2fe, 0x334155, 1.0));
  const vmKeyLight = new THREE.DirectionalLight(0xfff7ed, 1.9);
  vmKeyLight.position.set(2, 4, 3);
  viewmodelScene.add(vmKeyLight);
}
setupLighting();

/**
 * ============================================================================
 * 2. WEB AUDIO API PROSEDURAL
 * ============================================================================
 */
class SoundEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.volume = 0.8;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);

      const sampleRate = this.ctx.sampleRate;
      this.noiseBuffer = this.ctx.createBuffer(1, sampleRate, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < sampleRate; i++) data[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  setVolume(val01) {
    this.volume = Math.max(0, Math.min(1, val01));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
    }
  }

  playShot(weaponId, volumeScale = 1.0) {
    if (volumeScale <= 0.03 || this.volume <= 0.01) return;
    this.ensureContext();
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const noiseGain = this.ctx.createGain();
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();

    if (weaponId === 'sniper') {
      filter.frequency.setValueAtTime(950, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.34);
      noiseGain.gain.setValueAtTime(0.85 * volumeScale, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(175, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.28);
      oscGain.gain.setValueAtTime(0.9 * volumeScale, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      noise.start(now);
      noise.stop(now + 0.43);
      osc.start(now);
      osc.stop(now + 0.31);
    } else if (weaponId === 'smg') {
      filter.frequency.setValueAtTime(1900, now);
      filter.frequency.exponentialRampToValueAtTime(480, now + 0.08);
      noiseGain.gain.setValueAtTime(0.42 * volumeScale, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(75, now + 0.06);
      oscGain.gain.setValueAtTime(0.32 * volumeScale, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      noise.start(now);
      noise.stop(now + 0.095);
      osc.start(now);
      osc.stop(now + 0.07);
    } else {
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(320, now + 0.14);
      noiseGain.gain.setValueAtTime(0.58 * volumeScale, now);
      noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(195, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.1);
      oscGain.gain.setValueAtTime(0.5 * volumeScale, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      noise.start(now);
      noise.stop(now + 0.17);
      osc.start(now);
      osc.stop(now + 0.12);
    }

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(this.masterGain);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
  }

  playEmptyClick() {
    if (this.volume <= 0.01) return;
    this.ensureContext();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(380, now + 0.03);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  playReload(durationSec) {
    if (this.volume <= 0.01) return;
    this.ensureContext();
    const now = this.ctx.currentTime;
    const clack = (t, f1, f2) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f1, t);
      osc.frequency.exponentialRampToValueAtTime(f2, t + 0.06);
      gain.gain.setValueAtTime(0.22, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.08);
    };
    clack(now + 0.05, 420, 180);
    clack(now + durationSec * 0.55, 280, 520);
    clack(now + durationSec * 0.85, 620, 880);
  }

  playHitmarker(isHeadshot = false) {
    if (this.volume <= 0.01) return;
    this.ensureContext();
    const now = this.ctx.currentTime;
    if (isHeadshot) {
      const bell1 = this.ctx.createOscillator();
      const bell2 = this.ctx.createOscillator();
      const crunch = this.ctx.createOscillator();
      const bellGain = this.ctx.createGain();
      const crunchGain = this.ctx.createGain();

      bell1.type = 'sine';
      bell1.frequency.setValueAtTime(1760, now);
      bell1.frequency.exponentialRampToValueAtTime(1680, now + 0.22);
      bell2.type = 'triangle';
      bell2.frequency.setValueAtTime(2637, now);
      bell2.frequency.exponentialRampToValueAtTime(2580, now + 0.22);
      bellGain.gain.setValueAtTime(0.45, now);
      bellGain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

      crunch.type = 'square';
      crunch.frequency.setValueAtTime(520, now);
      crunch.frequency.exponentialRampToValueAtTime(190, now + 0.04);
      crunchGain.gain.setValueAtTime(0.2, now);
      crunchGain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

      bell1.connect(bellGain);
      bell2.connect(bellGain);
      bellGain.connect(this.masterGain);
      crunch.connect(crunchGain);
      crunchGain.connect(this.masterGain);

      bell1.start(now);
      bell2.start(now);
      crunch.start(now);
      bell1.stop(now + 0.25);
      bell2.stop(now + 0.25);
      crunch.stop(now + 0.05);
    } else {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(1050, now);
      osc.frequency.exponentialRampToValueAtTime(720, now + 0.05);
      gain.gain.setValueAtTime(0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.065);
    }
  }

  playSlide() {
    if (this.volume <= 0.01) return;
    this.ensureContext();
    const now = this.ctx.currentTime;
    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(850, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.35);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    noise.stop(now + 0.4);
  }
}

const sound = new SoundEngine();

/**
 * ============================================================================
 * 3. TEKSTUR PROSEDURAL & PETA ARENA
 * ============================================================================
 */
const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

function makeRepeatingTexture(canvas, repeatX, repeatY, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = maxAnisotropy;
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createFloorTextures(repeat = 18) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d');
  ctx.fillStyle = '#474c54';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 6500; i++) {
    const v = 58 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  ctx.strokeStyle = 'rgba(20, 24, 30, 0.55)';
  ctx.lineWidth = 4;
  ctx.strokeRect(0, 0, size, size);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();
  return { map: makeRepeatingTexture(colorCanvas, repeat, repeat, true) };
}

function createWallTextures(repeatX = 12, repeatY = 2) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#5c636e';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2000; i++) {
    const v = 80 + Math.floor(Math.random() * 30);
    ctx.fillStyle = `rgb(${v},${v + 3},${v + 6})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.fillStyle = '#d97706';
  ctx.fillRect(0, size - 24, size, 10);
  return { map: makeRepeatingTexture(canvas, repeatX, repeatY, true) };
}

function createContainerTextures(baseHex, stripeHex) {
  const w = 256, h = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w; colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d');
  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w; bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d');

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);
  const ribs = 16;
  const ribW = w / ribs;
  for (let i = 0; i < ribs; i++) {
    const x = i * ribW;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
    ctx.fillRect(x, 0, ribW * 0.42, h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fillRect(x + ribW * 0.42, 0, ribW * 0.18, h);
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(x, 0, ribW * 0.45, h);
    bCtx.fillStyle = '#e5e5e5';
    bCtx.fillRect(x + ribW * 0.45, 0, ribW * 0.55, h);
  }
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 14;
  ctx.strokeRect(0, 0, w, h);
  ctx.fillStyle = stripeHex;
  ctx.fillRect(14, h * 0.44, w - 28, 12);

  return {
    map: makeRepeatingTexture(colorCanvas, 2, 1, true),
    bumpMap: makeRepeatingTexture(bumpCanvas, 2, 1, false),
  };
}

function createCrateTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#8b6844';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.04)';
    ctx.fillRect(0, y, size, 2);
  }
  ctx.strokeStyle = '#5c4228';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, size - 22, size - 22);
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(16, 16);
  ctx.lineTo(size - 16, size - 16);
  ctx.moveTo(size - 16, 16);
  ctx.lineTo(16, size - 16);
  ctx.stroke();
  return { map: makeRepeatingTexture(canvas, 1, 1, true) };
}

function createRampTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#333b48';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < size; y += 16) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, y, size, 6);
  }
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 14, size);
  ctx.fillRect(size - 14, 0, 14, size);
  return { map: makeRepeatingTexture(canvas, 1, 2, true) };
}

function createBulletHoleTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 28);
  grad.addColorStop(0, 'rgba(5, 5, 8, 0.98)');
  grad.addColorStop(0.38, 'rgba(20, 22, 26, 0.85)');
  grad.addColorStop(0.65, 'rgba(45, 48, 54, 0.38)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const boxColliders = [];
const rampColliders = [];
const environmentMeshes = [];

const MATERIALS = (() => {
  const floorTex = createFloorTextures(18);
  const wallTex = createWallTextures(14, 1);
  const blueTex = createContainerTextures('#1f4e6d', '#38bdf8');
  const orangeTex = createContainerTextures('#9a3b1e', '#facc15');
  const crateTex = createCrateTexture();
  const rampTex = createRampTexture();

  return {
    floor: new THREE.MeshStandardMaterial({ map: floorTex.map, roughness: 0.86, metalness: 0.08 }),
    wall: new THREE.MeshStandardMaterial({ map: wallTex.map, roughness: 0.82, metalness: 0.12 }),
    platform: new THREE.MeshStandardMaterial({ color: 0x525b68, roughness: 0.78, metalness: 0.18 }),
    containerBlue: new THREE.MeshStandardMaterial({
      map: blueTex.map,
      bumpMap: blueTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.48,
      metalness: 0.62,
    }),
    containerOrange: new THREE.MeshStandardMaterial({
      map: orangeTex.map,
      bumpMap: orangeTex.bumpMap,
      bumpScale: 0.06,
      roughness: 0.5,
      metalness: 0.58,
    }),
    crate: new THREE.MeshStandardMaterial({ map: crateTex.map, roughness: 0.76, metalness: 0.12 }),
    ramp: new THREE.MeshStandardMaterial({ map: rampTex.map, roughness: 0.72, metalness: 0.25 }),
  };
})();

function addBox(x, baseY, z, w, h, d, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.position.set(x, baseY + h / 2, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { type: 'environment' };
  scene.add(mesh);
  environmentMeshes.push(mesh);

  boxColliders.push({
    minX: x - w / 2,
    maxX: x + w / 2,
    minY: baseY,
    maxY: baseY + h,
    minZ: z - d / 2,
    maxZ: z + d / 2,
  });
}

function addRamp(x, baseY, z, sizeX, height, sizeZ, direction, material) {
  const isXAxis = direction === '+x' || direction === '-x';
  const localW = isXAxis ? sizeZ : sizeX;
  const localL = isXAxis ? sizeX : sizeZ;
  const hw = localW / 2, hl = localL / 2, h = height;

  const A = [-hw, 0, -hl], B = [hw, 0, -hl];
  const C = [-hw, 0, hl], D = [hw, 0, hl];
  const E = [-hw, h, hl], F = [hw, h, hl];
  const positions = [], uvs = [];
  const pushTri = (p1, p2, p3, uv1, uv2, uv3) => {
    positions.push(...p1, ...p2, ...p3);
    uvs.push(...uv1, ...uv2, ...uv3);
  };

  pushTri(A, E, F, [0, 0], [0, 1], [1, 1]);
  pushTri(A, F, B, [0, 0], [1, 1], [1, 0]);
  pushTri(C, D, F, [0, 0], [1, 0], [1, 1]);
  pushTri(C, F, E, [0, 0], [1, 1], [0, 1]);
  pushTri(A, C, E, [0, 0], [1, 0], [1, 1]);
  pushTri(D, B, F, [0, 0], [1, 0], [0, 1]);
  pushTri(A, B, D, [0, 0], [1, 0], [1, 1]);
  pushTri(A, D, C, [0, 0], [1, 1], [0, 1]);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, baseY, z);
  if (direction === '-z') mesh.rotation.y = Math.PI;
  else if (direction === '+x') mesh.rotation.y = Math.PI / 2;
  else if (direction === '-x') mesh.rotation.y = -Math.PI / 2;

  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { type: 'environment' };
  scene.add(mesh);
  environmentMeshes.push(mesh);

  rampColliders.push({
    minX: x - sizeX / 2,
    maxX: x + sizeX / 2,
    minZ: z - sizeZ / 2,
    maxZ: z + sizeZ / 2,
    baseY,
    topY: baseY + height,
    direction,
  });
}

function addArenaLamp(x, y, z, w, h, d, hexColor) {
  const mat = new THREE.MeshStandardMaterial({
    color: hexColor,
    emissive: hexColor,
    emissiveIntensity: 2.8,
    roughness: 0.2,
  });
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  lamp.position.set(x, y, z);
  scene.add(lamp);
}

function buildArenaMap() {
  const half = CONFIG.arenaSize / 2;
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(CONFIG.arenaSize, CONFIG.arenaSize),
    MATERIALS.floor
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.receiveShadow = true;
  floorMesh.userData = { type: 'environment' };
  scene.add(floorMesh);
  environmentMeshes.push(floorMesh);

  const wallHeight = 7.0;
  const wallThick = 1.4;
  addBox(0, 0, -half - wallThick / 2, CONFIG.arenaSize + wallThick * 2, wallHeight, wallThick, MATERIALS.wall);
  addBox(0, 0, half + wallThick / 2, CONFIG.arenaSize + wallThick * 2, wallHeight, wallThick, MATERIALS.wall);
  addBox(-half - wallThick / 2, 0, 0, wallThick, wallHeight, CONFIG.arenaSize, MATERIALS.wall);
  addBox(half + wallThick / 2, 0, 0, wallThick, wallHeight, CONFIG.arenaSize, MATERIALS.wall);

  const cOff = half - 1.5;
  [[-cOff, -cOff], [cOff, -cOff], [-cOff, cOff], [cOff, cOff]].forEach(([cx, cz]) => {
    addBox(cx, 0, cz, 3.2, 6.2, 3.2, MATERIALS.wall);
    addArenaLamp(cx, 6.3, cz, 1.4, 0.25, 1.4, 0x38bdf8);
  });

  addBox(0, 0, 0, 10, 2.0, 10, MATERIALS.platform);
  addRamp(0, 0, -8, 4.4, 2.0, 6.0, '+z', MATERIALS.ramp);
  addRamp(0, 0, 8, 4.4, 2.0, 6.0, '-z', MATERIALS.ramp);
  addBox(-3.2, 2.0, -2.6, 1.5, 1.25, 1.5, MATERIALS.crate);
  addBox(3.2, 2.0, 2.6, 1.5, 1.25, 1.5, MATERIALS.crate);
  addArenaLamp(-5.05, 1.85, 0, 0.12, 0.16, 9.6, 0xfbbf24);
  addArenaLamp(5.05, 1.85, 0, 0.12, 0.16, 9.6, 0xfbbf24);

  addBox(-24, 0, 0, 8, 2.2, 12, MATERIALS.platform);
  addRamp(-24, 0, -9.25, 4.2, 2.2, 6.5, '+z', MATERIALS.ramp);
  addRamp(-24, 0, 9.25, 4.2, 2.2, 6.5, '-z', MATERIALS.ramp);
  addBox(-22.5, 2.2, 0, 1.4, 1.3, 2.6, MATERIALS.crate);
  addArenaLamp(-19.95, 2.05, 0, 0.12, 0.15, 11.4, 0x38bdf8);

  addBox(24, 0, 0, 8, 2.2, 12, MATERIALS.platform);
  addRamp(24, 0, -9.25, 4.2, 2.2, 6.5, '+z', MATERIALS.ramp);
  addRamp(24, 0, 9.25, 4.2, 2.2, 6.5, '-z', MATERIALS.ramp);
  addBox(22.5, 2.2, 0, 1.4, 1.3, 2.6, MATERIALS.crate);
  addArenaLamp(19.95, 2.05, 0, 0.12, 0.15, 11.4, 0x38bdf8);

  addBox(-13, 0, -10, 3.0, 2.7, 7.6, MATERIALS.containerBlue);
  addBox(13, 0, 10, 3.0, 2.7, 7.6, MATERIALS.containerBlue);
  addBox(-13, 0, 10, 3.0, 2.7, 7.6, MATERIALS.containerOrange);
  addBox(13, 0, -10, 3.0, 2.7, 7.6, MATERIALS.containerOrange);
  addBox(-10.7, 0, -12.4, 1.5, 1.35, 1.5, MATERIALS.crate);
  addBox(10.7, 0, 12.4, 1.5, 1.35, 1.5, MATERIALS.crate);

  addBox(-6, 0, 21, 3.6, 1.35, 1.2, MATERIALS.wall);
  addBox(6, 0, 21, 3.6, 1.35, 1.2, MATERIALS.wall);
  addBox(-18, 0, 23, 2.2, 1.6, 2.2, MATERIALS.crate);
  addBox(18, 0, 23, 2.2, 1.6, 2.2, MATERIALS.crate);
  addArenaLamp(0, 5.2, 35.7, 14, 0.25, 0.2, 0x3b82f6);

  addBox(-6, 0, -21, 3.6, 1.35, 1.2, MATERIALS.wall);
  addBox(6, 0, -21, 3.6, 1.35, 1.2, MATERIALS.wall);
  addBox(-18, 0, -23, 2.2, 1.6, 2.2, MATERIALS.crate);
  addBox(18, 0, -23, 2.2, 1.6, 2.2, MATERIALS.crate);
  addArenaLamp(0, 5.2, -35.7, 14, 0.25, 0.2, 0xef4444);
}

buildArenaMap();

/**
 * ============================================================================
 * 4. KARAKTER 3D PEMAIN LAIN
 * ============================================================================
 */
const remotePlayers = new Map();

function createNameplateTexture(name, team, hp) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 256, 64);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(18, 6, 220, 48);
  ctx.strokeStyle = team === 'red' ? '#ef4444' : '#3b82f6';
  ctx.lineWidth = 3;
  ctx.strokeRect(18, 6, 220, 48);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(name, 128, 29);

  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(32, 38, 192, 8);
  const hpRatio = Math.max(0, Math.min(1, hp / 100));
  ctx.fillStyle = hpRatio > 0.4 ? '#4ade80' : '#f87171';
  ctx.fillRect(32, 38, 192 * hpRatio, 8);
  return canvas;
}

function buildRemoteWeaponMesh(weaponId) {
  const g = new THREE.Group();
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.8 });
  if (weaponId === 'sniper') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.9), darkMat);
    body.position.z = -0.35;
    g.add(body);
  } else if (weaponId === 'smg') {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.45), darkMat);
    body.position.z = -0.2;
    g.add(body);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.11, 0.68), darkMat);
    body.position.z = -0.28;
    g.add(body);
  }
  return g;
}

function createRemotePlayerAvatar(pData) {
  const group = new THREE.Group();
  group.position.set(pData.x, pData.y, pData.z);

  const isRed = pData.team === 'red';
  const armorMat = new THREE.MeshStandardMaterial({
    color: isRed ? 0xdc2626 : 0x2563eb,
    roughness: 0.55,
    metalness: 0.25,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7, metalness: 0.2 });
  const visorMat = new THREE.MeshStandardMaterial({
    color: isRed ? 0xfca5a5 : 0x7dd3fc,
    emissive: isRed ? 0xef4444 : 0x38bdf8,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  const upperBodyGroup = new THREE.Group();
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.24), darkMat);
  leftLeg.position.set(-0.14, 0.36, 0);
  leftLeg.castShadow = true;
  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.72, 0.24), darkMat);
  rightLeg.position.set(0.14, 0.36, 0);
  rightLeg.castShadow = true;

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.68, 0.3), armorMat);
  torso.position.set(0, 1.06, 0);
  torso.castShadow = true;

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.18), armorMat);
  leftArm.position.set(-0.38, 1.06, -0.08);
  leftArm.rotation.x = 0.55;
  leftArm.castShadow = true;

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.18), armorMat);
  rightArm.position.set(0.36, 1.06, -0.14);
  rightArm.rotation.x = 1.05;
  rightArm.castShadow = true;

  const headPivot = new THREE.Group();
  headPivot.position.set(0, 1.58, 0);
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.38, 0.38), armorMat);
  headMesh.castShadow = true;
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.06), visorMat);
  visor.position.set(0, 0.03, -0.18);
  headPivot.add(headMesh, visor);

  const weaponHolder = new THREE.Group();
  weaponHolder.position.set(0.28, 1.18, -0.2);
  const weaponMesh = buildRemoteWeaponMesh(pData.weaponId);
  weaponHolder.add(weaponMesh);

  upperBodyGroup.add(torso, leftArm, rightArm, headPivot, weaponHolder);

  const bodyHitParts = [torso, leftLeg, rightLeg, leftArm, rightArm];
  bodyHitParts.forEach((m) => {
    m.userData = { type: 'remotePlayer', playerId: pData.id, hitbox: 'body' };
  });
  headMesh.userData = { type: 'remotePlayer', playerId: pData.id, hitbox: 'head' };
  visor.userData = { type: 'remotePlayer', playerId: pData.id, hitbox: 'head' };

  const npCanvas = createNameplateTexture(pData.name, pData.team, pData.hp);
  const npTex = new THREE.CanvasTexture(npCanvas);
  npTex.colorSpace = THREE.SRGBColorSpace;
  const spriteMat = new THREE.SpriteMaterial({ map: npTex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(spriteMat);
  sprite.position.set(0, 2.15, 0);
  sprite.scale.set(1.6, 0.4, 1);

  group.add(leftLeg, rightLeg, upperBodyGroup, sprite);
  group.visible = pData.alive;
  scene.add(group);

  const entry = {
    data: { ...pData },
    group,
    upperBodyGroup,
    headPivot,
    leftLeg,
    rightLeg,
    weaponHolder,
    weaponMesh,
    sprite,
    npTex,
    targetPos: new THREE.Vector3(pData.x, pData.y, pData.z),
    targetYaw: pData.yaw,
    targetPitch: pData.pitch || 0,
    walkCycle: 0,
    crouchAlpha: 0,
    hitMeshes: [...bodyHitParts, headMesh, visor],
  };

  remotePlayers.set(pData.id, entry);
  return entry;
}

function updateRemoteNameplate(entry) {
  entry.npTex.image = createNameplateTexture(entry.data.name, entry.data.team, entry.data.hp);
  entry.npTex.needsUpdate = true;
}

function removeRemotePlayerAvatar(id) {
  const entry = remotePlayers.get(id);
  if (!entry) return;
  scene.remove(entry.group);
  entry.npTex.dispose();
  entry.sprite.material.dispose();
  remotePlayers.delete(id);
}

function clearAllRemotePlayers() {
  for (const id of Array.from(remotePlayers.keys())) removeRemotePlayerAvatar(id);
}

function lerpAngle(a, b, t) {
  const diff = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return a + diff * t;
}

function updateRemotePlayers(dt) {
  for (const entry of remotePlayers.values()) {
    if (!entry.data.alive) {
      entry.group.visible = false;
      continue;
    }
    entry.group.visible = true;

    const prevPos = entry.group.position.clone();
    entry.group.position.lerp(entry.targetPos, Math.min(1, dt * 16));
    entry.group.rotation.y = lerpAngle(entry.group.rotation.y, entry.targetYaw, Math.min(1, dt * 16));
    entry.headPivot.rotation.x = THREE.MathUtils.lerp(
      entry.headPivot.rotation.x,
      entry.targetPitch * 0.65,
      Math.min(1, dt * 14)
    );
    entry.weaponHolder.rotation.x = entry.headPivot.rotation.x;

    const isLow = Boolean(entry.data.isCrouching || entry.data.isSliding);
    entry.crouchAlpha = THREE.MathUtils.lerp(entry.crouchAlpha, isLow ? 1 : 0, Math.min(1, dt * 14));
    entry.upperBodyGroup.position.y = -0.58 * entry.crouchAlpha;
    entry.upperBodyGroup.rotation.x = entry.data.isSliding ? 0.35 * entry.crouchAlpha : 0;
    entry.sprite.position.y = 2.15 - 0.58 * entry.crouchAlpha;

    const movedDist = prevPos.distanceTo(entry.group.position);
    if (entry.data.isSliding) {
      entry.leftLeg.rotation.x = -0.95;
      entry.rightLeg.rotation.x = -0.35;
    } else if (movedDist > 0.005) {
      entry.walkCycle += dt * (entry.data.isSprinting ? 14 : 9);
      const swing = Math.sin(entry.walkCycle) * (isLow ? 0.25 : 0.5);
      entry.leftLeg.rotation.x = swing;
      entry.rightLeg.rotation.x = -swing;
    } else {
      entry.leftLeg.rotation.x = THREE.MathUtils.lerp(entry.leftLeg.rotation.x, isLow ? -0.3 : 0, Math.min(1, dt * 10));
      entry.rightLeg.rotation.x = THREE.MathUtils.lerp(entry.rightLeg.rotation.x, isLow ? 0.3 : 0, Math.min(1, dt * 10));
    }
  }
}

/**
 * ============================================================================
 * 5. VIEWMODEL 3D, BULLET TRACER, DECALS & PARTIKEL
 * ============================================================================
 */
const weaponPivot = new THREE.Group();
viewmodelScene.add(weaponPivot);
const muzzleLight = new THREE.PointLight(0xffb74d, 0, 3.5);
viewmodelScene.add(muzzleLight);
let muzzleFlashMesh = null;

function buildWeaponViewmodel(weaponId) {
  while (weaponPivot.children.length > 0) weaponPivot.remove(weaponPivot.children[0]);

  const gunGroup = new THREE.Group();
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e242d, roughness: 0.38, metalness: 0.85 });
  const gunMetal = new THREE.MeshStandardMaterial({ color: 0x333c4a, roughness: 0.44, metalness: 0.78 });
  const polymer = new THREE.MeshStandardMaterial({ color: 0x14171c, roughness: 0.82, metalness: 0.15 });
  const accentBlue = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4, metalness: 0.5 });
  const accentOrange = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.45, metalness: 0.45 });
  const lensGlass = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0ea5e9,
    emissiveIntensity: 1.5,
    roughness: 0.1,
    metalness: 0.9,
  });

  if (weaponId === 'ar') {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.085, 0.34), gunMetal);
    const handguard = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.068, 0.24), darkMetal);
    handguard.position.set(0, 0.008, -0.27);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.26, 10), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.012, -0.42);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 0.065), polymer);
    mag.position.set(0, -0.09, -0.08);
    mag.rotation.x = 0.18;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.11, 0.05), polymer);
    grip.position.set(0, -0.075, 0.09);
    grip.rotation.x = -0.25;
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.09, 0.18), polymer);
    stock.position.set(0, -0.01, 0.23);
    const opticBody = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.048, 0.085), darkMetal);
    opticBody.position.set(0, 0.072, -0.02);
    const opticLens = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.028), lensGlass);
    opticLens.position.set(0, 0.074, 0.024);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.067, 0.012, 0.16), accentBlue);
    stripe.position.set(0, 0.012, -0.04);
    gunGroup.add(receiver, handguard, barrel, mag, grip, stock, opticBody, opticLens, stripe);
  } else if (weaponId === 'sniper') {
    const sniperBodyMat = new THREE.MeshStandardMaterial({ color: 0x3b4d3b, roughness: 0.65, metalness: 0.28 });
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.082, 0.44), sniperBodyMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.02, 0.56, 12), darkMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.45);
    const muzzleBrake = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.04, 0.075), darkMetal);
    muzzleBrake.position.set(0, 0.02, -0.72);
    const stock = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.1, 0.24), sniperBodyMat);
    stock.position.set(0, -0.015, 0.28);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.07, 0.085), darkMetal);
    mag.position.set(0, -0.06, -0.06);
    const scopeMount = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.035, 0.16), darkMetal);
    scopeMount.position.set(0, 0.055, -0.03);
    const scopeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.28, 14), darkMetal);
    scopeTube.rotation.x = Math.PI / 2;
    scopeTube.position.set(0, 0.085, -0.04);
    const scopeFront = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.028, 0.07, 14), darkMetal);
    scopeFront.rotation.x = Math.PI / 2;
    scopeFront.position.set(0, 0.085, -0.2);
    gunGroup.add(chassis, barrel, muzzleBrake, stock, mag, scopeMount, scopeTube, scopeFront);
  } else {
    const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.095, 0.28), polymer);
    const shroud = new THREE.Mesh(new THREE.BoxGeometry(0.054, 0.07, 0.16), darkMetal);
    shroud.position.set(0, 0.015, -0.19);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.12, 10), gunMetal);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.31);
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.17, 0.044), darkMetal);
    mag.position.set(0, -0.11, -0.1);
    mag.rotation.x = -0.22;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.048), polymer);
    grip.position.set(0, -0.075, 0.08);
    grip.rotation.x = -0.25;
    const optic = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.06), darkMetal);
    optic.position.set(0, 0.065, -0.02);
    const accent = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.014, 0.14), accentOrange);
    accent.position.set(0, 0.018, -0.02);
    gunGroup.add(receiver, shroud, barrel, mag, grip, optic, accent);
  }

  const flashMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.6, 1.9, 0.55),
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    toneMapped: false,
  });
  muzzleFlashMesh = new THREE.Group();
  const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.16, 6), flashMat);
  f1.rotation.x = -Math.PI / 2;
  const f2 = new THREE.Mesh(new THREE.OctahedronGeometry(0.045, 0), flashMat);
  muzzleFlashMesh.add(f1, f2);
  muzzleFlashMesh.position.copy(WEAPONS[weaponId].muzzleLocal);
  muzzleFlashMesh.visible = false;
  gunGroup.add(muzzleFlashMesh);

  weaponPivot.add(gunGroup);
}

const floatingDamageLayer = document.getElementById('floating-damage-layer');
const activeTracers = [];
const activeSparks = [];
const activeDust = [];
const bulletDecals = [];
const floatingDamages = [];

const MAX_DECALS = 80;
const DECAL_LIFETIME = 10.0;
const bulletHoleTex = createBulletHoleTexture();
const decalGeo = new THREE.PlaneGeometry(0.16, 0.16);
const sparkGeo = new THREE.BoxGeometry(0.035, 0.035, 0.035);
const dustGeo = new THREE.DodecahedronGeometry(0.075, 0);

function spawnBulletTracer(startWorld, endWorld) {
  const dist = startWorld.distanceTo(endWorld);
  if (dist < 0.2) return;
  const geo = new THREE.CylinderGeometry(0.014, 0.014, dist, 5);
  geo.rotateX(Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(2.4, 2.1, 0.65),
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.lerpVectors(startWorld, endWorld, 0.5);
  mesh.lookAt(endWorld);
  scene.add(mesh);
  activeTracers.push({ mesh, life: 0.09, maxLife: 0.09 });
}

function spawnImpactEffect(point, normal) {
  const dMat = new THREE.MeshBasicMaterial({
    map: bulletHoleTex,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const decal = new THREE.Mesh(decalGeo, dMat);
  decal.position.copy(point).addScaledVector(normal, 0.014);
  decal.lookAt(point.clone().add(normal));
  decal.rotateZ(Math.random() * Math.PI * 2);
  scene.add(decal);
  bulletDecals.push({ mesh: decal, life: DECAL_LIFETIME });

  if (bulletDecals.length > MAX_DECALS) {
    const oldest = bulletDecals.shift();
    scene.remove(oldest.mesh);
    oldest.mesh.material.dispose();
  }

  for (let i = 0; i < 6; i++) {
    const sMat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? new THREE.Color(2.4, 1.5, 0.2) : new THREE.Color(2.2, 0.85, 0.15),
      toneMapped: false,
    });
    const spark = new THREE.Mesh(sparkGeo, sMat);
    spark.position.copy(point);
    const vel = normal.clone().multiplyScalar(2.8 + Math.random() * 3.2);
    vel.x += (Math.random() - 0.5) * 4.8;
    vel.y += Math.random() * 3.4;
    vel.z += (Math.random() - 0.5) * 4.8;
    scene.add(spark);
    activeSparks.push({ mesh: spark, vel, life: 0.26, maxLife: 0.26 });
  }

  for (let i = 0; i < 5; i++) {
    const dustMat = new THREE.MeshBasicMaterial({
      color: 0xb6bec8,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const dust = new THREE.Mesh(dustGeo, dustMat);
    dust.position.copy(point).addScaledVector(normal, 0.06);
    const vel = normal.clone().multiplyScalar(0.9 + Math.random() * 1.4);
    vel.x += (Math.random() - 0.5) * 1.6;
    vel.y += 0.45 + Math.random() * 1.1;
    vel.z += (Math.random() - 0.5) * 1.6;
    scene.add(dust);
    activeDust.push({ mesh: dust, vel, life: 0.48, maxLife: 0.48 });
  }
}

function spawnFloatingDamage(worldPoint, damage, isHeadshot) {
  const el = document.createElement('div');
  el.className = isHeadshot ? 'floating-dmg headshot' : 'floating-dmg';
  el.textContent = isHeadshot ? `-${damage} HEADSHOT!` : `-${damage}`;
  floatingDamageLayer.appendChild(el);

  floatingDamages.push({
    worldPos: worldPoint.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.25, 0.2, (Math.random() - 0.5) * 0.25)),
    life: 0.85,
    maxLife: 0.85,
    el,
  });
}

function updateVisualEffects(dt) {
  for (let i = activeTracers.length - 1; i >= 0; i--) {
    const t = activeTracers[i];
    t.life -= dt;
    if (t.life <= 0) {
      scene.remove(t.mesh);
      t.mesh.geometry.dispose();
      t.mesh.material.dispose();
      activeTracers.splice(i, 1);
    } else {
      t.mesh.material.opacity = (t.life / t.maxLife) * 0.95;
    }
  }

  for (let i = activeSparks.length - 1; i >= 0; i--) {
    const s = activeSparks[i];
    s.life -= dt;
    if (s.life <= 0) {
      scene.remove(s.mesh);
      s.mesh.material.dispose();
      activeSparks.splice(i, 1);
    } else {
      s.vel.y -= 15 * dt;
      s.mesh.position.addScaledVector(s.vel, dt);
      s.mesh.scale.setScalar(s.life / s.maxLife);
    }
  }

  for (let i = activeDust.length - 1; i >= 0; i--) {
    const d = activeDust[i];
    d.life -= dt;
    if (d.life <= 0) {
      scene.remove(d.mesh);
      d.mesh.material.dispose();
      activeDust.splice(i, 1);
    } else {
      const progress = 1 - d.life / d.maxLife;
      d.mesh.position.addScaledVector(d.vel, dt);
      d.vel.multiplyScalar(0.95);
      d.mesh.scale.setScalar(0.8 + progress * 2.1);
      d.mesh.material.opacity = (1 - progress) * 0.52;
    }
  }

  for (let i = bulletDecals.length - 1; i >= 0; i--) {
    const dec = bulletDecals[i];
    dec.life -= dt;
    if (dec.life <= 0) {
      scene.remove(dec.mesh);
      dec.mesh.material.dispose();
      bulletDecals.splice(i, 1);
    } else if (dec.life < 2.0) {
      dec.mesh.material.opacity = (dec.life / 2.0) * 0.95;
    }
  }

  for (let i = floatingDamages.length - 1; i >= 0; i--) {
    const fd = floatingDamages[i];
    fd.life -= dt;
    if (fd.life <= 0) {
      fd.el.remove();
      floatingDamages.splice(i, 1);
      continue;
    }
    fd.worldPos.y += dt * 1.15;
    const projected = fd.worldPos.clone().project(camera);
    if (projected.z > 1) {
      fd.el.style.opacity = '0';
    } else {
      const sx = (projected.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-projected.y * 0.5 + 0.5) * window.innerHeight;
      fd.el.style.left = `${sx.toFixed(1)}px`;
      fd.el.style.top = `${sy.toFixed(1)}px`;
      fd.el.style.opacity = Math.min(1, (fd.life / fd.maxLife) * 1.4).toFixed(2);
    }
  }
}

/**
 * ============================================================================
 * 6. STATE PEMAIN, SETTINGS & SOCKET.IO
 * ============================================================================
 */
const socket = io();

const netState = {
  inRoom: false,
  roomCode: null,
  mode: '4v4',
  scoreLimit: 50,
  timeRemaining: 300,
  matchEnded: false,
  selectedCreateMode: '1v1',
  myId: null,
  team: 'blue',
  scores: { blue: 0, red: 0 },
  scoreboardPlayers: [],
  lastMoveSent: 0,
  pingMs: 0,
};

const player = {
  position: new THREE.Vector3(0, 0, 26),
  velocity: new THREE.Vector3(0, 0, 0),
  yaw: 0,
  pitch: 0,
  hp: 100,
  maxHp: 100,
  alive: true,
  isGrounded: true,
  isSprinting: false,
  isCrouching: false,
  isSliding: false,
  slideTimer: 0,
  slideCooldownTimer: 0,
  slideDir: new THREE.Vector2(0, -1),
  jumpBufferTimer: 0,
  currentHeight: CONFIG.player.standHeight,
  currentEyeHeight: CONFIG.player.standEyeHeight,
  cameraRoll: 0,
  headBobTimer: 0,
  shakeIntensity: 0,
  sensitivity: 1.0,
};

const weaponState = {
  currentId: 'ar',
  ammo: WEAPONS.ar.magSize,
  isReloading: false,
  reloadTimer: 0,
  fireCooldown: 0,
  isFiringHeld: false,
  isADS: false,
  adsAlpha: 0,
  recoilOffsetZ: 0,
  recoilRotX: 0,
  camRecoilPitch: 0,
  camRecoilYaw: 0,
  spreadBloom: 0,
  muzzleFlashTimer: 0,
  swayX: 0,
  swayY: 0,
};

let userSettings = { ...DEFAULT_SETTINGS };

const blocker = document.getElementById('blocker');
const mainMenuContent = document.getElementById('main-menu-content');
const settingsSection = document.getElementById('settings-section');
const toggleSettingsBtn = document.getElementById('toggle-settings-btn');
const closeSettingsBtn = document.getElementById('close-settings-btn');
const resetSettingsBtn = document.getElementById('reset-settings-btn');

const sensSlider = document.getElementById('sens-slider');
const sensValue = document.getElementById('sens-value');
const fovSlider = document.getElementById('fov-slider');
const fovValue = document.getElementById('fov-value');
const volSlider = document.getElementById('vol-slider');
const volValue = document.getElementById('vol-value');
const qualityPills = document.querySelectorAll('.quality-pill');

const lobbySection = document.getElementById('lobby-section');
const roomReadySection = document.getElementById('room-ready-section');
const nicknameInput = document.getElementById('nickname-input');
const modePills = document.querySelectorAll('.mode-pill');
const createRoomBtn = document.getElementById('create-room-btn');
const joinRoomBtn = document.getElementById('join-room-btn');
const roomCodeInput = document.getElementById('room-code-input');
const lobbyErrorEl = document.getElementById('lobby-error');

const menuRoomCodeEl = document.getElementById('menu-room-code');
const copyCodeBtn = document.getElementById('copy-code-btn');
const menuRoomModeEl = document.getElementById('menu-room-mode');
const menuTeamLabelEl = document.getElementById('menu-team-label');
const leaveRoomBtn = document.getElementById('leave-room-btn');

const playBtn = document.getElementById('play-btn');
const weaponCards = document.querySelectorAll('.weapon-card');
const sniperScopeEl = document.getElementById('sniper-scope');
const criticalVignetteEl = document.getElementById('critical-vignette');

const matchEndOverlayEl = document.getElementById('match-end-overlay');
const endResultBadgeEl = document.getElementById('end-result-badge');
const endReasonEl = document.getElementById('end-reason');
const endScoreBlueEl = document.getElementById('end-score-blue');
const endScoreRedEl = document.getElementById('end-score-red');
const mvpNameEl = document.getElementById('mvp-name');
const mvpStatsEl = document.getElementById('mvp-stats');
const playAgainBtn = document.getElementById('play-again-btn');
const endLeaveBtn = document.getElementById('end-leave-btn');

const hud = document.getElementById('hud');
const hudScoreBlue = document.getElementById('hud-score-blue');
const hudScoreRed = document.getElementById('hud-score-red');
const hudMatchTimer = document.getElementById('hud-match-timer');
const hudRoomCode = document.getElementById('hud-room-code');
const hudModeBadge = document.getElementById('hud-mode-badge');
const hudTeamBadge = document.getElementById('hud-team-badge');

const killFeedEl = document.getElementById('kill-feed');
const respawnOverlayEl = document.getElementById('respawn-overlay');
const respawnKillerEl = document.getElementById('respawn-killer');
const respawnCountdownEl = document.getElementById('respawn-countdown');
const scoreboardOverlayEl = document.getElementById('scoreboard-overlay');
const sbRoomInfoEl = document.getElementById('sb-room-info');
const sbScoreBlueEl = document.getElementById('sb-score-blue');
const sbScoreRedEl = document.getElementById('sb-score-red');
const sbBodyBlueEl = document.getElementById('sb-body-blue');
const sbBodyRedEl = document.getElementById('sb-body-red');

const crosshair = document.getElementById('crosshair');
const hitmarkerEl = document.getElementById('hitmarker');
const combatFeedEl = document.getElementById('combat-feed');
const fpsEl = document.getElementById('fps-value');
const pingEl = document.getElementById('ping-value');
const posEl = document.getElementById('pos-value');
const hpValueEl = document.getElementById('hp-value');
const hpBarEl = document.getElementById('hp-bar');
const moveStateEl = document.getElementById('move-state');
const speedBarEl = document.getElementById('speed-bar');
const hudWeaponName = document.getElementById('hud-weapon-name');
const hudFireMode = document.getElementById('hud-fire-mode');
const ammoCurrentEl = document.getElementById('ammo-current');
const ammoMaxEl = document.getElementById('ammo-max');
const reloadHintEl = document.getElementById('reload-hint');
const reloadBarWrapEl = document.getElementById('reload-bar-wrap');
const reloadBarEl = document.getElementById('reload-bar');

let hitmarkerTimeout = null;
let respawnInterval = null;

/**
 * ============================================================================
 * 7. MANAJEMEN SETTINGS & KUALITAS GRAFIK
 * ============================================================================
 */
function applyGraphicsQuality(quality) {
  userSettings.quality = quality;
  let dpr = 1;
  let shadowRes = 0;

  if (quality === 'low') {
    dpr = 1;
    shadowRes = 0;
    sunLight.castShadow = false;
  } else if (quality === 'medium') {
    dpr = Math.min(window.devicePixelRatio, 1.5);
    shadowRes = 1024;
    sunLight.castShadow = true;
    bloomPass.strength = 0.34;
  } else {
    dpr = Math.min(window.devicePixelRatio, 2);
    shadowRes = 2048;
    sunLight.castShadow = true;
    bloomPass.strength = 0.48;
  }

  renderer.setPixelRatio(dpr);
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setPixelRatio(dpr);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.setSize(window.innerWidth, window.innerHeight);

  if (shadowRes > 0 && sunLight.shadow.mapSize.width !== shadowRes) {
    sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    if (sunLight.shadow.map) {
      sunLight.shadow.map.dispose();
      sunLight.shadow.map = null;
    }
  }
  qualityPills.forEach((btn) => btn.classList.toggle('active', btn.dataset.quality === quality));
}

function applyAllSettings(settings) {
  userSettings = { ...DEFAULT_SETTINGS, ...settings };
  player.sensitivity = userSettings.sensitivity;
  sensSlider.value = userSettings.sensitivity;
  sensValue.textContent = userSettings.sensitivity.toFixed(1);

  CONFIG.player.baseFov = userSettings.fov;
  fovSlider.value = userSettings.fov;
  fovValue.textContent = `${userSettings.fov}°`;

  sound.setVolume(userSettings.volume);
  const volPct = Math.round(userSettings.volume * 100);
  volSlider.value = volPct;
  volValue.textContent = `${volPct}%`;

  applyGraphicsQuality(userSettings.quality);
}

function saveSettings() {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(userSettings));
  } catch (e) {
    console.warn('Gagal menyimpan settings:', e);
  }
}

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      applyAllSettings(JSON.parse(raw));
      return;
    }
  } catch (e) {
    console.warn('Gagal memuat settings:', e);
  }
  applyAllSettings(DEFAULT_SETTINGS);
}

loadSettings();

function openSettingsPanel(forceOpen) {
  const show = typeof forceOpen === 'boolean' ? forceOpen : settingsSection.classList.contains('hidden');
  settingsSection.classList.toggle('hidden', !show);
  mainMenuContent.classList.toggle('hidden', show);
  toggleSettingsBtn.classList.toggle('active', show);
}

toggleSettingsBtn.addEventListener('click', () => openSettingsPanel());
closeSettingsBtn.addEventListener('click', () => openSettingsPanel(false));
resetSettingsBtn.addEventListener('click', () => {
  applyAllSettings(DEFAULT_SETTINGS);
  saveSettings();
});

sensSlider.addEventListener('input', (e) => {
  userSettings.sensitivity = parseFloat(e.target.value);
  player.sensitivity = userSettings.sensitivity;
  sensValue.textContent = userSettings.sensitivity.toFixed(1);
  saveSettings();
});

fovSlider.addEventListener('input', (e) => {
  userSettings.fov = parseInt(e.target.value, 10);
  CONFIG.player.baseFov = userSettings.fov;
  fovValue.textContent = `${userSettings.fov}°`;
  saveSettings();
});

volSlider.addEventListener('input', (e) => {
  const pct = parseInt(e.target.value, 10);
  userSettings.volume = pct / 100;
  sound.setVolume(userSettings.volume);
  volValue.textContent = `${pct}%`;
  saveSettings();
});

qualityPills.forEach((btn) => {
  btn.addEventListener('click', () => {
    applyGraphicsQuality(btn.dataset.quality);
    saveSettings();
  });
});

/**
 * ============================================================================
 * 8. LOBBY, TIMER PERTANDINGAN, MATCH END & SOCKET.IO
 * ============================================================================
 */
setInterval(() => {
  if (socket.connected) socket.emit('pingCheck', performance.now());
}, 1500);

socket.on('pongCheck', (sentTime) => {
  const rtt = Math.max(1, Math.round(performance.now() - sentTime));
  netState.pingMs = rtt;
  pingEl.textContent = `${rtt} ms`;
  pingEl.classList.remove('ping-good', 'ping-med', 'ping-bad');
  if (rtt < 60) pingEl.classList.add('ping-good');
  else if (rtt <= 130) pingEl.classList.add('ping-med');
  else pingEl.classList.add('ping-bad');
});

function updateMatchTimerUI(sec) {
  netState.timeRemaining = sec;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  hudMatchTimer.textContent = `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  hudMatchTimer.classList.toggle('urgent', sec <= 30);
}

function showLobbyError(msg) {
  lobbyErrorEl.textContent = msg;
  lobbyErrorEl.classList.remove('hidden');
}

modePills.forEach((btn) => {
  btn.addEventListener('click', () => {
    netState.selectedCreateMode = btn.dataset.mode;
    modePills.forEach((p) => p.classList.toggle('active', p === btn));
  });
});

function enterRoomUI(res) {
  netState.inRoom = true;
  netState.matchEnded = false;
  netState.roomCode = res.roomCode;
  netState.mode = res.mode;
  netState.scoreLimit = res.scoreLimit;
  netState.myId = res.player.id;
  netState.team = res.player.team;
  netState.scores = res.scores;
  netState.scoreboardPlayers = res.players;

  player.position.set(res.player.x, res.player.y, res.player.z);
  player.velocity.set(0, 0, 0);
  player.yaw = res.player.yaw;
  player.pitch = 0;
  player.hp = res.player.hp;
  player.alive = res.player.alive;
  player.isSliding = false;
  player.isCrouching = false;

  clearAllRemotePlayers();
  res.players.forEach((p) => {
    if (p.id !== netState.myId) createRemotePlayerAvatar(p);
  });

  matchEndOverlayEl.classList.add('hidden');
  lobbyErrorEl.classList.add('hidden');
  lobbySection.classList.add('hidden');
  roomReadySection.classList.remove('hidden');

  menuRoomCodeEl.textContent = res.roomCode;
  menuRoomModeEl.textContent = res.mode === '1v1' ? '1v1 (First to 20)' : '4v4 (First to 50)';
  menuTeamLabelEl.textContent = res.player.team === 'red' ? 'TIM MERAH' : 'TIM BIRU';
  menuTeamLabelEl.className = `team-text ${res.player.team}`;

  hudRoomCode.textContent = `ROOM: ${res.roomCode}`;
  hudModeBadge.textContent = `FIRST TO ${res.scoreLimit}`;
  hudTeamBadge.textContent = res.player.team === 'red' ? 'TIM MERAH' : 'TIM BIRU';
  hudTeamBadge.className = `team-badge ${res.player.team}`;

  updateMatchTimerUI(res.timeRemaining ?? 300);
  renderScoreboard(res.scores, res.players);
}

function exitRoomToLobby() {
  socket.emit('leaveRoom');
  netState.inRoom = false;
  netState.matchEnded = false;
  netState.roomCode = null;
  clearAllRemotePlayers();
  killFeedEl.innerHTML = '';
  criticalVignetteEl.classList.add('hidden');
  matchEndOverlayEl.classList.add('hidden');
  respawnOverlayEl.classList.add('hidden');
  roomReadySection.classList.add('hidden');
  lobbySection.classList.remove('hidden');
  blocker.classList.remove('hidden');
}

createRoomBtn.addEventListener('click', () => {
  sound.ensureContext();
  socket.emit(
    'createRoom',
    { name: nicknameInput.value, mode: netState.selectedCreateMode, weaponId: weaponState.currentId },
    (res) => {
      if (res && res.ok) enterRoomUI(res);
      else showLobbyError(res?.error || 'Gagal membuat room.');
    }
  );
});

joinRoomBtn.addEventListener('click', () => {
  sound.ensureContext();
  const code = roomCodeInput.value.trim().toUpperCase();
  if (!code) return showLobbyError('Masukkan kode room terlebih dahulu!');
  socket.emit(
    'joinRoom',
    { name: nicknameInput.value, code, weaponId: weaponState.currentId },
    (res) => {
      if (res && res.ok) enterRoomUI(res);
      else showLobbyError(res?.error || 'Gagal bergabung ke room.');
    }
  );
});

copyCodeBtn.addEventListener('click', () => {
  if (!netState.roomCode) return;
  navigator.clipboard?.writeText(netState.roomCode);
  copyCodeBtn.textContent = 'TERSALIN!';
  setTimeout(() => (copyCodeBtn.textContent = 'SALIN'), 1200);
});

leaveRoomBtn.addEventListener('click', exitRoomToLobby);
endLeaveBtn.addEventListener('click', exitRoomToLobby);

playAgainBtn.addEventListener('click', () => {
  if (!netState.inRoom) return;
  socket.emit('playAgain');
});

function addKillFeedEntry(data) {
  const item = document.createElement('div');
  item.className = 'kf-item';
  const weaponShort = WEAPONS[data.weaponId]?.shortName || data.weaponId.toUpperCase();
  const hsTag = data.isHeadshot ? '<span class="kf-hs">[HEADSHOT 2.5x]</span>' : '';
  item.innerHTML = `
    <span class="kf-name ${data.killerTeam}">${data.killerName}</span>
    <span class="kf-weapon">${weaponShort}</span>
    ${hsTag}
    <span class="kf-name ${data.victimTeam}">${data.victimName}</span>
  `;
  killFeedEl.prepend(item);
  while (killFeedEl.children.length > 5) killFeedEl.removeChild(killFeedEl.lastChild);
  setTimeout(() => item.remove(), 5000);
}

function renderScoreboard(scores, playersList) {
  netState.scores = scores;
  netState.scoreboardPlayers = playersList;

  hudScoreBlue.textContent = scores.blue;
  hudScoreRed.textContent = scores.red;
  sbScoreBlueEl.textContent = scores.blue;
  sbScoreRedEl.textContent = scores.red;
  sbRoomInfoEl.textContent = `ROOM ${netState.roomCode || '—'} • ${netState.mode === '1v1' ? '1v1 DUEL' : '4v4 TDM'}`;

  const renderRows = (team) =>
    playersList
      .filter((p) => p.team === team)
      .sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)
      .map((p) => {
        const isMe = p.id === netState.myId ? 'is-me' : '';
        const wName = WEAPONS[p.weaponId]?.shortName || p.weaponId;
        const status = p.alive ? 'HIDUP' : 'MATI';
        return `<tr class="${isMe}"><td>${p.name}</td><td>${wName}</td><td>${p.kills}</td><td>${p.deaths}</td><td>${status}</td></tr>`;
      })
      .join('');

  sbBodyBlueEl.innerHTML = renderRows('blue') || '<tr><td colspan="5">Kosong</td></tr>';
  sbBodyRedEl.innerHTML = renderRows('red') || '<tr><td colspan="5">Kosong</td></tr>';
}

socket.on('matchTimerUpdate', ({ timeRemaining }) => {
  updateMatchTimerUI(timeRemaining);
});

socket.on('ammoSync', ({ ammo, isReloading }) => {
  weaponState.ammo = ammo;
  weaponState.isReloading = isReloading;
  if (!isReloading) reloadBarWrapEl.classList.add('hidden');
  updateAmmoHUD();
});

socket.on('playerJoined', (pData) => {
  if (pData.id !== netState.myId) createRemotePlayerAvatar(pData);
});

socket.on('playerLeft', ({ id }) => removeRemotePlayerAvatar(id));

socket.on('playerMoved', (data) => {
  const entry = remotePlayers.get(data.id);
  if (!entry) return;
  entry.targetPos.set(data.x, data.y, data.z);
  entry.targetYaw = data.yaw;
  entry.targetPitch = data.pitch;
  entry.data.isSprinting = data.isSprinting;
  entry.data.isCrouching = data.isCrouching;
  entry.data.isSliding = data.isSliding;
});

socket.on('playerWeaponChanged', ({ id, weaponId }) => {
  const entry = remotePlayers.get(id);
  if (!entry) return;
  entry.data.weaponId = weaponId;
  entry.weaponHolder.remove(entry.weaponMesh);
  entry.weaponMesh = buildRemoteWeaponMesh(weaponId);
  entry.weaponHolder.add(entry.weaponMesh);
});

socket.on('remoteShoot', ({ start, end, hitNormal, weaponId }) => {
  const startVec = new THREE.Vector3(start.x, start.y, start.z);
  const endVec = new THREE.Vector3(end.x, end.y, end.z);
  spawnBulletTracer(startVec, endVec);
  if (hitNormal) spawnImpactEffect(endVec, new THREE.Vector3(hitNormal.x, hitNormal.y, hitNormal.z));
  const dist = player.position.distanceTo(startVec);
  const vol = Math.max(0.06, Math.min(0.75, 1 - dist / 65));
  sound.playShot(weaponId, vol);
});

socket.on('playerDamaged', ({ targetId, hp, damage }) => {
  if (targetId === netState.myId) {
    player.hp = hp;
    player.shakeIntensity = Math.min(0.11, player.shakeIntensity + 0.045 + damage * 0.0005);
    document.body.style.boxShadow = 'inset 0 0 85px rgba(239, 68, 68, 0.78)';
    setTimeout(() => (document.body.style.boxShadow = 'none'), 140);
  } else {
    const entry = remotePlayers.get(targetId);
    if (entry) {
      entry.data.hp = hp;
      updateRemoteNameplate(entry);
    }
  }
});

socket.on('playerKilled', (data) => {
  addKillFeedEntry(data);
  renderScoreboard(data.scores, data.players);

  if (data.victimId === netState.myId) {
    player.alive = false;
    player.hp = 0;
    player.isSliding = false;
    player.isCrouching = false;
    weaponState.isFiringHeld = false;
    weaponState.isADS = false;
    sniperScopeEl.classList.add('hidden');
    criticalVignetteEl.classList.add('hidden');
    respawnKillerEl.textContent = `Dieliminasi oleh ${data.killerName} (${WEAPONS[data.weaponId]?.shortName || data.weaponId})`;
    respawnOverlayEl.classList.remove('hidden');

    let sec = 3;
    respawnCountdownEl.textContent = sec;
    clearInterval(respawnInterval);
    respawnInterval = setInterval(() => {
      sec--;
      if (sec > 0) respawnCountdownEl.textContent = sec;
    }, 1000);
  } else {
    const entry = remotePlayers.get(data.victimId);
    if (entry) {
      entry.data.alive = false;
      entry.data.hp = 0;
      entry.group.visible = false;
    }
  }
});

socket.on('playerRespawn', (data) => {
  if (data.id === netState.myId) {
    clearInterval(respawnInterval);
    respawnOverlayEl.classList.add('hidden');
    player.alive = true;
    player.hp = data.hp;
    player.position.set(data.x, data.y, data.z);
    player.velocity.set(0, 0, 0);
    player.yaw = data.yaw;
    player.pitch = 0;
    player.isSliding = false;
    player.isCrouching = false;
    player.currentHeight = CONFIG.player.standHeight;
    player.currentEyeHeight = CONFIG.player.standEyeHeight;

    weaponState.ammo = data.ammo ?? WEAPONS[weaponState.currentId].magSize;
    weaponState.isReloading = false;
    reloadBarWrapEl.classList.add('hidden');
    updateAmmoHUD();
  } else {
    const entry = remotePlayers.get(data.id);
    if (entry) {
      entry.data.alive = true;
      entry.data.hp = data.hp;
      entry.data.isCrouching = false;
      entry.data.isSliding = false;
      entry.targetPos.set(data.x, data.y, data.z);
      entry.group.position.set(data.x, data.y, data.z);
      entry.targetYaw = data.yaw;
      entry.group.rotation.y = data.yaw;
      entry.group.visible = true;
      updateRemoteNameplate(entry);
    }
  }
});

socket.on('matchEnded', (data) => {
  netState.matchEnded = true;
  clearInterval(respawnInterval);
  weaponState.isFiringHeld = false;
  weaponState.isADS = false;
  weaponState.isReloading = false;

  if (document.pointerLockElement === renderer.domElement) {
    document.exitPointerLock();
  }

  hud.classList.add('hidden');
  blocker.classList.add('hidden');
  respawnOverlayEl.classList.add('hidden');
  scoreboardOverlayEl.classList.add('hidden');
  sniperScopeEl.classList.add('hidden');
  criticalVignetteEl.classList.add('hidden');

  if (data.winnerTeam === 'draw') {
    endResultBadgeEl.textContent = 'DRAW';
    endResultBadgeEl.className = 'end-badge draw';
  } else if (data.winnerTeam === netState.team) {
    endResultBadgeEl.textContent = 'VICTORY';
    endResultBadgeEl.className = 'end-badge victory';
  } else {
    endResultBadgeEl.textContent = 'DEFEAT';
    endResultBadgeEl.className = 'end-badge defeat';
  }

  endReasonEl.textContent = data.reason === 'score'
    ? `Batas Skor Tercapai (First to ${data.scoreLimit})`
    : 'Waktu Pertandingan Habis (05:00)';

  endScoreBlueEl.textContent = data.scores.blue;
  endScoreRedEl.textContent = data.scores.red;

  if (data.mvp) {
    const teamTag = data.mvp.team === 'red' ? 'Tim Merah' : 'Tim Biru';
    mvpNameEl.textContent = `${data.mvp.name} (${teamTag})`;
    mvpStatsEl.textContent = `${data.mvp.kills} Kills • ${data.mvp.deaths} Deaths`;
  } else {
    mvpNameEl.textContent = '—';
    mvpStatsEl.textContent = '';
  }

  matchEndOverlayEl.classList.remove('hidden');
});

socket.on('matchRestarted', (data) => {
  netState.matchEnded = false;
  matchEndOverlayEl.classList.add('hidden');
  respawnOverlayEl.classList.add('hidden');
  killFeedEl.innerHTML = '';

  const me = data.players.find((p) => p.id === netState.myId);
  if (me) {
    player.position.set(me.x, me.y, me.z);
    player.velocity.set(0, 0, 0);
    player.yaw = me.yaw;
    player.pitch = 0;
    player.hp = me.hp;
    player.alive = true;
    player.isSliding = false;
    player.isCrouching = false;
  }

  weaponState.ammo = WEAPONS[weaponState.currentId].magSize;
  weaponState.isReloading = false;
  reloadBarWrapEl.classList.add('hidden');
  updateAmmoHUD();

  clearAllRemotePlayers();
  data.players.forEach((p) => {
    if (p.id !== netState.myId) createRemotePlayerAvatar(p);
  });

  updateMatchTimerUI(data.timeRemaining);
  renderScoreboard(data.scores, data.players);

  blocker.classList.remove('hidden');
  openSettingsPanel(false);
});

socket.on('scoreboardUpdate', ({ scores, players }) => renderScoreboard(scores, players));

/**
 * ============================================================================
 * 9. KONTROL SENJATA, RAYCASTER & INPUT
 * ============================================================================
 */
const keys = new Set();
let isLocked = false;
const raycaster = new THREE.Raycaster();

function selectWeaponClass(weaponId) {
  const spec = WEAPONS[weaponId];
  if (!spec) return;
  weaponState.currentId = weaponId;
  weaponState.ammo = spec.magSize;
  weaponState.isReloading = false;
  weaponState.reloadTimer = 0;
  weaponState.fireCooldown = 0;
  weaponState.isADS = false;
  weaponState.adsAlpha = 0;
  weaponState.recoilOffsetZ = 0;
  weaponState.recoilRotX = 0;
  weaponState.spreadBloom = 0;

  buildWeaponViewmodel(weaponId);
  updateAmmoHUD();

  weaponCards.forEach((card) => card.classList.toggle('active', card.dataset.weapon === weaponId));
  if (netState.inRoom) socket.emit('changeWeapon', { weaponId });
}

weaponCards.forEach((card) => card.addEventListener('click', () => selectWeaponClass(card.dataset.weapon)));
selectWeaponClass('ar');

function updateAmmoHUD() {
  const spec = WEAPONS[weaponState.currentId];
  hudWeaponName.textContent = spec.name;
  hudFireMode.textContent = spec.fireModeLabel;
  ammoCurrentEl.textContent = weaponState.ammo;
  ammoMaxEl.textContent = spec.magSize;
  ammoCurrentEl.classList.toggle('low', weaponState.ammo <= Math.ceil(spec.magSize * 0.25));
  reloadHintEl.classList.toggle('hidden', weaponState.ammo > 0 || weaponState.isReloading);
}

function showCombatHit(damage, isHeadshot) {
  const badge = document.createElement('div');
  badge.className = isHeadshot ? 'hit-badge kill' : 'hit-badge';
  badge.textContent = isHeadshot ? `HEADSHOT -${damage} HP (2.5x)` : `HIT -${damage} HP`;
  combatFeedEl.appendChild(badge);
  if (combatFeedEl.children.length > 3) combatFeedEl.removeChild(combatFeedEl.firstChild);
  setTimeout(() => badge.remove(), 850);
}

function triggerHitmarker(isHeadshot) {
  sound.playHitmarker(isHeadshot);
  hitmarkerEl.classList.toggle('headshot', isHeadshot);
  hitmarkerEl.classList.remove('hidden');
  clearTimeout(hitmarkerTimeout);
  hitmarkerTimeout = setTimeout(() => {
    hitmarkerEl.classList.add('hidden');
    hitmarkerEl.classList.remove('headshot');
  }, isHeadshot ? 175 : 110);
}

function startReload() {
  const spec = WEAPONS[weaponState.currentId];
  if (!player.alive || netState.matchEnded || weaponState.isReloading || weaponState.ammo >= spec.magSize) return;
  weaponState.isReloading = true;
  weaponState.reloadTimer = spec.reloadTime;
  weaponState.isADS = false;
  reloadHintEl.classList.add('hidden');
  reloadBarWrapEl.classList.remove('hidden');
  sound.playReload(spec.reloadTime);
  socket.emit('playerReload');
}

function fireWeapon() {
  if (!player.alive || !netState.inRoom || netState.matchEnded) return;
  const spec = WEAPONS[weaponState.currentId];
  if (weaponState.isReloading || weaponState.fireCooldown > 0) return;

  if (weaponState.ammo <= 0) {
    sound.playEmptyClick();
    weaponState.fireCooldown = 0.25;
    startReload();
    return;
  }

  weaponState.ammo--;
  weaponState.fireCooldown = spec.fireInterval;
  updateAmmoHUD();

  sound.playShot(spec.id, 1.0);
  weaponState.muzzleFlashTimer = 0.045;
  if (muzzleFlashMesh) {
    muzzleFlashMesh.visible = true;
    muzzleFlashMesh.rotation.z = Math.random() * Math.PI * 2;
  }
  muzzleLight.intensity = 4.5;
  player.shakeIntensity = Math.min(0.08, player.shakeIntensity + spec.shakeAmount);

  weaponState.recoilOffsetZ = Math.min(0.16, weaponState.recoilOffsetZ + spec.vmRecoilZ);
  weaponState.recoilRotX = Math.min(0.24, weaponState.recoilRotX + spec.vmRecoilRotX);
  weaponState.camRecoilPitch += spec.cameraRecoilPitch * (0.85 + Math.random() * 0.3);
  weaponState.camRecoilYaw += (Math.random() - 0.5) * 2 * spec.cameraRecoilYaw;

  const horizSpeed = Math.hypot(player.velocity.x, player.velocity.z);
  const moveSpread = (horizSpeed / CONFIG.player.sprintSpeed) * 0.015;
  const airSpread = player.isGrounded ? 0 : 0.025;
  const crouchSpreadMult = player.isCrouching && !player.isSliding ? 0.68 : 1.0;
  const baseSpread = THREE.MathUtils.lerp(spec.hipSpread, spec.adsSpread, weaponState.adsAlpha) * crouchSpreadMult;
  const totalSpread = baseSpread + moveSpread * (1 - weaponState.adsAlpha * 0.7) + airSpread + weaponState.spreadBloom;
  weaponState.spreadBloom = Math.min(0.035, weaponState.spreadBloom + 0.006);

  const spreadNDC = new THREE.Vector2(
    (Math.random() - 0.5) * 2 * totalSpread,
    (Math.random() - 0.5) * 2 * totalSpread
  );

  const rayTargets = [...environmentMeshes];
  for (const entry of remotePlayers.values()) {
    if (entry.data.alive && entry.data.team !== netState.team) {
      rayTargets.push(...entry.hitMeshes);
    }
  }

  raycaster.far = spec.maxRange;
  raycaster.setFromCamera(spreadNDC, camera);
  const hits = raycaster.intersectObjects(rayTargets, false);

  let hitPoint;
  let hitNormalData = null;
  let hitPlayerId = null;
  let hitbox = null;

  if (hits.length > 0) {
    const hit = hits[0];
    hitPoint = hit.point;
    const udata = hit.object.userData;

    if (udata && udata.type === 'remotePlayer') {
      hitPlayerId = udata.playerId;
      hitbox = udata.hitbox;
      const isHead = hitbox === 'head';
      const expectedDmg = Math.round(spec.damage * (isHead ? HEADSHOT_MULTIPLIER : 1));
      triggerHitmarker(isHead);
      showCombatHit(expectedDmg, isHead);
      spawnFloatingDamage(hit.point, expectedDmg, isHead);
    } else if (hit.face) {
      const worldNormal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      hitNormalData = { x: worldNormal.x, y: worldNormal.y, z: worldNormal.z };
      spawnImpactEffect(hit.point, worldNormal);
    }
  } else {
    hitPoint = raycaster.ray.origin.clone().addScaledVector(raycaster.ray.direction, spec.maxRange);
  }

  const muzzleOffset = weaponState.adsAlpha > 0.65
    ? new THREE.Vector3(0, -0.06, -0.5)
    : new THREE.Vector3(0.18, -0.14, -0.55);
  const tracerStart = muzzleOffset.applyMatrix4(camera.matrixWorld);
  spawnBulletTracer(tracerStart, hitPoint);

  socket.emit('playerShoot', {
    weaponId: spec.id,
    start: { x: tracerStart.x, y: tracerStart.y, z: tracerStart.z },
    end: { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z },
    hitNormal: hitNormalData,
    hitPlayerId,
    hitbox,
  });
}

playBtn.addEventListener('click', () => {
  if (!netState.inRoom || netState.matchEnded) return;
  sound.ensureContext();
  openSettingsPanel(false);
  try {
    renderer.domElement.requestPointerLock();
  } catch (err) {
    console.warn('Pointer Lock ditolak:', err);
  }
});

document.addEventListener('pointerlockchange', () => {
  isLocked = document.pointerLockElement === renderer.domElement;
  if (isLocked) {
    blocker.classList.add('hidden');
    hud.classList.remove('hidden');
  } else {
    if (!netState.matchEnded) {
      blocker.classList.remove('hidden');
    }
    hud.classList.add('hidden');
    sniperScopeEl.classList.add('hidden');
    scoreboardOverlayEl.classList.add('hidden');
    keys.clear();
    weaponState.isFiringHeld = false;
    weaponState.isADS = false;
  }
});

document.addEventListener('mousemove', (e) => {
  if (!isLocked) return;
  const fovRatio = camera.fov / CONFIG.player.baseFov;
  const sens = CONFIG.mouseBaseSensitivity * player.sensitivity * fovRatio;
  player.yaw -= e.movementX * sens;
  player.pitch -= e.movementY * sens;
  const maxPitch = Math.PI / 2 - 0.04;
  player.pitch = Math.max(-maxPitch, Math.min(maxPitch, player.pitch));

  weaponState.swayX = THREE.MathUtils.clamp(weaponState.swayX - e.movementX * 0.00018, -0.028, 0.028);
  weaponState.swayY = THREE.MathUtils.clamp(weaponState.swayY + e.movementY * 0.00018, -0.024, 0.024);
});

window.addEventListener('mousedown', (e) => {
  if (!isLocked || !player.alive || netState.matchEnded) return;
  if (e.button === 0) {
    weaponState.isFiringHeld = true;
    fireWeapon();
  } else if (e.button === 2 && !weaponState.isReloading) {
    weaponState.isADS = true;
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 0) weaponState.isFiringHeld = false;
  else if (e.button === 2) weaponState.isADS = false;
});

window.addEventListener('contextmenu', (e) => e.preventDefault());

function tryTriggerSlide() {
  if (!isLocked || !player.alive || player.isSliding || player.slideCooldownTimer > 0) return;
  const horizSpeed = Math.hypot(player.velocity.x, player.velocity.z);
  if (player.isGrounded && horizSpeed >= 8.2) {
    player.isSliding = true;
    player.slideTimer = CONFIG.player.slideDuration;
    player.slideCooldownTimer = CONFIG.player.slideCooldown;

    const dirX = player.velocity.x / horizSpeed;
    const dirZ = player.velocity.z / horizSpeed;
    player.slideDir.set(dirX, dirZ);

    const boostSpeed = Math.min(
      CONFIG.player.maxBhopSpeed,
      Math.max(CONFIG.player.slideInitialSpeed, horizSpeed + 3.0)
    );
    player.velocity.x = dirX * boostSpeed;
    player.velocity.z = dirZ * boostSpeed;
    sound.playSlide();
  }
}

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (isLocked) {
    if (e.code === 'Space') {
      e.preventDefault();
      if (!e.repeat) player.jumpBufferTimer = CONFIG.player.jumpBufferWindow;
    }
    if (e.code === 'KeyR') startReload();
    if (e.code === 'Tab') {
      e.preventDefault();
      scoreboardOverlayEl.classList.remove('hidden');
    }
    if (e.code === 'KeyC' || e.code === 'ControlLeft' || e.code === 'ControlRight') {
      e.preventDefault();
      if (!e.repeat) tryTriggerSlide();
    }
  }
});

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
  if (e.code === 'Tab') scoreboardOverlayEl.classList.add('hidden');
});

window.addEventListener('blur', () => {
  keys.clear();
  weaponState.isFiringHeld = false;
  weaponState.isADS = false;
  scoreboardOverlayEl.classList.add('hidden');
});

/**
 * ============================================================================
 * 10. FISIKA GERAKAN KOMPETITIF & COLLISION
 * ============================================================================
 */
function getRampHeightAt(ramp, x, z) {
  let t = 0;
  if (ramp.direction === '+z') t = (z - ramp.minZ) / (ramp.maxZ - ramp.minZ);
  else if (ramp.direction === '-z') t = (ramp.maxZ - z) / (ramp.maxZ - ramp.minZ);
  else if (ramp.direction === '+x') t = (x - ramp.minX) / (ramp.maxX - ramp.minX);
  else if (ramp.direction === '-x') t = (ramp.maxX - x) / (ramp.maxX - ramp.minX);
  t = Math.max(0, Math.min(1, t));
  return ramp.baseY + t * (ramp.topY - ramp.baseY);
}

function pushOutFromAABB(pos, radius, minX, maxX, minZ, maxZ) {
  const closestX = Math.max(minX, Math.min(pos.x, maxX));
  const closestZ = Math.max(minZ, Math.min(pos.z, maxZ));
  const dx = pos.x - closestX;
  const dz = pos.z - closestZ;
  const distSq = dx * dx + dz * dz;
  if (distSq >= radius * radius) return false;

  if (distSq > 1e-8) {
    const dist = Math.sqrt(distSq);
    const overlap = radius - dist;
    pos.x += (dx / dist) * overlap;
    pos.z += (dz / dist) * overlap;
  } else {
    const minPen = Math.min(pos.x - minX, maxX - pos.x, pos.z - minZ, maxZ - pos.z);
    if (minPen === pos.x - minX) pos.x = minX - radius;
    else if (minPen === maxX - pos.x) pos.x = maxX + radius;
    else if (minPen === pos.z - minZ) pos.z = minZ - radius;
    else pos.z = maxZ + radius;
  }
  return true;
}

function updatePlayerPhysics(dt) {
  const p = CONFIG.player;
  const spec = WEAPONS[weaponState.currentId];
  const pos = player.position;
  const vel = player.velocity;

  const isCritical = netState.inRoom && !netState.matchEnded && player.alive && player.hp > 0 && player.hp < 30;
  criticalVignetteEl.classList.toggle('hidden', !isCritical);

  if (!player.alive || netState.matchEnded) {
    camera.position.set(pos.x, pos.y + 0.65, pos.z);
    hpValueEl.textContent = `${player.hp} / ${player.maxHp}`;
    hpBarEl.style.width = `${(player.hp / player.maxHp) * 100}%`;
    return;
  }

  if (player.slideCooldownTimer > 0) player.slideCooldownTimer = Math.max(0, player.slideCooldownTimer - dt);
  if (player.jumpBufferTimer > 0) player.jumpBufferTimer = Math.max(0, player.jumpBufferTimer - dt);

  const crouchHeld = isLocked && (keys.has('KeyC') || keys.has('ControlLeft') || keys.has('ControlRight'));
  const spaceHeld = isLocked && keys.has('Space');

  if (player.isSliding) {
    player.slideTimer -= dt;
    if (player.slideTimer <= 0 || !player.isGrounded) player.isSliding = false;
  }
  player.isCrouching = crouchHeld || player.isSliding;

  let moveForward = 0;
  let moveRight = 0;
  if (isLocked) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveForward += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveForward -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveRight += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveRight -= 1;
  }

  const hasInput = moveForward !== 0 || moveRight !== 0;
  const wantsSprint =
    isLocked &&
    !weaponState.isADS &&
    !player.isCrouching &&
    (keys.has('ShiftLeft') || keys.has('ShiftRight')) &&
    moveForward > 0;

  player.isSprinting = wantsSprint;
  const adsMult = weaponState.isADS ? p.adsSpeedFactor : 1.0;
  const baseMoveSpeed = player.isCrouching ? p.crouchSpeed : wantsSprint ? p.sprintSpeed : p.walkSpeed;
  const targetSpeed = baseMoveSpeed * spec.speedMult * adsMult;

  const forwardX = -Math.sin(player.yaw);
  const forwardZ = -Math.cos(player.yaw);
  const rightX = Math.cos(player.yaw);
  const rightZ = -Math.sin(player.yaw);

  let wishX = forwardX * moveForward + rightX * moveRight;
  let wishZ = forwardZ * moveForward + rightZ * moveRight;
  const wishLen = Math.hypot(wishX, wishZ);
  if (wishLen > 0) {
    wishX /= wishLen;
    wishZ /= wishLen;
  }

  const willBhopJump = player.isGrounded && (player.jumpBufferTimer > 0 || spaceHeld);

  if (player.isSliding) {
    const speed = Math.hypot(vel.x, vel.z);
    if (speed > 0) {
      const drop = speed * p.slideFriction * dt;
      const newSpeed = Math.max(p.crouchSpeed, speed - drop) / speed;
      vel.x *= newSpeed;
      vel.z *= newSpeed;
    }
    if (hasInput) {
      vel.x += wishX * 9.0 * dt;
      vel.z += wishZ * 9.0 * dt;
    }
  } else if (player.isGrounded) {
    if (!willBhopJump) {
      const speed = Math.hypot(vel.x, vel.z);
      if (speed > 0) {
        const drop = speed * p.groundFriction * dt;
        const newSpeed = Math.max(0, speed - drop) / speed;
        vel.x *= newSpeed;
        vel.z *= newSpeed;
      }
    }

    if (hasInput) {
      const currentProj = vel.x * wishX + vel.z * wishZ;
      const addSpeed = targetSpeed - currentProj;
      if (addSpeed > 0) {
        const accelSpeed = Math.min(p.groundAccel * dt * targetSpeed * 0.25, addSpeed);
        vel.x += wishX * accelSpeed;
        vel.z += wishZ * accelSpeed;
      }
    }

    if (!willBhopJump) {
      const horiz = Math.hypot(vel.x, vel.z);
      if (horiz > Math.max(targetSpeed, p.sprintSpeed)) {
        const decel = Math.max(targetSpeed, horiz - 22 * dt);
        const s = decel / horiz;
        vel.x *= s;
        vel.z *= s;
      }
    }
  } else if (hasInput) {
    const airWish = Math.min(targetSpeed, p.airWishCap);
    const currentProj = vel.x * wishX + vel.z * wishZ;
    const addSpeed = airWish - currentProj;
    if (addSpeed > 0) {
      const accelSpeed = Math.min(p.airStrafeAccel * dt * airWish, addSpeed);
      vel.x += wishX * accelSpeed;
      vel.z += wishZ * accelSpeed;
    }
  }

  if (willBhopJump) {
    vel.y = p.jumpVelocity;
    player.isGrounded = false;
    player.isSliding = false;
    player.jumpBufferTimer = 0;

    const currHoriz = Math.hypot(vel.x, vel.z);
    if (hasInput && currHoriz >= p.walkSpeed && currHoriz < p.maxBhopSpeed) {
      const boost = Math.min(p.maxBhopSpeed, currHoriz + 0.45);
      vel.x = (vel.x / currHoriz) * boost;
      vel.z = (vel.z / currHoriz) * boost;
    }
  }

  const finalHoriz = Math.hypot(vel.x, vel.z);
  if (finalHoriz > p.maxBhopSpeed) {
    const cap = p.maxBhopSpeed / finalHoriz;
    vel.x *= cap;
    vel.z *= cap;
  }

  const targetHeight = player.isCrouching ? p.crouchHeight : p.standHeight;
  const targetEye = player.isCrouching ? p.crouchEyeHeight : p.standEyeHeight;
  player.currentHeight = THREE.MathUtils.lerp(player.currentHeight, targetHeight, Math.min(1, dt * 16));
  player.currentEyeHeight = THREE.MathUtils.lerp(player.currentEyeHeight, targetEye, Math.min(1, dt * 16));

  const prevY = pos.y;
  pos.x += vel.x * dt;
  pos.z += vel.z * dt;

  for (let i = 0; i < boxColliders.length; i++) {
    const box = boxColliders[i];
    if (pos.y + p.stepHeight < box.maxY && pos.y + player.currentHeight > box.minY) {
      const oldX = pos.x, oldZ = pos.z;
      if (pushOutFromAABB(pos, p.radius, box.minX, box.maxX, box.minZ, box.maxZ)) {
        const nx = pos.x - oldX, nz = pos.z - oldZ;
        const nLen = Math.hypot(nx, nz);
        if (nLen > 1e-6) {
          const ux = nx / nLen, uz = nz / nLen;
          const dot = vel.x * ux + vel.z * uz;
          if (dot < 0) {
            vel.x -= dot * ux;
            vel.z -= dot * uz;
          }
        }
      }
    }
  }

  for (let i = 0; i < rampColliders.length; i++) {
    const ramp = rampColliders[i];
    if (pos.x + p.radius > ramp.minX && pos.x - p.radius < ramp.maxX &&
        pos.z + p.radius > ramp.minZ && pos.z - p.radius < ramp.maxZ) {
      const rampY = getRampHeightAt(ramp, pos.x, pos.z);
      if (pos.y + p.stepHeight < rampY && pos.y + player.currentHeight > ramp.baseY) {
        pushOutFromAABB(pos, p.radius, ramp.minX, ramp.maxX, ramp.minZ, ramp.maxZ);
      }
    }
  }

  const limit = CONFIG.arenaSize / 2 - p.radius;
  pos.x = Math.max(-limit, Math.min(limit, pos.x));
  pos.z = Math.max(-limit, Math.min(limit, pos.z));

  const wasGrounded = player.isGrounded;
  vel.y += p.gravity * dt;
  pos.y += vel.y * dt;

  let supportY = 0;
  for (let i = 0; i < boxColliders.length; i++) {
    const box = boxColliders[i];
    if (pos.x + p.radius * 0.85 > box.minX && pos.x - p.radius * 0.85 < box.maxX &&
        pos.z + p.radius * 0.85 > box.minZ && pos.z - p.radius * 0.85 < box.maxZ) {
      if (prevY >= box.maxY - p.stepHeight && pos.y <= box.maxY + 0.05) supportY = Math.max(supportY, box.maxY);
      if (vel.y > 0 && prevY + player.currentHeight <= box.minY + 0.1 && pos.y + player.currentHeight > box.minY) {
        pos.y = box.minY - player.currentHeight;
        vel.y = 0;
      }
    }
  }

  for (let i = 0; i < rampColliders.length; i++) {
    const ramp = rampColliders[i];
    if (pos.x + p.radius * 0.5 > ramp.minX && pos.x - p.radius * 0.5 < ramp.maxX &&
        pos.z + p.radius * 0.5 > ramp.minZ && pos.z - p.radius * 0.5 < ramp.maxZ) {
      const rampY = getRampHeightAt(ramp, pos.x, pos.z);
      if (prevY >= rampY - p.stepHeight) supportY = Math.max(supportY, rampY);
    }
  }

  if (pos.y <= supportY && vel.y <= 0) {
    pos.y = supportY;
    vel.y = 0;
    player.isGrounded = true;
  } else if (wasGrounded && vel.y <= 0 && !willBhopJump && pos.y - supportY <= p.stepHeight) {
    pos.y = supportY;
    vel.y = 0;
    player.isGrounded = true;
  } else {
    player.isGrounded = false;
  }

  if (pos.y < 0) {
    pos.y = 0;
    vel.y = 0;
    player.isGrounded = true;
  }

  const actualHorizSpeed = Math.hypot(vel.x, vel.z);
  let bobOffset = 0;
  if (player.isGrounded && !player.isSliding && actualHorizSpeed > 0.8) {
    const bobFreq = player.isSprinting ? 14 : player.isCrouching ? 8 : 10;
    const bobAmp = (player.isSprinting ? 0.055 : 0.03) * (1 - weaponState.adsAlpha * 0.75);
    player.headBobTimer += dt * bobFreq;
    bobOffset = Math.sin(player.headBobTimer) * bobAmp;
  } else {
    player.headBobTimer = 0;
  }

  player.shakeIntensity = Math.max(0, player.shakeIntensity - dt * 0.24);
  const shakeX = (Math.random() - 0.5) * 2 * player.shakeIntensity;
  const shakeY = (Math.random() - 0.5) * 2 * player.shakeIntensity;
  const shakeRotZ = (Math.random() - 0.5) * 1.2 * player.shakeIntensity;

  const targetRoll = player.isSliding ? 0.045 : 0;
  player.cameraRoll = THREE.MathUtils.lerp(player.cameraRoll, targetRoll, Math.min(1, dt * 12));

  camera.position.set(pos.x + shakeX * 0.35, pos.y + player.currentEyeHeight + bobOffset + shakeY * 0.35, pos.z);
  camera.rotation.y = player.yaw + weaponState.camRecoilYaw + shakeX * 0.35;
  camera.rotation.x = THREE.MathUtils.clamp(
    player.pitch + weaponState.camRecoilPitch + shakeY * 0.35,
    -Math.PI / 2 + 0.02,
    Math.PI / 2 - 0.02
  );
  camera.rotation.z = player.cameraRoll + shakeRotZ;

  speedBarEl.style.width = `${Math.min(100, (actualHorizSpeed / p.maxBhopSpeed) * 100).toFixed(0)}%`;
  if (player.isSliding) moveStateEl.textContent = `SLIDE ${actualHorizSpeed.toFixed(0)}m/s`;
  else if (!player.isGrounded && actualHorizSpeed > p.sprintSpeed + 0.6) moveStateEl.textContent = `BHOP ${actualHorizSpeed.toFixed(0)}m/s`;
  else if (!player.isGrounded) moveStateEl.textContent = 'AIRBORNE';
  else if (player.isCrouching) moveStateEl.textContent = 'CROUCH';
  else if (weaponState.isADS) moveStateEl.textContent = 'AIMING';
  else if (player.isSprinting && actualHorizSpeed > 8) moveStateEl.textContent = 'SPRINTING';
  else if (actualHorizSpeed > 0.5) moveStateEl.textContent = 'MOVING';
  else moveStateEl.textContent = 'READY';

  hpValueEl.textContent = `${player.hp} / ${player.maxHp}`;
  hpBarEl.style.width = `${(player.hp / player.maxHp) * 100}%`;
}

function updateWeaponAndCamera(dt) {
  const spec = WEAPONS[weaponState.currentId];

  if (weaponState.fireCooldown > 0) weaponState.fireCooldown = Math.max(0, weaponState.fireCooldown - dt);
  if (isLocked && player.alive && !netState.matchEnded && weaponState.isFiringHeld && spec.automatic) fireWeapon();

  if (weaponState.isReloading) {
    weaponState.reloadTimer -= dt;
    const progress = 1 - Math.max(0, weaponState.reloadTimer) / spec.reloadTime;
    reloadBarEl.style.width = `${(progress * 100).toFixed(0)}%`;
    if (weaponState.reloadTimer <= 0) {
      weaponState.isReloading = false;
      weaponState.ammo = spec.magSize;
      reloadBarWrapEl.classList.add('hidden');
      updateAmmoHUD();
    }
  }

  if (weaponState.muzzleFlashTimer > 0) {
    weaponState.muzzleFlashTimer -= dt;
    if (weaponState.muzzleFlashTimer <= 0) {
      if (muzzleFlashMesh) muzzleFlashMesh.visible = false;
      muzzleLight.intensity = 0;
    }
  }

  const recDecay = Math.min(1, dt * 13);
  weaponState.recoilOffsetZ = THREE.MathUtils.lerp(weaponState.recoilOffsetZ, 0, recDecay);
  weaponState.recoilRotX = THREE.MathUtils.lerp(weaponState.recoilRotX, 0, recDecay);
  weaponState.camRecoilPitch = THREE.MathUtils.lerp(weaponState.camRecoilPitch, 0, Math.min(1, dt * 10));
  weaponState.camRecoilYaw = THREE.MathUtils.lerp(weaponState.camRecoilYaw, 0, Math.min(1, dt * 10));
  weaponState.spreadBloom = Math.max(0, weaponState.spreadBloom - dt * 0.055);
  weaponState.swayX = THREE.MathUtils.lerp(weaponState.swayX, 0, Math.min(1, dt * 10));
  weaponState.swayY = THREE.MathUtils.lerp(weaponState.swayY, 0, Math.min(1, dt * 10));

  const targetAds = player.alive && !netState.matchEnded && weaponState.isADS && !weaponState.isReloading ? 1 : 0;
  weaponState.adsAlpha = THREE.MathUtils.lerp(weaponState.adsAlpha, targetAds, Math.min(1, dt * 14));

  const actualHorizSpeed = Math.hypot(player.velocity.x, player.velocity.z);
  const baseFov = CONFIG.player.baseFov;
  const hipFov = player.isSliding
    ? Math.min(122, baseFov + 10)
    : player.isSprinting && actualHorizSpeed > 8.5
      ? Math.min(118, baseFov + 6)
      : baseFov;
  const targetFov = THREE.MathUtils.lerp(hipFov, spec.adsFov, weaponState.adsAlpha);
  if (Math.abs(camera.fov - targetFov) > 0.05) {
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, Math.min(1, dt * 14));
    camera.updateProjectionMatrix();
  }

  const showScope = isLocked && player.alive && !netState.matchEnded && spec.hasScopeOverlay && weaponState.adsAlpha > 0.72;
  sniperScopeEl.classList.toggle('hidden', !showScope);
  weaponPivot.visible = player.alive && !netState.matchEnded && !showScope;

  const walkAmt = player.isGrounded && !player.isSliding ? Math.min(1, actualHorizSpeed / CONFIG.player.walkSpeed) : 0;
  const swayMult = 1 - weaponState.adsAlpha * 0.85;
  const bobX = Math.cos(player.headBobTimer * 0.5) * 0.012 * walkAmt * swayMult;
  const bobY = Math.abs(Math.sin(player.headBobTimer * 0.5)) * -0.012 * walkAmt * swayMult;

  const basePos = spec.hipPos.clone().lerp(spec.adsPos, weaponState.adsAlpha);
  const reloadDropY = weaponState.isReloading ? -0.11 : 0;
  const reloadTiltZ = weaponState.isReloading ? 0.42 : player.isSliding ? -0.14 : 0;
  const reloadTiltX = weaponState.isReloading ? -0.35 : 0;

  weaponPivot.position.set(
    basePos.x + bobX + weaponState.swayX * swayMult,
    basePos.y + bobY + weaponState.swayY * swayMult + reloadDropY,
    basePos.z + weaponState.recoilOffsetZ
  );
  weaponPivot.rotation.set(weaponState.recoilRotX + reloadTiltX, 0, reloadTiltZ);
  muzzleLight.position.copy(weaponPivot.position).add(spec.muzzleLocal);

  crosshair.classList.toggle('hidden', showScope || !player.alive || netState.matchEnded);
  crosshair.classList.toggle('ads-tight', weaponState.adsAlpha > 0.5);
  const crouchTight = player.isCrouching && !player.isSliding ? 0.72 : 1.0;
  const chSpread =
    (6 + (actualHorizSpeed / CONFIG.player.sprintSpeed) * 7 + (player.isGrounded ? 0 : 6) + weaponState.spreadBloom * 320) *
    crouchTight *
    (1 - weaponState.adsAlpha * 0.65);
  crosshair.style.setProperty('--spread', `${chSpread.toFixed(1)}px`);
}

/**
 * ============================================================================
 * 11. GAME LOOP & RESIZE
 * ============================================================================
 */
window.addEventListener('resize', () => {
  const aspect = window.innerWidth / window.innerHeight;
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  viewmodelCamera.aspect = aspect;
  viewmodelCamera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
  bloomPass.setSize(window.innerWidth, window.innerHeight);
});

let lastTime = performance.now();
let fpsFrames = 0;
let fpsAccum = 0;

function animate(now) {
  requestAnimationFrame(animate);

  const rawDt = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(rawDt, 0.05);

  updatePlayerPhysics(dt);
  updateWeaponAndCamera(dt);
  updateRemotePlayers(dt);
  updateVisualEffects(dt);

  if (netState.inRoom && player.alive && !netState.matchEnded && now - netState.lastMoveSent >= CONFIG.networkSendRateMs) {
    netState.lastMoveSent = now;
    socket.emit('playerMove', {
      x: player.position.x,
      y: player.position.y,
      z: player.position.z,
      yaw: player.yaw,
      pitch: player.pitch,
      isSprinting: player.isSprinting,
      isCrouching: player.isCrouching,
      isSliding: player.isSliding,
    });
  }

  if (userSettings.quality === 'low') {
    renderer.clear();
    renderer.render(scene, camera);
    renderer.clearDepth();
    renderer.render(viewmodelScene, viewmodelCamera);
  } else {
    composer.render();
  }

  fpsFrames++;
  fpsAccum += rawDt;
  if (fpsAccum >= 0.25) {
    fpsEl.textContent = Math.round(fpsFrames / fpsAccum);
    posEl.textContent = `${player.position.x.toFixed(1)}, ${player.position.y.toFixed(1)}, ${player.position.z.toFixed(1)}`;
    fpsFrames = 0;
    fpsAccum = 0;
  }
}

requestAnimationFrame(animate);