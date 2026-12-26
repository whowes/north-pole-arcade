/**
 * Upgraded WebGL 3D Engine for Snowball Valley 3D:
 * - Procedural mipmapped textures (sparkling snow, pine foliage, cedar logs, alpine rock, snow bricks)
 * - Golden-hour alpine sky dome + glowing sun disc
 * - Warm point-light glow from cabin & candy-cane lamps
 * - Fresnel icy rim lighting + crisp distance fog
 * - Soft ground contact shadow helper
 */
const Mat4 = {
  create() {
    return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  },
  perspective(out, fovy, aspect, near, far) {
    const f = 1.0 / Math.tan(fovy / 2);
    out.fill(0);
    out[0] = f / aspect;
    out[5] = f;
    out[10] = (far + near) / (near - far);
    out[11] = -1;
    out[14] = (2 * far * near) / (near - far);
    return out;
  },
  translate(out, a, x, y, z) {
    out.set(a);
    out[12] = a[0] * x + a[4] * y + a[8] * z + a[12];
    out[13] = a[1] * x + a[5] * y + a[9] * z + a[13];
    out[14] = a[2] * x + a[6] * y + a[10] * z + a[14];
    out[15] = a[3] * x + a[7] * y + a[11] * z + a[15];
    return out;
  },
  rotateY(out, a, rad) {
    const s = Math.sin(rad), c = Math.cos(rad);
    const a00 = a[0], a01 = a[1], a02 = a[2], a03 = a[3];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    out.set(a);
    out[0] = a00 * c - a20 * s;
    out[1] = a01 * c - a21 * s;
    out[2] = a02 * c - a22 * s;
    out[3] = a03 * c - a23 * s;
    out[8] = a00 * s + a20 * c;
    out[9] = a01 * s + a21 * c;
    out[10] = a02 * s + a22 * c;
    out[11] = a03 * s + a23 * c;
    return out;
  },
  rotateX(out, a, rad) {
    const s = Math.sin(rad), c = Math.cos(rad);
    const a10 = a[4], a11 = a[5], a12 = a[6], a13 = a[7];
    const a20 = a[8], a21 = a[9], a22 = a[10], a23 = a[11];
    out.set(a);
    out[4] = a10 * c + a20 * s;
    out[5] = a11 * c + a21 * s;
    out[6] = a12 * c + a22 * s;
    out[7] = a13 * c + a23 * s;
    out[8] = a20 * c - a10 * s;
    out[9] = a21 * c - a11 * s;
    out[10] = a22 * c - a12 * s;
    out[11] = a23 * c - a13 * s;
    return out;
  },
  fromTransform(out, x, y, z, yaw = 0, pitch = 0, sx = 1, sy = 1, sz = 1) {
    const cy = Math.cos(yaw), syw = Math.sin(yaw);
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    out[0] = cy * sx; out[1] = 0; out[2] = -syw * sx; out[3] = 0;
    out[4] = syw * sp * sy; out[5] = cp * sy; out[6] = cy * sp * sy; out[7] = 0;
    out[8] = syw * cp * sz; out[9] = -sp * sz; out[10] = cy * cp * sz; out[11] = 0;
    out[12] = x; out[13] = y; out[14] = z; out[15] = 1;
    return out;
  },
  lookView(out, eyeX, eyeY, eyeZ, yaw, pitch) {
    const id = Mat4.create();
    Mat4.rotateX(out, id, -pitch);
    Mat4.rotateY(out, out, -yaw);
    Mat4.translate(out, out, -eyeX, -eyeY, -eyeZ);
    return out;
  }
};

class Engine3D {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas.getContext("webgl", { antialias: true, alpha: false });
    if (!this.gl) {
      throw new Error("WebGL is not supported in this browser.");
    }

    const gl = this.gl;
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    this.fogColor = [0.76, 0.85, 0.94];
    this.proj = Mat4.create();
    this.view = Mat4.create();
    this.model = Mat4.create();

    this.initShaders();
    this.textures = {
      white: this.createSolidTexture(255, 255, 255),
      snow: this.createSnowTexture(),
      pine: this.createPineTexture(),
      wood: this.createWoodTexture(),
      bark: this.createBarkTexture(),
      brick: this.createSnowBrickTexture(),
      shadow: this.createShadowTexture(),
      sky: this.createSkyTexture()
    };

