(() => {
  const W = 540;
  const H = 580;

  const canvas = document.getElementById("snowman-canvas");
  const ctx = canvas.getContext("2d");
  const itemsGrid = document.getElementById("items-grid");
  const hintText = document.getElementById("hint-text");
  const surpriseBtn = document.getElementById("surprise-btn");
  const clearBtn = document.getElementById("clear-btn");
  const soundBtn = document.getElementById("sound-btn");

  const audio = new SnowmanAudio();

  // 40 delightful items (8 categories × 5 items each!)
  const CATALOG = {
    eyes: [
      { id: "coaleyes", name: "Coal Eyes", emoji: "⚫" },
      { id: "googly", name: "Googly Eyes", emoji: "👀" },
      { id: "wink", name: "Wink Eyes", emoji: "😉" },
      { id: "hearts", name: "Heart Eyes", emoji: "😍" },
      { id: "sunglasses", name: "Sunglasses", emoji: "😎" }
    ],
    noses: [
      { id: "carrot", name: "Carrot", emoji: "🥕" },
      { id: "rednose", name: "Red Nose", emoji: "🔴" },
      { id: "pinecone", name: "Pine Cone", emoji: "🌲" },
      { id: "buttonnose", name: "Button Nose", emoji: "🟣" },
      { id: "sticknose", name: "Stick Nose", emoji: "🌿" }
    ],
    mouths: [
      { id: "coalsmile", name: "Coal Smile", emoji: "🙂" },
      { id: "biggrin", name: "Big Grin", emoji: "😁" },
      { id: "tongue", name: "Silly Tongue", emoji: "😛" },
      { id: "surprised", name: "Ooh Face", emoji: "😮" },
      { id: "mustache", name: "Mustache", emoji: "🥸" }
    ],
    hats: [
      { id: "tophat", name: "Top Hat", emoji: "🎩" },
      { id: "santahat", name: "Santa Hat", emoji: "🎅" },
      { id: "beanie", name: "Beanie", emoji: "🧢" },
      { id: "crown", name: "Crown", emoji: "👑" },
      { id: "earmuffs", name: "Ear Muffs", emoji: "🎧" }
    ],
    scarves: [
      { id: "redscarf", name: "Red Scarf", emoji: "🧣" },
      { id: "greenscarf", name: "Green Scarf", emoji: "💚" },
      { id: "bluescarf", name: "Snow Scarf", emoji: "💙" },
      { id: "rainbowscarf", name: "Rainbow", emoji: "🌈" },
      { id: "bowtie", name: "Bow Tie", emoji: "🎀" }
    ],
    arms: [
      { id: "sticks", name: "Stick Arms", emoji: "🌿" },
      { id: "mittens", name: "Mittens", emoji: "🧤" },
      { id: "candycane", name: "Candy Cane", emoji: "🍬" },
      { id: "broom", name: "Broom", emoji: "🧹" },
      { id: "cocoa", name: "Hot Cocoa", emoji: "☕" }
    ],
    feet: [
      { id: "snowboots", name: "Snow Boots", emoji: "🥾" },
      { id: "rainboots", name: "Rain Boots", emoji: "🌧️" },
      { id: "slippers", name: "Slippers", emoji: "🥿" },
      { id: "skates", name: "Ice Skates", emoji: "⛸️" },
      { id: "clownshoes", name: "Silly Shoes", emoji: "🤡" }
    ],
    extras: [
      { id: "acorn", name: "Acorn", emoji: "🌰" },
      { id: "coal", name: "Coal", emoji: "⚫" },
      { id: "berry", name: "Berry", emoji: "🍒" },
      { id: "star", name: "Gold Star", emoji: "⭐" },
      { id: "holly", name: "Holly", emoji: "🍃" }
    ]
  };

  // Start with a completely blank snowman so kids can build everything!
  let activeCat = "eyes";
  let state = createBlankState();

  function createBlankState() {
    return {
      eyes: null,
      nose: null,
      mouth: null,
      hat: null,
      scarf: null,
      arms: null,
      feet: null,
      extras: []
    };
  }

  let bounce = 0;
  let giggleWiggle = 0;
  let sparkles = [];
  let snowflakes = [];
  let draggingExtra = null;
  let dragOffset = { x: 0, y: 0 };

  function setupSnow() {
    snowflakes = Array.from({ length: 48 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 2 + Math.random() * 3.5,
      vy: 20 + Math.random() * 35,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.45 + Math.random() * 0.5
    }));
  }

  function setupDpi() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function burst(x, y, colors = ["#ffd166", "#ff6b6b", "#52e58e", "#ffffff"], count = 14) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const spd = 45 + Math.random() * 95;
      sparkles.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 35,
        size: 4 + Math.random() * 5,
        life: 0.65 + Math.random() * 0.3,
        maxLife: 0.95,
        color: colors[i % colors.length]
      });
    }
  }

  function isItemSelected(cat, item) {
    if (cat === "eyes") return state.eyes === item.id;
    if (cat === "noses") return state.nose === item.id;
    if (cat === "mouths") return state.mouth === item.id;
    if (cat === "hats") return state.hat === item.id;
    if (cat === "scarves") return state.scarf === item.id;
    if (cat === "arms") return state.arms === item.id;
    if (cat === "feet") return state.feet === item.id;
    return false;
  }

  function renderPicker() {
    const list = CATALOG[activeCat];
    itemsGrid.innerHTML = "";

    for (const item of list) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "item-btn" + (isItemSelected(activeCat, item) ? " selected" : "");
      btn.innerHTML = `
        <span class="item-emoji" aria-hidden="true">${item.emoji}</span>
        <span class="item-name">${item.name}</span>
      `;
      btn.addEventListener("click", () => selectItem(activeCat, item));
      itemsGrid.appendChild(btn);
    }

    if (activeCat === "extras") {
      hintText.textContent = "Tap an extra to pop it on! You can drag extras anywhere on the snowman!";
    } else {
      hintText.textContent = "Tap any picture to put it on the blank snowman! Tap the snowman to giggle!";
    }
  }

  function selectItem(cat, item) {
    audio.ensure();
    bounce = 1.0;

    if (cat === "eyes") {
      state.eyes = state.eyes === item.id ? null : item.id;
      burst(270, 178);
      audio.playPop(1.3);
    } else if (cat === "noses") {
      state.nose = state.nose === item.id ? null : item.id;
      burst(276, 195);
      audio.playPop(1.22);
    } else if (cat === "mouths") {
      state.mouth = state.mouth === item.id ? null : item.id;
      burst(270, 214);
      audio.playPop(1.1);
    } else if (cat === "hats") {
      state.hat = state.hat === item.id ? null : item.id;
      burst(270, 128);
      audio.playPop(1.15);
    } else if (cat === "scarves") {
      state.scarf = state.scarf === item.id ? null : item.id;
      burst(270, 245);
      audio.playPop(1.0);
    } else if (cat === "arms") {
      state.arms = state.arms === item.id ? null : item.id;
      burst(175, 295);
      burst(365, 295);
      audio.playPop(0.95);
    } else if (cat === "feet") {
      state.feet = state.feet === item.id ? null : item.id;
      burst(235, 492);
      burst(305, 492);
      audio.playPop(0.85);
    } else if (cat === "extras") {
      if (state.extras.length >= 16) state.extras.shift();
      const ex = 270 + (Math.random() - 0.5) * 110;
      const ey = 285 + Math.random() * 145;
      state.extras.push({ id: item.id, x: ex, y: ey });
      burst(ex, ey);
      audio.playPop(1.4);
    }

    renderPicker();
  }

  function randomizeSnowman() {
    audio.ensure();
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].id;
    state.eyes = pick(CATALOG.eyes);
    state.nose = pick(CATALOG.noses);
    state.mouth = pick(CATALOG.mouths);
    state.hat = pick(CATALOG.hats);
    state.scarf = pick(CATALOG.scarves);
    state.arms = pick(CATALOG.arms);
    state.feet = pick(CATALOG.feet);

    const extraSpots = [
      [270, 296], [270, 336], [270, 392], [270, 434]
    ];
    state.extras = extraSpots.map(([x, y]) => ({
      id: pick(CATALOG.extras),
      x: x + (Math.random() - 0.5) * 16,
      y
    }));

    bounce = 1.25;
    giggleWiggle = 1.0;
    burst(270, 280, ["#ffd166", "#ff6b6b", "#52e58e", "#6ec6ff", "#ffffff"], 26);
    audio.playSparkle();
    renderPicker();
  }

  function clearSnowman() {
    audio.ensure();
    state = createBlankState();
    bounce = 0.8;
    audio.playClear();
    renderPicker();
  }

  // Drawing functions
  function drawBackground(t) {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, "#6fbef0");
    sky.addColorStop(0.62, "#c6e9ff");
    sky.addColorStop(1, "#eaf7ff");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.fillStyle = "rgba(255, 240, 140, 0.35)";
    ctx.beginPath();
    ctx.arc(462, 74, 52 + Math.sin(t * 2) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe066";
    ctx.beginPath();
    ctx.arc(462, 74, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const drawPine = (x, baseY, s) => {
      ctx.fillStyle = "#3a8f5c";
      ctx.beginPath();
      ctx.moveTo(x, baseY - 120 * s);
      ctx.lineTo(x - 42 * s, baseY);
      ctx.lineTo(x + 42 * s, baseY);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.moveTo(x, baseY - 120 * s);
      ctx.lineTo(x - 16 * s, baseY - 78 * s);
      ctx.lineTo(x + 16 * s, baseY - 78 * s);
      ctx.closePath();
      ctx.fill();
    };
    drawPine(66, 468, 1.0);
    drawPine(124, 466, 0.72);
    drawPine(430, 466, 0.8);
    drawPine(486, 468, 1.05);

    ctx.fillStyle = "#dceeff";
    ctx.beginPath();
    ctx.ellipse(270, 560, 420, 130, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(270, 578, 390, 118, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(110, 160, 200, 0.35)";
    ctx.beginPath();
    ctx.ellipse(270, 496, 108, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawFeet() {
    if (!state.feet) return;
    const drawPair = (fn) => {
      ctx.save(); fn(224, 488, -1); ctx.restore();
      ctx.save(); fn(316, 488, 1); ctx.restore();
    };

    if (state.feet === "snowboots") {
      drawPair((x, y, d) => {
        ctx.fillStyle = "#6c4a2e";
        ctx.beginPath();
        ctx.roundRect(x - 24, y - 34, 48, 36, 12);
        ctx.fill();
        ctx.fillStyle = "#fffaf4";
        ctx.fillRect(x - 26, y - 38, 52, 12);
        ctx.fillStyle = "#3a2515";
        ctx.beginPath();
        ctx.roundRect(x - 24 + d * 8, y - 8, 56, 16, 8);
        ctx.fill();
      });
    } else if (state.feet === "rainboots") {
      drawPair((x, y, d) => {
        ctx.fillStyle = "#e03e3e";
        ctx.beginPath();
        ctx.roundRect(x - 20, y - 42, 40, 44, 10);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect(x - 20 + d * 10, y - 12, 52, 18, 9);
        ctx.fill();
        ctx.fillStyle = "#ffd166";
        ctx.fillRect(x - 20, y - 42, 40, 8);
      });
    } else if (state.feet === "slippers") {
      drawPair((x, y, d) => {
        ctx.fillStyle = "#ff85a1";
        ctx.beginPath();
        ctx.ellipse(x + d * 10, y - 6, 30, 17, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(x + d * 24, y - 16, 9, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (state.feet === "skates") {
      drawPair((x, y, d) => {
        ctx.strokeStyle = "#8aa7be";
        ctx.lineWidth = 5;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x - 26, y + 10);
        ctx.lineTo(x + 28, y + 10);
        ctx.quadraticCurveTo(x + 38 * d + (d < 0 ? 4 : 0), y + 10, x + 36 * d, y);
        ctx.stroke();
        ctx.fillStyle = "#f4faff";
        ctx.strokeStyle = "#95b8d1";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(x - 18, y - 34, 36, 38, 9);
        ctx.fill();
        ctx.stroke();
      });
    } else if (state.feet === "clownshoes") {
      drawPair((x, y, d) => {
        ctx.fillStyle = "#ffd166";
        ctx.strokeStyle = "#e03e3e";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(x + d * 18, y - 4, 42, 18, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = "#e03e3e";
        ctx.beginPath();
        ctx.arc(x + d * 42, y - 10, 10, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }

  function drawArms() {
    if (!state.arms) return;
    ctx.save();
    ctx.lineCap = "round";

    const drawStick = (side) => {
      ctx.strokeStyle = "#6e4321";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(270 + side * 66, 294);
      ctx.lineTo(270 + side * 155, 250);
      ctx.stroke();
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(270 + side * 124, 265);
      ctx.lineTo(270 + side * 144, 228);
      ctx.moveTo(270 + side * 134, 260);
      ctx.lineTo(270 + side * 165, 268);
      ctx.stroke();
    };

    if (state.arms === "sticks") {
      drawStick(-1);
      drawStick(1);
    } else if (state.arms === "mittens") {
      drawStick(-1);
      drawStick(1);
      for (const side of [-1, 1]) {
        ctx.fillStyle = "#e03e3e";
        ctx.beginPath();
        ctx.ellipse(270 + side * 156, 248, 22, 18, side * -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#fffaf4";
        ctx.beginPath();
        ctx.arc(270 + side * 140, 256, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (state.arms === "candycane") {
      for (const side of [-1, 1]) {
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.moveTo(270 + side * 66, 294);
        ctx.lineTo(270 + side * 152, 244);
        ctx.stroke();
        ctx.strokeStyle = "#e03131";
        ctx.setLineDash([12, 12]);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    } else if (state.arms === "broom") {
      drawStick(-1);
      drawStick(1);
      ctx.strokeStyle = "#a66c36";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(426, 165);
      ctx.lineTo(426, 465);
      ctx.stroke();
      ctx.fillStyle = "#f2c14e";
      ctx.beginPath();
      ctx.moveTo(400, 445);
      ctx.lineTo(452, 445);
      ctx.lineTo(466, 495);
      ctx.lineTo(386, 495);
      ctx.closePath();
      ctx.fill();
    } else if (state.arms === "cocoa") {
      drawStick(-1);
      drawStick(1);
      ctx.fillStyle = "#e03e3e";
      ctx.beginPath();
      ctx.roundRect(408, 224, 38, 38, 7);
      ctx.fill();
      ctx.strokeStyle = "#e03e3e";
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(446, 242, 10, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      ctx.fillStyle = "#6e3c1f";
      ctx.fillRect(412, 226, 30, 6);
    }

    ctx.restore();
  }

  function drawSnowmanBody() {
    const drawSnowball = (x, y, r) => {
      const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.76, "#f4f9ff");
      grad.addColorStop(1, "#cfe3f5");
      ctx.fillStyle = grad;
      ctx.strokeStyle = "#b8d4ec";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };

    drawSnowball(270, 405, 92);
    drawSnowball(270, 296, 68);
    drawSnowball(270, 194, 52);
  }

  function drawScarf() {
    if (!state.scarf) return;
    ctx.save();
    if (state.scarf === "bowtie") {
      ctx.fillStyle = "#e03131";
      ctx.beginPath();
      ctx.moveTo(270, 242);
      ctx.lineTo(234, 224);
      ctx.lineTo(234, 260);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(270, 242);
      ctx.lineTo(306, 224);
      ctx.lineTo(306, 260);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.arc(270, 242, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    const styles = {
      redscarf: ["#e03131", "#ffd166"],
      greenscarf: ["#2b9348", "#c7f9cc"],
      bluescarf: ["#2196f3", "#e3f2fd"],
      rainbowscarf: ["#ff595e", "#ffd166"]
    };
    const [mainCol, stripeCol] = styles[state.scarf] || styles.redscarf;

    ctx.fillStyle = mainCol;
    ctx.beginPath();
    ctx.roundRect(292, 236, 30, 88, 10);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(212, 226, 116, 28, 14);
    ctx.fill();

    ctx.fillStyle = stripeCol;
    if (state.scarf === "rainbowscarf") {
      const rcols = ["#ff595e", "#ffca3a", "#8ac926", "#1982c4", "#6a4c93"];
      rcols.forEach((c, i) => {
        ctx.fillStyle = c;
        ctx.fillRect(220 + i * 20, 226, 20, 28);
      });
    } else {
      ctx.fillRect(236, 226, 12, 28);
      ctx.fillRect(268, 226, 12, 28);
      ctx.fillRect(292, 266, 30, 10);
      ctx.fillRect(292, 294, 30, 10);
    }
    ctx.restore();
  }

  function drawEyes() {
    if (!state.eyes) return;
    ctx.save();
    if (state.eyes === "coaleyes") {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(250, 179, 7, 0, Math.PI * 2);
      ctx.arc(290, 179, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(248, 177, 2.2, 0, Math.PI * 2);
      ctx.arc(288, 177, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.eyes === "googly") {
      for (const [ex, py] of [[250, 179], [290, 179]]) {
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#334155";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(ex, py, 11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.arc(254, 182, 5.5, 0, Math.PI * 2);
      ctx.arc(286, 175, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.eyes === "wink") {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(250, 179, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(248, 177, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(290, 182, 9, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    } else if (state.eyes === "hearts") {
      const drawHeart = (x, y, s) => {
        ctx.fillStyle = "#e03131";
        ctx.beginPath();
        ctx.moveTo(x, y + s * 0.6);
        ctx.bezierCurveTo(x - s * 1.2, y - s * 0.2, x - s * 0.6, y - s * 1.1, x, y - s * 0.35);
        ctx.bezierCurveTo(x + s * 0.6, y - s * 1.1, x + s * 1.2, y - s * 0.2, x, y + s * 0.6);
        ctx.fill();
      };
      drawHeart(250, 180, 11);
      drawHeart(290, 180, 11);
    } else if (state.eyes === "sunglasses") {
      ctx.fillStyle = "#111827";
      ctx.beginPath();
      ctx.roundRect(230, 168, 36, 22, 7);
      ctx.roundRect(274, 168, 36, 22, 7);
      ctx.fill();
      ctx.fillRect(264, 175, 12, 5);
      ctx.fillStyle = "rgba(255,255,255,0.28)";
      ctx.fillRect(236, 172, 12, 5);
      ctx.fillRect(280, 172, 12, 5);
    }
    ctx.restore();
  }

  function drawMouth() {
    if (!state.mouth) return;
    ctx.save();
    if (state.mouth === "coalsmile") {
      ctx.fillStyle = "#1e293b";
      for (const [mx, my] of [[248, 212], [259, 218], [270, 220], [281, 218], [292, 212]]) {
        ctx.beginPath();
        ctx.arc(mx, my, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (state.mouth === "biggrin") {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(270, 208, 20, 0, Math.PI);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(256, 208, 28, 7);
    } else if (state.mouth === "tongue") {
      ctx.strokeStyle = "#1e293b";
      ctx.lineWidth = 4.5;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.arc(270, 206, 18, 0.2, Math.PI - 0.2);
      ctx.stroke();
      ctx.fillStyle = "#ff5d8f";
      ctx.beginPath();
      ctx.ellipse(276, 224, 8, 10, 0.15, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.mouth === "surprised") {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.ellipse(270, 216, 10, 12, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.mouth === "mustache") {
      ctx.fillStyle = "#4b2c1a";
      ctx.beginPath();
      ctx.ellipse(255, 210, 18, 8, -0.22, 0, Math.PI * 2);
      ctx.ellipse(285, 210, 18, 8, 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawNose() {
    if (!state.nose) return;
    ctx.save();
    if (state.nose === "carrot") {
      ctx.fillStyle = "#ff7b1c";
      ctx.beginPath();
      ctx.moveTo(270, 188);
      ctx.lineTo(318, 196);
      ctx.lineTo(270, 203);
      ctx.closePath();
      ctx.fill();
    } else if (state.nose === "rednose") {
      ctx.fillStyle = "#e03131";
      ctx.beginPath();
      ctx.arc(270, 195, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.6)";
      ctx.beginPath();
      ctx.arc(266, 191, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.nose === "pinecone") {
      ctx.fillStyle = "#7f4f24";
      ctx.beginPath();
      ctx.ellipse(278, 195, 18, 9, 0.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#b08968";
      ctx.lineWidth = 2;
      ctx.stroke();
    } else if (state.nose === "buttonnose") {
      ctx.fillStyle = "#8b5cf6";
      ctx.strokeStyle = "#5b21b6";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(270, 195, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(267, 195, 1.8, 0, Math.PI * 2);
      ctx.arc(273, 195, 1.8, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.nose === "sticknose") {
      ctx.strokeStyle = "#6e4321";
      ctx.lineWidth = 7;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(270, 195);
      ctx.lineTo(312, 190);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHat() {
    if (!state.hat) return;
    ctx.save();
    if (state.hat === "tophat") {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.roundRect(210, 138, 120, 16, 8);
      ctx.fill();
      ctx.beginPath();
      ctx.roundRect(232, 78, 76, 66, 8);
      ctx.fill();
      ctx.fillStyle = "#e03131";
      ctx.fillRect(232, 122, 76, 14);
    } else if (state.hat === "santahat") {
      ctx.fillStyle = "#e03131";
      ctx.beginPath();
      ctx.moveTo(218, 152);
      ctx.lineTo(322, 152);
      ctx.lineTo(298, 86);
      ctx.lineTo(234, 108);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.roundRect(212, 140, 116, 20, 10);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(302, 86, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.hat === "beanie") {
      ctx.fillStyle = "#2b9348";
      ctx.beginPath();
      ctx.arc(270, 152, 52, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = "#ffd166";
      ctx.beginPath();
      ctx.roundRect(214, 142, 112, 18, 9);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(270, 96, 14, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.hat === "crown") {
      ctx.fillStyle = "#ffd166";
      ctx.strokeStyle = "#d49b00";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(228, 148);
      ctx.lineTo(228, 100);
      ctx.lineTo(250, 122);
      ctx.lineTo(270, 90);
      ctx.lineTo(290, 122);
      ctx.lineTo(312, 100);
      ctx.lineTo(312, 148);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#e03131";
      ctx.beginPath();
      ctx.arc(270, 134, 6, 0, Math.PI * 2);
      ctx.fill();
    } else if (state.hat === "earmuffs") {
      ctx.strokeStyle = "#e03131";
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(270, 184, 58, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.fillStyle = "#ff6b9d";
      ctx.beginPath();
      ctx.arc(216, 190, 20, 0, Math.PI * 2);
      ctx.arc(324, 190, 20, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawExtra(ex) {
    ctx.save();
    ctx.translate(ex.x, ex.y);
    if (ex.id === "acorn") {
      ctx.fillStyle = "#b07d4f";
      ctx.beginPath();
      ctx.ellipse(0, 4, 12, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#5c3a21";
      ctx.beginPath();
      ctx.arc(0, -4, 13, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(-2, -20, 4, 7);
    } else if (ex.id === "coal") {
      ctx.fillStyle = "#1e293b";
      ctx.beginPath();
      ctx.arc(0, 0, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.beginPath();
      ctx.arc(-3, -3, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (ex.id === "berry") {
      ctx.fillStyle = "#e03131";
      ctx.beginPath();
      ctx.arc(0, 0, 10.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.45)";
      ctx.beginPath();
      ctx.arc(-3, -3, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (ex.id === "star") {
      ctx.fillStyle = "#ffd166";
      ctx.strokeStyle = "#d99100";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 14 : 6;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (ex.id === "holly") {
      ctx.fillStyle = "#2b9348";
      ctx.beginPath();
      ctx.ellipse(-9, 0, 11, 6, -0.35, 0, Math.PI * 2);
      ctx.ellipse(9, 0, 11, 6, 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e03131";
      ctx.beginPath();
      ctx.arc(0, -1, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  let visualTime = 0, lastTs = 0;

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    visualTime += dt;

    if (bounce > 0) bounce = Math.max(0, bounce - dt * 3.8);
    if (giggleWiggle > 0) giggleWiggle = Math.max(0, giggleWiggle - dt * 2.2);

    drawBackground(visualTime);

    ctx.save();
    const scaleY = 1 + Math.sin(bounce * Math.PI) * 0.08;
    const scaleX = 1 - Math.sin(bounce * Math.PI) * 0.05;
    const wiggle = Math.sin(visualTime * 18) * giggleWiggle * 0.06;
    ctx.translate(270, 495);
    ctx.rotate(wiggle);
    ctx.scale(scaleX, scaleY);
    ctx.translate(-270, -495);

    drawArms();
    drawFeet();
    drawSnowmanBody();
    for (const ex of state.extras) drawExtra(ex);
    drawScarf();
    drawMouth();
    drawEyes();
    drawNose();
    drawHat();
    ctx.restore();

    for (let i = sparkles.length - 1; i >= 0; i--) {
      const sp = sparkles[i];
      sp.life -= dt;
      if (sp.life <= 0) {
        sparkles.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
      sp.vy += 120 * dt;
      ctx.globalAlpha = sp.life / sp.maxLife;
      ctx.fillStyle = sp.color;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.size * (sp.life / sp.maxLife), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    for (const s of snowflakes) {
      s.y += s.vy * dt;
      s.phase += dt * 1.4;
      if (s.y > H + 8) {
        s.y = -8;
        s.x = Math.random() * W;
      }
      ctx.fillStyle = `rgba(255, 255, 255, ${s.alpha})`;
      ctx.beginPath();
      ctx.arc(s.x + Math.sin(s.phase) * 14, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }

    requestAnimationFrame(loop);
  }

  function canvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  canvas.addEventListener("pointerdown", (e) => {
    audio.ensure();
    const p = canvasPos(e);
    for (let i = state.extras.length - 1; i >= 0; i--) {
      const ex = state.extras[i];
      if (Math.hypot(p.x - ex.x, p.y - ex.y) <= 28) {
        draggingExtra = ex;
        dragOffset = { x: ex.x - p.x, y: ex.y - p.y };
        audio.playPop(1.25);
        return;
      }
    }
    bounce = 1.0;
    giggleWiggle = 1.0;
    burst(p.x, p.y, ["#ffd166", "#ff85a1", "#ffffff"], 14);
    audio.playGiggle();
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!draggingExtra) return;
    const p = canvasPos(e);
    draggingExtra.x = Math.max(40, Math.min(W - 40, p.x + dragOffset.x));
    draggingExtra.y = Math.max(60, Math.min(H - 50, p.y + dragOffset.y));
  });

  const endDrag = () => { draggingExtra = null; };
  canvas.addEventListener("pointerup", endDrag);
  canvas.addEventListener("pointercancel", endDrag);
  canvas.addEventListener("pointerleave", endDrag);

  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      audio.ensure();
      activeCat = tab.dataset.cat;
      document.querySelectorAll(".tab").forEach((t) => {
        const isOn = t === tab;
        t.classList.toggle("active", isOn);
        t.setAttribute("aria-selected", String(isOn));
      });
      audio.playPop(1.05);
      renderPicker();
    });
  });

  surpriseBtn.addEventListener("click", randomizeSnowman);
  clearBtn.addEventListener("click", clearSnowman);
  soundBtn.addEventListener("click", () => {
    const on = audio.toggle();
    soundBtn.setAttribute("aria-pressed", String(on));
    soundBtn.textContent = on ? "🔊" : "🔇";
  });

  setupDpi();
  setupSnow();
  renderPicker();
  requestAnimationFrame(loop);
})();
