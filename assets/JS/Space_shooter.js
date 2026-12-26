// Author: ALDA alda.2006hp@gmail.com

// CONFIGURATION & CONSTANTS

const WIDTH = 1525;
const HEIGHT = 779.2;
const TICK_MS = 30; // Original tuning was for 30ms ticks

// DOM SETUP

const gameArea = document.createElement("div");
gameArea.id = "gameArea";
document.body.appendChild(gameArea);

const recordDisplay = document.createElement("div");
recordDisplay.className = "record";
gameArea.appendChild(recordDisplay);

const hudDisplay = document.createElement("div");
hudDisplay.id = "hud";
gameArea.appendChild(hudDisplay);

const specialBulletDisplay = document.createElement("div");
specialBulletDisplay.id = "SB";
gameArea.appendChild(specialBulletDisplay);

const gameOverDisplay = document.createElement("div");
gameOverDisplay.id = "gameOver";
gameArea.appendChild(gameOverDisplay);

const upgradeBox = document.createElement("div");
upgradeBox.id = "upgradeBox";
upgradeBox.style.display = "none";
gameArea.appendChild(upgradeBox);

// GAME STATE

let score = 0;
let gameRunning = true;
let loopId = null;

const player = {
  x: 725,
  y: 650,
  width: 50,
  height: 50,
  speed: 8,
  el: null,
  flameEl: null,
  damageEl: null,
};

let lives = 3;
const MAX_LIVES = 5;
let shieldActive = false;
let shieldTimer = 0;
let bulletCount = 2;
let bulletUpgradeTimer = 0;
let baseShootCooldown = 15;
let shootCooldown = 0;
let fastFireActive = false;
let fireRateTimer = 0;
let specialDamageCount = 3;

let bullets = [];
let enemies = [];
let enemyBullets = [];
let meteors = [];
let powerUps = [];
let boss = null;

let formIndex = 0;
let waveCycle = 0;
let formPhase = 0;
let formPhaseTime = 0;
let activePattern = [];
let entryPhaseActive = false;
let entrySide = 0;
let circleParent = null;
let circleRotator = null;
let circlePatternX = 0;
let circlePatternY = 0;

const BOSS_MAX_HP = 100;
let bossActive = false;
let bossPhase = 0;
let bossPhaseTime = 0;
let bossTouchCooldown = 0;

let meteorSpawnCounter = 0;
let pauseTimeoutId = null;

// AUDIO

const sounds = {
  shoot: new Audio("assets/Files/Bouns/sfx_laser1.ogg"),
  shoot2: new Audio("assets/Files/Bouns/sfx_laser2.ogg"),
  pickup: new Audio("assets/Files/Bouns/sfx_shieldUp.ogg"),
  lose: new Audio("assets/Files/Bouns/sfx_lose.ogg"),
};

function playSound(sound) {
  sound.currentTime = 0;
  sound.play().catch(() => {});
}

// INPUT HANDLING

const keyboardKeys = {
  left: false,
  right: false,
  up: false,
  down: false,
  space: false,
};
const gamepadKeys = {
  left: false,
  right: false,
  up: false,
  down: false,
  X: false,
  T: false,
  S: false,
  C: false,
  r1: false,
  r2: false,
  l1: false,
  l2: false,
};
const inputKeys = {
  left: false,
  right: false,
  up: false,
  down: false,
  space: false,
};

let eKeyDown = false;
let tKeyDown = false;

document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowLeft") keyboardKeys.left = true;
  if (e.key === "ArrowRight") keyboardKeys.right = true;
  if (e.key === "ArrowUp") keyboardKeys.up = true;
  if (e.key === "ArrowDown") keyboardKeys.down = true;
  if (e.key === " ") keyboardKeys.space = true;

  if (e.key === "e" && !eKeyDown) {
    eKeyDown = true;
    fireSpecialBullet();
  }
});

document.addEventListener("keyup", (e) => {
  if (e.key === "ArrowLeft") keyboardKeys.left = false;
  if (e.key === "ArrowRight") keyboardKeys.right = false;
  if (e.key === "ArrowUp") keyboardKeys.up = false;
  if (e.key === "ArrowDown") keyboardKeys.down = false;
  if (e.key === " ") keyboardKeys.space = false;
  if (e.key === "e") eKeyDown = false;
});

