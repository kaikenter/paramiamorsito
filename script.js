/* ============================================================
   OUR INDIE MIXTAPE
   ============================================================ */

// ---------- PERSONALIZA AQUÍ ----------
const NOMBRE = "mi amor";

// Las fotos deben estar en la carpeta assets y el nombre debe coincidir EXACTO
// (incluida la extensión: .png no es lo mismo que .jpg)
const recuerdos = [
  {
    cancion: "505",
    artista: "Arctic Monkeys",
    imagen: "assets/foto1.png",
    mensaje: "Siempre volvería a ti, sin importar la distancia ni el tiempo. Te amo."
  },
  {
    cancion: "Someday",
    artista: "The Strokes",
    imagen: "assets/foto2.png",
    mensaje: "De todos mis días favoritos, los mejores siempre son contigo."
  },
  {
    cancion: "I Wanna Be Yours",
    artista: "Arctic Monkeys",
    imagen: "assets/foto3.png",
    mensaje: "Gracias por ser mi persona favorita y mi mejor compañía."
  }
];
// --------------------------------------

const $ = (id) => document.getElementById(id);
const canvas = $("gameCanvas");
const ctx = canvas.getContext("2d");
const W = canvas.width;
const H = canvas.height;
const MAX_LIVES = 3;

const bgCanvas = $("bgCanvas");
const bgCtx = bgCanvas.getContext("2d");
const fxCanvas = $("fxCanvas");
const fxCtx = fxCanvas.getContext("2d");

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const rand = (a, b) => a + Math.random() * (b - a);

/* ---------------- Estado ---------------- */
let state = "menu"; // menu | playing | card | over | win
let score = 0;
let points = 0;
let lives = MAX_LIVES;
let combo = 0;
let t = 0;
let shake = 0;
let flash = 0;
let spawnTimer = 600;
let sinceVinyl = 2500;
let celebrating = false;

let objects = [];
let particles = [];
let floaters = [];
let confetti = [];

const player = { x: W / 2 - 45, y: H - 78, w: 90, h: 18, speed: 7 };
const keys = {};
let pointerX = null;

/* ---------------- Sonido ---------------- */
let audioCtx = null;
function tone(freq, start, dur, type = "triangle", vol = 0.07) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    const now = audioCtx.currentTime + start;
    o.type = type;
    o.frequency.value = freq;
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g);
    g.connect(audioCtx.destination);
    o.start(now);
    o.stop(now + dur);
  } catch (e) { /* sin audio, no pasa nada */ }
}
const sfx = {
  note: () => tone(880, 0, 0.1),
  heart: () => { tone(660, 0, 0.12); tone(990, 0.1, 0.2); },
  vinyl: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.25)),
  broken: () => { tone(160, 0, 0.25, "sawtooth", 0.08); tone(110, 0.08, 0.3, "sawtooth", 0.08); },
  over: () => [392, 330, 262, 196].forEach((f, i) => tone(f, i * 0.18, 0.35, "square", 0.05)),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.12, 0.45))
};

/* ---------------- Música de fondo ---------------- */
const bgMusic = $("bg-music");
const musicBtn = $("music-btn");
bgMusic.volume = 0.6;
function setMusicLabel() {
  musicBtn.textContent = bgMusic.paused ? "🎵 Música" : "⏸ Música";
}
function playMusic() {
  const p = bgMusic.play();
  if (p && p.catch) p.catch(() => {});
}
musicBtn.addEventListener("click", () => {
  if (bgMusic.paused) playMusic();
  else bgMusic.pause();
});
bgMusic.addEventListener("play", setMusicLabel);
bgMusic.addEventListener("pause", setMusicLabel);

/* ---------------- HUD ---------------- */
function renderLives() {
  $("lives").innerHTML = Array.from({ length: MAX_LIVES }, (_, i) =>
    `<span class="heart ${i < lives ? "on" : ""}">♥</span>`
  ).join("");
}
function renderSlots() {
  $("slots").innerHTML = recuerdos.map((_, i) =>
    `<span class="slot ${i < score ? "on" : ""}"></span>`
  ).join("");
  $("score").textContent = score;
  $("total").textContent = recuerdos.length;
}
function renderPoints() {
  $("points").textContent = points;
}
function renderTracklist() {
  $("tracklist").innerHTML = recuerdos.map((r) =>
    `<li>${r.cancion} · ${r.artista}</li>`
  ).join("");
}

