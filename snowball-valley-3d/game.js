(() => {
  const WORLD_RADIUS = 56;
  const TERRAIN_SIZE = 190;
  const EYE_HEIGHT = 1.72;
  const GRAVITY = 22.0;
  const SNOWBALL_GRAVITY = 13.5;

  // DOM
  const glCanvas = document.getElementById("gl-canvas");
  const radarCanvas = document.getElementById("radar-canvas");
  const radarCtx = radarCanvas.getContext("2d");
  const hud = document.getElementById("hud");
  const overlay = document.getElementById("overlay");
  const overlayEmoji = document.getElementById("overlay-emoji");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayText = document.getElementById("overlay-text");
  const overlayStats = document.getElementById("overlay-stats");
  const playBtn = document.getElementById("play-btn");
  const sfxBtn = document.getElementById("sfx-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const modeBtn = document.getElementById("mode-btn");
  const controlsStrip = document.getElementById("controls-strip");
  const crosshair = document.getElementById("crosshair");
  const hitVignette = document.getElementById("hit-vignette");
  const toastEl = document.getElementById("toast");

  const waveVal = document.getElementById("wave-val");
  const elvesVal = document.getElementById("elves-val");
  const scoreVal = document.getElementById("score-val");
  const hpFill = document.getElementById("hp-fill");
  const chargeFill = document.getElementById("charge-fill");

  const audio = new SnowballAudio();
  let engine;
  try {
    engine = new Engine3D(glCanvas);
  } catch (err) {
    overlayTitle.textContent = "WebGL Needed";
    overlayText.textContent = err.message;
    playBtn.disabled = true;
    return;
  }

  // Valley heightfield with rolling snowdrifts & dramatic alpine ridge
  function terrainHeight(x, z) {
    const d = Math.hypot(x, z);
    const drift =
      Math.sin(x * 0.085) * Math.cos(z * 0.075) * 0.8 +
      Math.sin(x * 0.17 + z * 0.12) * 0.32;
    if (d < 44) {
      const flat = Math.min(1, Math.max(0, (d - 10) / 14));
      return drift * flat;
    }
    const ridgeT = (d - 44) / 48;
    const peakNoise =
      Math.abs(Math.sin(Math.atan2(z, x) * 6.5)) * 11.0 +
      Math.cos(x * 0.095 - z * 0.085) * 5.5;
    return drift + ridgeT * ridgeT * (30 + peakNoise);
  }

  const terrainMesh = engine.buildTerrain(TERRAIN_SIZE, 92, terrainHeight);

  // World landmarks & colliders
  const trees = [];
  const forts = [];
  const lamps = [];
  const colliders = [];

  const cabin = { x: 0, z: -22, r: 5.9 };
  const bigTree = { x: 11, z: -13, r: 2.3 };
  colliders.push(cabin, bigTree);

  let seed = 1225;
  function rand() {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  }

  function generateWorldProps() {
    const fortCoords = [
      [-10, 4, 0.25],
      [9, 8, -0.45],
      [-20, -6, 1.0],
      [22, -4, -0.9],
      [0, 18, 0.0],
      [-16, 22, 0.6],
      [18, 22, -0.6],
      [-28, -22, 0.5],
      [28, -20, -0.4]
    ];
    for (const [fx, fz, rot] of fortCoords) {
      forts.push({ x: fx, z: fz, y: terrainHeight(fx, fz), rot, w: 5.2, d: 1.5, h: 1.55 });
      colliders.push({ x: fx, z: fz, r: 2.2 });
    }

    const lampCoords = [
      [-4.2, -13], [4.2, -13],
      [-4.2, -3], [4.2, -3],
      [-13, 12], [13, 12]
    ];
    for (const [lx, lz] of lampCoords) {
      lamps.push({ x: lx, z: lz, y: terrainHeight(lx, lz) });
      colliders.push({ x: lx, z: lz, r: 0.45 });
    }

    for (let i = 0; i < 66; i++) {
      const angle = rand() * Math.PI * 2;
      const dist = i < 16 ? 18 + rand() * 24 : 38 + rand() * 26;
      const tx = Math.cos(angle) * dist;
      const tz = Math.sin(angle) * dist;
      if (Math.hypot(tx - cabin.x, tz - cabin.z) < 11) continue;
      if (Math.hypot(tx - bigTree.x, tz - bigTree.z) < 7) continue;
      if (Math.hypot(tx, tz - 10) < 6) continue;
      if (forts.some((f) => Math.hypot(tx - f.x, tz - f.z) < 5.5)) continue;

      const scale = 0.85 + rand() * 0.72;
      trees.push({ x: tx, z: tz, y: terrainHeight(tx, tz), scale });
      if (dist < WORLD_RADIUS) {
        colliders.push({ x: tx, z: tz, r: 0.9 * scale });
      }
    }
  }
  generateWorldProps();

  const snowParticles = Array.from({ length: 140 }, () => ({
    ox: (Math.random() - 0.5) * 44,
    oy: Math.random() * 18,
    oz: (Math.random() - 0.5) * 44,
    spd: 1.4 + Math.random() * 1.8,
    size: 0.08 + Math.random() * 0.07
  }));

  // Game state
  let mode = "title"; // 'title' | 'playing' | 'paused' | 'gameover'
  let easyMode = true; // Default ON for novice kids!
  let wave = 1;
  let score = 0;
  let hp = 100;
  let maxHp = 100;
  let timeSinceHit = 5;
  let hitFlash = 0;
  let hitMarkerTimer = 0;
  let toastTimer = 0;

  let player = {
    x: 0,
    y: terrainHeight(0, 10) + EYE_HEIGHT,
    z: 10,
    vy: 0,
    yaw: 0,
    pitch: -0.02,
    grounded: true,
    bob: 0,
    stepTimer: 0
  };

  let charging = false;
  let charge = 0;
  let throwCooldown = 0;
  let viewmodelSwing = 0;

  let elves = [];
  let snowballs = [];
  let puffs = [];
  let lockedElf = null;

  const keys = {};
  let pointerLocked = false;
  let draggingLook = false;
  let lastMouse = { x: 0, y: 0 };

  function showToast(msg, dur = 2.0) {
    toastEl.textContent = msg;
    toastEl.classList.remove("hidden");
    toastTimer = dur;
  }

  function updateModeUi() {
    modeBtn.textContent = easyMode ? "🌟 Easy Mode" : "🎯 Pro Mode";
    controlsStrip.textContent = easyMode
      ? "Arrow Keys to walk & turn · Click any elf (or Enter / F) to throw · Space to jump"
      : "WASD move · Mouse look (click to lock) · Left-Click / Hold throw · Shift sprint";
  }

  function spawnWave(w) {
    elves = [];
    const count = 3 + w * 2;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + rand() * 0.45;
      const dist = 16 + rand() * 18;
      const ex = Math.max(-42, Math.min(42, Math.cos(ang) * dist));
      const ez = Math.max(-42, Math.min(42, Math.sin(ang) * dist - 5));
      const hpMax = w >= 3 && i % 3 === 0 ? 3 : w >= 2 && i % 2 === 0 ? 2 : 1;
      elves.push({
        x: ex,
        z: ez,
        y: terrainHeight(ex, ez),
        vx: 0,
        vz: 0,
        yaw: 0,
        hp: hpMax,
        hpMax,
        strafeDir: Math.random() < 0.5 ? -1 : 1,
        strafeTimer: 1.8 + Math.random() * 2.4,
        throwTimer: 1.9 + Math.random() * 2.6,
        windup: 0,
        hurtTimer: 0,
        walkPhase: Math.random() * Math.PI * 2,
        hatColor: i % 2 === 0 ? [0.86, 0.16, 0.16] : [0.94, 0.68, 0.12],
        coatColor: i % 3 === 0 ? [0.12, 0.58, 0.25] : i % 3 === 1 ? [0.15, 0.46, 0.65] : [0.8, 0.18, 0.24]
      });
    }
    showToast(`Wave ${w} — ${count} Elves!`, 2.2);
    updateHud();
  }

  function startNewGame() {
    audio.ensureContext();
    wave = 1;
    score = 0;
    hp = 100;
    timeSinceHit = 5;
    snowballs = [];
    puffs = [];
    player = {
      x: 0,
      y: terrainHeight(0, 10) + EYE_HEIGHT,
      z: 10,
      vy: 0,
      yaw: 0,
      pitch: -0.02,
      grounded: true,
      bob: 0,
      stepTimer: 0
    };
    spawnWave(wave);
    mode = "playing";
    overlay.classList.add("hidden");
    hud.classList.remove("hidden");
    updateModeUi();
    updateHud();
    if (!easyMode) requestLock();
  }

  function requestLock() {
    if (glCanvas.requestPointerLock) {
      try {
        glCanvas.requestPointerLock();
      } catch {
        // ignore
      }
    }
  }

  function exitLock() {
    if (document.pointerLockElement === glCanvas && document.exitPointerLock) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
  }

  function pauseGame() {
    if (mode !== "playing") return;
    mode = "paused";
    exitLock();
    overlayEmoji.textContent = "☕";
    overlayTitle.textContent = "Paused";
    overlayText.innerHTML = "Warm up with hot cocoa! Click below to jump right back into the snowball fight.";
    overlayStats.textContent = `Wave ${wave}  ·  Elves Left: ${elves.length}  ·  Score: ${score}`;
    overlayStats.classList.remove("hidden");
    playBtn.textContent = "Resume Fight";
    overlay.classList.remove("hidden");
  }

  function updateHud() {
    waveVal.textContent = String(wave);
    elvesVal.textContent = String(elves.length);
    scoreVal.textContent = String(score);
    hpFill.style.width = `${Math.max(0, Math.min(100, (hp / maxHp) * 100))}%`;
    chargeFill.style.width = `${Math.min(100, charge * 100)}%`;
  }

  function getForwardVec() {
    const cp = Math.cos(player.pitch);
    return {
      x: -Math.sin(player.yaw) * cp,
      y: Math.sin(player.pitch),
      z: -Math.cos(player.yaw) * cp
    };
  }

  /**
   * Gentle auto-aim helper for Easy Mode: finds the closest visible elf
   * inside a forgiving forward cone so kids land exciting hits easily!
   */
  function findAimAssistElf(maxAngleDeg = 22) {
    const fwd = getForwardVec();
    const minDot = Math.cos((maxAngleDeg * Math.PI) / 180);
    let best = null;
    let bestScore = -1;

    for (const e of elves) {
      const dx = e.x - player.x;
      const dy = e.y + 1.35 - player.y;
      const dz = e.z - player.z;
      const dist = Math.hypot(dx, dy, dz) || 1;
      if (dist > 44) continue;
      const dot = (dx * fwd.x + dy * fwd.y + dz * fwd.z) / dist;
      if (dot >= minDot && dot > bestScore) {
        bestScore = dot;
        best = e;
      }
    }
    return best;
  }

  function spawnSnowBurst(x, y, z, count = 12, color = [0.96, 0.98, 1.0]) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.0 + Math.random() * 5.2;
      puffs.push({
        x, y, z,
        vx: Math.cos(a) * spd,
        vy: 1.5 + Math.random() * 4.5,
        vz: Math.sin(a) * spd,
        life: 0.45 + Math.random() * 0.35,
        size: 0.14 + Math.random() * 0.18,
        color
      });
    }
  }

  function throwPlayerSnowball(power = 0.45) {
    if (throwCooldown > 0 || mode !== "playing") return;
    const fwd = getForwardVec();
    const speed = 24 + power * 22;

    let vx = fwd.x * speed;
    let vy = fwd.y * speed + 2.4 + power * 1.1;
    let vz = fwd.z * speed;

    // Gentle auto-aim assist in Easy Mode (or small assist in Pro Mode)
    const target = easyMode ? findAimAssistElf(26) : null;
    if (target) {
      const dx = target.x - player.x;
      const dy = target.y + 1.35 - (player.y - 0.1);
      const dz = target.z - player.z;
      const dist = Math.hypot(dx, dz) || 1;
      const tFlight = dist / speed;
      vx = (dx / dist) * speed;
      vz = (dz / dist) * speed;
      vy = (dy + 0.5 * SNOWBALL_GRAVITY * tFlight * tFlight) / Math.max(0.16, tFlight);
    }

    snowballs.push({
      x: player.x + fwd.x * 0.8,
      y: player.y - 0.12 + fwd.y * 0.5,
      z: player.z + fwd.z * 0.8,
      vx,
      vy,
      vz,
      fromPlayer: true,
      power,
      radius: easyMode ? 0.32 + power * 0.1 : 0.24 + power * 0.1,
      life: 4.0
    });
    throwCooldown = 0.22;
    viewmodelSwing = 1.0;
    audio.playThrow(power);
  }

  function resolveCollisions(pos, radius) {
    const d = Math.hypot(pos.x, pos.z);
    if (d > WORLD_RADIUS) {
      const scale = WORLD_RADIUS / d;
      pos.x *= scale;
      pos.z *= scale;
    }
    for (const c of colliders) {
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      const dist = Math.hypot(dx, dz);
      const minD = c.r + radius;
      if (dist < minD && dist > 0.0001) {
        const push = minD - dist;
        pos.x += (dx / dist) * push;
        pos.z += (dz / dist) * push;
      }
    }
  }

  function update(dt) {
    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) toastEl.classList.add("hidden");
    }
    if (hitFlash > 0) {
      hitFlash -= dt;
      if (hitFlash <= 0) hitVignette.classList.remove("active");
    }
    if (hitMarkerTimer > 0) {
      hitMarkerTimer -= dt;
      if (hitMarkerTimer <= 0) crosshair.classList.remove("hit");
    }

    for (const sp of snowParticles) {
      sp.oy -= sp.spd * dt;
      if (sp.oy < 0) sp.oy = 18;
    }

    if (mode !== "playing") return;

    // Easy Mode turning with Left/Right Arrow keys (so kids can drive with just arrows!)
    if (easyMode) {
      if (keys["arrowleft"]) player.yaw += 1.9 * dt;
      if (keys["arrowright"]) player.yaw -= 1.9 * dt;
    } else {
      if (keys["arrowleft"]) player.yaw += 2.0 * dt;
      if (keys["arrowright"]) player.yaw -= 2.0 * dt;
    }

    // Forward/Back + Strafe
    let moveF = 0;
    let moveR = 0;
    if (keys["w"] || keys["arrowup"]) moveF += 1;
    if (keys["s"] || keys["arrowdown"]) moveF -= 1;
    if (keys["d"]) moveR += 1;
    if (keys["a"]) moveR -= 1;

    const sprinting = keys["shift"] && moveF > 0;
    const speed = sprinting ? 12.2 : easyMode ? 7.8 : 8.5;
    const fwdX = -Math.sin(player.yaw);
    const fwdZ = -Math.cos(player.yaw);
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);

    let mx = fwdX * moveF + rightX * moveR;
    let mz = fwdZ * moveF + rightZ * moveR;
    const mLen = Math.hypot(mx, mz);
    if (mLen > 0.001) {
      mx = (mx / mLen) * speed;
      mz = (mz / mLen) * speed;
      player.x += mx * dt;
      player.z += mz * dt;
      resolveCollisions(player, 0.55);
      if (player.grounded) {
        player.bob += dt * (sprinting ? 13 : 9);
        player.stepTimer -= dt;
        if (player.stepTimer <= 0) {
          player.stepTimer = sprinting ? 0.28 : 0.42;
          audio.playFootstep();
        }
      }
    }

    // Vertical physics + jump
    const groundY = terrainHeight(player.x, player.z) + EYE_HEIGHT;
    if (keys[" "] && player.grounded) {
      player.vy = 9.2;
      player.grounded = false;
    }
    player.vy -= GRAVITY * dt;
    player.y += player.vy * dt;
    if (player.y <= groundY) {
      player.y = groundY;
      player.vy = 0;
      player.grounded = true;
    }

    // Throw charging
    if (throwCooldown > 0) throwCooldown = Math.max(0, throwCooldown - dt);
    if (viewmodelSwing > 0) viewmodelSwing = Math.max(0, viewmodelSwing - dt * 5);
    if (charging) {
      charge = Math.min(1, charge + dt * 1.45);
    }

    // Crosshair auto-aim lock highlight
    lockedElf = easyMode ? findAimAssistElf(26) : null;
    crosshair.classList.toggle("lock", Boolean(lockedElf));

    // Gentle warmth regeneration
    timeSinceHit += dt;
    if (timeSinceHit > (easyMode ? 3.2 : 4.2) && hp < maxHp) {
      hp = Math.min(maxHp, hp + dt * (easyMode ? 10 : 6));
    }

    // Elves AI
    for (let i = elves.length - 1; i >= 0; i--) {
      const e = elves[i];
      if (e.hurtTimer > 0) e.hurtTimer -= dt;

      const dx = player.x - e.x;
      const dz = player.z - e.z;
      const dist = Math.hypot(dx, dz) || 0.001;
      e.yaw = Math.atan2(dx, dz);

      e.strafeTimer -= dt;
      if (e.strafeTimer <= 0) {
        e.strafeTimer = 1.6 + Math.random() * 2.2;
        e.strafeDir = Math.random() < 0.5 ? -1 : 1;
      }

      const moveSpd = (easyMode ? 3.1 : 4.2) + Math.min(1.6, wave * 0.22);
      let dirX = 0, dirZ = 0;
      if (dist > 22) {
        dirX += dx / dist;
        dirZ += dz / dist;
      } else if (dist < 10) {
        dirX -= dx / dist;
        dirZ -= dz / dist;
      }
      dirX += (-dz / dist) * e.strafeDir * 0.72;
      dirZ += (dx / dist) * e.strafeDir * 0.72;

      const dl = Math.hypot(dirX, dirZ) || 1;
      e.x += (dirX / dl) * moveSpd * dt + e.vx * dt;
      e.z += (dirZ / dl) * moveSpd * dt + e.vz * dt;
      e.vx *= 0.86;
      e.vz *= 0.86;
      resolveCollisions(e, 0.75);
      e.y = terrainHeight(e.x, e.z);
      e.walkPhase += dt * 8.5;

      e.throwTimer -= dt;
      if (e.throwTimer <= 0.5 && e.windup <= 0 && dist < 44) {
        e.windup = 0.5;
      }
      if (e.windup > 0) e.windup = Math.max(0, e.windup - dt);

      if (e.throwTimer <= 0 && dist < 46) {
        e.throwTimer = Math.max(1.8, (easyMode ? 3.8 : 2.9) - wave * 0.14) + Math.random() * 1.4;
        const speedBall = (easyMode ? 16.5 : 21) + Math.min(6, wave * 1.0);
        const flightTime = dist / speedBall;
        const aimSpread = easyMode ? 0.16 : 0.09;
        const ty = player.y - 0.15;
        const vy = (ty - (e.y + 1.35) + 0.5 * SNOWBALL_GRAVITY * flightTime * flightTime) / Math.max(0.18, flightTime);

        snowballs.push({
          x: e.x + (dx / dist) * 0.7,
          y: e.y + 1.35,
          z: e.z + (dz / dist) * 0.7,
          vx: (dx / dist + (Math.random() - 0.5) * aimSpread) * speedBall,
          vy,
          vz: (dz / dist + (Math.random() - 0.5) * aimSpread) * speedBall,
          fromPlayer: false,
          radius: 0.22,
          life: 4.5
        });
      }
    }

    // Snowballs update
    for (let i = snowballs.length - 1; i >= 0; i--) {
      const b = snowballs[i];
      b.life -= dt;
      b.vy -= SNOWBALL_GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;

      if (b.life <= 0) {
        snowballs.splice(i, 1);
        continue;
      }

      const gY = terrainHeight(b.x, b.z);
      if (b.y <= gY + b.radius) {
        spawnSnowBurst(b.x, gY + 0.2, b.z, 8);
        audio.playSnowSplat(0.14);
        snowballs.splice(i, 1);
        continue;
      }

      if (colliders.some((c) => Math.hypot(b.x - c.x, b.z - c.z) < c.r + 0.1 && b.y < terrainHeight(c.x, c.z) + (c === cabin ? 5.6 : 2.1))) {
        spawnSnowBurst(b.x, b.y, b.z, 9);
        audio.playSnowSplat(0.16);
        snowballs.splice(i, 1);
        continue;
      }

      if (b.fromPlayer) {
        let hit = false;
        for (let ei = elves.length - 1; ei >= 0; ei--) {
          const e = elves[ei];
          const hitDist = Math.hypot(b.x - e.x, b.z - e.z);
          if (hitDist < (easyMode ? 1.25 : 1.0) + b.radius && b.y >= e.y - 0.2 && b.y <= e.y + 2.65) {
            const dmg = b.power >= 0.5 ? 2 : 1;
            e.hp -= dmg;
            e.hurtTimer = 0.22;
            const kLen = Math.hypot(b.vx, b.vz) || 1;
            e.vx += (b.vx / kLen) * (7 + b.power * 5);
            e.vz += (b.vz / kLen) * (7 + b.power * 5);

            crosshair.classList.add("hit");
            hitMarkerTimer = 0.14;
            spawnSnowBurst(b.x, b.y, b.z, e.hp <= 0 ? 22 : 14);

            if (e.hp <= 0) {
              score += 100 + wave * 25;
              audio.playElfHit(true);
              elves.splice(ei, 1);
              showToast(`Elf Got Snowed! +${100 + wave * 25}`, 1.0);
            } else {
              score += 40;
              audio.playElfHit(false);
            }
            hit = true;
            break;
          }
        }
        if (hit) {
          snowballs.splice(i, 1);
          updateHud();
          if (elves.length === 0) {
            audio.playWaveClear();
            wave += 1;
            hp = Math.min(maxHp, hp + 35);
            spawnWave(wave);
          }
          continue;
        }
      } else {
        const pd = Math.hypot(b.x - player.x, b.z - player.z);
        if (pd < 0.7 && Math.abs(b.y - (player.y - 0.55)) < 1.1) {
          hp -= (easyMode ? 10 : 16) + Math.min(8, wave * 1.5);
          timeSinceHit = 0;
          hitFlash = 0.24;
          hitVignette.classList.add("active");
          audio.playPlayerHit();
          snowballs.splice(i, 1);
          updateHud();

          if (hp <= 0) {
            hp = 0;
            mode = "gameover";
            exitLock();
            hud.classList.add("hidden");
            overlayEmoji.textContent = "🥶";
            overlayTitle.textContent = "Snowed Out!";
            overlayText.innerHTML = "The elves got you this time! Warm up and jump right back in.";
            overlayStats.textContent = `Wave ${wave}  ·  Score ${score}`;
            overlayStats.classList.remove("hidden");
            playBtn.textContent = "Play Again";
            overlay.classList.remove("hidden");
          }
          continue;
        }
      }
    }

    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life -= dt;
      if (p.life <= 0) {
        puffs.splice(i, 1);
        continue;
      }
      p.vy -= 14 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
    }

    updateHud();
  }

  // World rendering with textures & contact shadows
  function drawTree(t) {
    const { cone, cylinder } = engine.meshes;
    const s = t.scale;
    engine.drawShadow(t.x, t.y, t.z, 2.2 * s);
    engine.drawMesh(cylinder, t.x, t.y - 0.2, t.z, 0.58 * s, 2.3 * s, 0.58 * s, 0, 0, [1, 1, 1], 0, engine.textures.bark, 1, 1);
    engine.drawMesh(cone, t.x, t.y + 1.5 * s, t.z, 3.8 * s, 3.1 * s, 3.8 * s, 0, 0, [0.95, 1.0, 0.96], 0, engine.textures.pine, 1, 1.6);
    engine.drawMesh(cone, t.x, t.y + 3.2 * s, t.z, 3.1 * s, 2.9 * s, 3.1 * s, 0.4, 0, [0.98, 1.0, 1.0], 0, engine.textures.pine, 1, 1.4);
    engine.drawMesh(cone, t.x, t.y + 4.8 * s, t.z, 2.2 * s, 2.5 * s, 2.2 * s, 0.9, 0, [0.96, 0.98, 1.0], 0, engine.textures.snow, 1, 1);
  }

  function drawGiantChristmasTree(time) {
    const { cone, cylinder, sphere } = engine.meshes;
    const x = bigTree.x, z = bigTree.z, y = terrainHeight(x, z);
    engine.drawShadow(x, y, z, 3.6);
    engine.drawMesh(cylinder, x, y - 0.2, z, 1.15, 2.8, 1.15, 0, 0, [1, 1, 1], 0, engine.textures.bark, 1, 1);
    engine.drawMesh(cone, x, y + 2.0, z, 6.6, 4.6, 6.6, 0, 0, [0.92, 1.0, 0.94], 0, engine.textures.pine, 1, 2.2);
    engine.drawMesh(cone, x, y + 4.8, z, 5.0, 4.0, 5.0, 0.5, 0, [0.95, 1.0, 0.96], 0, engine.textures.pine, 1, 1.8);
    engine.drawMesh(cone, x, y + 7.2, z, 3.2, 3.4, 3.2, 1.1, 0, [1, 1, 1], 0, engine.textures.pine, 1, 1.4);

    engine.drawMesh(sphere, x, y + 10.9, z, 1.05, 1.05, 1.05, 0, 0, [1.0, 0.88, 0.3], 0.95);

    const orbCols = [[1, 0.25, 0.25], [1, 0.86, 0.3], [0.3, 0.85, 1.0], [0.4, 1.0, 0.55]];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + time * 0.24;
      const tier = i % 3;
      const rad = 2.75 - tier * 0.68;
      const oy = y + 3.0 + tier * 2.4;
      const pulse = 0.65 + 0.35 * Math.sin(time * 4 + i);
      engine.drawMesh(sphere, x + Math.cos(a) * rad, oy, z + Math.sin(a) * rad, 0.48, 0.48, 0.48, 0, 0, orbCols[i % orbCols.length], pulse);
    }
  }

  function drawCabin(time) {
    const { box, cone, sphere } = engine.meshes;
    const x = cabin.x, z = cabin.z, y = terrainHeight(x, z);
    engine.drawShadow(x, y, z, 6.8);

    // Log cabin walls with procedural cedar wood texture
    engine.drawMesh(box, x, y + 2.3, z, 9.6, 4.7, 7.6, 0, 0, [1.0, 0.94, 0.88], 0, engine.textures.wood, 1, 1.4);
    // Wooden porch deck
    engine.drawMesh(box, x, y + 0.25, z + 4.4, 9.6, 0.5, 1.6, 0, 0, [0.82, 0.72, 0.62], 0, engine.textures.wood, 1, 1);
    // Thick overhanging snow roof
    engine.drawMesh(cone, x, y + 4.4, z, 12.2, 4.4, 10.2, Math.PI / 4, 0, [0.98, 0.99, 1.0], 0, engine.textures.snow, 1, 1.6);
    // Stone chimney
    engine.drawMesh(box, x + 2.8, y + 6.5, z - 1.5, 1.25, 3.4, 1.25, 0, 0, [0.64, 0.66, 0.7], 0, engine.textures.brick, 1, 1);

    // Rising cozy chimney smoke puffs
    for (let i = 0; i < 4; i++) {
      const p = (time * 0.45 + i * 0.25) % 1;
      const sx = x + 2.8 + Math.sin(time * 1.4 + i) * 0.5 + p * 1.1;
      const sy = y + 8.6 + p * 4.5;
      const sz = z - 1.5 + Math.cos(time + i) * 0.3;
      const s = 0.65 + p * 1.15;
      engine.drawMesh(sphere, sx, sy, sz, s, s, s, 0, 0, [0.95, 0.97, 1.0], 0.4, null, (1 - p) * 0.45);
    }

    // Door + warm windows
    engine.drawMesh(box, x, y + 1.5, z + 3.85, 1.9, 2.9, 0.25, 0, 0, [0.34, 0.16, 0.08], 0, engine.textures.wood, 1, 1);
    engine.drawMesh(sphere, x, y + 2.35, z + 4.02, 0.85, 0.85, 0.18, 0, 0, [0.12, 0.55, 0.25]); // wreath
    engine.drawMesh(box, x - 2.8, y + 2.5, z + 3.85, 1.7, 1.45, 0.22, 0, 0, [1.0, 0.88, 0.48], 0.92);
    engine.drawMesh(box, x + 2.8, y + 2.5, z + 3.85, 1.7, 1.45, 0.22, 0, 0, [1.0, 0.88, 0.48], 0.92);
  }

  function drawFort(f) {
    const { box } = engine.meshes;
    engine.drawShadow(f.x, f.y, f.z, 2.9);
    engine.drawMesh(box, f.x, f.y + f.h * 0.46, f.z, f.w, f.h, f.d, f.rot, 0, [1, 1, 1], 0, engine.textures.brick, 1, 1);
    engine.drawMesh(box, f.x, f.y + f.h + 0.06, f.z, f.w + 0.25, 0.3, f.d + 0.25, f.rot, 0, [1, 1, 1], 0, engine.textures.snow, 1, 1);
  }

  function drawLamp(l) {
    const { cylinder, sphere } = engine.meshes;
    engine.drawShadow(l.x, l.y, l.z, 0.9);
    engine.drawMesh(cylinder, l.x, l.y - 0.1, l.z, 0.24, 3.6, 0.24, 0, 0, [0.88, 0.18, 0.18]);
    engine.drawMesh(sphere, l.x, l.y + 3.68, l.z, 0.7, 0.7, 0.7, 0, 0, [1.0, 0.9, 0.56], 0.95);
  }

  function drawElf(e) {
    const { box, cone, cylinder, sphere } = engine.meshes;
    const hitTint = e.hurtTimer > 0 ? [1.0, 0.52, 0.52] : e.coatColor;
    const bob = Math.abs(Math.sin(e.walkPhase)) * 0.1;

    engine.drawShadow(e.x, e.y, e.z, 0.95);

    // Legs & boots
    engine.drawMesh(cylinder, e.x - 0.2, e.y, e.z, 0.24, 0.65, 0.24, e.yaw, 0, [0.22, 0.14, 0.09]);
    engine.drawMesh(cylinder, e.x + 0.2, e.y, e.z, 0.24, 0.65, 0.24, e.yaw, 0, [0.22, 0.14, 0.09]);

    // Tunic & golden belt
    engine.drawMesh(cylinder, e.x, e.y + 0.55 + bob, e.z, 0.76, 0.95, 0.65, e.yaw, 0, hitTint);
    engine.drawMesh(cylinder, e.x, e.y + 0.92 + bob, e.z, 0.79, 0.15, 0.68, e.yaw, 0, [0.16, 0.12, 0.08]);
    engine.drawMesh(cylinder, e.x, e.y + 1.42 + bob, e.z, 0.78, 0.2, 0.78, e.yaw, 0, [0.95, 0.85, 0.25]);

    // Head + hat trim + pointy hat + pom-pom
    engine.drawMesh(sphere, e.x, e.y + 1.78 + bob, e.z, 0.66, 0.66, 0.66, e.yaw, 0, [0.98, 0.82, 0.68]);
    engine.drawMesh(cylinder, e.x, e.y + 1.98 + bob, e.z, 0.74, 0.14, 0.74, e.yaw, 0, [0.98, 0.98, 1.0]);
    engine.drawMesh(cone, e.x, e.y + 2.08 + bob, e.z, 0.72, 0.88, 0.72, e.yaw, 0, e.hatColor);
    engine.drawMesh(sphere, e.x, e.y + 2.95 + bob, e.z, 0.24, 0.24, 0.24, 0, 0, [1, 1, 1]);

    // Highlight ring on targeted elf in Easy Mode
    if (e === lockedElf) {
      engine.drawMesh(cylinder, e.x, e.y + 0.08, e.z, 1.35, 0.08, 1.35, 0, 0, [0.45, 1.0, 0.6], 0.9, null, 0.65);
    }

    if (e.windup > 0) {
      engine.drawMesh(sphere, e.x + Math.sin(e.yaw) * 0.45, e.y + 1.9 + bob, e.z + Math.cos(e.yaw) * 0.45, 0.36, 0.36, 0.36, 0, 0, [1, 1, 1]);
    }

    if (e.hpMax > 1) {
      for (let h = 0; h < e.hpMax; h++) {
        const off = (h - (e.hpMax - 1) / 2) * 0.28;
        const alive = h < e.hp;
        engine.drawMesh(box, e.x + off, e.y + 3.3 + bob, e.z, 0.2, 0.12, 0.12, 0, 0, alive ? [1.0, 0.32, 0.32] : [0.25, 0.25, 0.25], alive ? 0.8 : 0);
      }
    }
  }

  function drawViewmodelHand() {
    if (mode !== "playing") return;
    const { sphere, cylinder } = engine.meshes;
    const fwd = getForwardVec();
    const rightX = Math.cos(player.yaw);
    const rightZ = -Math.sin(player.yaw);
    const bobY = Math.sin(player.bob) * 0.03;
    const swing = viewmodelSwing * 0.35;
    const pull = charge * 0.22;

    const hx = player.x + fwd.x * (0.92 - pull) + rightX * 0.42;
    const hy = player.y - 0.34 + fwd.y * (0.72 - pull) + bobY + swing * 0.22;
    const hz = player.z + fwd.z * (0.92 - pull) + rightZ * 0.42;

    engine.drawMesh(cylinder, hx, hy - 0.2, hz, 0.14, 0.28, 0.14, player.yaw, player.pitch + 0.6, [0.86, 0.18, 0.18]);
    if (throwCooldown < 0.1) {
      const sz = 0.22 + charge * 0.1;
      engine.drawMesh(sphere, hx, hy + 0.08, hz, sz, sz, sz, 0, 0, [0.98, 0.99, 1.0], 0, engine.textures.snow, 1, 1);
    }
  }

  function drawRadar() {
    const rw = radarCanvas.width, rh = radarCanvas.height;
    const cx = rw / 2, cy = rh / 2, scale = 1.1;
    radarCtx.clearRect(0, 0, rw, rh);
    radarCtx.strokeStyle = "rgba(191, 233, 255, 0.25)";
    radarCtx.lineWidth = 1;
    radarCtx.beginPath();
    radarCtx.arc(cx, cy, 30, 0, Math.PI * 2);
    radarCtx.arc(cx, cy, 56, 0, Math.PI * 2);
    radarCtx.stroke();

    const rel = (wx, wz) => {
      const dx = wx - player.x, dz = wz - player.z;
      const c = Math.cos(player.yaw), s = Math.sin(player.yaw);
      return { x: cx + (dx * c - dz * s) * scale, y: cy + (dx * s + dz * c) * scale };
    };

    const cab = rel(cabin.x, cabin.z);
    if (Math.hypot(cab.x - cx, cab.y - cy) < 58) {
      radarCtx.fillStyle = "#ffd166";
      radarCtx.fillRect(cab.x - 4, cab.y - 4, 8, 8);
    }

    radarCtx.fillStyle = "#ff595e";
    for (const e of elves) {
      const pt = rel(e.x, e.z);
      const d = Math.hypot(pt.x - cx, pt.y - cy);
      const clamp = d > 55 ? 55 / d : 1;
      radarCtx.beginPath();
      radarCtx.arc(cx + (pt.x - cx) * clamp, cy + (pt.y - cy) * clamp, 4.2, 0, Math.PI * 2);
      radarCtx.fill();
    }

    radarCtx.fillStyle = "#ffffff";
    radarCtx.beginPath();
    radarCtx.moveTo(cx, cy - 6);
    radarCtx.lineTo(cx - 4.5, cy + 5);
    radarCtx.lineTo(cx + 4.5, cy + 5);
    radarCtx.closePath();
    radarCtx.fill();
  }

  let visualTime = 0, lastFrame = 0;

  function renderFrame(ts) {
    if (!lastFrame) lastFrame = ts;
    const dt = Math.min((ts - lastFrame) / 1000, 0.05);
    lastFrame = ts;
    visualTime += dt;

    if (mode === "title") {
      player.yaw = Math.sin(visualTime * 0.22) * 0.35;
      player.pitch = -0.04;
      player.x = Math.sin(visualTime * 0.16) * 8;
      player.z = 12;
      player.y = terrainHeight(player.x, player.z) + 3.4;
    }

    update(dt);

    const bobOffset = mode === "playing" ? Math.sin(player.bob) * 0.055 : 0;
    engine.beginFrame(player.x, player.y + bobOffset, player.z, player.yaw, player.pitch);

    // Textured snowy mountain valley terrain
    engine.drawMesh(terrainMesh, 0, 0, 0, 1, 1, 1, 0, 0, [1, 1, 1], 0, engine.textures.snow, 1, 1);

    drawCabin(visualTime);
    drawGiantChristmasTree(visualTime);
    for (const f of forts) drawFort(f);
    for (const l of lamps) drawLamp(l);
    for (const t of trees) drawTree(t);
    for (const e of elves) drawElf(e);

    for (const b of snowballs) {
      const gy = terrainHeight(b.x, b.z);
      if (b.y - gy < 5) engine.drawShadow(b.x, gy, b.z, 0.35);
      engine.drawMesh(
        engine.meshes.sphere,
        b.x, b.y, b.z,
        b.radius * 2, b.radius * 2, b.radius * 2,
        0, 0,
        b.fromPlayer ? [0.98, 0.99, 1.0] : [0.8, 0.93, 1.0],
        0.15,
        engine.textures.snow
      );
    }

    for (const p of puffs) {
      const s = p.size * (p.life / 0.8);
      engine.drawMesh(engine.meshes.sphere, p.x, p.y, p.z, s, s, s, 0, 0, p.color, 0.35);
    }

    for (const sp of snowParticles) {
      engine.drawMesh(engine.meshes.sphere, player.x + sp.ox, sp.oy + terrainHeight(player.x, player.z), player.z + sp.oz, sp.size, sp.size, sp.size, 0, 0, [1, 1, 1], 0.9, null, 0.9);
    }

    drawViewmodelHand();
    if (mode === "playing") drawRadar();
    requestAnimationFrame(renderFrame);
  }

  // Events
  playBtn.addEventListener("click", () => {
    if (mode === "paused") {
      mode = "playing";
      overlay.classList.add("hidden");
      hud.classList.remove("hidden");
      if (!easyMode) requestLock();
    } else {
      startNewGame();
    }
  });

  pauseBtn.addEventListener("click", pauseGame);

  modeBtn.addEventListener("click", () => {
    easyMode = !easyMode;
    if (easyMode) exitLock();
    else requestLock();
    updateModeUi();
    showToast(easyMode ? "Easy Kid Controls ON!" : "Pro Mouse-Lock Mode ON!", 1.5);
  });

  sfxBtn.addEventListener("click", () => {
    const on = audio.toggle();
    sfxBtn.setAttribute("aria-pressed", String(on));
    sfxBtn.textContent = on ? "🔊" : "🔇";
  });

  document.addEventListener("pointerlockchange", () => {
    pointerLocked = document.pointerLockElement === glCanvas;
  });

  // Unified pointer-based look & tap-to-throw (works seamlessly on mouse + touch!)
  let activeLookPointerId = null;
  let lookMovedDist = 0;

  glCanvas.addEventListener("pointerdown", (e) => {
    if (mode !== "playing") return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.preventDefault();
    audio.ensureContext();
    if (!easyMode && e.pointerType === "mouse" && !pointerLocked) {
      requestLock();
    }
    activeLookPointerId = e.pointerId;
    draggingLook = true;
    lookMovedDist = 0;
    lastMouse = { x: e.clientX, y: e.clientY };
    if (e.pointerType === "mouse") {
      charging = true;
    }
    if (glCanvas.setPointerCapture) {
      try { glCanvas.setPointerCapture(e.pointerId); } catch {}
    }
  });

  document.addEventListener("pointermove", (e) => {
    if (mode !== "playing") return;
    if (pointerLocked) {
      player.yaw -= e.movementX * 0.0024;
      player.pitch = Math.max(-0.95, Math.min(1.05, player.pitch - e.movementY * 0.0022));
    } else if (draggingLook && e.pointerId === activeLookPointerId) {
      const dx = e.clientX - lastMouse.x;
      const dy = e.clientY - lastMouse.y;
      lookMovedDist += Math.hypot(dx, dy);
      lastMouse = { x: e.clientX, y: e.clientY };
      const sens = e.pointerType === "touch" ? 0.0068 : 0.0055;
      player.yaw -= dx * sens;
      player.pitch = Math.max(-0.95, Math.min(1.05, player.pitch - dy * sens * 0.8));
    }
  });

  const endLookOrThrow = (e) => {
    if (e.pointerId !== activeLookPointerId && !charging) return;
    const isTouchTap = e.pointerType === "touch" && lookMovedDist < 14;
    if (mode === "playing" && (charging || isTouchTap)) {
      charging = false;
      throwPlayerSnowball(Math.max(0.42, charge));
      charge = 0;
    }
    if (e.pointerId === activeLookPointerId) {
      activeLookPointerId = null;
      draggingLook = false;
    }
  };
  document.addEventListener("pointerup", endLookOrThrow);
  document.addEventListener("pointercancel", () => {
    activeLookPointerId = null;
    draggingLook = false;
    charging = false;
    charge = 0;
  });

  // On-screen kid-friendly pad buttons
  document.querySelectorAll(".pad-btn[data-key]").forEach((btn) => {
    const k = btn.dataset.key;
    const press = (e) => { e.preventDefault(); keys[k] = true; };
    const release = (e) => { e.preventDefault(); keys[k] = false; };
    btn.addEventListener("pointerdown", press);
    btn.addEventListener("pointerup", release);
    btn.addEventListener("pointerleave", release);
    btn.addEventListener("pointercancel", release);
  });

  const btnJump = document.getElementById("btn-jump");
  btnJump.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    keys[" "] = true;
  });
  btnJump.addEventListener("pointerup", () => { keys[" "] = false; });
  btnJump.addEventListener("pointerleave", () => { keys[" "] = false; });

  const btnThrow = document.getElementById("btn-throw");
  btnThrow.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    audio.ensureContext();
    charging = true;
  });
  const releaseThrow = (e) => {
    if (!charging) return;
    e.preventDefault();
    charging = false;
    throwPlayerSnowball(Math.max(0.45, charge));
    charge = 0;
  };
  btnThrow.addEventListener("pointerup", releaseThrow);
  btnThrow.addEventListener("pointerleave", releaseThrow);

  document.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) {
      e.preventDefault();
    }
    keys[k] = true;
    if ((k === "f" || k === "enter") && mode === "playing") {
      audio.ensureContext();
      charging = true;
    }
    if (k === "m") {
      const on = audio.toggle();
      sfxBtn.setAttribute("aria-pressed", String(on));
      sfxBtn.textContent = on ? "🔊" : "🔇";
    }
    if (k === "escape" && mode === "playing") {
      pauseGame();
    }
  });

  document.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    keys[k] = false;
    if ((k === "f" || k === "enter") && mode === "playing" && charging) {
      charging = false;
      throwPlayerSnowball(Math.max(0.4, charge));
      charge = 0;
    }
  });

  window.addEventListener("resize", () => engine.resize());

  updateModeUi();
  requestAnimationFrame(renderFrame);
})();