// Cheat / debug keys
document.addEventListener("keyup", (e) => {
  if (e.key === "a") {
    shieldActive = true;
    return;
  }
  if (e.key === "l") {
    bulletCount = 1;
    baseShootCooldown = 5;
    return;
  }
  if (e.key === "s") {
    baseShootCooldown = 15;
    bulletCount = 10;
    return;
  }
  if (e.key === "f") {
    baseShootCooldown = 5;
    return;
  }
  if (e.key === "q") {
    player.speed = 20;
    return;
  }
  if (e.key === "p") {
    if (gameRunning) {
      gameRunning = false;
      pauseTimeoutId = setTimeout(() => {
        if (
          !gameOverDisplay.style.display ||
          gameOverDisplay.style.display === "none"
        ) {
          gameRunning = true;
        }
        pauseTimeoutId = null;
      }, 15000);
    }
    return;
  }
  if (e.key === "c") {
    resetPlayerStats();
    return;
  }
});

function resetPlayerStats() {
  player.speed = 8;
  lives = 3;
  shieldActive = false;
  shieldTimer = 0;
  bulletCount = 2;
  bulletUpgradeTimer = 0;
  baseShootCooldown = 15;
  shootCooldown = 0;
  fastFireActive = false;
  fireRateTimer = 0;
  updateHUD();
  updatePlayerShipVisual();
}

function updateGamepad() {
  const gamepads = navigator.getGamepads();
  const gamepad = gamepads[0];
  if (!gamepad) return;

  const stickX = gamepad.axes[0];
  const stickY = gamepad.axes[1];

  gamepadKeys.left =
    stickX < -0.3 || (gamepad.buttons[14] && gamepad.buttons[14].pressed);
  gamepadKeys.right =
    stickX > 0.3 || (gamepad.buttons[15] && gamepad.buttons[15].pressed);
  gamepadKeys.up =
    stickY < -0.3 || (gamepad.buttons[12] && gamepad.buttons[12].pressed);
  gamepadKeys.down =
    stickY > 0.3 || (gamepad.buttons[13] && gamepad.buttons[13].pressed);

  gamepadKeys.X = !!(gamepad.buttons[0] && gamepad.buttons[0].pressed);
  gamepadKeys.T = !!(gamepad.buttons[3] && gamepad.buttons[3].pressed);
  gamepadKeys.S = !!(gamepad.buttons[2] && gamepad.buttons[2].pressed);
  gamepadKeys.C = !!(gamepad.buttons[1] && gamepad.buttons[1].pressed);
  gamepadKeys.r1 = !!(gamepad.buttons[5] && gamepad.buttons[5].pressed);
  gamepadKeys.r2 = !!(gamepad.buttons[7] && gamepad.buttons[7].pressed);
  gamepadKeys.l1 = !!(gamepad.buttons[4] && gamepad.buttons[4].pressed);

  if (gameRunning) {
    if (gamepadKeys.C) shieldActive = true;
    if (gamepadKeys.S) player.speed = 15;
    if (gamepadKeys.r1) bulletCount = 10;
    if (gamepadKeys.r2) {
      bulletCount = 2;
      shootCooldown = 0;
      fastFireActive = true;
    }
    if (gamepadKeys.l1) {
      bulletCount = 2;
      shieldActive = false;
      fastFireActive = false;
      player.speed = 8;
      shootCooldown = 15;
    }
    if (gamepadKeys.T && !tKeyDown) {
      fireSpecialBullet();
    }
  }
  tKeyDown = gamepadKeys.T;
}

function mergeInputs() {
  inputKeys.left = keyboardKeys.left || gamepadKeys.left;
  inputKeys.right = keyboardKeys.right || gamepadKeys.right;
  inputKeys.up = keyboardKeys.up || gamepadKeys.up;
  inputKeys.down = keyboardKeys.down || gamepadKeys.down;
  inputKeys.space = keyboardKeys.space || gamepadKeys.X;
}

// PLAYER & UI

function initPlayer() {
  player.el = document.createElement("div");
  player.el.className = "player";
  gameArea.appendChild(player.el);

  const flameEl = document.createElement("div");
  flameEl.className = "flame";
  gameArea.appendChild(flameEl);
  player.flameEl = flameEl;

  flameEl.animate(
    {
      backgroundImage: [
        "url(assets/Files/PNG/Effects/fire01.png)",
        "url(assets/Files/PNG/Effects/fire03.png)",
      ],
    },
    { duration: 200, iterations: Infinity },
  );

  const damageEl = document.createElement("div");
  // Original CSS class name is "damgeShip" (typo in original)
  damageEl.className = "damgeShip";
  gameArea.appendChild(damageEl);
  player.damageEl = damageEl;

  updatePlayerShipVisual();
}

function updatePlayerShipVisual() {
  if (!player.damageEl) return;
  if (lives >= 3) {
    player.damageEl.style.backgroundImage =
      "url(assets/Files/PNG/playerShip1_blue.png)";
  } else if (lives === 2) {
    player.damageEl.style.backgroundImage =
      "url(assets/Files/PNG/Damage/playerShip1_damage1.png)";
  } else if (lives === 1) {
    player.damageEl.style.backgroundImage =
      "url(assets/Files/PNG/Damage/playerShip1_damage2.png)";
  } else {
    player.damageEl.style.backgroundImage =
      "url(assets/Files/PNG/Damage/playerShip1_damage3.png)";
  }
}

