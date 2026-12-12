/* 3D 농구공 — Matter Lab 뷰어 구성(다크 쇼케이스 룩 · 라이트포머 환경광 · 키/림 조명 · 플로팅)
   빌드: esbuild로 three.js와 함께 한 파일(ball3d.js)로 묶음. WebGL1 기기도 지원하는 three r162 사용. */
import * as THREE from 'three';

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

function initBall(opts) {
  const ballCanvas = opts.canvas;
  const reduceMotion = !!opts.reduceMotion;
  const renderer = new THREE.WebGLRenderer({ canvas: ballCanvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(lightformerScene(), .03).texture;
    scene.environmentRotation = new THREE.Euler(0, 1.1, 0);

  const camera = new THREE.PerspectiveCamera(30, 1, .05, 100);
  camera.position.set(0, .4, 6.2); camera.lookAt(0, 0, 0);

  const key = new THREE.DirectionalLight(0xffffff, .9); key.position.set(-3, 4, 5); scene.add(key);
  const rim = new THREE.DirectionalLight(0xcfe0ff, 1.2); rim.position.set(4, 2, -4); scene.add(rim);
  const pinkRim = new THREE.DirectionalLight(0xffb6d9, .8); pinkRim.position.set(-4, -1, -3); scene.add(pinkRim);

  const { map, bumpMap } = basketballTextures();
  const mat = new THREE.MeshPhysicalMaterial({
    map, bumpMap, bumpScale: 1.6, envMapIntensity: 1.4, roughness: .58, metalness: 0,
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
    if (opts.getStep() === 0) { target.r = base; target.y = layout.halfH * .14; }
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
    if (tap && hitBall(e.clientX, e.clientY)) opts.onTap();
  };
  ballCanvas.addEventListener('pointerup', up);
  if (!window.PointerEvent) { // 포인터 이벤트가 없는 옛 브라우저(iOS 12 이하 등): 탭만 지원
    ballCanvas.addEventListener('click', (e) => { if (hitBall(e.clientX, e.clientY)) opts.onTap(); });
  }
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


window.D0Ball = initBall;