/* ---------------- Pantallas ---------------- */
const startModal = $("start-modal");
const cardModal = $("card-modal");
const overModal = $("over-modal");
const winModal = $("win-modal");
const flipCard = $("flip-card");

$("hello").textContent = `Para ${NOMBRE}`;

function startGame() {
  startModal.classList.add("hidden");
  state = "playing";
  if (bgMusic.paused) playMusic();
  tone(523, 0, 0.1);
  tone(784, 0.1, 0.18);
}

function resetGame() {
  score = 0;
  points = 0;
  lives = MAX_LIVES;
  combo = 0;
  objects.length = 0;
  particles.length = 0;
  floaters.length = 0;
  spawnTimer = 600;
  sinceVinyl = 2500;
  celebrating = false;
  confetti.length = 0;
  renderLives();
  renderSlots();
  renderPoints();
}

function showMemoryCard(i) {
  state = "card";
  const d = recuerdos[i];
  $("card-num").textContent = String(i + 1).padStart(2, "0");
  $("card-song").textContent = d.cancion;
  $("card-artist").textContent = d.artista;
  $("card-msg").textContent = d.mensaje;

  const img = $("card-img");
  const missing = $("photo-missing");
  img.style.display = "";
  missing.style.display = "none";
  img.onload = () => {
    img.style.display = "";
    missing.style.display = "none";
  };
  img.onerror = () => {
    img.style.display = "none";
    missing.style.display = "flex";
    missing.textContent = "No encuentro la foto: " + d.imagen;
  };
  img.src = d.imagen;

  flipCard.classList.remove("flipped");
  $("continue-btn").textContent =
    i === recuerdos.length - 1 ? "Ver sorpresa final 💚" : "Seguir jugando ▶";
  cardModal.classList.remove("hidden");
}

function showWin() {
  state = "win";
  winModal.classList.remove("hidden");
  celebrating = true;
  sfx.win();
}

function gameOver() {
  state = "over";
  objects.length = 0;
  sfx.over();
  overModal.classList.remove("hidden");
}

$("start-btn").addEventListener("click", startGame);

flipCard.addEventListener("click", () => {
  flipCard.classList.toggle("flipped");
  tone(440, 0, 0.06, "square", 0.03);
});

$("continue-btn").addEventListener("click", () => {
  cardModal.classList.add("hidden");
  flipCard.classList.remove("flipped");
  if (score >= recuerdos.length) showWin();
  else state = "playing";
});

$("retry-btn").addEventListener("click", () => {
  overModal.classList.add("hidden");
  lives = MAX_LIVES;
  combo = 0;
  objects.length = 0;
  renderLives();
  state = "playing";
});

$("restart-btn").addEventListener("click", () => {
  winModal.classList.add("hidden");
  resetGame();
  state = "playing";
});

/* ---------------- Controles ---------------- */
window.addEventListener("keydown", (e) => {
  if (["ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
  keys[e.key] = true;
});
window.addEventListener("keyup", (e) => { keys[e.key] = false; });
window.addEventListener("blur", () => { for (const k in keys) keys[k] = false; });

function movePointer(e) {
  const r = canvas.getBoundingClientRect();
  pointerX = (e.clientX - r.left) * (W / r.width);
}
canvas.addEventListener("pointerdown", movePointer);
canvas.addEventListener("pointermove", movePointer);
canvas.addEventListener("pointerleave", (e) => {
  if (e.pointerType === "mouse") pointerX = null;
});

/* ---------------- Objetos del juego ---------------- */
function spawn() {
  const hasVinyl = objects.some((o) => o.type === "vinyl");
  const base = 2.5 + score * 0.45 + Math.min(points / 250, 1.3);
  let type;

  if (score < recuerdos.length && !hasVinyl && (sinceVinyl > 4200 || Math.random() < 0.16)) {
    type = "vinyl";
    sinceVinyl = 0;
  } else {
    const r = Math.random();
    if (r < 0.34) type = "broken";
    else if (r < 0.41 && lives < MAX_LIVES) type = "heart";
    else type = "note";
  }

  const radius = { vinyl: 20, broken: 16, note: 13, heart: 14 }[type];
  objects.push({
    type,
    x: rand(radius + 8, W - radius - 8),
    y: -radius - 4,
    r: radius,
    speed: type === "vinyl" ? base * 0.85 : base * rand(0.9, 1.25),
    rot: rand(0, Math.PI * 2),
    spin: rand(0.03, 0.07) * (Math.random() < 0.5 ? -1 : 1),
    ch: Math.random() < 0.5 ? "♪" : "♫"
  });
}

function hits(o) {
  return (
    o.y + o.r >= player.y &&
    o.y - o.r <= player.y + player.h &&
    o.x >= player.x - o.r * 0.4 &&
    o.x <= player.x + player.w + o.r * 0.4
  );
}

function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const s = rand(1.5, 5);
    particles.push({
      x, y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 1,
      life: 1,
      decay: rand(0.02, 0.04),
      size: rand(2, 4.5),
      color
    });
  }
}