function updateHUD() {
  hudDisplay.innerHTML = "";
  for (let i = 0; i < lives; i++) {
    const icon = document.createElement("div");
    icon.className = "lifeIcon";
    icon.style.backgroundImage = "url(assets/Files/PNG/UI/playerLife1_red.png)";
    hudDisplay.appendChild(icon);
  }
}

function updateSpecialBulletUI() {
  specialBulletDisplay.innerText = "🟢 * " + specialDamageCount;
}

function movePlayer() {
  if (inputKeys.left) player.x -= player.speed;
  if (inputKeys.right) player.x += player.speed;
  if (inputKeys.up) player.y -= player.speed;
  if (inputKeys.down) player.y += player.speed;

  if (player.x < 0) player.x = WIDTH - player.width;
  if (player.x > WIDTH - player.width) player.x = 0;
  if (player.y < 0) player.y = HEIGHT - player.height;
  if (player.y > HEIGHT - player.height) player.y = 0;

  player.el.style.left = player.x + "px";
  player.el.style.top = player.y + "px";

  if (shieldActive) {
    player.el.classList.add("shielded");
  } else {
    player.el.classList.remove("shielded");
  }

  player.flameEl.style.left = player.x + player.width / 2 - 7 + "px";
  player.flameEl.style.top = player.y + player.height - 8 + "px";

  player.damageEl.style.left = player.x + "px";
  player.damageEl.style.top = player.y + "px";
}

// BULLETS

function createBullet(x, vx) {
  const bullet = {
    x,
    y: player.y,
    width: 6,
    height: 16,
    speed: 9,
    vx,
    special: false,
    el: document.createElement("div"),
  };
  bullet.el.className = "bullet";
  gameArea.appendChild(bullet.el);
  bullets.push(bullet);
}

function createSpecialBullet(x) {
  const bullet = {
    x,
    y: player.y,
    width: 6,
    height: 16,
    speed: 9,
    vx: 0,
    special: true,
    el: document.createElement("div"),
  };
  bullet.el.className = "Sbullet";
  gameArea.appendChild(bullet.el);
  bullets.push(bullet);
}

function fireBullets() {
  if (bulletCount === 2) {
    createBullet(player.x, 0);
    createBullet(player.x + player.width - 6, 0);
  } else {
    const center = (bulletCount - 1) / 2;
    const startX = player.x + player.width / 2 - (bulletCount * 10) / 2;
    for (let i = 0; i < bulletCount; i++) {
      const vx = (i - center) * 0.6;
      createBullet(startX + i * 10, vx);
    }
  }
  playSound(sounds.shoot);
}

function fireSpecialBullet() {
  if (!gameRunning) return; // do not fire while paused / game over
  if (specialDamageCount <= 0) return;
  const startX = player.x + player.width / 2 - 3;
  createSpecialBullet(startX);
  specialDamageCount--;
  updateSpecialBulletUI();
  playSound(sounds.shoot2);
}

function handleShooting() {
  if (shootCooldown > 0) shootCooldown--;
  if (inputKeys.space && shootCooldown <= 0) {
    fireBullets();
    shootCooldown = fastFireActive ? baseShootCooldown / 2 : baseShootCooldown;
  }
}

function updateBullets() {
  for (let i = bullets.length - 1; i >= 0; i--) {
    const b = bullets[i];
    b.y -= b.speed;
    b.x += b.vx;

    if (b.y < -20) {
      gameArea.removeChild(b.el);
      bullets.splice(i, 1);
    } else {
      b.el.style.left = b.x + "px";
      b.el.style.top = b.y + "px";
    }
  }
}

// ENEMIES & FORMATIONS

const enemyModels = [
  { img: "assets/Files/PNG/Enemies/enemyBlack1.png", canShoot: true },
  { img: "assets/Files/PNG/Enemies/enemyBlack2.png", canShoot: true },
  { img: "assets/Files/PNG/Enemies/enemyBlack4.png", canShoot: true },
  { img: "assets/Files/PNG/Enemies/enemyBlack5.png", canShoot: true },
];

const squareSet = [
  { dx: 10, dy: -75 },
  { dx: 75, dy: -75 },
  { dx: 150, dy: -75 },
  { dx: 225, dy: -75 },
  { dx: 300, dy: -75 },
  { dx: 10, dy: 0 },
  { dx: 75, dy: 0 },
  { dx: 150, dy: 0 },
  { dx: 225, dy: 0 },
  { dx: 300, dy: 0 },
  { dx: 10, dy: 75 },
  { dx: 75, dy: 75 },
  { dx: 150, dy: 75 },
  { dx: 225, dy: 75 },
  { dx: 300, dy: 75 },
  { dx: 10, dy: 150 },
  { dx: 75, dy: 150 },
  { dx: 150, dy: 150 },
  { dx: 225, dy: 150 },
  { dx: 300, dy: 150 },
  { dx: 10, dy: 225 },
  { dx: 75, dy: 225 },
  { dx: 150, dy: 225 },
  { dx: 225, dy: 225 },
  { dx: 300, dy: 225 },
];

