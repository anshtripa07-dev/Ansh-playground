const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");
const coinsEl = document.querySelector("#coins");
const livesEl = document.querySelector("#lives");
const modeEl = document.querySelector("#mode");
const startBtn = document.querySelector("#startBtn");
const resetBtn = document.querySelector("#resetBtn");
const animationMode = document.querySelector("#animationMode");
const assistMode = document.querySelector("#assistMode");

const keys = new Set();
const world = {
  width: 3200,
  height: 540,
  gravity: 0.78,
  camera: 0,
  running: false,
  won: false,
  time: 0,
};

const start = { x: 90, y: 320 };
const player = {
  x: start.x,
  y: start.y,
  w: 34,
  h: 48,
  vx: 0,
  vy: 0,
  lives: 3,
  coins: 0,
  grounded: false,
  facing: 1,
  dashCooldown: 0,
  invincible: 0,
};

const platforms = [
  { x: 0, y: 486, w: 700, h: 60 },
  { x: 790, y: 486, w: 480, h: 60 },
  { x: 1370, y: 486, w: 580, h: 60 },
  { x: 2060, y: 486, w: 1140, h: 60 },
  { x: 360, y: 370, w: 150, h: 24 },
  { x: 900, y: 365, w: 180, h: 24 },
  { x: 1160, y: 305, w: 160, h: 24 },
  { x: 1570, y: 375, w: 210, h: 24 },
  { x: 2250, y: 360, w: 160, h: 24 },
  { x: 2540, y: 310, w: 170, h: 24 },
];

const coins = [
  [410, 330], [455, 330], [500, 330], [940, 325], [985, 325], [1210, 265],
  [1260, 265], [1620, 335], [1670, 335], [1720, 335], [2295, 320], [2590, 270],
  [2640, 270], [2870, 430], [2920, 430],
].map(([x, y]) => ({ x, y, r: 12, taken: false, bob: Math.random() * 10 }));

const enemies = [
  { x: 590, y: 452, w: 36, h: 34, vx: 1.25, min: 520, max: 680, alive: true },
  { x: 1450, y: 452, w: 36, h: 34, vx: 1.55, min: 1390, max: 1870, alive: true },
  { x: 2380, y: 452, w: 36, h: 34, vx: 1.8, min: 2140, max: 2750, alive: true },
];

const particles = [];

function resetGame() {
  Object.assign(player, {
    x: start.x,
    y: start.y,
    vx: 0,
    vy: 0,
    lives: 3,
    coins: 0,
    grounded: false,
    facing: 1,
    dashCooldown: 0,
    invincible: 0,
  });
  coins.forEach((coin) => (coin.taken = false));
  enemies.forEach((enemy) => (enemy.alive = true));
  world.camera = 0;
  world.won = false;
  world.running = false;
  updateHud();
  draw();
}

function updateHud() {
  coinsEl.textContent = player.coins;
  livesEl.textContent = player.lives;
  modeEl.textContent = assistMode.checked ? "Assist" : animationMode.value[0].toUpperCase() + animationMode.value.slice(1);
}

function rectsTouch(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function spawnBurst(x, y, color, amount = 10) {
  for (let i = 0; i < amount; i++) {
    particles.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 5,
      vy: -Math.random() * 4,
      life: 35,
      color,
    });
  }
}

function damagePlayer() {
  if (player.invincible > 0) return;
  player.lives -= 1;
  player.invincible = 90;
  spawnBurst(player.x + player.w / 2, player.y + player.h / 2, "#ff6b6b", 18);
  if (player.lives <= 0) {
    world.running = false;
    player.x = start.x;
    player.y = start.y;
    player.lives = 3;
    player.coins = 0;
    coins.forEach((coin) => (coin.taken = false));
  } else {
    player.x = Math.max(start.x, player.x - 120);
    player.y = 260;
    player.vx = 0;
    player.vy = -6;
  }
  updateHud();
}

function moveAndCollide() {
  player.x += player.vx;
  for (const p of platforms) {
    if (rectsTouch(player, p)) {
      if (player.vx > 0) player.x = p.x - player.w;
      if (player.vx < 0) player.x = p.x + p.w;
      player.vx = 0;
    }
  }

  player.y += player.vy;
  player.grounded = false;
  for (const p of platforms) {
    if (rectsTouch(player, p)) {
      if (player.vy > 0) {
        player.y = p.y - player.h;
        player.grounded = true;
      } else if (player.vy < 0) {
        player.y = p.y + p.h;
      }
      player.vy = 0;
    }
  }
}