function floatText(x, y, text, color) {
  floaters.push({ x, y, text, color, life: 1 });
}

function onCatch(o) {
  if (o.type === "note") {
    combo++;
    const gain = 10 + Math.min(combo, 10) * 2;
    points += gain;
    renderPoints();
    burst(o.x, o.y, "#95d5b2", 8);
    floatText(o.x, o.y - 10, combo >= 3 ? `+${gain} x${combo}` : `+${gain}`, "#b7e4c7");
    sfx.note();
  } else if (o.type === "heart") {
    if (lives < MAX_LIVES) lives++;
    renderLives();
    burst(o.x, o.y, "#ff6b9d", 18);
    floatText(o.x, o.y - 10, "+1 ♥", "#ff6b9d");
    sfx.heart();
  } else if (o.type === "broken") {
    lives--;
    combo = 0;
    shake = 14;
    flash = 1;
    renderLives();
    burst(o.x, o.y, "#e5383b", 22);
    floatText(o.x, o.y - 10, "-1 ♥", "#e5383b");
    sfx.broken();
    if (lives <= 0) gameOver();
  } else if (o.type === "vinyl") {
    score++;
    points += 100;
    renderSlots();
    renderPoints();
    burst(o.x, o.y, "#f4d35e", 36);
    burst(o.x, o.y, "#74c69d", 20);
    sfx.vinyl();
    objects.length = 0;
    showMemoryCard(score - 1);
  }
}

/* ---------------- Actualización ---------------- */
function update(dt) {
  let dir = 0;
  if (keys.ArrowLeft || keys.a || keys.A) dir -= 1;
  if (keys.ArrowRight || keys.d || keys.D) dir += 1;

  if (dir !== 0) {
    pointerX = null;
    player.x += dir * player.speed * dt;
  } else if (pointerX !== null) {
    const target = pointerX - player.w / 2;
    const step = player.speed * 2 * dt;
    player.x += clamp(target - player.x, -step, step);
  }
  player.x = clamp(player.x, 0, W - player.w);

  spawnTimer -= dt * 16.67;
  sinceVinyl += dt * 16.67;
  if (spawnTimer <= 0) {
    spawn();
    spawnTimer = Math.max(520, 900 - points * 1.5) + Math.random() * 280;
  }

  for (let i = objects.length - 1; i >= 0; i--) {
    const o = objects[i];
    o.y += o.speed * dt;
    o.rot += o.spin * dt;

    if (hits(o)) {
      objects.splice(i, 1);
      onCatch(o);
      if (state !== "playing") break;
      continue;
    }
    if (o.y - o.r > H) {
      objects.splice(i, 1);
      if (o.type === "note") combo = 0;
      if (o.type === "vinyl") sinceVinyl = Math.max(sinceVinyl, 3200);
    }
  }
}

function updateEffects(dt) {
  shake = Math.max(0, shake - 0.9 * dt);
  flash = Math.max(0, flash - 0.04 * dt);

  for (const p of particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 0.12 * dt;
    p.life -= p.decay * dt;
  }
  particles = particles.filter((p) => p.life > 0);

  for (const f of floaters) {
    f.y -= 0.8 * dt;
    f.life -= 0.02 * dt;
  }
  floaters = floaters.filter((f) => f.life > 0);
}

