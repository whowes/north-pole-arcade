(() => {
  const W = 460;
  const H = 560;
  const R = 21;
  const DIAMETER = R * 2;
  const ROW_STEP = R * Math.sqrt(3);
  const COLS = 10;
  const MAX_ROWS = 12;
  const BOARD_LEFT = (W - COLS * DIAMETER) / 2;
  const TOP_OFFSET = 28;
  const DANGER_Y = TOP_OFFSET + (MAX_ROWS - 1) * ROW_STEP + R + 12;
  const SHOOTER_X = W / 2;
  const SHOOTER_Y = H - 52;
  const SHOT_SPEED = 780;
  const HIGH_SCORE_KEY = "christmas-bubble-highscore";

  const PALETTE = [
    { id: "red", main: "#e03131", light: "#ff8787", dark: "#8c1515", glow: "rgba(255,90,90,0.65)", symbol: "star" },
    { id: "green", main: "#2b9348", light: "#80ed99", dark: "#14532d", glow: "rgba(82,229,142,0.65)", symbol: "tree" },
    { id: "gold", main: "#e8a81a", light: "#fff0a8", dark: "#8c5c00", glow: "rgba(255,209,102,0.7)", symbol: "ring" },
    { id: "blue", main: "#2b8ad9", light: "#9ad8ff", dark: "#124878", glow: "rgba(91,192,255,0.65)", symbol: "flake" },
    { id: "plum", main: "#9b4dca", light: "#e1b5ff", dark: "#4e1d6e", glow: "rgba(200,130,255,0.65)", symbol: "dot" }
  ];

  const POWER_INFO = {
    bomb: { color: "#ff5c33", glow: "#ffd166", emoji: "💣" },
    ice: { color: "#68d8ff", glow: "#e6faff", emoji: "❄️" },
    rainbow: { color: "#ffd166", glow: "#ffffff", emoji: "🌟" }
  };

  // DOM
  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const snowCanvas = document.getElementById("snow-canvas");
  const snowCtx = snowCanvas.getContext("2d");

  const scoreEl = document.getElementById("score");
  const highScoreEl = document.getElementById("high-score");
  const levelEl = document.getElementById("level");
  const soundBtn = document.getElementById("sound-btn");
  const soundIcon = document.getElementById("sound-icon");
  const restartBtn = document.getElementById("restart-btn");
  const swapBtn = document.getElementById("swap-btn");
  const chargeFill = document.getElementById("charge-fill");
  const dropIndicator = document.getElementById("drop-indicator");

  const puBtns = {
    bomb: document.getElementById("pu-bomb"),
    ice: document.getElementById("pu-ice"),
    rainbow: document.getElementById("pu-rainbow")
  };
  const puCounts = {
    bomb: document.getElementById("pu-bomb-count"),
    ice: document.getElementById("pu-ice-count"),
    rainbow: document.getElementById("pu-rainbow-count")
  };

  const overlay = document.getElementById("overlay");
  const overlayEmoji = document.getElementById("overlay-emoji");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayText = document.getElementById("overlay-text");
  const overlayScore = document.getElementById("overlay-score");
  const startBtn = document.getElementById("start-btn");

  const audio = new BubbleAudio();

  // State
  let grid = []; // [row][col] -> { colorIdx, special? } | null
  let score = 0;
  let highScore = loadHighScore();
  let level = 1;
  let status = "idle"; // 'idle' | 'playing' | 'gameover'
  let aimAngle = -Math.PI / 2;
  let currentBubble = null; // { colorIdx, power? }
  let nextBubble = null;
  let flyingBubble = null; // { x, y, vx, vy, colorIdx, power? }
  let fallingBubbles = []; // detached bubbles dropping with gravity
  let particles = [];
  let floatingTexts = [];
  let powerUps = { bomb: 1, ice: 1, rainbow: 1 };
  let charge = 0;
  const CHARGE_GOAL = 12;
  let missesSinceDrop = 0;
  let dropsBeforeCeiling = 5;
  let shakeTime = 0;
  let shakeMag = 0;
  let visualTime = 0;
  let lastTime = 0;
  let snowflakes = [];

  function loadHighScore() {
    try {
      const n = parseInt(localStorage.getItem(HIGH_SCORE_KEY) || "0", 10);
      return Number.isFinite(n) && n > 0 ? n : 0;
    } catch {
      return 0;
    }
  }

  function saveHighScore(val) {
    try {
      localStorage.setItem(HIGH_SCORE_KEY, String(val));
    } catch {
      // ignore
    }
  }

  function setupCanvases() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sw = window.innerWidth;
    const sh = window.innerHeight;
    snowCanvas.width = sw * dpr;
    snowCanvas.height = sh * dpr;
    snowCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const count = Math.min(75, Math.max(32, Math.floor((sw * sh) / 15000)));
    snowflakes = Array.from({ length: count }, () => ({
      x: Math.random() * sw,
      y: Math.random() * sh,
      r: 1.1 + Math.random() * 2.4,
      vy: 16 + Math.random() * 30,
      amp: 8 + Math.random() * 20,
      speed: 0.4 + Math.random() * 0.85,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.28 + Math.random() * 0.55
    }));
  }

  function updateAndDrawSnow(dt) {
    const sw = window.innerWidth;
    const sh = window.innerHeight;
    snowCtx.clearRect(0, 0, sw, sh);
    for (const f of snowflakes) {
      f.y += f.vy * dt;
      f.phase += f.speed * dt;
      if (f.y > sh + 8) {
        f.y = -8;
        f.x = Math.random() * sw;
      }
      snowCtx.beginPath();
      snowCtx.fillStyle = `rgba(245, 251, 255, ${f.alpha})`;
      snowCtx.arc(f.x + Math.sin(f.phase) * f.amp, f.y, f.r, 0, Math.PI * 2);
      snowCtx.fill();
    }
  }

  // Hex grid helpers
  function rowCols(row) {
    return row % 2 === 0 ? COLS : COLS - 1;
  }

  function cellCenter(row, col) {
    const offset = row % 2 === 0 ? 0 : R;
    return {
      x: BOARD_LEFT + R + offset + col * DIAMETER,
      y: TOP_OFFSET + R + row * ROW_STEP
    };
  }

  function neighbors(row, col) {
    const even = row % 2 === 0;
    const deltas = even
      ? [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]]
      : [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]];
    const out = [];
    for (const [dr, dc] of deltas) {
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < rowCols(nr)) {
        out.push([nr, nc]);
      }
    }
    return out;
  }

  function activeColorsCount() {
    if (level === 1) return 4;
    return 5;
  }

  function getPresentColors() {
    const set = new Set();
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < rowCols(r); c++) {
        const b = grid[r]?.[c];
        if (b && typeof b.colorIdx === "number") {
          set.add(b.colorIdx);
        }
      }
    }
    if (set.size === 0) {
      for (let i = 0; i < activeColorsCount(); i++) set.add(i);
    }
    return Array.from(set);
  }

  function randomBubble() {
    const colors = getPresentColors();
    return { colorIdx: colors[Math.floor(Math.random() * colors.length)], power: null };
  }

  function initGridForLevel(lvl) {
    grid = Array.from({ length: MAX_ROWS }, (_, r) => Array(rowCols(r)).fill(null));
    const fillRows = Math.min(6, 4 + Math.floor((lvl - 1) / 2));
    const colorCount = activeColorsCount();

    for (let r = 0; r < fillRows; r++) {
      const cols = rowCols(r);
      for (let c = 0; c < cols; c++) {
        // Gentle festive arch / snowflake gap pattern on higher levels
        if (lvl >= 2 && r === fillRows - 1 && (c === 0 || c === cols - 1)) continue;
        grid[r][c] = { colorIdx: Math.floor(Math.random() * colorCount), special: null };
      }
    }

    // Embed 1 or 2 glowing power-up ornaments inside the grid for extra fun
    const specials = ["bomb", "ice"];
    const count = Math.min(2, lvl);
    for (let i = 0; i < count; i++) {
      const r = 1 + Math.floor(Math.random() * Math.max(1, fillRows - 1));
      const c = 1 + Math.floor(Math.random() * Math.max(1, rowCols(r) - 2));
      if (grid[r][c]) {
        grid[r][c].special = specials[i % specials.length];
      }
    }

    dropsBeforeCeiling = Math.max(4, 6 - Math.floor((lvl - 1) / 2));
    missesSinceDrop = 0;
  }

  function updateHud() {
    scoreEl.textContent = String(score);
    highScoreEl.textContent = String(highScore);
    levelEl.textContent = String(level);
    puCounts.bomb.textContent = String(powerUps.bomb);
    puCounts.ice.textContent = String(powerUps.ice);
    puCounts.rainbow.textContent = String(powerUps.rainbow);

    for (const key of ["bomb", "ice", "rainbow"]) {
      const btn = puBtns[key];
      const active = currentBubble && currentBubble.power === key;
      btn.classList.toggle("active", Boolean(active));
      btn.disabled = powerUps[key] <= 0 && !active;
    }

    const pct = Math.min(100, (charge / CHARGE_GOAL) * 100);
    chargeFill.style.width = `${pct}%`;

    const left = Math.max(0, dropsBeforeCeiling - missesSinceDrop);
    dropIndicator.textContent = `Drop in: ${left}`;
  }

  function addScore(points, x = null, y = null, label = null) {
    score += points;
    if (score > highScore) {
      highScore = score;
      saveHighScore(highScore);
    }
    if (x !== null && y !== null) {
      floatingTexts.push({
        x,
        y,
        text: label || `+${points}`,
        life: 0.85,
        maxLife: 0.85,
        color: "#ffe9a8"
      });
    }
  }

  function addCharge(amount) {
    charge += amount;
    while (charge >= CHARGE_GOAL) {
      charge -= CHARGE_GOAL;
      const keys = ["bomb", "ice", "rainbow"];
      const picked = keys[Math.floor(Math.random() * keys.length)];
      powerUps[picked] += 1;
      floatingTexts.push({
        x: W / 2,
        y: SHOOTER_Y - 46,
        text: `+1 ${POWER_INFO[picked].emoji} ${picked.toUpperCase()}!`,
        life: 1.25,
        maxLife: 1.25,
        color: "#80ed99"
      });
    }
  }

  function spawnPopParticles(x, y, color, count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = 55 + Math.random() * 145;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 20,
        size: 2.4 + Math.random() * 3.4,
        color: i % 3 === 0 ? "#ffffff" : color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8
      });
    }
  }

  function triggerShake(mag = 6, time = 0.22) {
    shakeMag = Math.max(shakeMag, mag);
    shakeTime = Math.max(shakeTime, time);
  }

  function startGame() {
    audio.ensureContext();
    score = 0;
    level = 1;
    powerUps = { bomb: 1, ice: 1, rainbow: 1 };
    charge = 0;
    flyingBubble = null;
    fallingBubbles = [];
    particles = [];
    floatingTexts = [];
    initGridForLevel(level);
    currentBubble = randomBubble();
    nextBubble = randomBubble();
    status = "playing";
    overlay.classList.add("hidden");
    updateHud();
    audio.playPop(3, 0.24);
  }

  function nextLevel() {
    level += 1;
    addScore(250 * (level - 1), W / 2, H * 0.42, `LEVEL ${level}!`);
    powerUps.bomb += 1;
    if (level % 2 === 0) powerUps.ice += 1;
    if (level % 3 === 0) powerUps.rainbow += 1;
    initGridForLevel(level);
    currentBubble = randomBubble();
    nextBubble = randomBubble();
    flyingBubble = null;
    updateHud();
    audio.playLevelClear();
  }

  function triggerGameOver() {
    status = "gameover";
    flyingBubble = null;
    audio.playGameOver();
    overlayEmoji.textContent = "🎁";
    overlayTitle.textContent = "Tree Toppled!";
    overlayText.innerHTML = "The ornaments reached the bottom. Try again and use power-ups to clear big clusters!";
    overlayScore.textContent = `Score: ${score}  ·  Best: ${highScore}`;
    overlayScore.classList.remove("hidden");
    startBtn.textContent = "Play Again";
    overlay.classList.remove("hidden");
  }

  function selectPowerUp(type) {
    if (status !== "playing" || flyingBubble) return;
    if (!currentBubble) return;

    if (currentBubble.power === type) {
      // Un-equip and refund
      powerUps[type] += 1;
      currentBubble.power = null;
      updateHud();
      return;
    }

    if (powerUps[type] <= 0) return;
    if (currentBubble.power) {
      powerUps[currentBubble.power] += 1;
    }
    powerUps[type] -= 1;
    currentBubble.power = type;
    audio.playPop(5, 0.22);
    updateHud();
  }

  function swapBubbles() {
    if (status !== "playing" || flyingBubble) return;
    if (!currentBubble || !nextBubble) return;
    // Don't swap out an equipped power-up inadvertently; move color only or swap whole object
    const temp = currentBubble;
    currentBubble = nextBubble;
    nextBubble = temp;
    audio.playBounce();
    updateHud();
  }

  function findBestSnapCell(x, y) {
    let best = null;
    let bestDist = Infinity;

    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < rowCols(r); c++) {
        if (grid[r][c] !== null) continue;
        const p = cellCenter(r, c);
        const dx = p.x - x;
        const dy = p.y - y;
        const dist = dx * dx + dy * dy;
        if (dist < bestDist) {
          bestDist = dist;
          best = { r, c };
        }
      }
    }
    return best;
  }

  function getConnectedCluster(startR, startC, matchColorIdx) {
    const visited = new Set([`${startR},${startC}`]);
    const queue = [[startR, startC]];
    const cluster = [];

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      const b = grid[r]?.[c];
      if (!b || b.colorIdx !== matchColorIdx) continue;
      cluster.push([r, c]);

      for (const [nr, nc] of neighbors(r, c)) {
        const key = `${nr},${nc}`;
        if (!visited.has(key)) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }
    }
    return cluster;
  }

  function popCells(cells, basePitch = 0, playSound = true) {
    const unique = new Map();
    const pendingSpecials = [];

    for (const [r, c] of cells) {
      if (r < 0 || r >= MAX_ROWS || c < 0 || c >= rowCols(r)) continue;
      const b = grid[r][c];
      if (!b) continue;
      unique.set(`${r},${c}`, [r, c]);
    }

    let poppedCount = 0;
    const allCells = Array.from(unique.values());
    for (let i = 0; i < allCells.length; i++) {
      const [r, c] = allCells[i];
      const b = grid[r][c];
      if (!b) continue;
      if (b.special) {
        pendingSpecials.push({ r, c, type: b.special });
      }
      const p = cellCenter(r, c);
      const col = PALETTE[b.colorIdx]?.main || "#ffd166";
      spawnPopParticles(p.x, p.y, col, 10);
      grid[r][c] = null;
      poppedCount += 1;

      if (playSound && i < 10) {
        audio.playPop(basePitch + i, 0.28, i * 0.032);
      }
    }

    // Chain-detonate any embedded special ornaments
    for (const sp of pendingSpecials) {
      const extra = [];
      if (sp.type === "bomb") {
        audio.playBomb();
        triggerShake(7, 0.22);
        const origin = cellCenter(sp.r, sp.c);
        for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < rowCols(r); c++) {
            if (!grid[r][c]) continue;
            const pt = cellCenter(r, c);
            if (Math.hypot(pt.x - origin.x, pt.y - origin.y) <= DIAMETER * 2.15) {
              extra.push([r, c]);
            }
          }
        }
      } else if (sp.type === "ice") {
        audio.playIce();
        triggerShake(5, 0.18);
        for (let c = 0; c < rowCols(sp.r); c++) {
          if (grid[sp.r][c]) extra.push([sp.r, c]);
        }
      }
      if (extra.length > 0) {
        poppedCount += popCells(extra, basePitch + 2, false);
      }
    }

    return poppedCount;
  }

  function dropFloatingClusters() {
    const anchored = new Set();
    const queue = [];

    for (let c = 0; c < rowCols(0); c++) {
      if (grid[0][c]) {
        anchored.add(`0,${c}`);
        queue.push([0, c]);
      }
    }

    while (queue.length > 0) {
      const [r, c] = queue.shift();
      for (const [nr, nc] of neighbors(r, c)) {
        const key = `${nr},${nc}`;
        if (!anchored.has(key) && grid[nr]?.[nc]) {
          anchored.add(key);
          queue.push([nr, nc]);
        }
      }
    }

    let dropped = 0;
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < rowCols(r); c++) {
        const b = grid[r][c];
        if (b && !anchored.has(`${r},${c}`)) {
          const p = cellCenter(r, c);
          fallingBubbles.push({
            x: p.x,
            y: p.y,
            vx: (Math.random() - 0.5) * 90,
            vy: -40 - Math.random() * 60,
            colorIdx: b.colorIdx
          });
          grid[r][c] = null;
          dropped += 1;
        }
      }
    }
    return dropped;
  }

  function isBoardEmpty() {
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < rowCols(r); c++) {
        if (grid[r][c]) return false;
      }
    }
    return true;
  }

  function checkDangerLine() {
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < rowCols(r); c++) {
        if (!grid[r][c]) continue;
        const p = cellCenter(r, c);
        if (p.y + R >= DANGER_Y) {
          return true;
        }
      }
    }
    return false;
  }

  function dropCeilingOneRow() {
    const newGrid = Array.from({ length: MAX_ROWS }, (_, r) => Array(rowCols(r)).fill(null));
    // Shift existing rows down by 2 to preserve odd/even hex alignment cleanly, OR re-map safely
    // Shift down by 1 row and clamp col if moving into a narrower odd row
    for (let r = MAX_ROWS - 2; r >= 0; r--) {
      const targetR = r + 1;
      for (let c = 0; c < rowCols(r); c++) {
        if (grid[r][c]) {
          const targetC = Math.min(c, rowCols(targetR) - 1);
          newGrid[targetR][targetC] = grid[r][c];
        }
      }
    }

    const colorCount = activeColorsCount();
    for (let c = 0; c < rowCols(0); c++) {
      newGrid[0][c] = { colorIdx: Math.floor(Math.random() * colorCount), special: null };
    }
    grid = newGrid;
    triggerShake(4, 0.14);
    audio.playStick();
  }

  function resolveLanding(shot, hitCell = null) {
    const snap = findBestSnapCell(shot.x, shot.y);
    if (!snap) {
      triggerGameOver();
      return;
    }

    const pt = cellCenter(snap.r, snap.c);
    let poppedTotal = 0;
    let didClear = false;

    if (shot.power === "bomb") {
      audio.playBomb();
      triggerShake(9, 0.28);
      const targets = [];
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < rowCols(r); c++) {
          if (!grid[r][c]) continue;
          const p = cellCenter(r, c);
          if (Math.hypot(p.x - pt.x, p.y - pt.y) <= DIAMETER * 2.15) {
            targets.push([r, c]);
          }
        }
      }
      spawnPopParticles(pt.x, pt.y, "#ffd166", 22);
      poppedTotal = popCells(targets, 1, false);
      didClear = true;
      addScore(poppedTotal * 25 + 60, pt.x, pt.y, `BOOM +${poppedTotal * 25 + 60}`);
      addCharge(Math.min(4, poppedTotal));
    } else if (shot.power === "ice") {
      audio.playIce();
      triggerShake(6, 0.22);
      const targets = [];
      for (let c = 0; c < rowCols(snap.r); c++) {
        if (grid[snap.r][c]) targets.push([snap.r, c]);
      }
      spawnPopParticles(W / 2, pt.y, "#8be9fd", 26);
      poppedTotal = popCells(targets, 0, false);
      didClear = true;
      addScore(poppedTotal * 25 + 50, W / 2, pt.y, `FROST +${poppedTotal * 25 + 50}`);
      addCharge(Math.min(4, poppedTotal));
    } else if (shot.power === "rainbow") {
      audio.playRainbow();
      triggerShake(6, 0.24);
      const targetColor = hitCell && grid[hitCell.r]?.[hitCell.c]
        ? grid[hitCell.r][hitCell.c].colorIdx
        : shot.colorIdx;
      const targets = [];
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < rowCols(r); c++) {
          if (grid[r][c] && grid[r][c].colorIdx === targetColor) {
            targets.push([r, c]);
          }
        }
      }
      spawnPopParticles(pt.x, pt.y, "#ffe9a8", 24);
      poppedTotal = popCells(targets, 0, false);
      didClear = true;
      addScore(poppedTotal * 30 + 60, pt.x, pt.y, `STAR +${poppedTotal * 30 + 60}`);
      addCharge(Math.min(5, poppedTotal));
    } else {
      // Normal ornament shot
      grid[snap.r][snap.c] = { colorIdx: shot.colorIdx, special: null };
      const cluster = getConnectedCluster(snap.r, snap.c, shot.colorIdx);
      if (cluster.length >= 3) {
        poppedTotal = popCells(cluster, 0, true);
        didClear = true;
        const pts = poppedTotal * 20 + (poppedTotal > 3 ? (poppedTotal - 3) * 15 : 0);
        addScore(pts, pt.x, pt.y, `+${pts}`);
        addCharge(poppedTotal);
      } else {
        audio.playStick();
      }
    }

    if (didClear) {
      const dropped = dropFloatingClusters();
      if (dropped > 0) {
        const bonus = dropped * 30;
        addScore(bonus, W / 2, H * 0.48, `AVALANCHE +${bonus}`);
        addCharge(Math.min(4, dropped));
      }
      missesSinceDrop = 0;
    } else {
      missesSinceDrop += 1;
      if (missesSinceDrop >= dropsBeforeCeiling) {
        missesSinceDrop = 0;
        dropCeilingOneRow();
      }
    }

    // Check clear or game over
    if (isBoardEmpty()) {
      nextLevel();
      return;
    }

    if (checkDangerLine()) {
      triggerGameOver();
      return;
    }

    // Make sure nextBubble uses a color still on the board
    const present = getPresentColors();
    if (nextBubble && !nextBubble.power && !present.includes(nextBubble.colorIdx)) {
      nextBubble.colorIdx = present[Math.floor(Math.random() * present.length)];
    }

    currentBubble = nextBubble;
    nextBubble = randomBubble();
    updateHud();
  }

  function shoot() {
    if (status !== "playing" || flyingBubble || !currentBubble) return;
    audio.ensureContext();
    flyingBubble = {
      x: SHOOTER_X,
      y: SHOOTER_Y,
      vx: Math.cos(aimAngle) * SHOT_SPEED,
      vy: Math.sin(aimAngle) * SHOT_SPEED,
      colorIdx: currentBubble.colorIdx,
      power: currentBubble.power
    };
    audio.playShoot();
    currentBubble = null;
    updateHud();
  }

  function updateAimFromPoint(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    const dx = x - SHOOTER_X;
    const dy = y - SHOOTER_Y;
    let angle = Math.atan2(dy, dx);
    // Clamp so player always shoots upward
    const minAngle = -Math.PI + 0.16;
    const maxAngle = -0.16;
    if (angle > 0) {
      angle = dx >= 0 ? maxAngle : minAngle;
    } else {
      angle = Math.max(minAngle, Math.min(maxAngle, angle));
    }
    aimAngle = angle;
  }

  function updatePhysics(dt) {
    if (flyingBubble) {
      const steps = 5;
      const subDt = dt / steps;
      const minX = BOARD_LEFT + R;
      const maxX = W - BOARD_LEFT - R;

      for (let s = 0; s < steps; s++) {
        flyingBubble.x += flyingBubble.vx * subDt;
        flyingBubble.y += flyingBubble.vy * subDt;

        // Wall bounce
        if (flyingBubble.x <= minX) {
          flyingBubble.x = minX;
          flyingBubble.vx = Math.abs(flyingBubble.vx);
          audio.playBounce();
        } else if (flyingBubble.x >= maxX) {
          flyingBubble.x = maxX;
          flyingBubble.vx = -Math.abs(flyingBubble.vx);
          audio.playBounce();
        }

        // Ceiling hit
        if (flyingBubble.y <= TOP_OFFSET + R) {
          flyingBubble.y = TOP_OFFSET + R;
          const shot = flyingBubble;
          flyingBubble = null;
          resolveLanding(shot, null);
          break;
        }

        // Bubble collision
        let hitCell = null;
        for (let r = 0; r < MAX_ROWS; r++) {
          for (let c = 0; c < rowCols(r); c++) {
            if (!grid[r][c]) continue;
            const p = cellCenter(r, c);
            const dist = Math.hypot(flyingBubble.x - p.x, flyingBubble.y - p.y);
            if (dist <= DIAMETER * 0.9) {
              hitCell = { r, c };
              break;
            }
          }
          if (hitCell) break;
        }

        if (hitCell) {
          const shot = flyingBubble;
          flyingBubble = null;
          resolveLanding(shot, hitCell);
          break;
        }
      }
    }

    // Falling detached ornaments pop into sparkles when hitting bottom
    for (let i = fallingBubbles.length - 1; i >= 0; i--) {
      const fb = fallingBubbles[i];
      fb.vy += 680 * dt;
      fb.x += fb.vx * dt;
      fb.y += fb.vy * dt;
      if (fb.y >= H - 28) {
        const col = PALETTE[fb.colorIdx]?.main || "#ffd166";
        spawnPopParticles(fb.x, H - 30, col, 9);
        audio.playPop(Math.min(7, i % 7), 0.2);
        fallingBubbles.splice(i, 1);
      }
    }

    // Particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        particles.splice(i, 1);
        continue;
      }
      p.vy += 220 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Floating score texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        floatingTexts.splice(i, 1);
        continue;
      }
      ft.y -= 34 * dt;
    }

    if (shakeTime > 0) {
      shakeTime = Math.max(0, shakeTime - dt);
    }
  }

  // Drawing
  function drawOrnament(x, y, colorIdx, { special = null, power = null, t = 0 } = {}) {
    ctx.save();
    if (power) {
      const info = POWER_INFO[power];
      const pulse = 1 + Math.sin(t * 9) * 0.08;
      ctx.shadowColor = info.glow;
      ctx.shadowBlur = 16;

      if (power === "rainbow") {
        const grad = ctx.createRadialGradient(x - 6, y - 6, 3, x, y, R * pulse);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.35, "#ffd166");
        grad.addColorStop(0.68, "#ff595e");
        grad.addColorStop(1, "#5bc0ff");
        ctx.fillStyle = grad;
      } else {
        const grad = ctx.createRadialGradient(x - 6, y - 6, 2, x, y, R * pulse);
        grad.addColorStop(0, "#ffffff");
        grad.addColorStop(0.45, info.color);
        grad.addColorStop(1, "#1a1a1a");
        ctx.fillStyle = grad;
      }

      ctx.beginPath();
      ctx.arc(x, y, R - 1, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;

      ctx.font = "20px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(info.emoji, x, y + 1);
      ctx.restore();
      return;
    }

    const pal = PALETTE[colorIdx] || PALETTE[0];
    // Metallic cap at top
    ctx.fillStyle = "#e0c16c";
    ctx.fillRect(x - 4.5, y - R - 2, 9, 5);

    // Glossy sphere gradient
    const grad = ctx.createRadialGradient(x - R * 0.34, y - R * 0.34, 2, x, y, R);
    grad.addColorStop(0, "#ffffff");
    grad.addColorStop(0.28, pal.light);
    grad.addColorStop(0.7, pal.main);
    grad.addColorStop(1, pal.dark);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, R - 1.2, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rim
    ctx.strokeStyle = "rgba(255,255,255,0.22)";
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Specular highlight
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.beginPath();
    ctx.ellipse(x - R * 0.34, y - R * 0.34, 5.2, 2.8, -0.65, 0, Math.PI * 2);
    ctx.fill();

    // Embedded power-up glow icon
    if (special) {
      ctx.strokeStyle = "#ffe9a8";
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(x, y, R - 2.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.font = "16px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(POWER_INFO[special].emoji, x, y + 1);
    }

    ctx.restore();
  }

  function drawAimLine() {
    if (status !== "playing" || flyingBubble || !currentBubble) return;

    let x = SHOOTER_X;
    let y = SHOOTER_Y;
    let vx = Math.cos(aimAngle);
    let vy = Math.sin(aimAngle);
    const minX = BOARD_LEFT + R;
    const maxX = W - BOARD_LEFT - R;
    const step = 10;

    ctx.save();
    ctx.fillStyle = currentBubble.power ? "rgba(255, 233, 168, 0.85)" : "rgba(244, 250, 255, 0.65)";

    for (let i = 0; i < 42; i++) {
      x += vx * step;
      y += vy * step;
      if (x <= minX) {
        x = minX;
        vx = -vx;
      } else if (x >= maxX) {
        x = maxX;
        vx = -vx;
      }
      if (y <= TOP_OFFSET + R) break;

      // Stop preview at first bubble collision
      let hit = false;
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < rowCols(r); c++) {
          if (!grid[r][c]) continue;
          const p = cellCenter(r, c);
          if (Math.hypot(x - p.x, y - p.y) <= DIAMETER * 0.88) {
            hit = true;
            break;
          }
        }
        if (hit) break;
      }
      if (hit) break;

      if (i >= 2 && i % 2 === 0) {
        ctx.beginPath();
        ctx.arc(x, y, 2.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawBackgroundAndFrame() {
    // Soft evergreen top garland bar
    ctx.fillStyle = "rgba(255, 232, 163, 0.12)";
    ctx.fillRect(BOARD_LEFT, 0, W - BOARD_LEFT * 2, TOP_OFFSET);

    // Side rails
    ctx.strokeStyle = "rgba(255, 214, 122, 0.22)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(BOARD_LEFT, 0);
    ctx.lineTo(BOARD_LEFT, H);
    ctx.moveTo(W - BOARD_LEFT, 0);
    ctx.lineTo(W - BOARD_LEFT, H);
    ctx.stroke();

    // Danger line
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = "rgba(255, 95, 95, 0.42)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(BOARD_LEFT, DANGER_Y);
    ctx.lineTo(W - BOARD_LEFT, DANGER_Y);
    ctx.stroke();
    ctx.restore();
  }

  function drawShooter() {
    // Brass cannon base
    ctx.save();
    ctx.translate(SHOOTER_X, SHOOTER_Y);
    ctx.rotate(aimAngle + Math.PI / 2);

    ctx.fillStyle = "#5c341d";
    ctx.strokeStyle = "#ffd166";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-10, -40, 20, 42, 8);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Pedestal semicircle
    ctx.fillStyle = "#3a1f12";
    ctx.strokeStyle = "rgba(255, 209, 102, 0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(SHOOTER_X, H - 10, 44, Math.PI, 0);
    ctx.fill();
    ctx.stroke();

    // Current bubble
    if (currentBubble) {
      drawOrnament(SHOOTER_X, SHOOTER_Y, currentBubble.colorIdx, {
        power: currentBubble.power,
        t: visualTime
      });
    }

    // Next preview bubble
    if (nextBubble) {
      ctx.save();
      ctx.fillStyle = "rgba(255, 232, 163, 0.72)";
      ctx.font = "bold 10px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("NEXT", 58, H - 16);
      ctx.translate(58, H - 46);
      ctx.scale(0.76, 0.76);
      drawOrnament(0, 0, nextBubble.colorIdx, {
        power: nextBubble.power,
        t: visualTime
      });
      ctx.restore();
    }
  }

  function render() {
    ctx.clearRect(0, 0, W, H);

    ctx.save();
    if (shakeTime > 0) {
      const dx = (Math.random() - 0.5) * 2 * shakeMag;
      const dy = (Math.random() - 0.5) * 2 * shakeMag;
      ctx.translate(dx, dy);
    }

    drawBackgroundAndFrame();
    drawAimLine();

    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < rowCols(r); c++) {
        const b = grid[r]?.[c];
        if (!b) continue;
        const p = cellCenter(r, c);
        drawOrnament(p.x, p.y, b.colorIdx, { special: b.special, t: visualTime });
      }
    }

    if (flyingBubble) {
      drawOrnament(flyingBubble.x, flyingBubble.y, flyingBubble.colorIdx, {
        power: flyingBubble.power,
        t: visualTime
      });
    }

    for (const fb of fallingBubbles) {
      drawOrnament(fb.x, fb.y, fb.colorIdx, { t: visualTime });
    }

    drawShooter();

    // Particles
    for (const p of particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size * (0.4 + 0.6 * a), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating texts
    for (const ft of floatingTexts) {
      const a = Math.max(0, ft.life / ft.maxLife);
      ctx.globalAlpha = a;
      ctx.font = "bold 17px Georgia, serif";
      ctx.textAlign = "center";
      ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.lineWidth = 3;
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  function loop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    const dt = Math.min((timestamp - lastTime) / 1000, 0.05);
    lastTime = timestamp;
    visualTime += dt;

    updateAndDrawSnow(dt);
    if (status === "playing") {
      updatePhysics(dt);
    }
    render();
    requestAnimationFrame(loop);
  }

  // Events
  startBtn.addEventListener("click", startGame);
  restartBtn.addEventListener("click", startGame);
  swapBtn.addEventListener("click", swapBubbles);

  soundBtn.addEventListener("click", () => {
    const on = audio.toggle();
    soundBtn.setAttribute("aria-pressed", String(on));
    soundIcon.textContent = on ? "🔊" : "🔇";
  });

  puBtns.bomb.addEventListener("click", () => selectPowerUp("bomb"));
  puBtns.ice.addEventListener("click", () => selectPowerUp("ice"));
  puBtns.rainbow.addEventListener("click", () => selectPowerUp("rainbow"));

  // Aim while dragging, launch on pointerup (slide down onto cannon to cancel!)
  let isAimingPointer = false;
  let aimCancelled = false;

  function isInCancelZone(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    return Math.hypot(x - SHOOTER_X, y - SHOOTER_Y) < 42 || y > SHOOTER_Y + 18;
  }

  canvas.addEventListener("pointerdown", (e) => {
    if (e.button === 2) return;
    if (status !== "playing") return;
    e.preventDefault();
    audio.ensureContext();
    isAimingPointer = true;
    aimCancelled = isInCancelZone(e.clientX, e.clientY);
    if (!aimCancelled) updateAimFromPoint(e.clientX, e.clientY);
    if (canvas.setPointerCapture) {
      try { canvas.setPointerCapture(e.pointerId); } catch {}
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (status !== "playing") return;
    if (isAimingPointer) {
      aimCancelled = isInCancelZone(e.clientX, e.clientY);
      if (!aimCancelled) updateAimFromPoint(e.clientX, e.clientY);
    } else if (e.pointerType === "mouse") {
      updateAimFromPoint(e.clientX, e.clientY);
    }
  });

  const finishAimShot = (e) => {
    if (!isAimingPointer) return;
    isAimingPointer = false;
    if (status !== "playing") return;
    const cancel = aimCancelled || isInCancelZone(e.clientX, e.clientY);
    aimCancelled = false;
    if (!cancel) {
      updateAimFromPoint(e.clientX, e.clientY);
      shoot();
    }
  };
  canvas.addEventListener("pointerup", finishAimShot);
  canvas.addEventListener("pointercancel", () => {
    isAimingPointer = false;
    aimCancelled = false;
  });

  canvas.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    swapBubbles();
  });

  document.addEventListener("keydown", (e) => {
    const key = e.key.toLowerCase();
    if (key === " ") {
      e.preventDefault();
      if (status === "playing") swapBubbles();
    } else if (key === "1") {
      selectPowerUp("bomb");
    } else if (key === "2") {
      selectPowerUp("ice");
    } else if (key === "3") {
      selectPowerUp("rainbow");
    } else if (key === "r") {
      startGame();
    } else if (key === "arrowleft" || key === "a") {
      aimAngle = Math.max(-Math.PI + 0.16, aimAngle - 0.08);
    } else if (key === "arrowright" || key === "d") {
      aimAngle = Math.min(-0.16, aimAngle + 0.08);
    } else if (key === "arrowup" || key === "w") {
      shoot();
    }
  });

  window.addEventListener("resize", setupCanvases);

  // Boot
  setupCanvases();
  initGridForLevel(1);
  currentBubble = randomBubble();
  nextBubble = randomBubble();
  updateHud();
  requestAnimationFrame(loop);
})();