const triangleSet = [
  { dx: 0, dy: -250 },
  { dx: -30, dy: -200 },
  { dx: 30, dy: -200 },
  { dx: -60, dy: -150 },
  { dx: 0, dy: -150 },
  { dx: 60, dy: -150 },
  { dx: -80, dy: -100 },
  { dx: -30, dy: -100 },
  { dx: 30, dy: -100 },
  { dx: 80, dy: -100 },
  { dx: -100, dy: -50 },
  { dx: -50, dy: -50 },
  { dx: 0, dy: -50 },
  { dx: 50, dy: -50 },
  { dx: 100, dy: -50 },
];

const lineSet = [
  { dx: 0, dy: -200 },
  { dx: 60, dy: -150 },
  { dx: 120, dy: -200 },
  { dx: 180, dy: -150 },
  { dx: 240, dy: -200 },
];

const formSets = [squareSet, triangleSet, lineSet, "circle"];
const formSizes = [
  { w: 220, h: 220 },
  { w: 160, h: 160 },
  { w: 280, h: 70 },
  { w: 180, h: 180 },
];

const squarePattern = [
  { vx: 0, vy: 2, duration: 60 },
  { vx: -1, vy: 0, duration: 60 },
  { vx: 0, vy: 1, duration: 20 },
  { vx: 1, vy: 0, duration: 60 },
  { vx: 0, vy: 1, duration: 20 },
];

const trianglePattern = [
  { vx: 1, vy: 1, duration: 40 },
  { vx: 0, vy: 2, duration: 40 },
];

const linePattern = [
  { vx: -1, vy: 0, duration: 25 },
  { vx: 0, vy: 1, duration: 25 },
];

const circlePattern = [{ vx: 0, vy: 1, duration: 150 }];
const formPatterns = [
  squarePattern,
  trianglePattern,
  linePattern,
  circlePattern,
];

const CIRCLE_ENEMY_COUNT = 12;
const CIRCLE_RADIUS = 120;

function getFormationEntry(formWidth, formHeight) {
  if (entrySide === 0) {
    return {
      x: WIDTH / 2 - formWidth / 2,
      y: -formHeight - 50,
      entryPhase: null,
    };
  } else if (entrySide === 1) {
    return {
      x: -formWidth - 50,
      y: HEIGHT / 2 - formHeight / 2,
      entryPhase: { vx: 3, vy: 0, duration: 100 },
    };
  } else {
    return {
      x: WIDTH + 50,
      y: HEIGHT / 2 - formHeight / 2,
      entryPhase: { vx: -3, vy: 0, duration: 100 },
    };
  }
}

function spawnWave() {
  if (formIndex === 3) {
    spawnCircleWave();
    return;
  }

  const set = formSets[formIndex];
  const size = formSizes[formIndex];
  const entry = getFormationEntry(size.w, size.h);
  const originX = entry.x;
  const originY = entry.y;

  const hp = waveCycle + 1;
  entryPhaseActive = entry.entryPhase !== null;

  activePattern = entryPhaseActive
    ? [entry.entryPhase, ...formPatterns[formIndex]]
    : formPatterns[formIndex];

  for (let i = 0; i < set.length; i++) {
    const kind = enemyModels[Math.floor(Math.random() * enemyModels.length)];
    const enemy = {
      width: 40,
      height: 40,
      x: originX + set[i].dx,
      y: originY + set[i].dy,
      hp,
      canShoot: kind.canShoot,
      shootCooldown: Math.floor(Math.random() * 100) + 50,
      el: document.createElement("div"),
      isCircleChild: false,
    };
    enemy.el.className = "enemy";
    enemy.el.style.backgroundImage = `url(${kind.img})`;
    enemy.el.style.top = enemy.y + "px";
    enemy.el.style.left = enemy.x + "px";

    gameArea.appendChild(enemy.el);
    enemies.push(enemy);
  }

  formPhase = 0;
  startFormationPhase();

  entrySide = (entrySide + 1) % 3;
}