    this.meshes = {
      box: this.uploadMesh(this.buildBox()),
      cone: this.uploadMesh(this.buildCone(14)),
      cylinder: this.uploadMesh(this.buildCylinder(14)),
      sphere: this.uploadMesh(this.buildSphere(14, 10)),
      disc: this.uploadMesh(this.buildDisc(16)),
      skyDome: this.uploadMesh(this.buildSkyDome(24, 14))
    };

    this.resize();
  }

  initShaders() {
    const gl = this.gl;
    const vsSrc = `
      attribute vec3 aPos;
      attribute vec3 aNorm;
      attribute vec3 aColor;
      attribute vec2 aUv;

      uniform mat4 uModel;
      uniform mat4 uView;
      uniform mat4 uProj;
      uniform vec3 uColorMult;

      varying vec3 vWorldPos;
      varying vec3 vNorm;
      varying vec3 vColor;
      varying vec2 vUv;

      void main() {
        vec4 wp = uModel * vec4(aPos, 1.0);
        vWorldPos = wp.xyz;
        vNorm = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNorm);
        vColor = aColor * uColorMult;
        vUv = aUv;
        gl_Position = uProj * uView * wp;
      }
    `;

    const fsSrc = `
      precision mediump float;

      varying vec3 vWorldPos;
      varying vec3 vNorm;
      varying vec3 vColor;
      varying vec2 vUv;

      uniform sampler2D uTex;
      uniform vec3 uCamPos;
      uniform vec3 uSunDir;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform float uEmissive;
      uniform float uAlpha;
      uniform float uUvScale;
      uniform float uIsSky;

      void main() {
        vec4 texSample = texture2D(uTex, vUv * uUvScale);
        if (uIsSky > 0.5) {
          gl_FragColor = vec4(texSample.rgb, 1.0);
          return;
        }

        vec3 baseCol = vColor * texSample.rgb;
        vec3 n = normalize(vNorm);
        vec3 lightDir = normalize(uSunDir);

        // Warm winter sun + cool sky/snow bounce
        float diff = max(dot(n, lightDir), 0.0);
        float hemi = n.y * 0.5 + 0.5;
        vec3 ambient = mix(vec3(0.32, 0.42, 0.58), vec3(0.76, 0.84, 0.96), hemi) * 0.7;
        vec3 sunLight = vec3(1.0, 0.93, 0.80) * diff * 0.82;

        // Crisp snow specular & subtle icy Fresnel rim
        vec3 viewDir = normalize(uCamPos - vWorldPos);
        vec3 halfDir = normalize(lightDir + viewDir);
        float spec = pow(max(dot(n, halfDir), 0.0), 36.0) * 0.24;
        float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 3.2) * 0.14;

        // Warm cozy glow cast from cabin / central path
        float dCabin = length(vWorldPos.xz - vec2(0.0, -18.5));
        float warmGlow = exp(-dCabin * 0.095) * 0.24 * max(n.y * 0.5 + 0.5, 0.2);

        vec3 lit = baseCol * (ambient + sunLight) + vec3(1.0, 0.78, 0.42) * warmGlow + vec3(spec) + vec3(0.78, 0.9, 1.0) * rim;
        vec3 col = mix(lit, baseCol * 1.18, uEmissive);

        float dist = length(vWorldPos - uCamPos);
        float fogFactor = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
        fogFactor = clamp(fogFactor, 0.0, 1.0);
        col = mix(col, uFogColor, fogFactor * (1.0 - uEmissive * 0.7));

        gl_FragColor = vec4(col, uAlpha * texSample.a);
      }
    `;

    const compile = (type, src) => {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(sh));
      }
      return sh;
    };

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSrc));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      throw new Error(gl.getProgramInfoLog(prog));
    }
    gl.useProgram(prog);
    this.program = prog;

    this.loc = {
      aPos: gl.getAttribLocation(prog, "aPos"),
      aNorm: gl.getAttribLocation(prog, "aNorm"),
      aColor: gl.getAttribLocation(prog, "aColor"),
      aUv: gl.getAttribLocation(prog, "aUv"),
      uModel: gl.getUniformLocation(prog, "uModel"),
      uView: gl.getUniformLocation(prog, "uView"),
      uProj: gl.getUniformLocation(prog, "uProj"),
      uColorMult: gl.getUniformLocation(prog, "uColorMult"),
      uTex: gl.getUniformLocation(prog, "uTex"),
      uCamPos: gl.getUniformLocation(prog, "uCamPos"),
      uSunDir: gl.getUniformLocation(prog, "uSunDir"),
      uFogColor: gl.getUniformLocation(prog, "uFogColor"),
      uFogDensity: gl.getUniformLocation(prog, "uFogDensity"),
      uEmissive: gl.getUniformLocation(prog, "uEmissive"),
      uAlpha: gl.getUniformLocation(prog, "uAlpha"),
      uUvScale: gl.getUniformLocation(prog, "uUvScale"),
      uIsSky: gl.getUniformLocation(prog, "uIsSky")
    };

    gl.uniform1i(this.loc.uTex, 0);
    gl.uniform3f(this.loc.uSunDir, 0.52, 0.62, 0.58);
    gl.uniform3fv(this.loc.uFogColor, this.fogColor);
    gl.uniform1f(this.loc.uFogDensity, 0.0095);
  }

  // Procedural Canvas Textures
  makeTextureFromCanvas(c, wrapRepeat = true) {
    const gl = this.gl;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrapRepeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrapRepeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    return tex;
  }

  createSolidTexture(r, g, b) {
    const c = document.createElement("canvas");
    c.width = 4; c.height = 4;
    const ctx = c.getContext("2d");
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(0, 0, 4, 4);
    return this.makeTextureFromCanvas(c);
  }

  createSnowTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#eef4fa";
    ctx.fillRect(0, 0, 256, 256);

    // Soft windblown drifts
    for (let i = 0; i < 420; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const rx = 10 + Math.random() * 28;
      const ry = 4 + Math.random() * 12;
      ctx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.28)" : "rgba(195,216,238,0.2)";
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crisp sunlit snow sparkles
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 4 === 0 ? "rgba(255,255,255,0.95)" : "rgba(220,235,250,0.45)";
      ctx.fillRect(Math.random() * 256, Math.random() * 256, 1.8, 1.8);
    }
    return this.makeTextureFromCanvas(c);
  }

  createPineTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#18472e";
    ctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1600; i++) {
      const x = Math.random() * 256;
      const y = Math.random() * 256;
      const len = 5 + Math.random() * 10;
      const ang = Math.PI * 0.3 + Math.random() * 1.2;
      ctx.strokeStyle = i % 10 === 0 ? "rgba(235,246,255,0.55)" : i % 2 === 0 ? "#246640" : "#0f3320";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
      ctx.stroke();
    }
    return this.makeTextureFromCanvas(c);
  }

  createWoodTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 256;
    const ctx = c.getContext("2d");
    const planks = 8;
    const ph = 256 / planks;
    for (let i = 0; i < planks; i++) {
      ctx.fillStyle = i % 2 === 0 ? "#8a4e26" : "#7a4420";
      ctx.fillRect(0, i * ph, 256, ph);
      // Wood grain lines
      for (let g = 0; g < 18; g++) {
        ctx.strokeStyle = `rgba(55, 28, 12, ${0.15 + Math.random() * 0.2})`;
        ctx.lineWidth = 1.5;
        const gy = i * ph + Math.random() * ph;
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(256, gy + (Math.random() - 0.5) * 4);
        ctx.stroke();
      }
      // Chinking shadow between logs
      ctx.fillStyle = "#3c1f0c";
      ctx.fillRect(0, i * ph, 256, 3.5);
      ctx.fillStyle = "rgba(255,215,170,0.12)";
      ctx.fillRect(0, i * ph + 3.5, 256, 2);
    }
    return this.makeTextureFromCanvas(c);
  }

  createBarkTexture() {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#4d311f";
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = i % 2 === 0 ? "rgba(35,18,8,0.45)" : "rgba(110,72,44,0.3)";
      ctx.fillRect(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 5, 14 + Math.random() * 24);
    }
    return this.makeTextureFromCanvas(c);
  }

  createSnowBrickTexture() {
    const c = document.createElement("canvas");
    c.width = 256; c.height = 128;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#e8f2fc";
    ctx.fillRect(0, 0, 256, 128);
    const rows = 4;
    const rh = 128 / rows;
    const bw = 64;
    ctx.strokeStyle = "rgba(130,165,205,0.48)";
    ctx.lineWidth = 3;
    for (let r = 0; r < rows; r++) {
      const off = r % 2 === 0 ? 0 : 32;
      for (let x = -32; x < 288; x += bw) {
        ctx.strokeRect(x + off, r * rh, bw, rh);
        ctx.fillStyle = "rgba(255,255,255,0.35)";
        ctx.fillRect(x + off + 3, r * rh + 3, bw - 6, 4);
      }
    }
    return this.makeTextureFromCanvas(c);
  }

  createShadowTexture() {
    const c = document.createElement("canvas");
    c.width = 128; c.height = 128;
    const ctx = c.getContext("2d");
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
    g.addColorStop(0, "rgba(20, 42, 74, 0.52)");
    g.addColorStop(0.55, "rgba(35, 62, 98, 0.25)");
    g.addColorStop(1, "rgba(35, 62, 98, 0.0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return this.makeTextureFromCanvas(c, false);
  }

  createSkyTexture() {
    const c = document.createElement("canvas");
    c.width = 512; c.height = 256;
    const ctx = c.getContext("2d");
    // Crisp alpine winter sky gradient with warm horizon glow
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0.0, "#1c4a82");
    g.addColorStop(0.35, "#4d89c2");
    g.addColorStop(0.52, "#a8cde8");
    g.addColorStop(0.62, "#f0e3d6");
    g.addColorStop(1.0, "#c2d8ee");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);

    // Soft puffy winter clouds
    for (let i = 0; i < 24; i++) {
      const cx = Math.random() * 512;
      const cy = 65 + Math.random() * 68;
      ctx.fillStyle = "rgba(255, 252, 248, 0.35)";
      ctx.beginPath();
      ctx.ellipse(cx, cy, 26 + Math.random() * 34, 8 + Math.random() * 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing winter sun halo
    const sun = ctx.createRadialGradient(130, 86, 2, 130, 86, 56);
    sun.addColorStop(0, "rgba(255, 252, 224, 1.0)");
    sun.addColorStop(0.25, "rgba(255, 238, 180, 0.85)");
    sun.addColorStop(1, "rgba(255, 220, 150, 0.0)");
    ctx.fillStyle = sun;
    ctx.fillRect(0, 0, 512, 256);

    return this.makeTextureFromCanvas(c, false);
  }

  resize() {
    const isCoarse = window.matchMedia && window.matchMedia("(pointer: coarse)").matches;
    const dpr = Math.min(window.devicePixelRatio || 1, isCoarse ? 1.5 : 2);
    const w = Math.floor(window.innerWidth * dpr);
    const h = Math.floor(window.innerHeight * dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.gl.viewport(0, 0, w, h);
    Mat4.perspective(this.proj, (64 * Math.PI) / 180, w / Math.max(1, h), 0.15, 260);
  }

  uploadMesh({ positions, normals, colors, uvs }) {
    const gl = this.gl;
    const makeBuf = (arr) => {
      const b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(arr), gl.STATIC_DRAW);
      return b;
    };
    return {
      pos: makeBuf(positions),
      norm: makeBuf(normals),
      col: makeBuf(colors),
      uv: makeBuf(uvs),
      count: positions.length / 3
    };
  }

  beginFrame(eyeX, eyeY, eyeZ, yaw, pitch) {
    const gl = this.gl;
    gl.clearColor(this.fogColor[0], this.fogColor[1], this.fogColor[2], 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    Mat4.lookView(this.view, eyeX, eyeY, eyeZ, yaw, pitch);
    gl.uniformMatrix4fv(this.loc.uProj, false, this.proj);
    gl.uniformMatrix4fv(this.loc.uView, false, this.view);
    gl.uniform3f(this.loc.uCamPos, eyeX, eyeY, eyeZ);

    // Draw sky dome centered on camera with depth write disabled
    gl.depthMask(false);
    gl.cullFace(gl.FRONT);
    gl.uniform1f(this.loc.uIsSky, 1.0);
    this.drawMesh(this.meshes.skyDome, eyeX, eyeY, eyeZ, 180, 180, 180, 0, 0, [1, 1, 1], 1, this.textures.sky, 1, 1);
    gl.uniform1f(this.loc.uIsSky, 0.0);
    gl.cullFace(gl.BACK);
    gl.depthMask(true);
  }

  drawShadow(x, y, z, radius = 1.0) {
    const gl = this.gl;
    gl.depthMask(false);
    this.drawMesh(this.meshes.disc, x, y + 0.06, z, radius * 2, 1, radius * 2, 0, 0, [1, 1, 1], 1, this.textures.shadow, 0.9, 1);
    gl.depthMask(true);
  }

  drawMesh(
    mesh, x, y, z,
    sx = 1, sy = 1, sz = 1,
    yaw = 0, pitch = 0,
    color = [1, 1, 1],
    emissive = 0,
    tex = null,
    alpha = 1.0,
    uvScale = 1.0
  ) {
    const gl = this.gl;
    Mat4.fromTransform(this.model, x, y, z, yaw, pitch, sx, sy, sz);

    gl.uniformMatrix4fv(this.loc.uModel, false, this.model);
    gl.uniform3fv(this.loc.uColorMult, color);
    gl.uniform1f(this.loc.uEmissive, emissive);
    gl.uniform1f(this.loc.uAlpha, alpha);
    gl.uniform1f(this.loc.uUvScale, uvScale);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex || this.textures.white);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.pos);
    gl.enableVertexAttribArray(this.loc.aPos);
    gl.vertexAttribPointer(this.loc.aPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.norm);
    gl.enableVertexAttribArray(this.loc.aNorm);
    gl.vertexAttribPointer(this.loc.aNorm, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.col);
    gl.enableVertexAttribArray(this.loc.aColor);
    gl.vertexAttribPointer(this.loc.aColor, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uv);
    gl.enableVertexAttribArray(this.loc.aUv);
    gl.vertexAttribPointer(this.loc.aUv, 2, gl.FLOAT, false, 0, 0);

    gl.drawArrays(gl.TRIANGLES, 0, mesh.count);
  }

  buildBox() {
    const positions = [], normals = [], colors = [], uvs = [];
    const pushQuad = (a, b, c, d, n) => {
      positions.push(...a, ...b, ...c, ...a, ...c, ...d);
      uvs.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
      for (let i = 0; i < 6; i++) { normals.push(...n); colors.push(1, 1, 1); }
    };
    const s = 0.5;
    pushQuad([-s, -s, s], [s, -s, s], [s, s, s], [-s, s, s], [0, 0, 1]);
    pushQuad([s, -s, -s], [-s, -s, -s], [-s, s, -s], [s, s, -s], [0, 0, -1]);
    pushQuad([-s, s, s], [s, s, s], [s, s, -s], [-s, s, -s], [0, 1, 0]);
    pushQuad([-s, -s, -s], [s, -s, -s], [s, -s, s], [-s, -s, s], [0, -1, 0]);
    pushQuad([s, -s, s], [s, -s, -s], [s, s, -s], [s, s, s], [1, 0, 0]);
    pushQuad([-s, -s, -s], [-s, -s, s], [-s, s, s], [-s, s, -s], [-1, 0, 0]);
    return { positions, normals, colors, uvs };
  }

  buildDisc(segs = 16) {
    const positions = [], normals = [], colors = [], uvs = [];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      positions.push(0, 0, 0, c1 * 0.5, 0, s1 * 0.5, c0 * 0.5, 0, s0 * 0.5);
      uvs.push(0.5, 0.5, 0.5 + c1 * 0.5, 0.5 + s1 * 0.5, 0.5 + c0 * 0.5, 0.5 + s0 * 0.5);
      for (let k = 0; k < 3; k++) { normals.push(0, 1, 0); colors.push(1, 1, 1); }
    }
    return { positions, normals, colors, uvs };
  }

  buildCone(segs = 14) {
    const positions = [], normals = [], colors = [], uvs = [];
    const r = 0.5, h = 1.0;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const x0 = Math.cos(a0) * r, z0 = Math.sin(a0) * r;
      const x1 = Math.cos(a1) * r, z1 = Math.sin(a1) * r;
      const xm = Math.cos((a0 + a1) * 0.5), zm = Math.sin((a0 + a1) * 0.5);
      positions.push(x0, 0, z0, x1, 0, z1, 0, h, 0);
      normals.push(xm, 0.48, zm, xm, 0.48, zm, xm, 0.48, zm);
      uvs.push(i / segs, 1, (i + 1) / segs, 1, (i + 0.5) / segs, 0);
      for (let k = 0; k < 3; k++) colors.push(1, 1, 1);

      positions.push(0, 0, 0, x1, 0, z1, x0, 0, z0);
      normals.push(0, -1, 0, 0, -1, 0, 0, -1, 0);
      uvs.push(0.5, 0.5, 1, 1, 0, 1);
      for (let k = 0; k < 3; k++) colors.push(1, 1, 1);
    }
    return { positions, normals, colors, uvs };
  }

  buildCylinder(segs = 14) {
    const positions = [], normals = [], colors = [], uvs = [];
    const r = 0.5;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const c0 = Math.cos(a0), s0 = Math.sin(a0);
      const c1 = Math.cos(a1), s1 = Math.sin(a1);
      const x0 = c0 * r, z0 = s0 * r, x1 = c1 * r, z1 = s1 * r;
      const u0 = i / segs, u1 = (i + 1) / segs;

      positions.push(x0, 0, z0, x1, 0, z1, x1, 1, z1, x0, 0, z0, x1, 1, z1, x0, 1, z0);
      normals.push(c0, 0, s0, c1, 0, s1, c1, 0, s1, c0, 0, s0, c1, 0, s1, c0, 0, s0);
      uvs.push(u0, 1, u1, 1, u1, 0, u0, 1, u1, 0, u0, 0);
      for (let k = 0; k < 6; k++) colors.push(1, 1, 1);

      positions.push(0, 1, 0, x0, 1, z0, x1, 1, z1);
      normals.push(0, 1, 0, 0, 1, 0, 0, 1, 0);
      uvs.push(0.5, 0.5, 0.5 + c0 * 0.5, 0.5 + s0 * 0.5, 0.5 + c1 * 0.5, 0.5 + s1 * 0.5);
      for (let k = 0; k < 3; k++) colors.push(1, 1, 1);
    }
    return { positions, normals, colors, uvs };
  }

  buildSphere(slices = 14, stacks = 10) {
    const positions = [], normals = [], colors = [], uvs = [];
    const r = 0.5;
    for (let st = 0; st < stacks; st++) {
      const p0 = (st / stacks) * Math.PI;
      const p1 = ((st + 1) / stacks) * Math.PI;
      for (let sl = 0; sl < slices; sl++) {
        const t0 = (sl / slices) * Math.PI * 2;
        const t1 = ((sl + 1) / slices) * Math.PI * 2;
        const v = (p, t) => [Math.sin(p) * Math.cos(t), Math.cos(p), Math.sin(p) * Math.sin(t)];
        const push = (n, u, w) => {
          positions.push(n[0] * r, n[1] * r, n[2] * r);
          normals.push(n[0], n[1], n[2]);
          uvs.push(u, w);
          colors.push(1, 1, 1);
        };
        const a = v(p0, t0), b = v(p1, t0), c = v(p1, t1), d = v(p0, t1);
        push(a, sl / slices, st / stacks);
        push(b, sl / slices, (st + 1) / stacks);
        push(c, (sl + 1) / slices, (st + 1) / stacks);
        push(a, sl / slices, st / stacks);
        push(c, (sl + 1) / slices, (st + 1) / stacks);
        push(d, (sl + 1) / slices, st / stacks);
      }
    }
    return { positions, normals, colors, uvs };
  }

  buildSkyDome(slices = 24, stacks = 14) {
    return this.buildSphere(slices, stacks);
  }

  buildTerrain(size, segs, heightFn) {
    const positions = [], normals = [], colors = [], uvs = [];
    const half = size / 2;
    const step = size / segs;

    const getNorm = (x, z) => {
      const e = 0.7;
      const hL = heightFn(x - e, z), hR = heightFn(x + e, z);
      const hD = heightFn(x, z - e), hU = heightFn(x, z + e);
      const nx = hL - hR, ny = 2 * e, nz = hD - hU;
      const len = Math.hypot(nx, ny, nz) || 1;
      return [nx / len, ny / len, nz / len];
    };

    const getCol = (y, ny) => {
      // Exposed granite cliff rock on steep mountains, sunlit snow everywhere else
      if (y > 10 && ny < 0.76) return [0.46, 0.51, 0.6];
      if (y > 22) return [0.98, 0.99, 1.0];
      const tint = Math.min(1, Math.max(0, y / 18));
      return [0.9 + tint * 0.08, 0.93 + tint * 0.05, 0.98];
    };

    for (let gz = 0; gz < segs; gz++) {
      for (let gx = 0; gx < segs; gx++) {
        const x0 = -half + gx * step;
        const z0 = -half + gz * step;
        const x1 = x0 + step, z1 = z0 + step;
        const pts = [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]];
        for (const [px, pz] of pts) {
          const py = heightFn(px, pz);
          const n = getNorm(px, pz);
          const c = getCol(py, n[1]);
          positions.push(px, py, pz);
          normals.push(n[0], n[1], n[2]);
          colors.push(c[0], c[1], c[2]);
          uvs.push(px * 0.09, pz * 0.09);
        }
      }
    }
    return this.uploadMesh({ positions, normals, colors, uvs });
  }
}
