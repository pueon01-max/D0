/* D0 · 눌러보세요
   3D 농구공은 Matter Lab(pueon01-max/matter-lab)의 뷰어 구성을 그대로 가져와 렌더링합니다.
   - '다크 쇼케이스' 룩: 라이트포머 스튜디오 환경광(envIntensity 1.4, envRot 1.1), ACES 톤매핑, 노출 1.05
   - 뷰어 조명: 소프트 키 라이트 + 차가운 림 라이트
   - 플로팅(sin(t·1.1)·0.04), 드래그 360° 회전, 마우스 패럴랙스 */

const $ = (id) => document.getElementById(id);
const stage = document.querySelector('.stage');
const ballCanvas = $('ball');
const fxCanvas = $('fx');
const reduceMotion = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
let step = 0;

/* ─────────────────────────── 3D 농구공 불러오기 ───────────────────────────
   흐름(이 파일)은 먼저 동작하고, 3D 공(ball3d.js, three.js 포함)은 따로 불러옵니다.
   3D가 늦거나 안 되는 폰에서는 🏀 그림 공으로 대신 보여 주고, 흐름은 똑같이 이어집니다. */

let ball3d = null, fallbackEl = null;

function fallbackBall() {
  if (fallbackEl) return;
  fallbackEl = document.createElement('button');
  fallbackEl.type = 'button';
  fallbackEl.className = 'ball-fallback';
  fallbackEl.setAttribute('aria-label', '농구공');
  fallbackEl.innerHTML = '<span>🏀</span>';
  fallbackEl.onclick = function () { fallbackEl.className = 'ball-fallback is-bounce'; setTimeout(function () { if (fallbackEl) fallbackEl.className = 'ball-fallback'; }, 600); onBallTap(); };
  document.body.appendChild(fallbackEl);
}
function fail3D() {
  if (ball3d) return;
  ballCanvas.style.display = 'none';
  fallbackBall();
}
function start3D() {
  if (ball3d) return;
  if (!window.D0Ball) return fail3D();
  try {
    ballCanvas.style.display = '';
    ball3d = window.D0Ball({ canvas: ballCanvas, reduceMotion: reduceMotion, getStep: () => step, onTap: onBallTap });
    if (fallbackEl) { fallbackEl.parentNode.removeChild(fallbackEl); fallbackEl = null; }
  } catch (e) { ball3d = null; fail3D(); }
}
(function load3D() {
  const s = document.createElement('script');
  s.src = 'ball3d.js?v=5'; s.async = true;
  s.onload = start3D; s.onerror = fail3D;
  document.head.appendChild(s);
  setTimeout(function () { if (!ball3d) fallbackBall(); }, 6000); // 아주 느린 인터넷: 일단 그림 공부터
})();

/* ─────────────────────────── 파티클 (폭죽 · 반짝이) ─────────────────────────── */

const fx = fxCanvas.getContext('2d');
let parts = [], fxRunning = false;
function sizeFx() {
  const d = Math.min(window.devicePixelRatio || 1, 2);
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
    const sp = (2 + Math.random() * 5.5) * power;
    const kind = Math.random() < .6 ? 'spark' : 'confetti';
    parts.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.5 * power,
      g: .12 + Math.random() * .08, drag: .965 + Math.random() * .02,
      life: 1, decay: .007 + Math.random() * .012,
      size: kind === 'confetti' ? 4 + Math.random() * 3 : 1.4 + Math.random() * 1.8,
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
      life: 1, decay: .0035 + Math.random() * .003, size: 4 + Math.random() * 3,
      color: pick(PARTY), kind: 'confetti', rot: Math.random() * 6.28, vr: (Math.random() - .5) * .2, tw: Math.random() * 6.28,
    });
  }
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
      if (p.t >= 38) { burst(p.tx, p.ty, 70, p.opts); continue; }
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
      fx.scale(1, Math.abs(Math.cos(p.tw))); fx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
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
  burst(c.x, c.y, 110, { power: 1 });
  const spots = [[.25, .2], [.75, .18], [.5, .1]];
  spots.forEach(([x, y], i) => rocket(w * x + (Math.random() - .5) * 40, h * y + (Math.random() - .5) * 40, 300 + i * 380, { power: .75 }));
  setTimeout(() => confettiRain(50), 400);
  if (navigator.vibrate) navigator.vibrate(30);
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
  burst(c.x, c.y, step === 0 ? 36 : 20, { palette: ['#ff8a3d', '#ffd27a', '#ffffff', '#df8ab0'], power: .7 });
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
    document.body.appendChild(no); // 화면 기준으로 자유롭게 움직이도록 body로 옮김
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
    const dist = Math.sqrt((cx - fx0) * (cx - fx0) + (cy - fy0) * (cy - fy0));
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
no.addEventListener('mouseenter', (e) => { flee(e.clientX, e.clientY); });
no.addEventListener('mousedown', (e) => { e.preventDefault(); flee(e.clientX, e.clientY); });
no.addEventListener('click', (e) => { e.preventDefault(); flee(); });
let lastTouch = 0;
document.addEventListener('touchstart', () => { lastTouch = Date.now(); }, true);
document.addEventListener('mousemove', (e) => {
  if (step !== 2 || Date.now() - lastTouch < 800) return; // 터치 후 따라오는 가짜 마우스 이동은 무시
  const r = no.getBoundingClientRect();
  const dx = Math.max(r.left - e.clientX, 0, e.clientX - r.right);
  const dy = Math.max(r.top - e.clientY, 0, e.clientY - r.bottom);
  if (Math.sqrt(dx * dx + dy * dy) < 36) flee(e.clientX, e.clientY);
});

yes.addEventListener('click', () => {
  goStep(3);
  no.hidden = true;
  show('done');
  ball3d?.bounce(1.4, 1.6);
  celebrate();
});

$('again').addEventListener('click', () => { ball3d?.bounce(1, 1.2); celebrate(); });