function update() {
  if (!world.running || world.won) return;
  world.time += 1;

  const mode = animationMode.value;
  const assist = assistMode.checked;
  const accel = mode === "snappy" ? 0.92 : 0.64;
  const friction = mode === "floaty" ? 0.9 : 0.82;
  const maxSpeed = assist ? 7.5 : 6.2;
  const jumpPower = assist ? -15.5 : mode === "floaty" ? -14.8 : -13.6;

  const left = keys.has("ArrowLeft") || keys.has("a");
  const right = keys.has("ArrowRight") || keys.has("d");
  const jump = keys.has("ArrowUp") || keys.has("w") || keys.has(" ");
  const dash = keys.has("Shift");

  if (left) {
    player.vx -= accel;
    player.facing = -1;
  }
  if (right) {
    player.vx += accel;
    player.facing = 1;
  }
  if (!left && !right) player.vx *= friction;
  player.vx = Math.max(-maxSpeed, Math.min(maxSpeed, player.vx));

  if (jump && player.grounded) {
    player.vy = jumpPower;
    player.grounded = false;
    spawnBurst(player.x + player.w / 2, player.y + player.h, "#ffffff", 7);
  }

  if (dash && player.dashCooldown <= 0) {
    player.vx = player.facing * (assist ? 14 : 11);
    player.dashCooldown = 70;
    spawnBurst(player.x + player.w / 2, player.y + player.h / 2, "#64b5f6", 12);
  }

  player.vy += assist ? world.gravity * 0.85 : world.gravity;
  player.vy = Math.min(player.vy, 16);
  player.dashCooldown -= 1;
  player.invincible -= 1;
  moveAndCollide();

  if (player.y > canvas.height + 80) damagePlayer();

  for (const coin of coins) {
    if (!coin.taken) {
      const dx = player.x + player.w / 2 - coin.x;
      const dy = player.y + player.h / 2 - coin.y;
      if (Math.hypot(dx, dy) < 34) {
        coin.taken = true;
        player.coins += 1;
        spawnBurst(coin.x, coin.y, "#ffd166", 10);
        updateHud();
      }
    }
  }

  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    enemy.x += enemy.vx;
    if (enemy.x < enemy.min || enemy.x > enemy.max) enemy.vx *= -1;
    if (rectsTouch(player, enemy)) {
      if (player.vy > 2 && player.y + player.h - enemy.y < 22) {
        enemy.alive = false;
        player.vy = -10;
        spawnBurst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, "#57d68d", 18);
      } else {
        damagePlayer();
      }
    }
  }

  for (let i = particles.length - 1; i >= 0; i--) {
    const part = particles[i];
    part.x += part.vx;
    part.y += part.vy;
    part.vy += 0.22;
    part.life -= 1;
    if (part.life <= 0) particles.splice(i, 1);
  }

  if (player.x > 3050) {
    world.won = true;
    world.running = false;
    spawnBurst(player.x, player.y, "#ffd166", 40);
  }

  world.camera += (player.x - world.camera - canvas.width * 0.38) * 0.09;
  world.camera = Math.max(0, Math.min(world.width - canvas.width, world.camera));
}