function spawnCircleWave() {
  const size = formSizes[3];
  const entry = getFormationEntry(size.w, size.h);
  const hp = waveCycle + 1;

  entryPhaseActive = entry.entryPhase !== null;
  activePattern = entryPhaseActive
    ? [entry.entryPhase, ...circlePattern]
    : circlePattern;

  // Outer parent handles left/top movement
  circleParent = document.createElement("div");
  circleParent.style.position = "absolute";
  circleParent.style.width = CIRCLE_RADIUS * 2 + "px";
  circleParent.style.height = CIRCLE_RADIUS * 2 + "px";

  circlePatternX = entry.x;
  circlePatternY = entry.y;

  circleParent.style.left = circlePatternX + "px";
  circleParent.style.top = circlePatternY + "px";

  gameArea.appendChild(circleParent);

  // Inner rotator handles rotation so transform doesn't fight left/top
  circleRotator = document.createElement("div");
  circleRotator.style.position = "absolute";
  circleRotator.style.width = "100%";
  circleRotator.style.height = "100%";
  circleParent.appendChild(circleRotator);

  circleRotator.animate(
    { transform: ["rotate(0deg)", "rotate(360deg)"] },
    { duration: 4000, iterations: Infinity, easing: "linear" },
  );

  for (let i = 0; i < CIRCLE_ENEMY_COUNT; i++) {
    const angle = (i / CIRCLE_ENEMY_COUNT) * Math.PI * 2;
    const localX = CIRCLE_RADIUS + Math.cos(angle) * CIRCLE_RADIUS - 20;
    const localY = CIRCLE_RADIUS + Math.sin(angle) * CIRCLE_RADIUS - 20;

    const kind = enemyModels[Math.floor(Math.random() * enemyModels.length)];
    const enemy = {
      width: 40,
      height: 40,
      hp,
      canShoot: kind.canShoot,
      shootCooldown: Math.floor(Math.random() * 100) + 50,
      el: document.createElement("div"),
      isCircleChild: true,
      localX,
      localY,
    };
    enemy.el.className = "enemy";
    enemy.el.style.backgroundImage = `url(${kind.img})`;
    enemy.el.style.top = localY + "px";
    enemy.el.style.left = localX + "px";

    circleRotator.appendChild(enemy.el);
    enemies.push(enemy);
  }

  formPhase = 0;
  startFormationPhase();

  entrySide = (entrySide + 1) % 3;
}

function startFormationPhase() {
  const phase = activePattern[formPhase];
  const totalX = phase.vx * phase.duration;
  const totalY = phase.vy * phase.duration;
  const durationMs = phase.duration * TICK_MS;

  if (formIndex === 3 && circleParent) {
    const fromX = circlePatternX;
    const fromY = circlePatternY;
    const toX = fromX + totalX;
    const toY = fromY + totalY;

    circleParent.animate(
      [
        { left: fromX + "px", top: fromY + "px" },
        { left: toX + "px", top: toY + "px" },
      ],
      { duration: durationMs, easing: "linear", fill: "forwards" },
    );

    circlePatternX = toX;
    circlePatternY = toY;
  } else {
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i];
      if (e.isCircleChild) continue;

      const fromX = e.x;
      const fromY = e.y;
      const toX = fromX + totalX;
      const toY = fromY + totalY;

      e.el.animate(
        [
          { left: fromX + "px", top: fromY + "px" },
          { left: toX + "px", top: toY + "px" },
        ],
        { duration: durationMs, easing: "linear", fill: "forwards" },
      );

      e.x = toX;
      e.y = toY;
    }
  }

  formPhaseTime = phase.duration;
}

function updateEnemies() {
  formPhaseTime--;
  if (formPhaseTime <= 0) {
    formPhase++;
    if (formPhase >= activePattern.length) {
      formPhase = entryPhaseActive ? 1 : 0;
    }
    startFormationPhase();
  }

  for (let i = enemies.length - 1; i >= 0; i--) {
    const e = enemies[i];

    if (e.canShoot) {
      e.shootCooldown--;
      if (e.shootCooldown <= 0) {
        fireEnemyBullet(e);
        e.shootCooldown = Math.floor(Math.random() * 100) + 50;
      }
    }

    const pos = getRelativePosition(e.el);
    if (pos.y > HEIGHT) {
      e.el.remove();
      enemies.splice(i, 1);
      damagePlayer();
    }
  }
}

// BOSS

const bossPattern = [
  { vx: 0, vy: 1, duration: 100 },
  { vx: 3, vy: 0, duration: 150 },
  { vx: -6, vy: 0, duration: 150 },
  { vx: 3, vy: 0, duration: 150 },
  { vx: 0, vy: 1, duration: 150 },
];

function spawnBoss() {
  boss = {
    width: 100,
    height: 100,
    hp: BOSS_MAX_HP,
    canShoot: true,
    shootCooldown: 100,
    x: WIDTH / 2 - 50,
    y: -100,
    el: document.createElement("div"),
  };
  boss.el.className = "boss";
  boss.el.style.top = boss.y + "px";
  boss.el.style.left = boss.x + "px";
  gameArea.appendChild(boss.el);

  bossPhase = 0;
  startBossPhase();
}

