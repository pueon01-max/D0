/* D0 · 득근 응원 페이지
   3D 농구공은 Matter Lab(pueon01-max/matter-lab)의 뷰어 구성을 그대로 가져와 렌더링합니다.
   - '다크 쇼케이스' 룩: 라이트포머 스튜디오 환경광(envIntensity 1.4, envRot 1.1), ACES 톤매핑, 노출 1.05
   - 뷰어 조명: 소프트 키 라이트 + 차가운 림 라이트
   - 플로팅(sin(t·1.1)·0.04), 드래그 360° 회전, 마우스 패럴랙스 */
import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const stage = document.querySelector('.stage');
const ballCanvas = $('ball');
const fxCanvas = $('fx');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
let step = 0;

/* ─────────────────────────── 3D 농구공 (Matter Lab 뷰어 구성) ─────────────────────────── */

function lightformerScene() { // Matter Lab look.js: 밝은 스트립 라이트가 있는 어두운 스튜디오
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x050506);
  const add = (w, h, color, k, pos, look = [0, 0, 0], shape = 'rect') => {
    const g = shape === 'ring' ? new THREE.RingGeometry(w * .42, w * .5, 64) : new THREE.PlaneGeometry(w, h);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); sc.add(m);
  };
  add(10, 3, 0xffffff, 3.2, [0, 6, 0]);
  add(1.2, 9, 0xffffff, 6, [-5, 1, 2]);
  add(1.2, 9, 0xffffff, 5, [5, 1, -1]);
  add(6, .5, 0xffffff, 4, [0, -1.5, 6]);
  add(4, 4, 0xffffff, 2.5, [0, 2, -6], [0, 0, 0], 'ring');
  add(2, 6, 0x9ec2ff, 2.2, [-4, 0, -4]);
  add(2, 6, 0xffb6d9, 1.8, [4, -1, 4]);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x1a1b1f }));
  fl.rotation.x = -Math.PI / 2; fl.position.y = -3; sc.add(fl);
  return sc;
}

