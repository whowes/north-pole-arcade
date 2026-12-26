(() => {
  const VIEW_W = 900;
  const VIEW_H = 460;
  const GROUND_Y = 398;
  const GRAVITY = 1380;
  const MOVE_SPEED = 275;
  const JUMP_VEL = -555;

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");

  const livesEl = document.getElementById("lives");
  const levelEl = document.getElementById("level");
  const treatsEl = document.getElementById("treats");
  const scoreEl = document.getElementById("score");
  const songNameEl = document.getElementById("song-name");
  const musicBtn = document.getElementById("music-btn");
  const musicIcon = document.getElementById("music-icon");
  const sfxBtn = document.getElementById("sfx-btn");
  const sfxIcon = document.getElementById("sfx-icon");
  const restartBtn = document.getElementById("restart-btn");
  const autorunBtn = document.getElementById("autorun-btn");
  let autoRun = false;

  const overlay = document.getElementById("overlay");
  const overlayEmoji = document.getElementById("overlay-emoji");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayText = document.getElementById("overlay-text");
  const overlayStats = document.getElementById("overlay-stats");
  const startBtn = document.getElementById("start-btn");

  const audio = new AdventureAudio();

  // Handcrafted 3-level campaign
  function buildLevels() {
    return [
      {
        name: "Candy Cane Meadow",
        width: 2550,
        platforms: [
          { x: 320, y: 318, w: 150, h: 20 },
          { x: 560, y: 268, w: 140, h: 20 },
          { x: 890, y: 315, w: 165, h: 20 },
          { x: 1180, y: 270, w: 145, h: 20 },
          { x: 1490, y: 312, w: 160, h: 20 },
          { x: 1790, y: 262, w: 155, h: 20 },
          { x: 2060, y: 325, w: 120, h: 20 }
        ],
        yetis: [
          { x: 640, minX: 520, maxX: 830 },
          { x: 1560, minX: 1380, maxX: 1740 }
        ],
        robots: [
          { x: 1090, y: GROUND_Y - 56, dir: -1, cooldown: 2.0 },
          { x: 1960, y: GROUND_Y - 56, dir: -1, cooldown: 1.7 }
        ],
        items: [
          { x: 240, y: 358, kind: "candy" },
          { x: 375, y: 280, kind: "present" },
          { x: 430, y: 280, kind: "cookie" },
          { x: 615, y: 230, kind: "present" },
          { x: 760, y: 358, kind: "candy" },
          { x: 960, y: 278, kind: "present" },
          { x: 1230, y: 232, kind: "cookie" },
          { x: 1275, y: 232, kind: "present" },
          { x: 1420, y: 358, kind: "candy" },
          { x: 1560, y: 274, kind: "present" },
          { x: 1855, y: 224, kind: "present" },
          { x: 2110, y: 288, kind: "cookie" }
        ],
        houseX: 2300
      },
      {
        name: "Frosted Pine Ridge",
        width: 2850,
        platforms: [
          { x: 290, y: 312, w: 135, h: 20 },
          { x: 520, y: 252, w: 145, h: 20 },
          { x: 760, y: 316, w: 140, h: 20 },
          { x: 1060, y: 266, w: 165, h: 20 },
          { x: 1320, y: 216, w: 145, h: 20 },
          { x: 1580, y: 295, w: 150, h: 20 },
          { x: 1870, y: 248, w: 165, h: 20 },
          { x: 2140, y: 308, w: 150, h: 20 },
          { x: 2370, y: 264, w: 120, h: 20 }
        ],
        yetis: [
          { x: 560, minX: 430, maxX: 740 },
          { x: 1260, minX: 1120, maxX: 1480 },
          { x: 2020, minX: 1860, maxX: 2240 }
        ],
        robots: [
          { x: 960, y: GROUND_Y - 56, dir: -1, cooldown: 1.8 },
          { x: 1640, y: 295 - 56, dir: -1, cooldown: 1.6 },
          { x: 2310, y: GROUND_Y - 56, dir: -1, cooldown: 1.5 }
        ],
        items: [
          { x: 340, y: 274, kind: "present" },
          { x: 585, y: 214, kind: "cookie" },
          { x: 635, y: 214, kind: "present" },
          { x: 825, y: 278, kind: "candy" },
          { x: 1135, y: 228, kind: "present" },
          { x: 1385, y: 178, kind: "present" },
          { x: 1435, y: 178, kind: "cookie" },
          { x: 1655, y: 256, kind: "candy" },
          { x: 1945, y: 210, kind: "present" },
          { x: 2205, y: 270, kind: "cookie" },
          { x: 2425, y: 226, kind: "present" },
          { x: 2495, y: 358, kind: "candy" }
        ],
        houseX: 2600
      },
      {
        name: "North Pole Factory Run",
        width: 3120,
        platforms: [
          { x: 270, y: 308, w: 140, h: 20 },
          { x: 500, y: 246, w: 135, h: 20 },
          { x: 740, y: 304, w: 150, h: 20 },
          { x: 1020, y: 244, w: 145, h: 20 },
          { x: 1290, y: 298, w: 160, h: 20 },
          { x: 1560, y: 234, w: 145, h: 20 },
          { x: 1840, y: 296, w: 165, h: 20 },
          { x: 2130, y: 236, w: 150, h: 20 },
          { x: 2410, y: 294, w: 160, h: 20 },
          { x: 2660, y: 248, w: 120, h: 20 }
        ],
        yetis: [
          { x: 580, minX: 420, maxX: 760 },
          { x: 1180, minX: 1010, maxX: 1380 },
          { x: 1790, minX: 1640, maxX: 2010 },
          { x: 2450, minX: 2280, maxX: 2620 }
        ],
        robots: [
          { x: 890, y: GROUND_Y - 56, dir: -1, cooldown: 1.5 },
          { x: 1595, y: 234 - 56, dir: -1, cooldown: 1.6 },
          { x: 2180, y: 236 - 56, dir: -1, cooldown: 1.5 },
          { x: 2610, y: GROUND_Y - 56, dir: -1, cooldown: 1.4 }
        ],
        items: [
          { x: 330, y: 270, kind: "candy" },
          { x: 555, y: 208, kind: "present" },
          { x: 810, y: 266, kind: "cookie" },
          { x: 1085, y: 206, kind: "present" },
          { x: 1360, y: 260, kind: "present" },
          { x: 1625, y: 196, kind: "cookie" },
          { x: 1910, y: 258, kind: "present" },
          { x: 1965, y: 258, kind: "candy" },
          { x: 2195, y: 198, kind: "present" },
          { x: 2485, y: 256, kind: "present" },
          { x: 2715, y: 210, kind: "cookie" },
          { x: 2765, y: 358, kind: "candy" }
        ],
        houseX: 2860
      }
    ];
  }

  // State
  let levels = buildLevels();
  let levelIndex = 0;
  let currentLevel = levels[0];
  let status = "idle"; // 'idle' | 'playing' | 'levelclear' | 'victory' | 'gameover'
  let score = 0;
  let lives = 3;
  let collected = 0;
  let totalItems = 0;

  let player = null;
  let yetis = [];
  let robots = [];
  let items = [];
  let bolts = [];
  let particles = [];
  let popups = [];
  let snowflakes = [];
  let stars = [];
  let cameraX = 0;
  let visualTime = 0;
  let lastTime = 0;
  let shakeTime = 0;

  const keys = { left: false, right: false, jump: false };

  function initAmbient() {
    snowflakes = Array.from({ length: 68 }, () => ({
      x: Math.random() * VIEW_W,
      y: Math.random() * VIEW_H,
      r: 1.2 + Math.random() * 2.4,
      vy: 22 + Math.random() * 38,
      vx: -10 + Math.random() * 20,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.5
    }));
    stars = Array.from({ length: 42 }, () => ({
      x: Math.random() * VIEW_W,
      y: 16 + Math.random() * 190,
      r: 0.9 + Math.random() * 1.8,
      twinkle: Math.random() * Math.PI * 2
    }));
  }

  function setupDpi() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = VIEW_W * dpr;
    canvas.height = VIEW_H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function loadLevel(idx) {
    levels = buildLevels();
    levelIndex = idx;
    currentLevel = levels[levelIndex];
    cameraX = 0;
    collected = 0;
    bolts = [];
    particles = [];
    popups = [];

    player = {
      x: 84,
      y: GROUND_Y - 46,
      w: 28,
      h: 46,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      coyote: 0,
      jumpBuffer: 0,
      invuln: 0,
      walkCycle: 0
    };

    yetis = currentLevel.yetis.map((y) => ({
      x: y.x,
      y: GROUND_Y - 64,
      w: 50,
      h: 64,
      minX: y.minX,
      maxX: y.maxX,
      dir: Math.random() < 0.5 ? -1 : 1,
      baseSpeed: 64 + levelIndex * 10,
      roarCooldown: 0,
      roarAnim: 0
    }));

    robots = currentLevel.robots.map((r) => ({
      x: r.x,
      y: r.y,
      w: 38,
      h: 56,
      dir: r.dir,
      timer: r.cooldown * 0.65,
      interval: r.cooldown,
      chargeAnim: 0
    }));

    items = currentLevel.items.map((it) => ({
      x: it.x,
      y: it.y,
      kind: it.kind,
      taken: false,
      phase: Math.random() * Math.PI * 2
    }));
    totalItems = items.length;

    const songTitle = audio.setSong(levelIndex);
    songNameEl.textContent = `♪ ${songTitle}`;
    updateHud();
  }

  function updateHud() {
    livesEl.textContent = lives > 0 ? "❤️".repeat(lives) : "💔";
    levelEl.textContent = `${levelIndex + 1}/${levels.length}`;
    treatsEl.textContent = `${collected}/${totalItems}`;
    scoreEl.textContent = String(score);
  }

  function spawnParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 140;
      particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: 2.2 + Math.random() * 3,
        color: i % 3 === 0 ? "#ffffff" : color,
        life: 0.4 + Math.random() * 0.35,
        maxLife: 0.75
      });
    }
  }

  function addPopup(x, y, text, color = "#ffe9aa") {
    popups.push({ x, y, text, color, life: 0.85, maxLife: 0.85 });
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function hurtPlayer(knockDir = -1) {
    if (player.invuln > 0 || status !== "playing") return;
    lives -= 1;
    player.invuln = 1.45;
    player.vy = -310;
    player.vx = knockDir * 180;
    shakeTime = 0.24;
    spawnParticles(player.x + player.w / 2, player.y + player.h / 2, "#ff595e", 16);
    audio.playHurt();
    updateHud();

    if (lives <= 0) {
      status = "gameover";
      overlayEmoji.textContent = "☃️";
      overlayTitle.textContent = "Brrr! Frozen Out!";
      overlayText.innerHTML = "The yetis and lightning robots got the best of you. Give it another merry try!";
      overlayStats.textContent = `Score: ${score} · Level ${levelIndex + 1}`;
      overlayStats.classList.remove("hidden");
      startBtn.textContent = "Try Again";
      overlay.classList.remove("hidden");
    }
  }

  function startNewGame() {
    audio.ensureContext();
    score = 0;
    lives = 3;
    loadLevel(0);
    status = "playing";
    overlay.classList.add("hidden");
    audio.startMusic();
  }

  function restartCurrentLevel() {
    audio.ensureContext();
    lives = 3;
    loadLevel(levelIndex);
    status = "playing";
    overlay.classList.add("hidden");
    audio.startMusic();
  }

  function completeLevel() {
    audio.playLevelComplete();
    score += 300;
    spawnParticles(currentLevel.houseX + 86, GROUND_Y - 56, "#ffd166", 28);
    spawnParticles(currentLevel.houseX + 86, GROUND_Y - 56, "#52e58e", 18);
    updateHud();

    if (levelIndex + 1 < levels.length) {
      status = "levelclear";
      overlayEmoji.textContent = "🏠";
      overlayTitle.textContent = `Level ${levelIndex + 1} Complete!`;
      overlayText.innerHTML = `Cozy inside the gingerbread house! You collected <strong>${collected}/${totalItems}</strong> treats.`;
      overlayStats.textContent = `Score: ${score}  ·  Next: ${levels[levelIndex + 1].name}`;
      overlayStats.classList.remove("hidden");
      startBtn.textContent = "Next Level";
      overlay.classList.remove("hidden");
    } else {
      status = "victory";
      overlayEmoji.textContent = "🎅";
      overlayTitle.textContent = "Merry Victory!";
      overlayText.innerHTML = "You delivered every holiday treat safely through all 3 snowy levels to the grand gingerbread house!";
      overlayStats.textContent = `Final Score: ${score}`;
      overlayStats.classList.remove("hidden");
      startBtn.textContent = "Play Again";
      overlay.classList.remove("hidden");
    }
  }

  function update(dt) {
    // Snowflakes always drift
    for (const s of snowflakes) {
      s.y += s.vy * dt;
      s.phase += dt * 1.4;
      s.x += (s.vx + Math.sin(s.phase) * 14) * dt;
      if (s.y > VIEW_H + 6) {
        s.y = -6;
        s.x = Math.random() * VIEW_W;
      }
      if (s.x < -10) s.x = VIEW_W + 10;
      if (s.x > VIEW_W + 10) s.x = -10;
    }

    if (shakeTime > 0) shakeTime = Math.max(0, shakeTime - dt);
    if (status !== "playing") return;

    // Player horizontal movement (supports optional Auto-Run for kids/mobile!)
    let moveDir = 0;
    if (keys.left) moveDir -= 1;
    if (keys.right || (autoRun && !keys.left)) moveDir += 1;

    if (moveDir !== 0) {
      player.vx = moveDir * MOVE_SPEED;
      player.facing = moveDir;
      player.walkCycle += dt * 11;
    } else {
      player.vx *= 0.78;
      if (Math.abs(player.vx) < 4) player.vx = 0;
    }

    if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
    if (player.grounded) player.coyote = 0.1;
    else player.coyote = Math.max(0, player.coyote - dt);
    if (player.jumpBuffer > 0) player.jumpBuffer = Math.max(0, player.jumpBuffer - dt);

    if (player.jumpBuffer > 0 && player.coyote > 0) {
      player.vy = JUMP_VEL;
      player.grounded = false;
      player.coyote = 0;
      player.jumpBuffer = 0;
      audio.playJump();
      spawnParticles(player.x + player.w / 2, player.y + player.h, "#f5fbf9", 6);
    }

    // Move X
    player.x += player.vx * dt;
    player.x = Math.max(12, Math.min(currentLevel.width - player.w - 12, player.x));

    // Move Y + platform landings
    const prevBottom = player.y + player.h;
    player.vy += GRAVITY * dt;
    // Variable jump height (short hop if key released early)
    if (!keys.jump && player.vy < -220) {
      player.vy += GRAVITY * 0.65 * dt;
    }
    player.y += player.vy * dt;
    player.grounded = false;

    if (player.y + player.h >= GROUND_Y) {
      player.y = GROUND_Y - player.h;
      player.vy = 0;
      player.grounded = true;
    }

    for (const p of currentLevel.platforms) {
      if (
        player.vy >= 0 &&
        prevBottom <= p.y + 8 &&
        player.y + player.h >= p.y &&
        player.x + player.w > p.x + 4 &&
        player.x < p.x + p.w - 4
      ) {
        player.y = p.y - player.h;
        player.vy = 0;
        player.grounded = true;
      }
    }

    // Camera tracking
    const targetCam = player.x - VIEW_W * 0.34;
    const maxCam = Math.max(0, currentLevel.width - VIEW_W);
    cameraX += (Math.max(0, Math.min(maxCam, targetCam)) - cameraX) * Math.min(1, dt * 8);

    // Collect presents and Christmas sweets
    for (const it of items) {
      if (it.taken) continue;
      it.phase += dt * 4;
      const box = { x: it.x - 16, y: it.y - 16, w: 32, h: 32 };
      if (rectsOverlap(player, box)) {
        it.taken = true;
        collected += 1;
        const isPresent = it.kind === "present";
        const pts = isPresent ? 100 : 50;
        score += pts;
        audio.playPickup(isPresent);
        spawnParticles(it.x, it.y, isPresent ? "#ffd166" : "#ff595e", 12);
        addPopup(it.x, it.y - 12, `+${pts}`, isPresent ? "#ffe9aa" : "#ffb3c1");
        updateHud();
      }
    }

    // Yetis patrol + roar when spotting player
    for (const y of yetis) {
      if (y.roarCooldown > 0) y.roarCooldown = Math.max(0, y.roarCooldown - dt);
      if (y.roarAnim > 0) y.roarAnim = Math.max(0, y.roarAnim - dt);

      const dx = player.x - y.x;
      const dy = Math.abs(player.y - y.y);
      const dist = Math.abs(dx);

      if (dist < 260 && dy < 120 && y.roarCooldown <= 0) {
        y.roarCooldown = 3.2;
        y.roarAnim = 0.85;
        y.dir = dx >= 0 ? 1 : -1;
        audio.playYetiRoar();
        addPopup(y.x + y.w / 2, y.y - 14, "ROAR!", "#c8f2ff");
      }

      const speed = y.roarAnim > 0 ? y.baseSpeed * 1.48 : y.baseSpeed;
      y.x += y.dir * speed * dt;
      if (y.x <= y.minX) {
        y.x = y.minX;
        y.dir = 1;
      } else if (y.x >= y.maxX) {
        y.x = y.maxX;
        y.dir = -1;
      }

      const yetiHit = { x: y.x + 8, y: y.y + 8, w: y.w - 16, h: y.h - 10 };
      if (rectsOverlap(player, yetiHit)) {
        hurtPlayer(player.x < y.x ? -1 : 1);
      }
    }

    // Robots shoot crackling lightning bolts with Star Wars blaster sound!
    for (const r of robots) {
      if (r.chargeAnim > 0) r.chargeAnim = Math.max(0, r.chargeAnim - dt);

      const onScreen = r.x + r.w > cameraX - 60 && r.x < cameraX + VIEW_W + 60;
      if (onScreen) {
        r.dir = player.x < r.x ? -1 : 1;
        r.timer -= dt;
        if (r.timer <= 0.38 && r.chargeAnim <= 0) {
          r.chargeAnim = 0.38;
        }
        if (r.timer <= 0) {
          r.timer = r.interval;
          bolts.push({
            x: r.dir > 0 ? r.x + r.w : r.x - 18,
            y: r.y + 24,
            w: 28,
            h: 8,
            vx: r.dir * 380,
            life: 2.8
          });
          audio.playBlaster();
          spawnParticles(r.dir > 0 ? r.x + r.w : r.x, r.y + 26, "#68e8ff", 7);
        }
      }

      const rHit = { x: r.x + 4, y: r.y + 6, w: r.w - 8, h: r.h - 6 };
      if (rectsOverlap(player, rHit)) {
        hurtPlayer(player.x < r.x ? -1 : 1);
      }
    }

    // Lightning bolts
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.x += b.vx * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < 0 || b.x > currentLevel.width) {
        bolts.splice(i, 1);
        continue;
      }
      if (rectsOverlap(player, b)) {
        spawnParticles(b.x + b.w / 2, b.y + 4, "#7df9ff", 14);
        bolts.splice(i, 1);
        hurtPlayer(b.vx >= 0 ? 1 : -1);
      }
    }

    // Gingerbread house door check (goal!)
    const doorBox = {
      x: currentLevel.houseX + 58,
      y: GROUND_Y - 76,
      w: 54,
      h: 76
    };
    if (rectsOverlap(player, doorBox)) {
      completeLevel();
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 320 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Popups
    for (let i = popups.length - 1; i >= 0; i--) {
      const pp = popups[i];
      pp.life -= dt;
      if (pp.life <= 0) {
        popups.splice(i, 1);
        continue;
      }
      pp.y -= 38 * dt;
    }
  }

  // Drawing helpers
  function drawSkyAndParallax() {
    const sky = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    sky.addColorStop(0, "#091833");
    sky.addColorStop(0.58, "#143554");
    sky.addColorStop(1, "#1e4d5e");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    // Twinkling stars
    for (const st of stars) {
      const a = 0.4 + Math.sin(visualTime * 2.5 + st.twinkle) * 0.35;
      ctx.fillStyle = `rgba(255, 250, 224, ${a})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing moon
    ctx.save();
    ctx.shadowColor = "rgba(255, 244, 196, 0.55)";
    ctx.shadowBlur = 24;
    ctx.fillStyle = "#fff5cc";
    ctx.beginPath();
    ctx.arc(760, 74, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle aurora ribbon
    ctx.save();
    ctx.strokeStyle = "rgba(82, 229, 165, 0.14)";
    ctx.lineWidth = 26;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(-40, 120);
    ctx.bezierCurveTo(220, 60 + Math.sin(visualTime * 0.7) * 18, 560, 175, 960, 95);
    ctx.stroke();
    ctx.restore();

    // Far snowy mountains (parallax 0.2)
    ctx.fillStyle = "#193c58";
    const mOff = -(cameraX * 0.2) % 300;
    for (let x = mOff - 300; x < VIEW_W + 300; x += 300) {
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y);
      ctx.lineTo(x + 150, 195);
      ctx.lineTo(x + 300, GROUND_Y);
      ctx.closePath();
      ctx.fill();

      // Snow cap
      ctx.fillStyle = "rgba(220, 240, 252, 0.24)";
      ctx.beginPath();
      ctx.moveTo(x + 150, 195);
      ctx.lineTo(x + 106, 255);
      ctx.lineTo(x + 150, 244);
      ctx.lineTo(x + 194, 255);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#193c58";
    }

    // Distant pine trees (parallax 0.45)
    const tOff = -(cameraX * 0.45) % 140;
    for (let x = tOff - 140; x < VIEW_W + 140; x += 140) {
      ctx.fillStyle = "#143831";
      ctx.beginPath();
      ctx.moveTo(x + 40, 275);
      ctx.lineTo(x + 8, 398);
      ctx.lineTo(x + 72, 398);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#1c4a3e";
      ctx.beginPath();
      ctx.moveTo(x + 98, 302);
      ctx.lineTo(x + 72, 398);
      ctx.lineTo(x + 124, 398);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawGroundAndPlatforms() {
    // Ground snow bank
    ctx.fillStyle = "#d9edf7";
    ctx.fillRect(0, GROUND_Y, VIEW_W, VIEW_H - GROUND_Y);
    ctx.fillStyle = "#f4fbff";
    ctx.fillRect(0, GROUND_Y, VIEW_W, 12);

    // Platforms (candy-trimmed snowy ledges)
    for (const p of currentLevel.platforms) {
      const x = p.x - cameraX;
      if (x + p.w < -20 || x > VIEW_W + 20) continue;

      ctx.fillStyle = "#5c331f";
      ctx.beginPath();
      ctx.roundRect(x, p.y, p.w, p.h, 7);
      ctx.fill();

      ctx.fillStyle = "#f4fbff";
      ctx.beginPath();
      ctx.roundRect(x - 2, p.y - 3, p.w + 4, 10, 6);
      ctx.fill();
    }
  }

  function drawGingerbreadHouse() {
    const hx = currentLevel.houseX - cameraX;
    if (hx > VIEW_W + 120 || hx + 200 < -80) return;

    const hy = GROUND_Y;

    // Warm chimney smoke
    for (let i = 0; i < 3; i++) {
      const p = (visualTime * 0.7 + i * 0.33) % 1;
      ctx.fillStyle = `rgba(245, 250, 255, ${(1 - p) * 0.45})`;
      ctx.beginPath();
      ctx.arc(hx + 132 + Math.sin(visualTime * 2 + i) * 6, hy - 168 - p * 46, 8 + p * 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // Chimney
    ctx.fillStyle = "#b5483a";
    ctx.fillRect(hx + 120, hy - 165, 24, 48);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(hx + 117, hy - 169, 30, 8);

    // Main cookie walls
    ctx.fillStyle = "#b5692c";
    ctx.strokeStyle = "#7a3f15";
    ctx.lineWidth = 3;
    ctx.fillRect(hx + 14, hy - 108, 142, 108);
    ctx.strokeRect(hx + 14, hy - 108, 142, 108);

    // Peppermint side pillars
    for (const px of [hx + 14, hx + 146]) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(px, hy - 108, 10, 108);
      ctx.fillStyle = "#e03131";
      for (let sy = 8; sy < 104; sy += 20) {
        ctx.fillRect(px, hy - sy, 10, 8);
      }
    }

    // Roof
    ctx.fillStyle = "#914d1d";
    ctx.beginPath();
    ctx.moveTo(hx - 2, hy - 104);
    ctx.lineTo(hx + 85, hy - 178);
    ctx.lineTo(hx + 172, hy - 104);
    ctx.closePath();
    ctx.fill();

    // Thick white icing roof trim
    ctx.strokeStyle = "#fffaf4";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(hx + 2, hy - 104);
    ctx.lineTo(hx + 85, hy - 174);
    ctx.lineTo(hx + 168, hy - 104);
    ctx.stroke();

    // Gumdrop roof lights
    const gumColors = ["#ff595e", "#ffd166", "#52e58e", "#5bc0ff"];
    for (let i = 0; i < 7; i++) {
      const gx = hx + 20 + i * 22;
      const gy = hy - 104;
      ctx.fillStyle = gumColors[i % gumColors.length];
      ctx.beginPath();
      ctx.arc(gx, gy, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing windows
    ctx.save();
    ctx.shadowColor = "#ffd166";
    ctx.shadowBlur = 14;
    ctx.fillStyle = "#ffe58f";
    ctx.beginPath();
    ctx.roundRect(hx + 28, hy - 74, 24, 24, 4);
    ctx.roundRect(hx + 118, hy - 74, 24, 24, 4);
    ctx.fill();
    ctx.restore();

    // Cozy open arched door (the level goal!)
    ctx.save();
    ctx.fillStyle = "#3a1b0a";
    ctx.strokeStyle = "#fffaf4";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(hx + 58, hy - 76, 54, 76, [26, 26, 0, 0]);
    ctx.fill();
    ctx.stroke();

    // Warm inner glow beckoning player into the door
    const glow = ctx.createRadialGradient(hx + 85, hy - 34, 4, hx + 85, hy - 34, 34);
    glow.addColorStop(0, "rgba(255, 224, 130, 0.8)");
    glow.addColorStop(1, "rgba(255, 160, 40, 0.0)");
    ctx.fillStyle = glow;
    ctx.fillRect(hx + 58, hy - 76, 54, 76);

    // Floating arrow prompt above door
    const bob = Math.sin(visualTime * 5) * 5;
    ctx.fillStyle = "#ffe9aa";
    ctx.font = "bold 13px Georgia, serif";
    ctx.textAlign = "center";
    ctx.fillText("GOAL ↓", hx + 85, hy - 188 + bob);
    ctx.restore();
  }

  function drawItem(it) {
    if (it.taken) return;
    const x = it.x - cameraX;
    if (x < -40 || x > VIEW_W + 40) return;
    const y = it.y + Math.sin(it.phase) * 4;

    ctx.save();
    if (it.kind === "present") {
      ctx.shadowColor = "rgba(255, 209, 102, 0.55)";
      ctx.shadowBlur = 10;
      ctx.fillStyle = "#e03131";
      ctx.beginPath();
      ctx.roundRect(x - 11, y - 10, 22, 20, 4);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffd166";
      ctx.fillRect(x - 2.5, y - 10, 5, 20);
      ctx.fillRect(x - 11, y - 2, 22, 4.5);
    } else if (it.kind === "candy") {
      ctx.translate(x, y);
      ctx.rotate(0.25);
      ctx.lineCap = "round";
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(2, 10);
      ctx.lineTo(2, -4);
      ctx.arc(-2.5, -4, 4.5, 0, Math.PI, true);
      ctx.stroke();
      ctx.strokeStyle = "#e03131";
      ctx.setLineDash([4, 4]);
      ctx.stroke();
    } else {
      // Gingerbread cookie sweet
      ctx.fillStyle = "#c07332";
      ctx.beginPath();
      ctx.arc(x, y, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#fff8ef";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = "#ff595e";
      ctx.beginPath();
      ctx.arc(x, y, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawYeti(y) {
    const x = y.x - cameraX;
    if (x + y.w < -40 || x > VIEW_W + 40) return;

    const stomp = Math.abs(Math.sin(visualTime * (y.roarAnim > 0 ? 12 : 6))) * 4;
    const roaring = y.roarAnim > 0;

    ctx.save();
    // Shaggy white/ice-blue body
    ctx.fillStyle = "#e4f4fb";
    ctx.strokeStyle = "#8ab4c9";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, y.y + 10 - stomp, y.w, y.h - 16, 18);
    ctx.fill();
    ctx.stroke();

    // Arms (raised when roaring!)
    ctx.strokeStyle = "#d1ebf7";
    ctx.lineWidth = 10;
    ctx.lineCap = "round";
    if (roaring) {
      ctx.beginPath();
      ctx.moveTo(x + 6, y.y + 24);
      ctx.lineTo(x - 10, y.y + 2);
      ctx.moveTo(x + y.w - 6, y.y + 24);
      ctx.lineTo(x + y.w + 10, y.y + 2);
      ctx.stroke();
    }

    // Feet
    ctx.fillStyle = "#b7d9e8";
    ctx.fillRect(x + 6, y.y + y.h - 10, 14, 10);
    ctx.fillRect(x + y.w - 20, y.y + y.h - 10, 14, 10);

    // Blue face patch
    const fx = x + y.w / 2 + y.dir * 5;
    ctx.fillStyle = "#8ecae6";
    ctx.beginPath();
    ctx.roundRect(fx - 15, y.y + 16 - stomp, 30, 22, 8);
    ctx.fill();

    // Glowing eyes
    ctx.fillStyle = roaring ? "#ff4d4d" : "#12263a";
    ctx.beginPath();
    ctx.arc(fx - 6, y.y + 23 - stomp, 3, 0, Math.PI * 2);
    ctx.arc(fx + 6, y.y + 23 - stomp, 3, 0, Math.PI * 2);
    ctx.fill();

    // Mouth (wide open when roaring)
    ctx.fillStyle = "#2b1620";
    if (roaring) {
      ctx.beginPath();
      ctx.ellipse(fx, y.y + 32 - stomp, 9, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(fx - 5, y.y + 27 - stomp, 3, 4);
      ctx.fillRect(fx + 2, y.y + 27 - stomp, 3, 4);
    } else {
      ctx.fillRect(fx - 6, y.y + 31 - stomp, 12, 3);
    }

    // Little horns
    ctx.fillStyle = "#f2f8fc";
    ctx.beginPath();
    ctx.moveTo(x + 10, y.y + 12 - stomp);
    ctx.lineTo(x + 4, y.y - 2 - stomp);
    ctx.lineTo(x + 18, y.y + 10 - stomp);
    ctx.moveTo(x + y.w - 10, y.y + 12 - stomp);
    ctx.lineTo(x + y.w - 4, y.y - 2 - stomp);
    ctx.lineTo(x + y.w - 18, y.y + 10 - stomp);
    ctx.fill();

    ctx.restore();
  }

  function drawRobot(r) {
    const x = r.x - cameraX;
    if (x + r.w < -40 || x > VIEW_W + 40) return;

    ctx.save();
    // Antenna
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + r.w / 2, r.y);
    ctx.lineTo(x + r.w / 2, r.y - 12);
    ctx.stroke();

    // Glowing antenna bulb (turns bright cyan right before blaster shot!)
    const charging = r.chargeAnim > 0;
    ctx.fillStyle = charging ? "#7df9ff" : "#ff595e";
    if (charging) {
      ctx.shadowColor = "#7df9ff";
      ctx.shadowBlur = 14;
    }
    ctx.beginPath();
    ctx.arc(x + r.w / 2, r.y - 14, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;

    // Head
    ctx.fillStyle = "#94a3b8";
    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x + 5, r.y, r.w - 10, 20, 5);
    ctx.fill();
    ctx.stroke();

    // Visor
    ctx.fillStyle = charging ? "#7df9ff" : "#38bdf8";
    ctx.fillRect(x + 10, r.y + 7, r.w - 20, 6);

    // Body (festive red/metal torso)
    ctx.fillStyle = "#64748b";
    ctx.beginPath();
    ctx.roundRect(x + 3, r.y + 21, r.w - 6, 26, 6);
    ctx.fill();
    ctx.stroke();

    // Chest lightning icon
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(x + 15, r.y + 28, 8, 10);

    // Blaster arm
    const armX = r.dir > 0 ? x + r.w - 2 : x - 12;
    ctx.fillStyle = "#334155";
    ctx.fillRect(armX, r.y + 25, 14, 7);

    // Legs
    ctx.fillStyle = "#475569";
    ctx.fillRect(x + 8, r.y + 47, 8, 9);
    ctx.fillRect(x + r.w - 16, r.y + 47, 8, 9);
    ctx.restore();
  }

  function drawBolts() {
    for (const b of bolts) {
      const x = b.x - cameraX;
      ctx.save();
      ctx.shadowColor = "#7df9ff";
      ctx.shadowBlur = 14;
      ctx.strokeStyle = "#e0ffff";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, b.y + 4);
      ctx.lineTo(x + b.w * 0.35, b.y - 2);
      ctx.lineTo(x + b.w * 0.65, b.y + 8);
      ctx.lineTo(x + b.w, b.y + 4);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawPlayer() {
    if (player.invuln > 0 && Math.floor(player.invuln * 14) % 2 === 0) return;

    const x = player.x - cameraX;
    const y = player.y;
    const cx = x + player.w / 2;
    const stride = player.grounded && Math.abs(player.vx) > 20 ? Math.sin(player.walkCycle) * 6 : 0;

    ctx.save();
    // Fluttering scarf behind player
    const scarfDir = -player.facing;
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(cx, y + 18);
    ctx.quadraticCurveTo(
      cx + scarfDir * 12,
      y + 18 + Math.sin(visualTime * 10) * 4,
      cx + scarfDir * 22,
      y + 24
    );
    ctx.stroke();

    // Boots / legs
    ctx.fillStyle = "#2b1d14";
    ctx.fillRect(cx - 8 + stride * 0.5, y + 34, 7, 12);
    ctx.fillRect(cx + 1 - stride * 0.5, y + 34, 7, 12);

    // Winter red coat
    ctx.fillStyle = "#d63838";
    ctx.beginPath();
    ctx.roundRect(cx - 11, y + 16, 22, 20, 6);
    ctx.fill();

    // White fur trim
    ctx.fillStyle = "#fffaf4";
    ctx.fillRect(cx - 11, y + 32, 22, 4);

    // Head
    ctx.fillStyle = "#f9d6b8";
    ctx.beginPath();
    ctx.arc(cx, y + 10, 9.5, 0, Math.PI * 2);
    ctx.fill();

    // Eye
    ctx.fillStyle = "#1b1b1b";
    ctx.beginPath();
    ctx.arc(cx + player.facing * 4, y + 9, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Cozy Santa hat
    ctx.fillStyle = "#e03131";
    ctx.beginPath();
    ctx.moveTo(cx - 10, y + 4);
    ctx.lineTo(cx + 10, y + 4);
    ctx.lineTo(cx - player.facing * 5, y - 9);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#fffaf4";
    ctx.fillRect(cx - 10.5, y + 2, 21, 4);
    ctx.beginPath();
    ctx.arc(cx - player.facing * 5, y - 9, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function render() {
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);

    ctx.save();
    if (shakeTime > 0) {
      ctx.translate((Math.random() - 0.5) * 10, (Math.random() - 0.5) * 8);
    }

    drawSkyAndParallax();
    drawGroundAndPlatforms();
    drawGingerbreadHouse();
    for (const it of items) drawItem(it);
    for (const y of yetis) drawYeti(y);
    for (const r of robots) drawRobot(r);
    drawBolts();
    drawPlayer();

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cameraX, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Popups
    for (const pp of popups) {
      ctx.globalAlpha = Math.max(0, pp.life / pp.maxLife);
      ctx.font = "bold 16px Georgia, serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.lineWidth = 3;
      ctx.strokeText(pp.text, pp.x - cameraX, pp.y);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x - cameraX, pp.y);
    }
    ctx.globalAlpha = 1;

    // Falling snow foreground
    for (const s of snowflakes) {
      ctx.fillStyle = `rgba(245, 251, 255, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    visualTime += dt;

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Events
  startBtn.addEventListener("click", () => {
    audio.ensureContext();
    if (status === "levelclear") {
      loadLevel(levelIndex + 1);
      status = "playing";
      overlay.classList.add("hidden");
      audio.startMusic();
    } else {
      startNewGame();
    }
  });

  restartBtn.addEventListener("click", restartCurrentLevel);

  musicBtn.addEventListener("click", () => {
    const on = audio.toggleMusic();
    musicBtn.setAttribute("aria-pressed", String(on));
    musicIcon.textContent = on ? "🎵" : "🔇";
  });

  sfxBtn.addEventListener("click", () => {
    const on = audio.toggleSfx();
    sfxBtn.setAttribute("aria-pressed", String(on));
    sfxIcon.textContent = on ? "🔊" : "🔕";
  });

  if (autorunBtn) {
    autorunBtn.addEventListener("click", () => {
      autoRun = !autoRun;
      autorunBtn.setAttribute("aria-pressed", String(autoRun));
    });
  }

  // Tap canvas to jump when Auto-Run is active (great one-thumb mobile play!)
  canvas.addEventListener("pointerdown", (e) => {
    if (!autoRun || status !== "playing") return;
    e.preventDefault();
    if (!keys.jump) player.jumpBuffer = 0.11;
    keys.jump = true;
  });
  canvas.addEventListener("pointerup", () => { if (autoRun) keys.jump = false; });
  canvas.addEventListener("pointercancel", () => { if (autoRun) keys.jump = false; });

  document.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowleft", "arrowright", "arrowup", " ", "w", "a", "d"].includes(k)) {
      e.preventDefault();
    }
    if (k === "arrowleft" || k === "a") keys.left = true;
    if (k === "arrowright" || k === "d") keys.right = true;
    if (k === "arrowup" || k === "w" || k === " ") {
      if (!keys.jump && status === "playing") {
        player.jumpBuffer = 0.11;
      }
      keys.jump = true;
    }
    if (k === "m") {
      const on = audio.toggleMusic();
      musicBtn.setAttribute("aria-pressed", String(on));
      musicIcon.textContent = on ? "🎵" : "🔇";
    }
    if (k === "r") {
      restartCurrentLevel();
    }
  });

  document.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    if (k === "arrowleft" || k === "a") keys.left = false;
    if (k === "arrowright" || k === "d") keys.right = false;
    if (k === "arrowup" || k === "w" || k === " ") keys.jump = false;
  });

  // Mobile buttons
  function bindTouch(id, onDown, onUp) {
    const el = document.getElementById(id);
    if (!el) return;
    const down = (e) => { e.preventDefault(); onDown(); };
    const up = (e) => { e.preventDefault(); onUp(); };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointerleave", up);
    el.addEventListener("pointercancel", up);
  }
  bindTouch("btn-left", () => { keys.left = true; }, () => { keys.left = false; });
  bindTouch("btn-right", () => { keys.right = true; }, () => { keys.right = false; });
  bindTouch(
    "btn-jump",
    () => {
      if (!keys.jump && status === "playing") player.jumpBuffer = 0.11;
      keys.jump = true;
    },
    () => { keys.jump = false; }
  );

  // Boot
  setupDpi();
  initAmbient();
  loadLevel(0);
  requestAnimationFrame(loop);
})();