function startBossPhase() {
  if (!boss) return;
  const phase = bossPattern[bossPhase];
  const totalX = phase.vx * phase.duration;
  const totalY = phase.vy * phase.duration;
  const durationMs = phase.duration * TICK_MS;

  const fromX = boss.x;
  const fromY = boss.y;
  const toX = fromX + totalX;
  const toY = fromY + totalY;

  boss.el.animate(
    [
      { left: fromX + "px", top: fromY + "px" },
      { left: toX + "px", top: toY + "px" },
    ],
    { duration: durationMs, easing: "linear", fill: "forwards" },
  );

  boss.x = toX;
  boss.y = toY;
  bossPhaseTime = phase.duration;
}

function updateBoss() {
  if (!boss) return;

  bossPhaseTime--;
  if (bossPhaseTime <= 0) {
    bossPhase++;
    if (bossPhase >= bossPattern.length) bossPhase = 1;
    startBossPhase();
  }

  if (boss.canShoot) {
    boss.shootCooldown--;
    if (boss.shootCooldown <= 0) {
      fireBossBullets();
      boss.shootCooldown = 60;
    }
  }

  if (bossTouchCooldown > 0) bossTouchCooldown--;
}

// ENEMY & BOSS BULLETS

function createEnemyBullet(x, y, vx = 0) {
  const eb = {
    x,
    y,
    width: 6,
    height: 16,
    speed: 5,
    vx,
    el: document.createElement("div"),
  };
  eb.el.className = "enemyBullet";
  gameArea.appendChild(eb.el);
  enemyBullets.push(eb);
}

function fireEnemyBullet(enemy) {
  const pos = getRelativePosition(enemy.el);
  createEnemyBullet(pos.x + enemy.width / 2 - 3, pos.y + enemy.height);
}

function fireBossBullets() {
  if (!boss) return;
  const pos = getRelativePosition(boss.el);
  const count = 5;
  const center = (count - 1) / 2;
  const startX = pos.x + boss.width / 2 - (count * 10) / 2;

  for (let i = 0; i < count; i++) {
    const vx = (i - center) * 0.6;
    createEnemyBullet(startX + i * 10, pos.y + boss.height, vx);
  }
  playSound(sounds.shoot2);
}

function updateEnemyBullets() {
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    const b = enemyBullets[i];
    b.y += b.speed;
    if (b.vx !== 0) b.x += b.vx;

    if (b.y > HEIGHT) {
      gameArea.removeChild(b.el);
      enemyBullets.splice(i, 1);
    } else {
      b.el.style.top = b.y + "px";
      b.el.style.left = b.x + "px";
    }
  }
}

// METEORS

const meteorImages = [
  "assets/Files/PNG/Meteors/meteorGrey_big2.png",
  "assets/Files/PNG/Meteors/meteorBrown_big1.png",
  "assets/Files/PNG/Meteors/meteorGrey_small2.png",
  "assets/Files/PNG/Meteors/meteorBrown_med1.png",
];

function spawnMeteor() {
  const side = Math.floor(Math.random() * 4);
  const speed = Math.random() * 2 + 2;
  const meteor = { width: 40, height: 40 };

  if (side === 0) {
    meteor.x = Math.random() * (WIDTH - 40);
    meteor.y = -40;
    meteor.vx = 0;
    meteor.vy = speed;
  } else if (side === 1) {
    meteor.x = Math.random() * (WIDTH - 40);
    meteor.y = HEIGHT;
    meteor.vx = 0;
    meteor.vy = -speed;
  } else if (side === 2) {
    meteor.x = -40;
    meteor.y = Math.random() * (HEIGHT - 40);
    meteor.vx = speed;
    meteor.vy = 0;
  } else {
    meteor.x = WIDTH;
    meteor.y = Math.random() * (HEIGHT - 40);
    meteor.vx = -speed;
    meteor.vy = 0;
  }

  meteor.el = document.createElement("div");
  meteor.el.className = "enemy";
  meteor.el.style.backgroundImage = `url(${meteorImages[Math.floor(Math.random() * meteorImages.length)]})`;
  meteor.el.style.top = meteor.y + "px";
  meteor.el.style.left = meteor.x + "px";

  gameArea.appendChild(meteor.el);
  meteors.push(meteor);
}

function updateMeteors() {
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i];
    m.x += m.vx;
    m.y += m.vy;

    if (m.x < -60 || m.x > WIDTH + 60 || m.y < -60 || m.y > HEIGHT + 60) {
      gameArea.removeChild(m.el);
      meteors.splice(i, 1);
    } else {
      m.el.style.left = m.x + "px";
      m.el.style.top = m.y + "px";
    }
  }
}