/* 농구공 표면: 구 위의 3D 좌표로 솔기와 가죽 돌기를 계산해 이음매 없이 그립니다. */
function basketballTextures() {
  const W = 1024, H = 512;
  const color = document.createElement('canvas'); color.width = W; color.height = H;
  const bump = document.createElement('canvas'); bump.width = W; bump.height = H;
  const cx = color.getContext('2d'), bx = bump.getContext('2d');
  const ci = cx.createImageData(W, H), bi = bx.createImageData(W, H);
  const seamW = 0.02;
  for (let y = 0; y < H; y++) {
    const lat = (0.5 - y / H) * Math.PI, cl = Math.cos(lat), py = Math.sin(lat);
    for (let x = 0; x < W; x++) {
      const lon = (x / W) * Math.PI * 2;
      const px = cl * Math.cos(lon), pz = cl * Math.sin(lon);
      // 솔기 4줄: 적도, 자오선, 양쪽 곡선
      const dEq = Math.abs(py);
      const dMer = Math.abs(pz);
      const dSide = Math.abs(Math.abs(px) - (0.74 - 0.52 * py * py)) * 0.9;
      const d = Math.min(dEq, dMer, dSide);
      const seam = 1 - smooth(seamW * 0.55, seamW, d);
      const groove = 1 - smooth(seamW, seamW * 2.3, d); // 솔기 양옆 살짝 파인 홈
      // 가죽 돌기
      const f = 135;
      const peb = Math.sin(px * f) * Math.sin(py * f * 1.07) * Math.sin(pz * f * .93);
      const pebble = Math.pow(Math.max(0, peb), .6);
      const grain = (hash(x, y) - .5) * .08;
      const shade = .9 + pebble * .14 + grain;
      const i = (y * W + x) * 4;
      // 오렌지 가죽 → 솔기는 짙은 갈색
      const r = 212 * shade, g = 94 * shade, b = 38 * shade;
      ci.data[i] = mix(r, 26, seam); ci.data[i + 1] = mix(g, 16, seam); ci.data[i + 2] = mix(b, 12, seam); ci.data[i + 3] = 255;
      const h = 150 + pebble * 80 - groove * 110 - seam * 40 + grain * 120;
      bi.data[i] = bi.data[i + 1] = bi.data[i + 2] = clamp(h, 0, 255); bi.data[i + 3] = 255;
    }
  }
  cx.putImageData(ci, 0, 0); bx.putImageData(bi, 0, 0);
  const map = new THREE.CanvasTexture(color); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const bumpMap = new THREE.CanvasTexture(bump); bumpMap.anisotropy = 8;
  return { map, bumpMap };
}
function smooth(a, b, x) { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
function mix(a, b, t) { return a + (b - a) * t; }
function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function hash(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }

function contactShadow() { // Matter Lab look.js의 바닥 그림자 방식
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(.45, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  return new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}

let ball3d = null;
try { ball3d = initBall(); } catch (e) { console.warn('WebGL 사용 불가', e); fallbackBall(); }

function initBall() {
  const renderer = new THREE.WebGLRenderer({ canvas: ballCanvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(lightformerScene(), .03).texture;
  scene.environmentIntensity = 1.4;
  scene.environmentRotation = new THREE.Euler(0, 1.1, 0);

  const camera = new THREE.PerspectiveCamera(30, 1, .05, 100);
  camera.position.set(0, .4, 6.2); camera.lookAt(0, 0, 0);

  const key = new THREE.DirectionalLight(0xffffff, .9); key.position.set(-3, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xcfe0ff, 1.2); rim.position.set(4, 2, -4); scene.add(rim);
  const pinkRim = new THREE.DirectionalLight(0xffb6d9, .8); pinkRim.position.set(-4, -1, -3); scene.add(pinkRim);

  const { map, bumpMap } = basketballTextures();
  const mat = new THREE.MeshPhysicalMaterial({
    map, bumpMap, bumpScale: 1.6, roughness: .58, metalness: 0,
    clearcoat: .35, clearcoatRoughness: .45, sheen: .3, sheenColor: new THREE.Color(0xffc49a), sheenRoughness: .6,
  });
  const ball = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), mat);
  const spinner = new THREE.Group(); spinner.add(ball);       // 회전
  const squash = new THREE.Group(); squash.add(spinner);       // 바운스 찌그러짐
  const holder = new THREE.Group(); holder.add(squash);        // 위치·크기
  scene.add(holder);
  ball.rotation.set(.35, -.6, .2);

  const shadow = contactShadow(); shadow.rotation.x = -Math.PI / 2; scene.add(shadow);

  // 화면 비율에 맞춰 공 크기·위치 계산
  const layout = { r: 1, y: 0, floor: -1.2, halfH: 1, halfW: 1 };
  const target = { r: 1, y: 0 };
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    layout.halfH = Math.tan(THREE.MathUtils.degToRad(15)) * 6.2;
    layout.halfW = layout.halfH * camera.aspect;
    retarget();
  }
  function retarget() {
    const base = Math.min(layout.halfH * .36, layout.halfW * .58);
    if (step === 0) { target.r = base; target.y = layout.halfH * .14; }
    else { target.r = base * (innerHeight < 640 ? .58 : .72); target.y = layout.halfH * (innerHeight < 640 ? .52 : .44); }
  }
  resize(); layout.r = target.r; layout.y = target.y;
  addEventListener('resize', resize);

  // 드래그 회전 + 탭 판정
  const ray = new THREE.Raycaster(); const ndc = new THREE.Vector2();
  let down = null, vel = { x: 0, y: 0 }, hover = { x: 0, y: 0 };
  ballCanvas.addEventListener('pointerdown', (e) => {
    down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: 0 };
    ballCanvas.setPointerCapture(e.pointerId);
  });
  ballCanvas.addEventListener('pointermove', (e) => {
    if (down) {
      const dx = e.clientX - down.lx, dy = e.clientY - down.ly;
      down.moved += Math.abs(dx) + Math.abs(dy);
      vel.x = dx * .012; vel.y = dy * .012;
      spinner.rotation.y += vel.x; spinner.rotation.x += vel.y;
      down.lx = e.clientX; down.ly = e.clientY;
    } else if (e.pointerType === 'mouse') {
      hover.x = (e.clientX / innerWidth - .5); hover.y = (e.clientY / innerHeight - .5);
    }
  });
  const up = (e) => {
    if (!down) return;
    const tap = down.moved < 10 && performance.now() - down.t < 600;
    down = null;
    if (tap && hitBall(e.clientX, e.clientY)) onBallTap();
  };
  ballCanvas.addEventListener('pointerup', up);
  ballCanvas.addEventListener('pointercancel', () => { down = null; });
  function hitBall(x, y) {
    ndc.set((x / innerWidth) * 2 - 1, -(y / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const sphere = new THREE.Sphere(holder.position.clone(), layout.r * 1.25); // 손가락으로 누르기 쉽게 살짝 넓게
    return ray.ray.intersectsSphere(sphere);
  }

  // 바운스(드리블) 애니메이션
  let bounceT = -1, bounceAmp = 1, spinBoost = 0;
  function bounce(amp = 1, spin = 1) { bounceT = 0; bounceAmp = amp; spinBoost = spin; }

  const clock = new THREE.Clock();
  function tick() {
    const dt = Math.min(clock.getDelta(), .05), t = clock.elapsedTime;
    layout.r += (target.r - layout.r) * Math.min(1, dt * 4);
    layout.y += (target.y - layout.y) * Math.min(1, dt * 4);

    // 바운스: 감쇠되는 |sin| 궤적 + 착지 순간 찌그러짐
    let jump = 0, sq = 0;
    if (bounceT >= 0) {
      bounceT += dt;
      const T = .42, k = bounceT / T;
      jump = Math.abs(Math.sin(Math.PI * k)) * Math.exp(-bounceT * 2.2) * bounceAmp * .9;
      const phase = k % 1; const near = Math.min(phase, 1 - phase);
      if (bounceT > .05) sq = Math.max(0, 1 - near * 9) * Math.exp(-bounceT * 2.2) * .18 * bounceAmp;
      if (bounceT > 2.4) bounceT = -1;
    }
    const float = reduceMotion ? 0 : Math.sin(t * 1.1) * .04;
    holder.position.y = layout.y + (float + jump) * layout.r;
    holder.scale.setScalar(layout.r);
    squash.scale.set(1 + sq * .6, 1 - sq, 1 + sq * .6);
    squash.position.y = -sq;

    // 관성 회전 + 자동 회전 + 패럴랙스
    if (!down) { vel.x *= .94; vel.y *= .94; spinner.rotation.y += vel.x; spinner.rotation.x += vel.y; }
    spinBoost *= .965;
    spinner.rotation.y += dt * (.25 + spinBoost * 9);
    spinner.rotation.x += dt * spinBoost * 3;
    holder.rotation.x += ((hover.y * .25) - holder.rotation.x) * .06;
    holder.rotation.z += ((-hover.x * .2) - holder.rotation.z) * .06;

    // 바닥 그림자: 공이 뜰수록 옅고 넓게
    const floorY = layout.y - layout.r * 1.18;
    shadow.position.set(0, floorY, 0);
    const lift = jump + float;
    const s = layout.r * (2.3 + lift * 1.4);
    shadow.scale.set(s, s * .5, 1);
    shadow.material.opacity = clamp(.85 - lift * .9, .2, .85);

    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  tick();

  return {
    retarget, bounce,
    screenPos() { // 공 중심의 화면 좌표 (파티클 시작점용)
      const v = holder.position.clone().project(camera);
      return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, r: layout.r / layout.halfH * innerHeight / 2 };
    },
  };
}

function fallbackBall() { // WebGL이 없을 때도 누를 수 있게
  const el = document.createElement('button');
  el.textContent = '🏀'; el.setAttribute('aria-label', '농구공');
  Object.assign(el.style, { position: 'fixed', left: '50%', top: '34%', transform: 'translate(-50%,-50%)', fontSize: '120px', background: 'none', border: 0, zIndex: 2, cursor: 'pointer' });
  el.onclick = onBallTap; document.body.append(el);
  ballCanvas.remove();
}

/* ─────────────────────────── 파티클 (폭죽 · 반짝이) ─────────────────────────── */

const fx = fxCanvas.getContext('2d');
let parts = [], fxRunning = false;
function sizeFx() {
  const d = Math.min(devicePixelRatio, 2);
  fxCanvas.width = innerWidth * d; fxCanvas.height = innerHeight * d;
  fx.setTransform(d, 0, 0, d, 0, 0);
}
sizeFx(); addEventListener('resize', sizeFx);

const PARTY = ['#df8ab0', '#f99dc7', '#f3d6de', '#ffffff', '#ff8a3d', '#ffd27a', '#b9a4ff', '#9ec2ff'];
const pick = (a) => a[(Math.random() * a.length) | 0];

function burst(x, y, n = 140, opts = {}) {
  const palette = opts.palette || PARTY;
  const power = opts.power || 1;
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = (2.5 + Math.random() * 7.5) * power;
    const kind = Math.random() < .14 ? 'heart' : Math.random() < .5 ? 'spark' : 'confetti';
    parts.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.5 * power,
      g: .12 + Math.random() * .08, drag: .965 + Math.random() * .02,
      life: 1, decay: .007 + Math.random() * .012,
      size: kind === 'heart' ? 7 + Math.random() * 6 : kind === 'confetti' ? 5 + Math.random() * 5 : 1.6 + Math.random() * 2.2,
      color: pick(palette), kind, rot: Math.random() * 6.28, vr: (Math.random() - .5) * .35,
      tw: Math.random() * 6.28,
    });
  }
  // 터지는 순간 섬광 링
  parts.push({ x, y, kind: 'ring', life: 1, decay: .045, size: 6, grow: 9 * power, color: '#fff', vx: 0, vy: 0, g: 0, drag: 1 });
  if (!fxRunning) { fxRunning = true; requestAnimationFrame(fxTick); }
}