/* ---------------- Dibujo del juego ---------------- */
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackground() {
  const g = ctx.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.5, H * 0.85);
  g.addColorStop(0, "#10382a");
  g.addColorStop(1, "#040a07");
  ctx.fillStyle = g;
  ctx.fillRect(-30, -30, W + 60, H + 60);

  // Vinilo gigante girando de fondo
  ctx.save();
  ctx.translate(W / 2, H * 0.36);
  ctx.rotate(t * 0.00025);
  for (let i = 1; i <= 9; i++) {
    ctx.beginPath();
    ctx.arc(0, 0, 24 + i * 17, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(116, 198, 157, ${0.075 - i * 0.004})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(0, -180);
  ctx.lineTo(0, -40);
  ctx.strokeStyle = "rgba(244, 211, 94, 0.12)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Ondas estilo AM
  for (let k = 0; k < 3; k++) {
    ctx.beginPath();
    for (let x = 0; x <= W; x += 4) {
      const y = H * 0.5 + k * 26 +
        Math.sin(x * 0.03 + t * 0.0018 * (k + 1)) * 26 * Math.sin(x * 0.008 + t * 0.0009);
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = `rgba(82, 183, 136, ${0.22 - k * 0.06})`;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  // Ecualizador abajo
  const bars = 20;
  const bw = W / bars;
  for (let i = 0; i < bars; i++) {
    const h = 12 + (Math.sin(t * 0.004 + i * 0.7) + 1) * 14 * (0.6 + 0.4 * Math.sin(i * 1.3));
    const grad = ctx.createLinearGradient(0, H - h, 0, H);
    grad.addColorStop(0, "rgba(149, 213, 178, 0.28)");
    grad.addColorStop(1, "rgba(27, 67, 50, 0.1)");
    ctx.fillStyle = grad;
    ctx.fillRect(i * bw + 2, H - h, bw - 4, h);
  }
}

function drawPlayer() {
  const { x, y, w, h } = player;
  ctx.save();
  ctx.shadowColor = "rgba(82, 183, 136, 0.95)";
  ctx.shadowBlur = 20;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, "#b7e4c7");
  g.addColorStop(0.45, "#52b788");
  g.addColorStop(1, "#1b4332");
  rr(x, y, w, h, 9);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowBlur = 0;

  ctx.fillStyle = "rgba(255, 255, 255, 0.35)";
  rr(x + 8, y + 3, w - 16, 3, 2);
  ctx.fill();

  ctx.fillStyle = "#06100a";
  for (const px of [x + 14, x + w - 14]) {
    ctx.beginPath();
    ctx.arc(px, y + h / 2 + 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2 + 1, 5, 0, Math.PI * 2);
  ctx.fillStyle = "#d8f3dc";
  ctx.fill();
  ctx.restore();
}

function drawObject(o) {
  ctx.save();
  ctx.translate(o.x, o.y);

  if (o.type === "note" || o.type === "heart") {
    ctx.rotate(Math.sin(o.rot * 2) * 0.3);
    ctx.font = `${Math.round(o.r * 2.2)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    if (o.type === "note") {
      ctx.fillStyle = "#b7e4c7";
      ctx.shadowColor = "#52b788";
    } else {
      ctx.fillStyle = "#ff6b9d";
      ctx.shadowColor = "#ff6b9d";
    }
    ctx.shadowBlur = 14;
    ctx.fillText(o.type === "note" ? o.ch : "♥", 0, 0);
    ctx.restore();
    return;
  }

  const r = o.r;
  ctx.rotate(o.rot);

  if (o.type === "vinyl") {
    ctx.shadowColor = "#f4d35e";
    ctx.shadowBlur = 22 + Math.sin(t * 0.008) * 8;
  } else {
    ctx.shadowColor = "#e5383b";
    ctx.shadowBlur = 10;
  }

  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = o.type === "vinyl" ? "#07110b" : "#1a0b0d";
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = o.type === "vinyl" ? "#f4d35e" : "#e5383b";
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Surcos
  ctx.lineWidth = 1;
  for (const k of [0.78, 0.62]) {
    ctx.beginPath();
    ctx.arc(0, 0, r * k, 0, Math.PI * 2);
    ctx.strokeStyle = o.type === "vinyl" ? "rgba(149, 213, 178, 0.35)" : "rgba(229, 56, 59, 0.28)";
    ctx.stroke();
  }
  // Brillo
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.9, -0.7, 0.1);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Etiqueta central
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
  ctx.fillStyle = o.type === "vinyl" ? "#f4d35e" : "#5a1a1d";
  ctx.fill();

  if (o.type === "vinyl") {
    ctx.fillStyle = "#06100a";
    ctx.font = `${Math.round(r * 0.5)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("♥", 0, 1);
  } else {
    // Grieta
    ctx.beginPath();
    ctx.moveTo(-r * 0.25, -r);
    ctx.lineTo(r * 0.1, -r * 0.35);
    ctx.lineTo(-r * 0.2, 0);
    ctx.lineTo(r * 0.25, r * 0.5);
    ctx.lineTo(0, r);
    ctx.strokeStyle = "#ff4d4f";
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.restore();
}

function drawEffects() {
  for (const p of particles) {
    ctx.globalAlpha = clamp(p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.font = "bold 16px 'Space Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const f of floaters) {
    ctx.globalAlpha = clamp(f.life, 0, 1);
    ctx.fillStyle = f.color;
    ctx.shadowColor = f.color;
    ctx.shadowBlur = 8;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
}

function draw() {
  ctx.save();
  if (shake > 0) ctx.translate(rand(-shake, shake), rand(-shake, shake));
  drawBackground();
  objects.forEach(drawObject);
  drawPlayer();
  drawEffects();
  ctx.restore();

  if (flash > 0) {
    ctx.fillStyle = `rgba(229, 56, 59, ${flash * 0.3})`;
    ctx.fillRect(0, 0, W, H);
  }
}

/* ---------------- Fondo de la página ---------------- */
const stars = Array.from({ length: 110 }, () => ({
  x: Math.random(),
  y: Math.random(),
  r: rand(0.3, 1.7),
  s: rand(0.00001, 0.00005),
  tw: rand(0, 6)
}));
const floatNotes = Array.from({ length: 14 }, () => ({
  x: Math.random(),
  y: Math.random(),
  ch: ["♪", "♫", "♬", "♥"][Math.floor(Math.random() * 4)],
  size: rand(14, 34),
  s: rand(0.00003, 0.00009),
  ph: rand(0, 6)
}));

function resizeLayers() {
  for (const c of [bgCanvas, fxCanvas]) {
    c.width = window.innerWidth;
    c.height = window.innerHeight;
  }
}
window.addEventListener("resize", resizeLayers);
resizeLayers();

function drawPageBackground() {
  const w = bgCanvas.width;
  const h = bgCanvas.height;
  bgCtx.clearRect(0, 0, w, h);

  for (const s of stars) {
    s.y -= s.s * 16;
    if (s.y < 0) s.y = 1;
    bgCtx.globalAlpha = 0.25 + 0.55 * Math.abs(Math.sin(t * 0.002 + s.tw));
    bgCtx.fillStyle = "#d8f3dc";
    bgCtx.beginPath();
    bgCtx.arc(s.x * w, s.y * h, s.r, 0, Math.PI * 2);
    bgCtx.fill();
  }

  bgCtx.textAlign = "center";
  bgCtx.textBaseline = "middle";
  for (const n of floatNotes) {
    n.y -= n.s * 16;
    if (n.y < -0.05) { n.y = 1.05; n.x = Math.random(); }
    bgCtx.globalAlpha = 0.13;
    bgCtx.fillStyle = n.ch === "♥" ? "#ff6b9d" : "#74c69d";
    bgCtx.font = `${n.size}px sans-serif`;
    bgCtx.fillText(n.ch, n.x * w + Math.sin(t * 0.001 + n.ph) * 18, n.y * h);
  }
  bgCtx.globalAlpha = 1;
}

/* ---------------- Confeti de victoria ---------------- */
function drawConfetti(dt) {
  const w = fxCanvas.width;
  const h = fxCanvas.height;
  fxCtx.clearRect(0, 0, w, h);

  if (celebrating) {
    for (let i = 0; i < 2; i++) {
      confetti.push({
        x: rand(0, w),
        y: -30,
        vx: rand(-0.6, 0.6),
        vy: rand(1.5, 3.5),
        rot: rand(0, 6),
        vr: rand(-0.06, 0.06),
        size: rand(16, 30),
        ch: ["💚", "🎵", "🎶", "💿", "✨", "🎧"][Math.floor(Math.random() * 6)]
      });
    }
  }

  fxCtx.textAlign = "center";
  fxCtx.textBaseline = "middle";
  for (const c of confetti) {
    c.x += c.vx * dt + Math.sin(c.y * 0.02) * 0.6;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
    fxCtx.save();
    fxCtx.translate(c.x, c.y);
    fxCtx.rotate(c.rot);
    fxCtx.font = `${c.size}px sans-serif`;
    fxCtx.fillText(c.ch, 0, 0);
    fxCtx.restore();
  }
  confetti = confetti.filter((c) => c.y < h + 40);
}

/* ---------------- Bucle principal ---------------- */
let last = performance.now();
function loop(now) {
  const dt = Math.min((now - last) / 16.667, 3);
  last = now;
  t += dt * 16.667;

  if (state === "playing") update(dt);
  updateEffects(dt);
  draw();
  drawPageBackground();
  drawConfetti(dt);
  requestAnimationFrame(loop);
}

renderLives();
renderSlots();
renderPoints();
renderTracklist();
setMusicLabel();
requestAnimationFrame(loop);
