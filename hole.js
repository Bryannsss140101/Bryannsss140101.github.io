// Schwarzschild black hole drawn with characters.
// Units: the event horizon is at r = 1.
(() => {
  const canvas = document.getElementById("hole"), ctx = canvas.getContext("2d");
  const RAMP = " .:-=+*#%@", LEVELS = 24, HUES = 17, INNER = 3, OUTER = 9.5, DIST = 24;
  const BLOBS = Array.from({ length: 40 }, (_, i) => ({ n: 2 + (i * 7) % 4, seed: i * 2.399 }));
  // Light from the side moving away shifts to magenta, and from the side coming closer to green.
  const NEON = [[255, 40, 120], [253, 238, 9], [110, 255, 66]], WHITE = [255, 255, 255];
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const half = document.createElement("canvas"), htx = half.getContext("2d");
  const glow = document.createElement("canvas"), gtx = glow.getContext("2d");
  let cols, rows, cw, ch, dpr, hits, stars;
  // The characters are copied as pixels to one image, which is much faster than drawing each one.
  let atlas, image, pixels;
  // Camera: height over the disk and turn around it, in radians.
  const VIEWS = [10, 32, 58, 82].map(d => d * Math.PI / 180);
  let height = VIEWS[0], turn = 0, goal = null;
  // Opening, from 0 to 1: the disk lights up from the outside in, while the camera comes down.
  const OPENING = 2.8, FROM = 62 * Math.PI / 180;
  let open = document.documentElement.classList.contains("opening") ? 0 : 1, guided = open < 1;
  if (guided) height = FROM;

  // Gravity is the same in every direction, so the path of a photon only depends on how far from
  // the centre it is aimed. Each path is followed once: a = -1.5 h² r / |r|^5. PATHS keeps 1/r
  // every STEP radians around the hole, and ENDS the final direction (NaN if it falls in).
  const RAYS = 2000, WIDEST = 1.6, STEP = 0.03, TURNS = 370;
  const PATHS = new Float32Array(RAYS * TURNS), ENDS = new Float32Array(RAYS * 2).fill(NaN);
  function trace(ray) {
    const aim = (ray + 0.5) / RAYS * WIDEST, l = Math.hypot(1, aim);
    let x = DIST, y = 0, vx = -1 / l, vy = aim / l, phi = 0, u = 1 / DIST, n = 0;
    const k = -1.5 * (x * vy) ** 2;
    for (let i = 0; i < 2000 && n < TURNS; i++) {
      const r2 = x * x + y * y, r = Math.sqrt(r2);
      if (r < 1.02) return;
      if (r > DIST + 2) { const v = Math.hypot(vx, vy); ENDS[ray * 2] = vx / v; ENDS[ray * 2 + 1] = vy / v; return; }
      const dt = Math.min(0.03 * r, 0.4), a = k / (r2 * r2 * r) * dt;
      vx += x * a; vy += y * a;
      const nx = x + vx * dt, ny = y + vy * dt;
      const nphi = phi + Math.atan2(x * ny - y * nx, x * nx + y * ny), nu = 1 / Math.hypot(nx, ny);
      for (; n < TURNS && n * STEP <= nphi; n++) PATHS[ray * TURNS + n] = u + (nu - u) * (n * STEP - phi) / (nphi - phi || 1);
      x = nx; y = ny; phi = nphi; u = nu;
    }
  }
  for (let ray = 0; ray < RAYS; ray++) trace(ray);

  function star([x, y, z]) {
    if (Math.abs(y) > 0.95) return 0;
    const a = Math.floor(Math.atan2(z, x) * 170), b = Math.floor(y * 110), s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    const f = s - Math.floor(s);
    return f > 0.988 ? 0.12 + (f - 0.988) * 30 : 0;
  }

  function build() {
    const s = Math.sin(height), c = Math.cos(height), wide = innerWidth > 820, W = cols * cw, H = rows * ch;
    const cx = W * (wide ? 0.68 : 0.5), cy = H * (wide ? 0.46 : 0.5);
    const scale = 0.92 / Math.min(H * (wide ? 1.2 : 1.35), W * (wide ? 0.62 : 0.96));
    hits = []; stars = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const id = j * cols + i, u = ((i + 0.5) * cw - cx) * scale, v = -((j + 0.5) * ch - cy) * scale, aim = Math.hypot(u, v) || 1e-6;
      const ray = Math.min(RAYS - 1, Math.floor(aim / WIDEST * RAYS)), found = [];
      // The photon moves in the plane of the camera direction (0, s, c) and e.
      const ex = u / aim, ey = v / aim * c, ez = -v / aim * s;
      // It crosses the disk, y = 0, every half turn from this angle.
      let phi = Math.atan2(-s, ey);
      while (phi <= 0) phi += Math.PI;
      for (; found.length < 3 && phi < (TURNS - 2) * STEP; phi += Math.PI) {
        const n = Math.floor(phi / STEP), p = ray * TURNS + n, a = PATHS[p], b = PATHS[p + 1];
        if (!a || !b) break;
        const R = 1 / (a + (b - a) * (phi / STEP - n));
        if (R <= INNER || R >= OUTER) continue;
        const cp = Math.cos(phi), sp = Math.sin(phi), x = ex * sp, z = c * cp + ez * sp;
        // Orbital speed and Doppler shift, which brighten the side that moves towards us.
        const out = -(b - a) / STEP * R, l = Math.hypot(out, 1);
        const vx = (x * out + ex * cp) / l, vz = (z * out + ez * cp - c * sp) / l;
        const speed = Math.sqrt(0.5 / (R - 1)), toward = (z * vx - x * vz) * speed;
        const g = Math.sqrt((1 - 1 / R) * (1 - speed * speed)) / (1 - toward);
        const edge = Math.min(1, (R - INNER) * 2.5) * Math.min(1, (OUTER - R) / 3);
        found.push({ hue: Math.max(0, Math.min(1, (g - 0.55) / 0.6)), R, phi: Math.atan2(z, x) + turn, w: 1.6 * Math.pow(R, -1.5), light: 2.6 * Math.pow(INNER / R, 1.3) * g ** 1.5 * edge });
      }
      if (found.length) hits.push({ id, found });
      else if (!(wide && i * cw < W * 0.4)) {
        const a = ENDS[ray * 2], b = ENDS[ray * 2 + 1];
        if (a === a) {
          const x = ex * b, z = c * a + ez * b, ca = Math.cos(turn), sa = Math.sin(turn);
          stars[id] = star([x * ca - z * sa, s * a + ey * b, x * sa + z * ca]);
        }
      }
    }
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight, size = w < 600 ? 7 : 9;
    const font = `700 ${size * dpr}px Consolas, Inconsolata, Menlo, monospace`;
    ctx.font = font;
    const pw = Math.ceil(ctx.measureText("@").width), phh = Math.round(size * 1.05 * dpr);
    canvas.width = w * dpr; canvas.height = h * dpr;
    cw = pw; ch = phh; cols = Math.ceil(canvas.width / cw); rows = Math.ceil(canvas.height / ch);
    half.width = Math.ceil(canvas.width / 3); half.height = Math.ceil(canvas.height / 3);
    glow.width = Math.ceil(canvas.width / 9); glow.height = Math.ceil(canvas.height / 9);
    image = ctx.createImageData(canvas.width, canvas.height);
    pixels = new Uint32Array(image.data.buffer);
    const letters = document.createElement("canvas");
    letters.width = cw * LEVELS; letters.height = ch * HUES;
    const a = letters.getContext("2d", { willReadFrequently: true });
    a.font = font; a.textBaseline = "middle";
    for (let q = 0; q < HUES; q++) {
      const t = q / (HUES - 1), color = t < 0.5 ? mix(NEON[0], NEON[1], Math.max(0, Math.min(1, (t - 0.28) / 0.14))) : mix(NEON[1], NEON[2], Math.min(1, (t - 0.5) / 0.3));
      for (let n = 1; n < LEVELS; n++) {
        const l = n / (LEVELS - 1);
        a.fillStyle = `rgb(${l < 0.6 ? mix([12, 24, 16], color, 0.25 + l * 1.25) : mix(color, WHITE, (l - 0.6) * 1.7)})`;
        a.fillText(RAMP[Math.min(9, 1 + Math.floor(n / LEVELS * 9))], n * cw, (q + 0.5) * ch);
      }
    }
    atlas = new Uint32Array(a.getImageData(0, 0, letters.width, letters.height).data.buffer);
    build();
  }

  function put(id, light, hue) {
    const n = Math.min(LEVELS - 1, Math.floor(light * LEVELS));
    if (n <= 0) return;
    const x = (id % cols) * cw, y = Math.floor(id / cols) * ch, wide = Math.min(cw, image.width - x), tall = Math.min(ch, image.height - y);
    for (let row = 0; row < tall; row++) {
      let from = (Math.round(hue * (HUES - 1)) * ch + row) * cw * LEVELS + n * cw, to = (y + row) * image.width + x;
      for (const end = to + wide; to < end;) pixels[to++] = atlas[from++];
    }
  }

  function draw(t) {
    pixels.fill(0);
    const sky = Math.min(1, open * 3), front = OUTER - 1 - (OUTER - INNER + 0.5) * Math.min(1, open * 1.2);
    for (let i = 0; i < stars.length; i++) if (stars[i]) put(i, stars[i] * sky, (i % 7) / 6);
    for (const { id, found } of hits) {
      let light = 0, hue = 0;
      for (const h of found) {
        // Each ring turns as a whole at its own speed, so the pattern never winds up.
        const ring = BLOBS[Math.floor((h.R - INNER) * 5) % 40];
        // The falling matter is brightest at its front.
        const lit = Math.max(0, Math.min(1, (h.R - front) / 1.5));
        const l = h.light * lit * (3.5 - 2.5 * lit) * (0.72 + 0.28 * Math.sin(ring.n * (h.phi - h.w * t) + ring.seed));
        light += l; hue += l * h.hue;
      }
      put(id, 1 - Math.exp(-light), light ? hue / light : 0);
    }
    ctx.putImageData(image, 0, 0);
    // Neon glow: a small copy of the frame, made in two steps, stretched back over it.
    htx.clearRect(0, 0, half.width, half.height);
    htx.drawImage(canvas, 0, 0, half.width, half.height);
    gtx.clearRect(0, 0, glow.width, glow.height);
    gtx.drawImage(half, 0, 0, glow.width, glow.height);
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.75;
    ctx.drawImage(glow, 0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }

  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let time = 20, last = 0, visible = true, moved = false, drag = null;

  function frame(now) {
    // It is drawn 25 times per second, and more often while it turns.
    if (stars && visible && (!still || moved || goal !== null) && now - last > (moved || guided || goal !== null ? 15 : 38)) {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      if (!still) time += dt * 1.5;
      if (open < 1) {
        open = Math.min(1, open + dt / OPENING);
        if (guided) {
          height = VIEWS[0] + (FROM - VIEWS[0]) * (0.5 + 0.5 * Math.cos(Math.PI * open));
          turn = -1.2 * (1 - open) ** 2;
          moved = true;
        }
        if (open === 1) guided = false;
      }
      if (goal !== null) {
        height += (goal - height) * (still ? 1 : 1 - Math.exp(-6 * dt));
        if (Math.abs(goal - height) < 0.004) { height = goal; goal = null; }
        moved = true;
      }
      if (moved) build();
      moved = false;
      draw(time);
    }
    requestAnimationFrame(frame);
  }

  // Hold and drag to turn it; a click without dragging goes to the next height.
  function orbit(dx, dy) {
    turn += dx;
    height = Math.max(-1.5, Math.min(1.5, height + dy));
    goal = null; guided = false; moved = true;
  }
  canvas.onpointerdown = e => {
    if (e.button || drag) return;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 };
    canvas.setPointerCapture(e.pointerId);
    canvas.classList.add("held");
  };
  canvas.onpointermove = e => {
    if (e.pointerId !== drag?.id) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    drag.far += Math.hypot(dx, dy);
    drag.x = e.clientX; drag.y = e.clientY;
    if (drag.far > 5) orbit(dx * 0.007, dy * 0.007);
  };
  canvas.onpointerup = canvas.onpointercancel = e => {
    if (e.pointerId !== drag?.id) return;
    if (e.type === "pointerup" && drag.far <= 5) { guided = false; goal = VIEWS.find(v => v > height + 0.1) ?? VIEWS[0]; }
    drag = null;
    canvas.classList.remove("held");
  };
  canvas.onkeydown = e => {
    const move = { ArrowLeft: [-0.1, 0], ArrowRight: [0.1, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
    if (move) { e.preventDefault(); orbit(...move); }
  };

  new IntersectionObserver(e => visible = e[0].isIntersecting).observe(canvas);
  new ResizeObserver(() => { if (canvas.clientWidth && canvas.clientHeight) { resize(); draw(time); } }).observe(canvas);
  requestAnimationFrame(frame);
})();