function rocket(tx, ty, delay, opts) { // 바닥에서 쏘아 올려 목표 지점에서 터짐
  setTimeout(() => {
    const sx = tx + (Math.random() - .5) * 80;
    parts.push({ x: sx, y: innerHeight + 10, tx, ty, kind: 'rocket', life: 1, decay: 0, vx: (tx - sx) / 38, vy: (ty - innerHeight - 10) / 38, g: 0, drag: 1, size: 2.4, color: '#ffe6f1', t: 0, opts });
    if (!fxRunning) { fxRunning = true; requestAnimationFrame(fxTick); }
  }, delay);
}

function confettiRain(n = 120) {
  for (let i = 0; i < n; i++) {
    parts.push({
      x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * .6,
      vx: (Math.random() - .5) * 1.5, vy: 1.5 + Math.random() * 2.5, g: .03, drag: .995,
      life: 1, decay: .0035 + Math.random() * .003, size: 5 + Math.random() * 6,
      color: pick(PARTY), kind: Math.random() < .2 ? 'heart' : 'confetti', rot: Math.random() * 6.28, vr: (Math.random() - .5) * .2, tw: Math.random() * 6.28,
    });
  }
}

function heartPath(ctx, s) {
  ctx.beginPath();
  ctx.moveTo(0, s * .35);
  ctx.bezierCurveTo(-s * 1.1, -s * .35, -s * .45, -s * 1.05, 0, -s * .45);
  ctx.bezierCurveTo(s * .45, -s * 1.05, s * 1.1, -s * .35, 0, s * .35);
  ctx.closePath();
}

