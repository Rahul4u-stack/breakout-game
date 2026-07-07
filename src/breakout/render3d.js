import * as THREE from 'three';
import {
  WIDTH,
  HEIGHT,
  PADDLE_HEIGHT,
  BALL_RADIUS,
  BRICK_WIDTH,
  BRICK_HEIGHT,
} from './logic.js';

const ROW_COLORS = [0xff3b3b, 0xff8c1a, 0xffe11a, 0xe83ae0, 0x22d3ee];
const ROW_TRIM_COLORS = [0x721a1a, 0x723f0b, 0x72650b, 0x681a64, 0x0b7265];
const TRAIL_LENGTH = 10;
const PARTICLE_COUNT = 200;
const POP_DURATION = 260;

let scene = null;
let camera = null;
let renderer = null;
let canvasEl = null;
let resizeObserver = null;

let brickMeshes = [];
let popTimers = [];
let paddleMesh = null;
let ballMesh = null;
let paddleShadow = null;
let ballShadow = null;
let trailPositions = [];
let trailSprites = [];
let particleSystem = null;
let particleGeometry = null;
let particleVelocities = [];
let particleLife = [];

function toThreeX(logicX) {
  return logicX - WIDTH / 2;
}

function toThreeZ(logicY) {
  return logicY - HEIGHT / 2;
}

const brickGeometry = new THREE.BoxGeometry(BRICK_WIDTH - 2, 14, BRICK_HEIGHT - 2);
const brickMaterialCache = new Map();

function brickMaterialForRow(row) {
  if (!brickMaterialCache.has(row)) {
    const colorIndex = row % ROW_COLORS.length;
    const topMaterial = new THREE.MeshPhongMaterial({
      color: ROW_COLORS[colorIndex],
      shininess: 140,
      specular: 0xffffff,
    });
    const trimMaterial = new THREE.MeshPhongMaterial({
      color: ROW_TRIM_COLORS[colorIndex],
      shininess: 60,
      specular: 0x888888,
    });
    // BoxGeometry face order: +x, -x, +y (top), -y (bottom), +z, -z.
    // Trim the sides and bottom a shade darker than the glossy top face so each
    // row reads as a distinct block against the green hex floor.
    brickMaterialCache.set(row, [
      trimMaterial,
      trimMaterial,
      topMaterial,
      trimMaterial,
      trimMaterial,
      trimMaterial,
    ]);
  }
  return brickMaterialCache.get(row);
}

function buildHexFloorTexture() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1fae3f';
  ctx.fillRect(0, 0, size, size);

  const hexR = 30;
  const hexW = hexR * 2;
  const hexH = Math.sqrt(3) * hexR;

  ctx.strokeStyle = 'rgba(10, 70, 24, 0.55)';
  ctx.lineWidth = 2;

  function drawHex(cx, cy) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const angle = (Math.PI / 3) * i + Math.PI / 6;
      const px = cx + hexR * Math.cos(angle);
      const py = cy + hexR * Math.sin(angle);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }

  for (let row = -1; row * hexH * 0.75 < size + hexH; row++) {
    const y = row * hexH * 0.75;
    const offset = row % 2 === 0 ? 0 : hexW * 0.75;
    for (let x = -hexW; x < size + hexW; x += hexW * 1.5) {
      drawHex(x + offset, y);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(4, 4);
  return texture;
}

function buildBricks(bricks) {
  brickMeshes = [];
  popTimers = [];
  bricks.forEach((brick) => {
    const mesh = new THREE.Mesh(brickGeometry, brickMaterialForRow(brick.row));
    scene.add(mesh);
    brickMeshes.push(mesh);
    popTimers.push(0);
  });
}

function buildParticles() {
  particleGeometry = new THREE.BufferGeometry();
  const positions = new Float32Array(PARTICLE_COUNT * 3);
  particleVelocities = new Array(PARTICLE_COUNT).fill(null).map(() => ({ x: 0, y: 0, z: 0 }));
  particleLife = new Array(PARTICLE_COUNT).fill(0);
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    positions[i * 3] = 0;
    positions[i * 3 + 1] = -1000;
    positions[i * 3 + 2] = 0;
  }
  particleGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 4,
    transparent: true,
    opacity: 0.9,
    sizeAttenuation: true,
  });
  particleSystem = new THREE.Points(particleGeometry, material);
  scene.add(particleSystem);
}