// POWER-UPS

const powerUpTypes = ["health", "shield", "bullets", "firerate"];
const powerUpImages = {
  health: "assets/Files/PNG/Power-ups/pill_red.png",
  shield: "assets/Files/PNG/Power-ups/shield_bronze.png",
  firerate: "assets/Files/PNG/Power-ups/bolt_bronze.png",
  bullets: "assets/Files/PNG/Power-ups/things_bronze.png",
};
const DROP_CHANCE = 0.3;

function spawnPowerUp(x, y) {
  const type = powerUpTypes[Math.floor(Math.random() * powerUpTypes.length)];
  const powerUp = {
    type,
    width: 28,
    height: 28,
    x: x !== undefined ? x : Math.random() * (WIDTH - 28),
    y: y !== undefined ? y : Math.random() * (HEIGHT - 28),
    speed: 2,
    el: document.createElement("div"),
  };
  powerUp.el.className = "powerUp";
  powerUp.el.style.backgroundImage = `url(${powerUpImages[type]})`;
  powerUp.el.style.top = powerUp.y + "px";
  powerUp.el.style.left = powerUp.x + "px";

  gameArea.appendChild(powerUp.el);
  powerUps.push(powerUp);
}

function updatePowerUps() {
  for (let i = powerUps.length - 1; i >= 0; i--) {
    const p = powerUps[i];
    p.y += p.speed;

    if (p.y > HEIGHT) {
      gameArea.removeChild(p.el);
      powerUps.splice(i, 1);
    } else {
      p.el.style.top = p.y + "px";
    }
  }
}

function applyPowerUp(type) {
  if (type === "health") {
    if (lives < MAX_LIVES) lives++;
  }
  if (type === "shield") {
    shieldActive = true;
    shieldTimer = 500;
  }
  if (type === "bullets") {
    bulletCount = 5;
    bulletUpgradeTimer = 500;
    specialDamageCount++;
    updateSpecialBulletUI();
  }
  if (type === "firerate") {
    fastFireActive = true;
    fireRateTimer = 500;
  }
  playSound(sounds.pickup);
  updatePlayerShipVisual();
  updateHUD();
}

// UPGRADE BOX

function setupUpgradeBox() {
  for (let i = 0; i < powerUpTypes.length; i++) {
    const type = powerUpTypes[i];
    const option = document.createElement("div");
    option.className = "upgradeOption";
    option.style.backgroundImage = `url(${powerUpImages[type]})`;
    option.addEventListener("click", () => {
      applyPowerUp(type);
      upgradeBox.style.display = "none";
      gameRunning = true;
      spawnWave();
    });
    upgradeBox.appendChild(option);
  }
}

function showUpgradeBox() {
  gameRunning = false;
  upgradeBox.style.display = "flex";
}

// COLLISION & DAMAGE

function getRelativePosition(el) {
  const r = el.getBoundingClientRect();
  const area = gameArea.getBoundingClientRect();
  return { x: r.left - area.left, y: r.top - area.top };
}

function isColliding(a, b) {
  const rectA = a.el.getBoundingClientRect();
  const rectB = b.el.getBoundingClientRect();
  return (
    rectA.left < rectB.right &&
    rectA.right > rectB.left &&
    rectA.top < rectB.bottom &&
    rectA.bottom > rectB.top
  );
}

function damagePlayer() {
  if (!gameRunning) return; // prevent damage after game over
  if (shieldActive) return;
  lives--;
  updatePlayerShipVisual();
  updateHUD();
  if (lives <= 0) endGame("GAMEOVER");
}

function endGame(message = "GAMEOVER") {
  if (!gameRunning) return; // guard against double endGame calls
  gameRunning = false;
  gameOverDisplay.innerHTML = `${message} (${score}xp)`;
  gameOverDisplay.style.display = "block";
  playSound(sounds.lose);
  if (pauseTimeoutId) {
    clearTimeout(pauseTimeoutId);
    pauseTimeoutId = null;
  }
  if (circleParent) {
    circleParent.remove();
    circleParent = null;
    circleRotator = null;
  }
}