function fxTick() {
  fx.clearRect(0, 0, innerWidth, innerHeight);
  const next = [];
  for (const p of parts) {
    if (p.kind === 'rocket') {
      p.t++; p.x += p.vx; p.y += p.vy;
      fx.globalCompositeOperation = 'lighter';
      fx.fillStyle = p.color; fx.globalAlpha = 1;
      fx.beginPath(); fx.arc(p.x, p.y, p.size, 0, 6.28); fx.fill();
      if (p.t % 2 === 0) next.push({ x: p.x, y: p.y, vx: (Math.random() - .5) * .6, vy: 1, g: .02, drag: .96, life: .8, decay: .04, size: 1.6, color: '#ffc2dc', kind: 'spark', tw: 0 });
      if (p.t >= 38) { burst(p.tx, p.ty, 130, p.opts); continue; }
      next.push(p); continue;
    }
    p.vx *= p.drag; p.vy = p.vy * p.drag + p.g; p.x += p.vx; p.y += p.vy;
    p.life -= p.decay;
    if (p.life <= 0 || p.y > innerHeight + 60) continue;
    next.push(p);
    fx.globalAlpha = Math.max(0, Math.min(1, p.life * 1.4));
    if (p.kind === 'ring') {
      fx.globalCompositeOperation = 'lighter';
      fx.strokeStyle = `rgba(255,230,242,${p.life * .9})`; fx.lineWidth = 2 * p.life;
      fx.beginPath(); fx.arc(p.x, p.y, p.size + (1 - p.life) * p.grow * 12, 0, 6.28); fx.stroke();
    } else if (p.kind === 'spark') {
      fx.globalCompositeOperation = 'lighter';
      fx.strokeStyle = p.color; fx.lineWidth = p.size; fx.lineCap = 'round';
      fx.beginPath(); fx.moveTo(p.x, p.y); fx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2); fx.stroke();
    } else {
      fx.globalCompositeOperation = 'source-over';
      p.rot += p.vr; p.tw += .15;
      fx.save(); fx.translate(p.x, p.y); fx.rotate(p.rot);
      fx.fillStyle = p.color;
      if (p.kind === 'heart') { heartPath(fx, p.size); fx.fill(); }
      else { fx.scale(1, Math.abs(Math.cos(p.tw))); fx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2); }
      fx.restore();
    }
  }
  fx.globalAlpha = 1; fx.globalCompositeOperation = 'source-over';
  parts = next;
  if (parts.length) requestAnimationFrame(fxTick);
  else { fxRunning = false; fx.clearRect(0, 0, innerWidth, innerHeight); }
}