function spawnParticleBurst(x, y, z, color) {
  particleSystem.material.color.setHex(color);
  const positions = particleGeometry.attributes.position.array;
  let spawned = 0;
  for (let i = 0; i < PARTICLE_COUNT && spawned < 14; i++) {
    if (particleLife[i] > 0) continue;
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 2;
    particleVelocities[i].x = Math.cos(angle) * speed;
    particleVelocities[i].y = 2 + Math.random() * 2;
    particleVelocities[i].z = Math.sin(angle) * speed;
    particleLife[i] = 1;
    spawned += 1;
  }
  particleGeometry.attributes.position.needsUpdate = true;
}

function updateParticles(dtSeconds) {
  const positions = particleGeometry.attributes.position.array;
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    if (particleLife[i] <= 0) continue;
    particleLife[i] -= dtSeconds * 1.6;
    if (particleLife[i] <= 0) {
      positions[i * 3 + 1] = -1000;
      continue;
    }
    particleVelocities[i].y -= 9 * dtSeconds;
    positions[i * 3] += particleVelocities[i].x * dtSeconds * 30;
    positions[i * 3 + 1] += particleVelocities[i].y * dtSeconds * 30;
    positions[i * 3 + 2] += particleVelocities[i].z * dtSeconds * 30;
  }
  particleGeometry.attributes.position.needsUpdate = true;
}