function drawPlayer() {
  const x = Math.round(player.x - world.camera);
  const y = Math.round(player.y);
  const squash = player.grounded ? Math.sin(world.time * 0.3) * Math.min(Math.abs(player.vx), 6) * 0.45 : 0;
  const blink = player.invincible > 0 && Math.floor(world.time / 5) % 2 === 0;
  if (blink) return;

  ctx.save();
  ctx.translate(x + player.w / 2, y + player.h / 2);
  ctx.scale(player.facing, 1);
  ctx.fillStyle = "#e64646";
  ctx.fillRect(-18, -25 + squash, 36, 18);
  ctx.fillStyle = "#286bd8";
  ctx.fillRect(-16, -8 + squash, 32, 28 - squash);
  ctx.fillStyle = "#ffd0a6";
  ctx.fillRect(-13, -35 + squash, 26, 18);
  ctx.fillStyle = "#2b1b13";
  ctx.fillRect(0, -31 + squash, 10, 4);
  ctx.fillStyle = "#111417";
  ctx.fillRect(-15, 19, 12, 6);
  ctx.fillRect(3, 19, 12, 6);
  ctx.restore();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const cam = world.camera;

  const sky = ctx.createLinearGradient(0, 0, 0, canvas.height);
  sky.addColorStop(0, "#7ecbff");
  sky.addColorStop(1, "#c6f4ff");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "rgba(255,255,255,0.72)";
  for (let i = 0; i < 9; i++) {
    const x = ((i * 430 - cam * 0.25) % 1200) - 160;
    const y = 58 + (i % 3) * 42;
    ctx.beginPath();
    ctx.ellipse(x, y, 72, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 38, y - 9, 42, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = "#4a9470";
  for (let x = -200; x < world.width; x += 260) {
    const sx = x - cam * 0.42;
    ctx.beginPath();
    ctx.moveTo(sx, 486);
    ctx.lineTo(sx + 150, 230);
    ctx.lineTo(sx + 320, 486);
    ctx.fill();
  }

  for (const p of platforms) {
    const x = p.x - cam;
    ctx.fillStyle = "#5d9446";
    ctx.fillRect(x, p.y, p.w, p.h);
    ctx.fillStyle = "#8bd35e";
    ctx.fillRect(x, p.y, p.w, 12);
    ctx.strokeStyle = "rgba(20, 52, 30, 0.35)";
    ctx.strokeRect(x, p.y, p.w, p.h);
  }

  for (const coin of coins) {
    if (coin.taken) continue;
    const y = coin.y + Math.sin(world.time * 0.08 + coin.bob) * 5;
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.ellipse(coin.x - cam, y, 11, 15, Math.sin(world.time * 0.08), 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#fff0a8";
    ctx.stroke();
  }

  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    const x = enemy.x - cam;
    ctx.fillStyle = "#7b4bdb";
    ctx.fillRect(x, enemy.y + 8, enemy.w, enemy.h - 8);
    ctx.fillStyle = "#a98bff";
    ctx.beginPath();
    ctx.arc(x + enemy.w / 2, enemy.y + 9, enemy.w / 2, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = "#121212";
    ctx.fillRect(x + 9, enemy.y + 15, 5, 5);
    ctx.fillRect(x + 23, enemy.y + 15, 5, 5);
  }

  ctx.fillStyle = "#f6e27f";
  ctx.fillRect(3090 - cam, 342, 10, 144);
  ctx.fillStyle = "#57d68d";
  ctx.beginPath();
  ctx.moveTo(3100 - cam, 352);
  ctx.lineTo(3168 - cam, 380);
  ctx.lineTo(3100 - cam, 408);
  ctx.fill();

  drawPlayer();

  for (const part of particles) {
    ctx.globalAlpha = Math.max(part.life / 35, 0);
    ctx.fillStyle = part.color;
    ctx.fillRect(part.x - cam, part.y, 5, 5);
    ctx.globalAlpha = 1;
  }

  if (!world.running && !world.won) {
    drawBanner("Ansh bhai Start", "Press here when you are ready to accept the challenge");
  }
  if (world.won) {
    drawBanner("Ansh is proud of you", `You grabbed ${player.coins} coins`);
  }
}

function drawBanner(title, subtitle) {
  ctx.fillStyle = "rgba(17, 20, 23, 0.72)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#eef5f3";
  ctx.textAlign = "center";
  ctx.font = "800 54px system-ui";
  ctx.fillText(title, canvas.width / 2, canvas.height / 2 - 18);
  ctx.fillStyle = "#b7c9c6";
  ctx.font = "20px system-ui";
  ctx.fillText(subtitle, canvas.width / 2, canvas.height / 2 + 26);
  ctx.textAlign = "left";
}

function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}

window.addEventListener("keydown", (event) => {
  if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(event.key)) {
    event.preventDefault();
  }
  keys.add(event.key.length === 1 ? event.key.toLowerCase() : event.key);
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.length === 1 ? event.key.toLowerCase() : event.key);
});

startBtn.addEventListener("click", () => {
  world.running = true;
  world.won = false;
  updateHud();
});

resetBtn.addEventListener("click", resetGame);
animationMode.addEventListener("change", updateHud);
assistMode.addEventListener("change", updateHud);

resetGame();
loop();