function handleCollisions() {
  // Player bullets vs enemies
  for (let i = bullets.length - 1; i >= 0; i--) {
    for (let j = enemies.length - 1; j >= 0; j--) {
      if (isColliding(bullets[i], enemies[j])) {
        gameArea.removeChild(bullets[i].el);
        const dmg = bullets[i].special ? 2 : 1;
        bullets.splice(i, 1);

        enemies[j].hp -= dmg;
        if (enemies[j].hp <= 0) {
          const deathPos = getRelativePosition(enemies[j].el);
          enemies[j].el.remove();
          enemies.splice(j, 1);
          score += 25;
          if (Math.random() < DROP_CHANCE) {
            spawnPowerUp(deathPos.x, deathPos.y);
          }
        }
        break;
      }
    }
  }

  // Player bullets vs meteors
  for (let i = bullets.length - 1; i >= 0; i--) {
    for (let j = meteors.length - 1; j >= 0; j--) {
      if (isColliding(bullets[i], meteors[j])) {
        gameArea.removeChild(bullets[i].el);
        bullets.splice(i, 1);
        gameArea.removeChild(meteors[j].el);
        meteors.splice(j, 1);
        score += 10;
        break;
      }
    }
  }

  // Player vs enemies
  for (let i = enemies.length - 1; i >= 0; i--) {
    if (isColliding(player, enemies[i])) {
      const deathPos = getRelativePosition(enemies[i].el);
      enemies[i].el.remove();
      enemies.splice(i, 1);
      damagePlayer();
      score += 50;
      if (Math.random() < DROP_CHANCE) {
        spawnPowerUp(deathPos.x, deathPos.y);
      }
      if (!gameRunning) return; // stop processing if dead
    }
  }

  // Player vs enemy bullets
  for (let i = enemyBullets.length - 1; i >= 0; i--) {
    if (isColliding(player, enemyBullets[i])) {
      gameArea.removeChild(enemyBullets[i].el);
      enemyBullets.splice(i, 1);
      damagePlayer();
      if (!gameRunning) return;
    }
  }

  // Player vs meteors
  for (let i = meteors.length - 1; i >= 0; i--) {
    if (isColliding(player, meteors[i])) {
      gameArea.removeChild(meteors[i].el);
      meteors.splice(i, 1);
      damagePlayer();
      if (!gameRunning) return;
    }
  }

  // Player vs power-ups
  for (let i = powerUps.length - 1; i >= 0; i--) {
    if (isColliding(player, powerUps[i])) {
      applyPowerUp(powerUps[i].type);
      gameArea.removeChild(powerUps[i].el);
      powerUps.splice(i, 1);
    }
  }

  // Player bullets vs boss
  if (boss) {
    for (let i = bullets.length - 1; i >= 0; i--) {
      if (isColliding(bullets[i], boss)) {
        gameArea.removeChild(bullets[i].el);
        const dmg = bullets[i].special ? 2 : 1;
        bullets.splice(i, 1);

        boss.hp -= dmg;
        if (boss.hp <= 0) {
          boss.el.remove();
          boss = null;
          bossActive = false;
          score += 500;
          endGame("YOU WIN");
          return;
        }
        break;
      }
    }
  }

  // Player vs boss
  if (boss && bossTouchCooldown <= 0 && isColliding(player, boss)) {
    bossTouchCooldown = 60;
    damagePlayer();
    if (!gameRunning) return;
  }

  // Boss reaching bottom
  if (boss) {
    const bossPos = getRelativePosition(boss.el);
    if (bossPos.y >= HEIGHT - 100) {
      boss.el.remove();
      boss = null;
      bossActive = false;
      endGame("GAMEOVER");
    }
  }
}

// TIMERS

function updateTimers() {
  if (shieldTimer > 0) {
    shieldTimer--;
    if (shieldTimer <= 0) shieldActive = false;
  }
  if (bulletUpgradeTimer > 0) {
    bulletUpgradeTimer--;
    if (bulletUpgradeTimer <= 0) bulletCount = 2;
  }
  if (fireRateTimer > 0) {
    fireRateTimer--;
    if (fireRateTimer <= 0) fastFireActive = false;
  }
}

// MAIN GAME LOOP

function update() {
  if (!gameRunning) return;

  updateGamepad();
  mergeInputs();
  movePlayer();
  handleShooting();
  updateBullets();
  updateEnemies();
  updateBoss();
  updateEnemyBullets();
  updateMeteors();
  updatePowerUps();
  updateTimers();
  handleCollisions();

  // Wave progression
  if (!bossActive && enemies.length === 0 && gameRunning) {
    if (circleParent) {
      circleParent.remove();
      circleParent = null;
      circleRotator = null;
    }

    formIndex++;
    if (formIndex >= formSets.length) {
      formIndex = 0;
      waveCycle++;
    }

    if (waveCycle >= 3) {
      bossActive = true;
      spawnBoss();
    } else {
      showUpgradeBox();
    }
  }

  meteorSpawnCounter++;
  if (meteorSpawnCounter > 90) {
    spawnMeteor();
    meteorSpawnCounter = 0;
  }

  recordDisplay.innerHTML = score;
}

// INITIALIZATION

function init() {
  initPlayer();
  setupUpgradeBox();
  updateHUD();
  updatePlayerShipVisual();
  updateSpecialBulletUI();
  spawnWave();
  loopId = setInterval(update, TICK_MS);
}

init();