function buildTrail() {
  trailSprites = [];
  trailPositions = [];
  for (let i = 0; i < TRAIL_LENGTH; i++) {
    const geometry = new THREE.SphereGeometry(BALL_RADIUS * 0.7, 8, 8);
    const opacity = 0.32 * (1 - i / TRAIL_LENGTH);
    const material = new THREE.MeshBasicMaterial({
      color: 0x8beeff,
      transparent: true,
      opacity,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    scene.add(mesh);
    trailSprites.push(mesh);
  }
}

function shadowMaterial() {
  return new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
}

function buildRails() {
  const railMaterial = new THREE.MeshStandardMaterial({
    color: 0xb8c2cc,
    roughness: 0.35,
    metalness: 0.75,
  });
  const railThickness = 16;
  const railHeight = 16;

  const sideGeometry = new THREE.BoxGeometry(railThickness, railHeight, HEIGHT + railThickness * 2, 2, 1, 6);
  const leftRail = new THREE.Mesh(sideGeometry, railMaterial);
  leftRail.position.set(toThreeX(-railThickness / 2), 5, 0);
  scene.add(leftRail);
  const rightRail = new THREE.Mesh(sideGeometry.clone(), railMaterial);
  rightRail.position.set(toThreeX(WIDTH + railThickness / 2), 5, 0);
  scene.add(rightRail);

  const topGeometry = new THREE.BoxGeometry(WIDTH + railThickness * 2, railHeight, railThickness, 6, 1, 2);
  const topRail = new THREE.Mesh(topGeometry, railMaterial);
  topRail.position.set(0, 5, toThreeZ(-railThickness / 2));
  scene.add(topRail);

  const notchMaterial = new THREE.MeshStandardMaterial({
    color: 0x6b7680,
    roughness: 0.5,
    metalness: 0.6,
  });
  const notchGeometry = new THREE.BoxGeometry(railThickness * 0.5, 4, 10);
  for (let z = 20; z < HEIGHT - 20; z += 60) {
    const notchL = new THREE.Mesh(notchGeometry, notchMaterial);
    notchL.position.set(toThreeX(-railThickness / 2), 13, toThreeZ(z));
    scene.add(notchL);
    const notchR = new THREE.Mesh(notchGeometry.clone(), notchMaterial);
    notchR.position.set(toThreeX(WIDTH + railThickness / 2), 13, toThreeZ(z));
    scene.add(notchR);
  }
}

export function initRenderer(canvas) {
  canvasEl = canvas;
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a1428);
  scene.fog = new THREE.Fog(0x0a1428, 900, 1600);

  camera = new THREE.PerspectiveCamera(55, WIDTH / HEIGHT, 1, 2000);
  // Pulled in close and raised, with a lower lookAt target, so the trapezoid field
  // fills most of the canvas height while the frustum still covers the full paddle
  // travel range at the paddle's depth -- the paddle must stay fully in frame
  // (silver capsule + both red end caps) at the far-left/far-right clamp positions.
  camera.position.set(0, 645, 220);
  camera.lookAt(0, -60, 60);

  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  } catch {
    renderer = null;
    return false;
  }
  if (!renderer) return false;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(canvas.clientWidth || WIDTH, canvas.clientHeight || HEIGHT, false);

  const ambient = new THREE.AmbientLight(0xccffe0, 1.1);
  scene.add(ambient);
  const key = new THREE.DirectionalLight(0xffffff, 2.0);
  key.position.set(-120, 340, 220);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0x99ffcc, 0.7);
  fill.position.set(150, 200, -200);
  scene.add(fill);

  const floorGeometry = new THREE.PlaneGeometry(WIDTH, HEIGHT);
  const floorMaterial = new THREE.MeshStandardMaterial({
    map: buildHexFloorTexture(),
    roughness: 0.7,
    metalness: 0.05,
  });
  const floor = new THREE.Mesh(floorGeometry, floorMaterial);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -6;
  scene.add(floor);

  buildRails();

  const paddleGeometry = new THREE.CapsuleGeometry(9, 62, 6, 12);
  paddleGeometry.rotateZ(Math.PI / 2);
  const paddleMaterial = new THREE.MeshPhongMaterial({
    color: 0xd8dee5,
    shininess: 100,
    specular: 0xffffff,
  });
  paddleMesh = new THREE.Mesh(paddleGeometry, paddleMaterial);
  scene.add(paddleMesh);

  const capMaterial = new THREE.MeshPhongMaterial({
    color: 0xe23b3b,
    shininess: 120,
    specular: 0xffffff,
  });
  const capGeometry = new THREE.SphereGeometry(9.5, 16, 16);
  const paddleCapLeft = new THREE.Mesh(capGeometry, capMaterial);
  paddleCapLeft.position.set(-31, 0, 0);
  paddleMesh.add(paddleCapLeft);
  const paddleCapRight = new THREE.Mesh(capGeometry.clone(), capMaterial);
  paddleCapRight.position.set(31, 0, 0);
  paddleMesh.add(paddleCapRight);

  const ballGeometry = new THREE.SphereGeometry(BALL_RADIUS, 24, 24);
  const ballMaterial = new THREE.MeshPhongMaterial({
    color: 0xdffeff,
    shininess: 160,
    specular: 0xffffff,
    emissive: 0x35c6e8,
    emissiveIntensity: 0.35,
  });
  ballMesh = new THREE.Mesh(ballGeometry, ballMaterial);
  scene.add(ballMesh);

  const paddleShadowGeometry = new THREE.CircleGeometry(44, 24, 0, Math.PI * 2);
  const paddleShadowMat = shadowMaterial();
  paddleShadowMat.opacity = 0.22;
  paddleShadow = new THREE.Mesh(paddleShadowGeometry, paddleShadowMat);
  paddleShadow.scale.set(1, 0.42, 1);
  paddleShadow.rotation.x = -Math.PI / 2;
  paddleShadow.position.y = -5.5;
  scene.add(paddleShadow);

  const ballShadowGeometry = new THREE.CircleGeometry(BALL_RADIUS * 1.3, 20);
  ballShadow = new THREE.Mesh(ballShadowGeometry, shadowMaterial());
  ballShadow.rotation.x = -Math.PI / 2;
  ballShadow.scale.set(1, 0.6, 1);
  ballShadow.position.y = -5.5;
  scene.add(ballShadow);

  buildTrail();
  buildParticles();

  resizeObserver = new ResizeObserver((entries) => {
    for (const entry of entries) {
      const { width, height } = entry.contentRect;
      if (width === 0 || height === 0) continue;
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    }
  });
  // Observe the canvas element itself, not the padded .canvas-wrap: the wrap's
  // contentRect excludes its asymmetric padding, which skews the measured aspect
  // ratio away from the fixed 480:600 logic aspect (worst at narrow/mobile widths)
  // and can push the whole 3D scene out of the camera frustum.
  resizeObserver.observe(canvas);

  return true;
}