function celebrate() {
  const w = innerWidth, h = innerHeight;
  const c = ball3d ? ball3d.screenPos() : { x: w / 2, y: h * .35 };
  burst(c.x, c.y, 220, { power: 1.3 });
  const spots = [[.22, .2], [.78, .18], [.5, .12], [.15, .42], [.85, .4], [.35, .3], [.65, .28], [.5, .36]];
  spots.forEach(([x, y], i) => rocket(w * x + (Math.random() - .5) * 40, h * y + (Math.random() - .5) * 40, 180 + i * 260, { power: .9 + Math.random() * .4 }));
  setTimeout(() => confettiRain(140), 350);
  setTimeout(() => { const p = ball3d ? ball3d.screenPos() : c; burst(p.x, p.y, 160, { palette: ['#df8ab0', '#f99dc7', '#f3d6de', '#ffffff'] }); }, 2400);
  if (navigator.vibrate) navigator.vibrate([30, 60, 30, 60, 80]);
}

/* ─────────────────────────── 흐름 ─────────────────────────── */

function show(id) {
  ['cheer', 'date', 'done'].forEach((k) => { $(k).hidden = k !== id; });
}
function goStep(n) {
  step = n; stage.dataset.step = String(n);
  ball3d?.retarget();
}

function onBallTap() {
  ball3d?.bounce(1, 1);
  const c = ball3d ? ball3d.screenPos() : { x: innerWidth / 2, y: innerHeight * .35 };
  burst(c.x, c.y, step === 0 ? 70 : 40, { palette: ['#ff8a3d', '#ffd27a', '#ffffff', '#df8ab0'], power: .7 });
  if (navigator.vibrate) navigator.vibrate(18);
  if (step === 0) setTimeout(() => { goStep(1); show('cheer'); }, 450);
}

$('more').addEventListener('click', () => {
  goStep(2); show('date');
  ball3d?.bounce(.5, .6);
});

/* 아니오: 누르려고 하면 도망 */
const no = $('no'), yes = $('yes');
let dodges = 0;
function flee(px, py) {
  const r = no.getBoundingClientRect();
  if (!no.classList.contains('is-running')) {
    document.body.append(no); // 화면 기준으로 자유롭게 움직이도록 body로 옮김
    no.style.left = r.left + 'px'; no.style.top = r.top + 'px'; no.style.width = r.width + 'px';
    no.classList.add('is-running');
    no.getBoundingClientRect(); // 현재 위치에서 출발하도록 리플로우
  }
  const m = 16, w = Math.min(r.width, 200), h = r.height;
  const yr = yes.getBoundingClientRect();
  const fx0 = px ?? r.left + r.width / 2, fy0 = py ?? r.top + r.height / 2;
  let best = null, bestScore = -1;
  for (let i = 0; i < 24; i++) {
    const x = m + Math.random() * (innerWidth - w - m * 2);
    const y = m + 40 + Math.random() * (innerHeight - h - m * 2 - 40);
    const cx = x + w / 2, cy = y + h / 2;
    const overlapYes = !(x + w < yr.left - 8 || x > yr.right + 8 || y + h < yr.top - 8 || y > yr.bottom + 8);
    if (overlapYes) continue;
    const dist = Math.hypot(cx - fx0, cy - fy0);
    if (dist > bestScore) { bestScore = dist; best = { x, y }; }
  }
  if (!best) best = { x: m, y: m + 40 };
  no.style.width = w + 'px';
  no.style.left = best.x + 'px'; no.style.top = best.y + 'px';
  dodges++;
  no.style.transform = `rotate(${(Math.random() - .5) * 16}deg)`;
}
// 터치: 손가락이 닿는 순간 도망 (클릭 자체가 일어나지 않게)
no.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.touches[0]; flee(t.clientX, t.clientY); }, { passive: false });
// 마우스: 다가가기만 해도 도망
no.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') flee(e.clientX, e.clientY); });
no.addEventListener('pointerdown', (e) => { e.preventDefault(); flee(e.clientX, e.clientY); });
no.addEventListener('click', (e) => { e.preventDefault(); flee(); });
document.addEventListener('pointermove', (e) => {
  if (step !== 2 || e.pointerType === 'touch') return;
  const r = no.getBoundingClientRect();
  const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
  const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
  if (Math.hypot(dx, dy) < 36) flee(e.clientX, e.clientY);
});

yes.addEventListener('click', () => {
  goStep(3);
  no.hidden = true;
  show('done');
  ball3d?.bounce(1.4, 1.6);
  celebrate();
});

$('again').addEventListener('click', () => { ball3d?.bounce(1, 1.2); celebrate(); });
