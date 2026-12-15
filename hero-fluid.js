/* Obsidian #191919 volumetric liquid ink-blot ("кляксы") fluid shader for Hero.
   Features persistent lazy-momentum cursor drift (displaced shapes coast gently
   past where you stop and remain in their new sculpted state, never snapping back). */
(() => {
  const canvas = document.getElementById('hero-fluid-canvas');
  const panel = document.getElementById('hero-panel');
  if (!canvas || !panel) return;
  const gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' });
  if (!gl) return;

  const vsSource = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const fsSource = `
    precision highp float;
    varying vec2 v_uv;
    uniform float u_time;
    uniform vec2 u_res;
    uniform vec2 u_drift;      // Persistent accumulated liquid offset (coasts lazily & stays)
    uniform vec2 u_spot;       // Coasts to cursor position + gentle overshoot, stays put
    uniform vec2 u_spotDir;    // Persistent last-push direction vector for organic stretch
    uniform float u_spotPower; // Persistent distortion strength (never snaps back to 0)

    float hash(vec2 p) {
      p = fract(p * vec2(123.34, 456.21));
      p += dot(p, p + 45.32);
      return fract(p.x * p.y);
    }

    float noise(vec2 p) {
      vec2 i = floor(p);
      vec2 f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
        mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
        u.y
      );
    }

    float fbm(vec2 p) {
      float v = 0.0;
      float a = 0.54;
      mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
      for (int i = 0; i < 4; i++) {
        v += a * noise(p);
        p = rot * p * 1.92 + vec2(1.7, 9.2);
        a *= 0.48;
      }
      return v;
    }

    // Smooth-union metaball helper for complex organic ink-blot silhouettes
    float smin(float a, float b, float k) {
      float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
      return mix(b, a, h) - k * h * (1.0 - h);
    }

    // Evaluate organic multi-lobed ink-blot height field at point q
    float blobField(vec2 q, float t) {
      float c1 = cos(t), s1 = sin(t);
      float c2 = cos(t * 0.71 + 1.4), s2 = sin(t * 0.71 + 1.4);
      float c3 = cos(t * 0.53 + 2.7), s3 = sin(t * 0.53 + 2.7);

      // Two-stage curl-like domain warp creates complex organic "кляксы" lobes & arms
      vec2 wA = vec2(
        fbm(q * 1.15 + vec2(c1 * 0.28, s1 * 0.24) - u_drift * 0.85),
        fbm(q * 1.15 + vec2(4.2 - s2 * 0.26, 2.8 + c2 * 0.24) - u_drift * 0.85)
      ) - 0.5;
      vec2 wB = vec2(
        fbm(q * 1.85 + wA * 1.35 + vec2(-c3 * 0.22, s3 * 0.20) - u_drift * 0.55),
        fbm(q * 1.85 + wA * 1.35 + vec2(7.1 + s1 * 0.22, 1.3 - c1 * 0.20) - u_drift * 0.55)
      ) - 0.5;

      vec2 p = q + wA * 0.42 + wB * 0.22;

      // 5 metaball-merged organic ink-blots drifting across upper & mid Hero
      float d1 = length((p - vec2(-0.58 + 0.16 * c1,  0.24 + 0.12 * s2)) * vec2(0.92, 1.15)) - 0.26;
      float d2 = length((p - vec2(-0.08 + 0.18 * s1,  0.34 + 0.10 * c2)) * vec2(0.78, 1.22)) - 0.30;
      float d3 = length((p - vec2( 0.44 + 0.15 * c2,  0.22 + 0.14 * s3)) * vec2(0.88, 1.05)) - 0.28;
      float d4 = length((p - vec2( 0.14 + 0.14 * s3,  0.02 + 0.12 * c1)) * vec2(1.05, 0.90)) - 0.23;
      float d5 = length((p - vec2( 0.72 + 0.10 * c3,  0.36 + 0.11 * s1)) * vec2(0.95, 1.12)) - 0.24;

      // Smoothly fuse into complex sculpted organic ink-blot clusters
      float sdf = smin(d1, d2, 0.26);
      sdf = smin(sdf, d3, 0.28);
      sdf = smin(sdf, d4, 0.24);
      sdf = smin(sdf, d5, 0.26);

      // Modulate silhouette with fine organic ink-edge turbulence
      sdf += (wB.x * 0.13 + wA.y * 0.08);

      // Soft-edged yet defined height volume (0 outside, 1 inside core)
      return smoothstep(0.24, -0.22, sdf);
    }

    void main() {
      vec2 uv = v_uv;
      float aspect = u_res.x / max(u_res.y, 1.0);
      float t = u_time * 0.24; // Slow, hypnotic fluid rhythm

      // Convert to aspect-corrected centered space + persistent lazy drift
      vec2 q = vec2((uv.x - 0.5) * aspect, uv.y - 0.5);

      // Persistent localized liquid-ink deformation at u_spot (stays where mouse went & coasts)
      vec2 spotQ = vec2((u_spot.x - 0.5) * aspect, u_spot.y - 0.5);
      vec2 dSpot = q - spotQ;
      float r2 = dot(dSpot, dSpot);
      float spotMask = exp(-r2 * 3.4) * u_spotPower;
      vec2 spotSwirl = vec2(-dSpot.y, dSpot.x);
      // Organic stretch along the persistent sweep direction + smooth lens bulge (no center pinch)
      vec2 localWarp =
        -u_spotDir * spotMask * 0.42
        - dSpot * spotMask * 0.26
        + spotSwirl * spotMask * 0.14;

      vec2 sampleQ = q + localWarp;

      // Sample height + finite-difference 3D surface normal for true volumetric relief
      float h = blobField(sampleQ, t);
      float eps = 0.022;
      float hx = blobField(sampleQ + vec2(eps, 0.0), t);
      float hy = blobField(sampleQ + vec2(0.0, eps), t);
      vec3 normal = normalize(vec3((h - hx) * 4.2, (h - hy) * 4.2, 1.0));

      // Upward vertical weighting so bottom behind devices stays deep #191919
      float upMask = smoothstep(0.06, 0.92, uv.y);
      float vol = h * mix(0.32, 1.0, upMask);

      // Soft studio directional lighting on the dark liquid blobs (creates 3D volume!)
      vec3 lightDir = normalize(vec3(-0.42, 0.68, 0.60));
      vec3 rimDir   = normalize(vec3(0.55, 0.45, 0.50));
      float diff = clamp(dot(normal, lightDir), 0.0, 1.0);
      float spec = pow(clamp(dot(normal, normalize(lightDir + vec3(0.0, 0.0, 1.0))), 0.0, 1.0), 10.0);
      float rim  = pow(1.0 - clamp(normal.z, 0.0, 1.0), 2.1) * clamp(dot(normal, rimDir) * 0.6 + 0.4, 0.0, 1.0);

      // Obsidian #191919 monochrome palette — dark, sculpted, never washed out
      vec3 colObsidian  = vec3(0.098, 0.098, 0.098); // #191919 base
      vec3 colDeepVoid  = vec3(0.058, 0.059, 0.064); // #0F0F10 deep shadow crease
      vec3 colCharcoal  = vec3(0.160, 0.163, 0.172); // #292A2C dark ink-blot body
      vec3 colGraphite  = vec3(0.245, 0.250, 0.265); // #3E4044 lit satin slope
      vec3 colSilkSheen = vec3(0.360, 0.368, 0.388); // #5C5E63 crisp volumetric highlight

      // Compose base + shadowed trough around blob rim + 3D lit ink-blot body
      float shadowHalo = smoothstep(0.02, 0.24, h) * (1.0 - smoothstep(0.24, 0.58, h));
      vec3 col = mix(colObsidian, colDeepVoid, shadowHalo * 0.65);

      vec3 blobCol = mix(colCharcoal, colGraphite, diff * 0.85);
      blobCol = mix(blobCol, colSilkSheen, (spec * 0.52 + rim * 0.45) * smoothstep(0.18, 0.78, h));
      col = mix(col, blobCol, smoothstep(0.08, 0.88, vol));

      // Subtle volumetric highlight accent around the persistent cursor wake
      float spotRim = exp(-r2 * 6.5) * u_spotPower * smoothstep(0.12, 0.7, h);
      col = mix(col, colSilkSheen, spotRim * 0.22);

      // High-frequency dithering for zero 8-bit banding
      float dither = (hash(gl_FragCoord.xy + fract(u_time)) - 0.5) / 255.0;
      col += dither;

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `;

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  }

  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, vsSource));
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fsSource));
  gl.linkProgram(prog);
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uTime = gl.getUniformLocation(prog, 'u_time');
  const uRes = gl.getUniformLocation(prog, 'u_res');
  const uDrift = gl.getUniformLocation(prog, 'u_drift');
  const uSpot = gl.getUniformLocation(prog, 'u_spot');
  const uSpotDir = gl.getUniformLocation(prog, 'u_spotDir');
  const uSpotPower = gl.getUniformLocation(prog, 'u_spotPower');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = panel.getBoundingClientRect();
    canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(uRes, canvas.width, canvas.height);
  }
  resize();
  new ResizeObserver(resize).observe(panel);

  // Lazy inertial fluid physics:
  // Moving the cursor imparts momentum; the distorted liquid coasts past where
  // you stopped and STAYS in its new deformed position (never springs back).
  let driftX = 0, driftY = 0;       // Persistent accumulated field shift
  let momX = 0, momY = 0;           // Lazy coasting velocity
  let spotX = 0.5, spotY = 0.55;    // Persistent focal distortion point (coasts & stays!)
  let spotVelX = 0, spotVelY = 0;
  let spotDirX = 0, spotDirY = 0;   // Persistent sweep direction vector
  let spotPower = 0;                // Ramps up smoothly to 1 on first move and stays
  let targetPower = 0;
  let hasLast = false;
  let lastRawX = 0.5, lastRawY = 0.55;
  let visible = true;

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
  }, { threshold: 0 }).observe(panel);

  panel.addEventListener('pointermove', (e) => {
    const rect = panel.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, 1.0 - (e.clientY - rect.top) / rect.height));
    if (!hasLast) {
      hasLast = true;
      lastRawX = nx;
      lastRawY = ny;
      spotX = nx;
      spotY = ny;
      targetPower = 1;
      return;
    }
    const dx = nx - lastRawX;
    const dy = ny - lastRawY;
    lastRawX = nx;
    lastRawY = ny;
    targetPower = 1;

    // Feed silky inertia into global drift AND local focal spot (allows lazy overshoot)
    momX += dx * 0.42;
    momY += dy * 0.42;
    spotVelX += dx * 0.16;
    spotVelY += dy * 0.16;

    // Blend sweep direction smoothly and KEEP it when cursor stops
    const mag = Math.hypot(dx, dy);
    if (mag > 0.0005) {
      const clampScale = Math.min(1, mag * 14);
      spotDirX = spotDirX * 0.84 + (dx / mag) * clampScale * 0.36;
      spotDirY = spotDirY * 0.84 + (dy / mag) * clampScale * 0.36;
    }
  }, { passive: true });

  // Reset only lastRaw tracking on leave — DO NOT reset drift, spot, or power!
  panel.addEventListener('pointerleave', () => {
    hasLast = false;
  });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const start = performance.now();
  let lastFrame = start;

  function render(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;

    if (visible) {
      const elapsed = reduced.matches ? 2.4 : (now - start) / 1000;

      // Lazy exponential coasting (frame-rate independent): keeps gliding ~1.8s after stop!
      const friction = Math.pow(0.24, dt);
      const spotFriction = Math.pow(0.18, dt);

      // Move persistent global drift forward by lazy momentum
      driftX += momX * dt * 2.4;
      driftY += momY * dt * 2.4;
      momX *= friction;
      momY *= friction;

      // Pull focal spot softly toward where cursor went, PLUS allow lazy coasting overshoot
      spotX += (lastRawX - spotX) * (1 - Math.pow(0.06, dt)) + spotVelX * dt * 2.6;
      spotY += (lastRawY - spotY) * (1 - Math.pow(0.06, dt)) + spotVelY * dt * 2.6;
      spotVelX *= spotFriction;
      spotVelY *= spotFriction;

      // Gently settle spotDir slightly but retain 70% of the sculpted bend permanently
      const dirLen = Math.hypot(spotDirX, spotDirY);
      if (dirLen > 0.55) {
        spotDirX *= 0.55 / dirLen;
        spotDirY *= 0.55 / dirLen;
      }

      spotPower += (targetPower - spotPower) * (1 - Math.pow(0.05, dt));

      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uDrift, driftX, driftY);
      gl.uniform2f(uSpot, spotX, spotY);
      gl.uniform2f(uSpotDir, spotDirX, spotDirY);
      gl.uniform1f(uSpotPower, spotPower);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    }
    if (!reduced.matches) requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
})();