let lastFrameTime = null;
let lastAliveCount = -1;

export function draw(state) {
  if (!renderer) return;

  const now = performance.now();
  const dtSeconds = lastFrameTime === null ? 0 : Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;

  const aliveCount = state.bricks.reduce((n, b) => n + (b.alive ? 1 : 0), 0);
  if (brickMeshes.length !== state.bricks.length) {
    brickMeshes.forEach((mesh) => scene.remove(mesh));
    buildBricks(state.bricks);
    lastAliveCount = aliveCount;
  } else if (aliveCount > lastAliveCount) {
    brickMeshes.forEach((mesh) => {
      mesh.visible = true;
      mesh.scale.setScalar(1);
    });
    popTimers = popTimers.map(() => 0);
    lastAliveCount = aliveCount;
  } else {
    lastAliveCount = aliveCount;
  }

  paddleMesh.position.set(
    toThreeX(state.paddle.x + state.paddle.width / 2),
    7,
    toThreeZ(HEIGHT - PADDLE_HEIGHT - 4)
  );
  paddleShadow.position.x = paddleMesh.position.x;
  paddleShadow.position.z = paddleMesh.position.z;

  const ballX = toThreeX(state.ball.x);
  const ballZ = toThreeZ(state.ball.y);
  ballMesh.position.set(ballX, BALL_RADIUS + 4, ballZ);
  ballShadow.position.x = ballX;
  ballShadow.position.z = ballZ;

  if (!state.serving) {
    trailPositions.unshift({ x: ballX, z: ballZ });
    if (trailPositions.length > TRAIL_LENGTH) trailPositions.pop();
  } else {
    trailPositions = [];
  }
  trailSprites.forEach((sprite, i) => {
    const p = trailPositions[i];
    if (p) {
      sprite.visible = true;
      sprite.position.set(p.x, BALL_RADIUS + 4, p.z);
    } else {
      sprite.visible = false;
    }
  });

  state.bricks.forEach((brick, i) => {
    const mesh = brickMeshes[i];
    if (!mesh) return;
    const x = toThreeX(brick.x + BRICK_WIDTH / 2);
    const z = toThreeZ(brick.y + BRICK_HEIGHT / 2);

    if (brick.alive) {
      mesh.visible = true;
      mesh.position.set(x, 7, z);
      if (popTimers[i] === 0) {
        mesh.scale.setScalar(1);
      }
    } else if (mesh.visible) {
      if (popTimers[i] === 0) {
        popTimers[i] = POP_DURATION;
        spawnParticleBurst(x, 10, z, ROW_COLORS[brick.row % ROW_COLORS.length]);
      }
      popTimers[i] -= dtSeconds * 1000;
      const t = Math.max(0, popTimers[i] / POP_DURATION);
      mesh.scale.setScalar(t * 1.3);
      if (popTimers[i] <= 0) {
        mesh.visible = false;
        popTimers[i] = 0;
      }
    }
  });

  updateParticles(dtSeconds);

  renderer.render(scene, camera);
}

export function disposeRenderer() {
  if (resizeObserver) {
    resizeObserver.disconnect();
    resizeObserver = null;
  }
  if (renderer) {
    renderer.dispose();
    renderer = null;
  }
  brickMeshes = [];
  popTimers = [];
  trailSprites = [];
  trailPositions = [];
  scene = null;
  camera = null;
  canvasEl = null;
  lastFrameTime = null;
  lastAliveCount = -1;
}
