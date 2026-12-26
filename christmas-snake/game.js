(() => {
  const GRID_SIZE = 20;
  const LOGICAL_SIZE = 520;
  const CELL = LOGICAL_SIZE / GRID_SIZE;
  const HIGH_SCORE_KEY = "christmas-snake-highscore";

  const DIRS = {
    up: { x: 0, y: -1 },
    down: { x: 0, y: 1 },
    left: { x: -1, y: 0 },
    right: { x: 1, y: 0 }
  };

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const snowCanvas = document.getElementById("snow-canvas");
  const snowCtx = snowCanvas.getContext("2d");

  const scoreEl = document.getElementById("score");
  const highScoreEl = document.getElementById("high-score");
  const speedEl = document.getElementById("speed-level");
  const overlay = document.getElementById("overlay");
  const overlayEmoji = document.getElementById("overlay-emoji");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayText = document.getElementById("overlay-text");
  const overlayScore = document.getElementById("overlay-score");
  const startBtn = document.getElementById("start-btn");
  const pauseBtn = document.getElementById("pause-btn");
  const pauseIcon = document.getElementById("pause-icon");
  const soundBtn = document.getElementById("sound-btn");
  const soundIcon = document.getElementById("sound-icon");
  const musicBtn = document.getElementById("music-btn");

  const audio = new JingleAudio();

  // State
  let snake = [];
  let direction = DIRS.right;
  let directionQueue = [];
  let food = null; // { x, y, type: 'gift' | 'candycane' | 'gingerbread' }
  let bonusBell = null; // { x, y, life, maxLife }
  let particles = [];
  let score = 0;
  let itemsEaten = 0;
  let highScore = loadHighScore();
  let status = "idle"; // 'idle' | 'playing' | 'paused' | 'gameover'
  let lastTime = 0;
  let moveAccumulator = 0;
  let visualTime = 0;
  let touchStart = null;

  // Background snow
  let snowflakes = [];

  function loadHighScore() {
    try {
      const saved = parseInt(localStorage.getItem(HIGH_SCORE_KEY) || "0", 10);
      return Number.isFinite(saved) && saved > 0 ? saved : 0;
    } catch {
      return 0;
    }
  }

  function saveHighScore(value) {
    try {
      localStorage.setItem(HIGH_SCORE_KEY, String(value));
    } catch {
      // ignore storage errors
    }
  }

  function setupHighDpiCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = LOGICAL_SIZE * dpr;
    canvas.height = LOGICAL_SIZE * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function setupSnowCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    snowCanvas.width = w * dpr;
    snowCanvas.height = h * dpr;
    snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const targetCount = Math.min(80, Math.floor((w * h) / 14000));
    snowflakes = Array.from({ length: Math.max(36, targetCount) }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 1.1 + Math.random() * 2.6,
      speedY: 18 + Math.random() * 34,
      driftAmp: 10 + Math.random() * 24,
      driftSpeed: 0.4 + Math.random() * 0.9,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.3 + Math.random() * 0.55
    }));
  }

  function updateAndDrawSnow(dt) {
    const w = window.innerWidth;
    const h = window.innerHeight;
    snowCtx.clearRect(0, 0, w, h);

    for (const f of snowflakes) {
      f.y += f.speedY * dt;
      f.phase += f.driftSpeed * dt;
      if (f.y > h + 8) {
        f.y = -8;
        f.x = Math.random() * w;
      }
      const x = f.x + Math.sin(f.phase) * f.driftAmp;
      snowCtx.beginPath();
      snowCtx.fillStyle = `rgba(244, 250, 255, ${f.alpha})`;
      snowCtx.arc(x, f.y, f.r, 0, Math.PI * 2);
      snowCtx.fill();
    }
  }

  function getSpeedLevel() {
    return 1 + Math.floor(itemsEaten / 5);
  }

  function getMoveIntervalMs() {
    // Smooth progressive curve: 145ms down to 68ms
    return Math.max(68, 145 - (getSpeedLevel() - 1) * 11);
  }

  function updateHud() {
    scoreEl.textContent = String(score);
    highScoreEl.textContent = String(highScore);
    speedEl.textContent = String(getSpeedLevel());
  }

  function isCellOccupied(x, y, extra = null) {
    if (snake.some((seg) => seg.x === x && seg.y === y)) return true;
    if (food && food.x === x && food.y === y) return true;
    if (bonusBell && bonusBell.x === x && bonusBell.y === y) return true;
    if (extra && extra.x === x && extra.y === y) return true;
    return false;
  }

  function randomEmptyCell() {
    const empty = [];
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        if (!isCellOccupied(x, y)) {
          empty.push({ x, y });
        }
      }
    }
    if (empty.length === 0) return null;
    return empty[Math.floor(Math.random() * empty.length)];
  }

  function spawnFood() {
    const pos = randomEmptyCell();
    if (!pos) return null;
    const types = ["gift", "candycane", "gingerbread"];
    return {
      x: pos.x,
      y: pos.y,
      type: types[Math.floor(Math.random() * types.length)]
    };
  }

  function spawnBonusBell() {
    const pos = randomEmptyCell();
    if (!pos) return null;
    const maxLife = 8.0; // seconds
    return { x: pos.x, y: pos.y, life: maxLife, maxLife };
  }

  function spawnBurst(gridX, gridY, colors, count = 14) {
    const cx = gridX * CELL + CELL / 2;
    const cy = gridY * CELL + CELL / 2;
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.4;
      const speed = 45 + Math.random() * 95;
      particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        size: 2.2 + Math.random() * 2.8,
        color: colors[Math.floor(Math.random() * colors.length)]
      });
    }
  }

  function resetGame() {
    snake = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 }
    ];
    direction = DIRS.right;
    directionQueue = [];
    score = 0;
    itemsEaten = 0;
    bonusBell = null;
    particles = [];
    moveAccumulator = 0;
    food = spawnFood();
    updateHud();
  }

  function startGame() {
    audio.ensureContext();
    resetGame();
    status = "playing";
    overlay.classList.add("hidden");
    pauseBtn.disabled = false;
    pauseIcon.textContent = "⏸";
    audio.playStart();
  }

  function togglePause() {
    if (status === "playing") {
      status = "paused";
      pauseIcon.textContent = "▶";
      overlayEmoji.textContent = "☕";
      overlayTitle.textContent = "Paused";
      overlayText.innerHTML = "Warm up with some cocoa and jump back in whenever you're ready.";
      overlayScore.classList.add("hidden");
      startBtn.textContent = "Resume";
      overlay.classList.remove("hidden");
    } else if (status === "paused") {
      status = "playing";
      pauseIcon.textContent = "⏸";
      overlay.classList.add("hidden");
    }
  }

  function triggerGameOver() {
    status = "gameover";
    pauseBtn.disabled = true;
    pauseIcon.textContent = "⏸";

    let isNewBest = false;
    if (score > highScore) {
      highScore = score;
      saveHighScore(highScore);
      isNewBest = true;
    }
    updateHud();

    const head = snake[0];
    if (head) {
      spawnBurst(head.x, head.y, ["#ff595e", "#ffd166", "#ffffff"], 22);
    }

    audio.playGameOver();

    overlayEmoji.textContent = isNewBest ? "🏆" : "🎁";
    overlayTitle.textContent = isNewBest ? "New High Score!" : "Oh, Tinsel!";
    overlayText.innerHTML = isNewBest
      ? "You sleigh'd the board! Ready for another festive run?"
      : "Your garland tangled in the snow. Try again to beat your best!";
    overlayScore.textContent = `Score: ${score}  ·  Best: ${highScore}`;
    overlayScore.classList.remove("hidden");
    startBtn.textContent = "Play Again";
    overlay.classList.remove("hidden");
  }

  function queueDirection(dirName) {
    const nextDir = DIRS[dirName];
    if (!nextDir) return;
    if (status !== "playing") return;

    const lastQueued = directionQueue.length > 0 ? directionQueue[directionQueue.length - 1] : direction;
    // Prevent reversing directly into self
    if (lastQueued.x + nextDir.x === 0 && lastQueued.y + nextDir.y === 0) return;
    // Skip duplicates
    if (lastQueued.x === nextDir.x && lastQueued.y === nextDir.y) return;

    if (directionQueue.length < 2) {
      directionQueue.push(nextDir);
    }
  }

  function stepGame() {
    if (directionQueue.length > 0) {
      direction = directionQueue.shift();
    }

    const head = snake[0];
    const next = { x: head.x + direction.x, y: head.y + direction.y };

    // Wall collision
    if (next.x < 0 || next.x >= GRID_SIZE || next.y < 0 || next.y >= GRID_SIZE) {
      triggerGameOver();
      return;
    }

    const willEatFood = food && next.x === food.x && next.y === food.y;
    const willEatBonus = bonusBell && next.x === bonusBell.x && next.y === bonusBell.y;

    // Self collision (allow moving onto the tail tip if it vacates this step)
    const bodyToCheck = willEatFood || willEatBonus ? snake : snake.slice(0, -1);
    if (bodyToCheck.some((seg) => seg.x === next.x && seg.y === next.y)) {
      triggerGameOver();
      return;
    }

    snake.unshift(next);

    if (willEatFood) {
      itemsEaten += 1;
      score += 10;
      spawnBurst(next.x, next.y, ["#ffd166", "#ff595e", "#52e58e", "#ffffff"], 14);
      audio.playEat(itemsEaten);

      food = spawnFood();
      if (!bonusBell && itemsEaten % 5 === 0) {
        bonusBell = spawnBonusBell();
      }
      if (score > highScore) {
        highScore = score;
        saveHighScore(highScore);
      }
      updateHud();
    } else if (willEatBonus) {
      itemsEaten += 1;
      score += 35;
      spawnBurst(next.x, next.y, ["#ffe8a3", "#ffd166", "#ffffff", "#ff9f1c"], 24);
      audio.playBonus();
      bonusBell = null;

      if (score > highScore) {
        highScore = score;
        saveHighScore(highScore);
      }
      updateHud();
    } else {
      snake.pop();
    }
  }

  // Drawing helpers
  function drawBoard() {
    for (let y = 0; y < GRID_SIZE; y++) {
      for (let x = 0; x < GRID_SIZE; x++) {
        const isEven = (x + y) % 2 === 0;
        ctx.fillStyle = isEven ? "#10352b" : "#0d2c24";
        ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }

    // Subtle frosted inner vignette
    const grad = ctx.createRadialGradient(
      LOGICAL_SIZE / 2,
      LOGICAL_SIZE / 2,
      LOGICAL_SIZE * 0.2,
      LOGICAL_SIZE / 2,
      LOGICAL_SIZE / 2,
      LOGICAL_SIZE * 0.72
    );
    grad.addColorStop(0, "rgba(255, 255, 255, 0.03)");
    grad.addColorStop(1, "rgba(2, 12, 10, 0.28)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, LOGICAL_SIZE, LOGICAL_SIZE);
  }

  function drawRoundedRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawGift(cx, cy, t) {
    const bob = Math.sin(t * 4) * 1.4;
    const size = CELL * 0.72;
    const x = cx - size / 2;
    const y = cy - size / 2 + bob;

    ctx.save();
    // Soft glow
    ctx.shadowColor = "rgba(255, 110, 110, 0.5)";
    ctx.shadowBlur = 10;

    // Box
    drawRoundedRect(x, y + 2, size, size - 2, 4);
    ctx.fillStyle = "#e03131";
    ctx.fill();
    ctx.shadowBlur = 0;

    // Ribbon vertical + horizontal
    ctx.fillStyle = "#ffd166";
    ctx.fillRect(cx - 2.4, y + 2, 4.8, size - 2);
    ctx.fillRect(x, cy + bob - 1.2, size, 4.4);

    // Bow loops
    ctx.strokeStyle = "#ffe8a3";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx - 4.2, y + 1.5, 4, 2.6, -0.35, 0, Math.PI * 2);
    ctx.ellipse(cx + 4.2, y + 1.5, 4, 2.6, 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function drawCandyCane(cx, cy, t) {
    const wobble = Math.sin(t * 3.8) * 0.1;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(0.28 + wobble);

    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    // White base
    ctx.strokeStyle = "#fff8f2";
    ctx.lineWidth = 6.2;
    ctx.beginPath();
    ctx.moveTo(2, 9);
    ctx.lineTo(2, -4);
    ctx.arc(-2.5, -4, 4.5, 0, Math.PI, true);
    ctx.stroke();

    // Red stripes
    ctx.strokeStyle = "#e03131";
    ctx.lineWidth = 6.2;
    ctx.setLineDash([3.5, 4.2]);
    ctx.beginPath();
    ctx.moveTo(2, 9);
    ctx.lineTo(2, -4);
    ctx.arc(-2.5, -4, 4.5, 0, Math.PI, true);
    ctx.stroke();

    ctx.restore();
  }

  function drawGingerbread(cx, cy, t) {
    const bob = Math.sin(t * 4.2) * 1.2;
    ctx.save();
    ctx.translate(cx, cy + bob);

    ctx.fillStyle = "#b5692c";
    ctx.strokeStyle = "#7f4318";
    ctx.lineWidth = 1.1;

    // Head
    ctx.beginPath();
    ctx.arc(0, -5.2, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Arms & body
    drawRoundedRect(-7.5, -1, 15, 4.4, 2.2);
    ctx.fill();
    drawRoundedRect(-4, 0, 8, 7.5, 2.6);
    ctx.fill();

    // Legs
    drawRoundedRect(-4.6, 5.2, 3.6, 5, 1.8);
    ctx.fill();
    drawRoundedRect(1, 5.2, 3.6, 5, 1.8);
    ctx.fill();

    // Eyes & frosting buttons
    ctx.fillStyle = "#fff8f0";
    ctx.beginPath();
    ctx.arc(-1.8, -5.8, 0.9, 0, Math.PI * 2);
    ctx.arc(1.8, -5.8, 0.9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#e03131";
    ctx.beginPath();
    ctx.arc(0, 2.2, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#52e58e";
    ctx.beginPath();
    ctx.arc(0, 5.2, 1.1, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawFood(item, t) {
    const cx = item.x * CELL + CELL / 2;
    const cy = item.y * CELL + CELL / 2;
    if (item.type === "gift") {
      drawGift(cx, cy, t);
    } else if (item.type === "candycane") {
      drawCandyCane(cx, cy, t);
    } else {
      drawGingerbread(cx, cy, t);
    }
  }

  function drawBonusBell(bell, t) {
    const cx = bell.x * CELL + CELL / 2;
    const cy = bell.y * CELL + CELL / 2;
    const ratio = Math.max(0, bell.life / bell.maxLife);
    const ringSwing = Math.sin(t * 10) * 0.2;

    ctx.save();
    // Countdown halo
    ctx.strokeStyle = `rgba(255, 224, 130, ${0.4 + ratio * 0.55})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, cy, CELL * 0.54, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
    ctx.stroke();

    // Bell body
    ctx.translate(cx, cy);
    ctx.rotate(ringSwing);
    ctx.shadowColor = "rgba(255, 209, 102, 0.85)";
    ctx.shadowBlur = 12;

    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.moveTo(0, -8.5);
    ctx.bezierCurveTo(6.5, -8.5, 7, -1, 9, 5);
    ctx.lineTo(-9, 5);
    ctx.bezierCurveTo(-7, -1, -6.5, -8.5, 0, -8.5);
    ctx.closePath();
    ctx.fill();

    // Highlight
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 252, 225, 0.7)";
    ctx.beginPath();
    ctx.ellipse(-2.8, -1.5, 1.8, 4.2, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Clapper
    ctx.fillStyle = "#b87a00";
    ctx.beginPath();
    ctx.arc(0, 6.2, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // Little holly bow on top
    ctx.fillStyle = "#e03131";
    ctx.beginPath();
    ctx.arc(0, -8.2, 2.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSnake(t) {
    // Draw from tail to head so the head sits neatly on top
    for (let i = snake.length - 1; i >= 0; i--) {
      const seg = snake[i];
      const cx = seg.x * CELL + CELL / 2;
      const cy = seg.y * CELL + CELL / 2;

      if (i === 0) {
        drawSnakeHead(cx, cy, t);
      } else {
        const isStripe = i % 2 === 1;
        const size = i === snake.length - 1 ? CELL * 0.74 : CELL * 0.84;
        const r = size * 0.36;

        ctx.save();
        drawRoundedRect(cx - size / 2, cy - size / 2, size, size, r);
        ctx.fillStyle = isStripe ? "#d63838" : "#f8f4ee";
        ctx.fill();

        // Subtle garland shine
        ctx.fillStyle = isStripe ? "rgba(255, 200, 200, 0.28)" : "rgba(255, 255, 255, 0.45)";
        ctx.beginPath();
        ctx.ellipse(cx - 2, cy - size * 0.18, size * 0.24, size * 0.1, -0.2, 0, Math.PI * 2);
        ctx.fill();

        // Tiny gold berry dot on every 4th segment
        if (i % 4 === 0) {
          ctx.fillStyle = "#ffd166";
          ctx.beginPath();
          ctx.arc(cx, cy, 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    }
  }

  function drawSnakeHead(cx, cy, t) {
    const angle = Math.atan2(direction.y, direction.x);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);

    // Base head (warm festive red)
    const size = CELL * 0.92;
    drawRoundedRect(-size / 2, -size / 2, size, size, 9);
    ctx.fillStyle = "#e03131";
    ctx.fill();
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    // Cute Santa beard trim across front
    ctx.fillStyle = "#fffaf4";
    ctx.beginPath();
    ctx.arc(size * 0.16, 0, size * 0.34, -Math.PI / 2, Math.PI / 2);
    ctx.fill();

    // Eyes
    ctx.fillStyle = "#1d1b1b";
    ctx.beginPath();
    ctx.arc(4, -5.2, 2.2, 0, Math.PI * 2);
    ctx.arc(4, 5.2, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // Eye sparkles
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(4.8, -5.9, 0.8, 0, Math.PI * 2);
    ctx.arc(4.8, 4.5, 0.8, 0, Math.PI * 2);
    ctx.fill();

    // Santa hat flopping behind head
    const wobble = Math.sin(t * 9) * 1.2;
    ctx.fillStyle = "#fffaf4";
    ctx.beginPath();
    ctx.arc(-6, wobble, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function updateAndDrawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const rawDt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;
    const dt = Math.min(rawDt, 0.05);
    visualTime += dt;

    updateAndDrawSnow(dt);

    if (status === "playing") {
      moveAccumulator += dt * 1000;
      const interval = getMoveIntervalMs();
      while (moveAccumulator >= interval) {
        moveAccumulator -= interval;
        stepGame();
        if (status !== "playing") break;
      }

      if (bonusBell) {
        bonusBell.life -= dt;
        if (bonusBell.life <= 0) {
          bonusBell = null;
        }
      }
    }

    drawBoard();
    if (food) drawFood(food, visualTime);
    if (bonusBell) drawBonusBell(bonusBell, visualTime);
    drawSnake(visualTime);
    updateAndDrawParticles(dt);

    requestAnimationFrame(loop);
  }

  // Event listeners
  startBtn.addEventListener("click", () => {
    if (status === "paused") {
      togglePause();
    } else {
      startGame();
    }
  });

  pauseBtn.addEventListener("click", togglePause);

  soundBtn.addEventListener("click", () => {
    const enabled = audio.toggleSfx();
    soundBtn.setAttribute("aria-pressed", String(enabled));
    soundIcon.textContent = enabled ? "🔔" : "🔕";
  });

  musicBtn.addEventListener("click", () => {
    const enabled = audio.toggleMusic();
    musicBtn.setAttribute("aria-pressed", String(enabled));
  });

  document.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) {
      e.preventDefault();
    }

    if (key === "arrowup" || key === "w") queueDirection("up");
    else if (key === "arrowdown" || key === "s") queueDirection("down");
    else if (key === "arrowleft" || key === "a") queueDirection("left");
    else if (key === "arrowright" || key === "d") queueDirection("right");
    else if (key === " " || key === "p") {
      if (status === "playing" || status === "paused") togglePause();
      else startGame();
    } else if (key === "r") {
      startGame();
    }
  });

  // Mobile D-pad
  document.querySelectorAll(".dpad-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      queueDirection(btn.dataset.dir);
    });
  });

  // Touch swipe on board
  canvas.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length === 0) return;
      touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    },
    { passive: true }
  );

  canvas.addEventListener(
    "touchend",
    (e) => {
      if (!touchStart || e.changedTouches.length === 0) return;
      const dx = e.changedTouches[0].clientX - touchStart.x;
      const dy = e.changedTouches[0].clientY - touchStart.y;
      touchStart = null;
      if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        queueDirection(dx > 0 ? "right" : "left");
      } else {
        queueDirection(dy > 0 ? "down" : "up");
      }
    },
    { passive: true }
  );

  window.addEventListener("resize", () => {
    setupHighDpiCanvas();
    setupSnowCanvas();
  });

  // Boot
  setupHighDpiCanvas();
  setupSnowCanvas();
  resetGame();
  requestAnimationFrame(loop);
})();
