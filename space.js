// The space behind the tabs: stars and small planets, drawn with characters like the black hole.
// Each tab is a place in that space, and changing tab travels to it.
const TRAVEL = 700; // Milliseconds to go from one tab to another.

(() => {
  const canvas = document.getElementById("space"), ctx = canvas.getContext("2d");
  const RAMP = " .:-=+*#%@", LEVELS = 20, DARK = [10, 20, 16];
  const COLORS = { magenta: [255, 40, 120], yellow: [253, 238, 9], green: [110, 255, 66], teal: [95, 205, 193], violet: [180, 111, 202] };
  const NAMES = Object.keys(COLORS);
  // Position in the window (0 to 1), radius, and two colors. `bands` for gas giants, `ring` for rings.
  const PLACES = [
    [],
    [{ x: 0.86, y: 0.88, r: 0.12, a: "yellow", b: "magenta", bands: 7, ring: 0.3 }, { x: 0.05, y: 0.8, r: 0.05, a: "green", b: "teal" }],
    [{ x: 0.08, y: 0.86, r: 0.14, a: "green", b: "teal", bands: 5 }, { x: 0.95, y: 0.42, r: 0.045, a: "magenta", b: "violet" }],
    [{ x: 0.76, y: 0.88, r: 0.16, a: "magenta", b: "violet", bands: 6 }, { x: 0.55, y: 0.76, r: 0.035, a: "yellow", b: "green" }, { x: 0.13, y: 0.85, r: 0.07, a: "teal", b: "green" }],
    [{ x: 0.2, y: 0.87, r: 0.1, a: "teal", b: "violet", bands: 6, ring: -0.35 }, { x: 0.88, y: 0.86, r: 0.075, a: "yellow", b: "magenta" }],
    [{ x: 0.8, y: 0.8, r: 0.17, a: "green", b: "yellow" }, { x: 0.6, y: 0.72, r: 0.035, a: "magenta", b: "violet" }, { x: 0.12, y: 0.9, r: 0.055, a: "yellow", b: "magenta", bands: 4 }],
  ];
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const glow = document.createElement("canvas"), gtx = glow.getContext("2d");
  // The characters are copied as pixels to one image, as in the black hole.
  let W, H, cw, ch, atlas, image, pixels, stars, time = 0, last = 0, place = 0, camera = null, start = 0, gone = 0;

  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  function noise(x, y) {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    const top = hash(i, j) + (hash(i + 1, j) - hash(i, j)) * s, low = hash(i, j + 1) + (hash(i + 1, j + 1) - hash(i, j + 1)) * s;
    return top + (low - top) * t;
  }

  function resize() {
    const ratio = Math.min(devicePixelRatio || 1, 2), size = innerWidth < 600 ? 7 : 9;
    const font = `700 ${size * ratio}px Consolas, Inconsolata, Menlo, monospace`;
    W = canvas.width = canvas.clientWidth * ratio; H = canvas.height = canvas.clientHeight * ratio;
    glow.width = Math.ceil(W / 8); glow.height = Math.ceil(H / 8);
    ctx.font = font;
    cw = Math.ceil(ctx.measureText("@").width); ch = Math.round(size * 1.05 * ratio);
    image = ctx.createImageData(W, H);
    pixels = new Uint32Array(image.data.buffer);
    const letters = document.createElement("canvas");
    letters.width = cw * LEVELS; letters.height = ch * NAMES.length;
    const a = letters.getContext("2d", { willReadFrequently: true });
    a.font = font; a.textBaseline = "middle";
    NAMES.forEach((name, row) => {
      for (let n = 1; n < LEVELS; n++) {
        a.fillStyle = `rgb(${mix(DARK, COLORS[name], 0.2 + 0.8 * n / (LEVELS - 1))})`;
        a.fillText(RAMP[1 + Math.floor(n / LEVELS * 9)], n * cw, (row + 0.5) * ch);
      }
    });
    atlas = new Uint32Array(a.getImageData(0, 0, letters.width, letters.height).data.buffer);
    stars = Array.from({ length: Math.round(W * H / ratio / ratio / 4200) }, (_, i) => ({
      x: hash(i, 1), y: hash(i, 2), depth: 0.08 + 0.35 * hash(i, 3) ** 2, light: 0.2 + 0.6 * hash(i, 4) ** 2, color: Math.floor(hash(i, 5) * 5),
    }));
  }

  function put(i, j, light, color) {
    const n = Math.min(LEVELS - 1, Math.floor(light * LEVELS));
    if (i < 0 || j < 0) return;
    if (n <= 0) return;
    const x = i * cw, y = j * ch, wide = Math.min(cw, image.width - x), tall = Math.min(ch, image.height - y);
    for (let row = 0; row < tall; row++) {
      let from = (color * ch + row) * cw * LEVELS + n * cw, to = (y + row) * image.width + x;
      for (const end = to + wide; to < end;) pixels[to++] = atlas[from++];
    }
  }

  function planet({ x, y, r, a, b, bands, ring }, shift, below) {
    if (innerWidth < 1000 && y < 0.7) return; // No free margin at the sides.
    const R = r * Math.min(H, W * 1.15), cx = (x + shift) * W, cy = y * H + below, reach = ring ? R * 2.1 : R;
    if (cx + reach < 0 || cx - reach > W || cy + reach < 0 || cy - reach > H) return;
    const A = NAMES.indexOf(a), B = NAMES.indexOf(b), ca = Math.cos(ring || 0.2), sa = Math.sin(ring || 0.2), spin = time * 0.12;
    for (let j = Math.floor((cy - reach) / ch); j <= (cy + reach) / ch; j++) for (let i = Math.floor((cx - reach) / cw); i <= (cx + reach) / cw; i++) {
      const dx = ((i + 0.5) * cw - cx) / R, dy = ((j + 0.5) * ch - cy) / R;
      const u = dx * ca + dy * sa, v = dy * ca - dx * sa, d2 = dx * dx + dy * dy;
      if (ring) {
        const far = Math.hypot(u, v / 0.24);
        if (far > 1.35 && far < 2.05 && (v > 0 || d2 > 1)) {
          put(i, j, (0.42 + 0.22 * Math.sin(far * 26)) * (u > 0.2 && v < 0 ? 0.6 : 1), B);
          continue;
        }
      }
      if (d2 >= 1) continue;
      // Light comes from the left, where the black hole is.
      const z = Math.sqrt(1 - d2), sun = Math.max(0, -0.72 * dx - 0.42 * dy + 0.55 * z);
      const lon = Math.atan2(u, z) + spin, lat = Math.asin(Math.max(-1, Math.min(1, v)));
      const ground = bands ? 0.5 + 0.5 * Math.sin(lat * bands * 2 + 1.6 * noise(lon * 2 + 9, lat * 3)) : noise(lon * 2.6 + 20, lat * 2.6 + 7) * 0.65 + noise(lon * 6 + 20, lat * 6) * 0.35;
      put(i, j, 0.07 + sun * (0.35 + 0.5 * ground), ground > 0.5 ? A : B);
    }
  }

  function draw() {
    const ratio = H / canvas.clientHeight, scroll = scrollY * ratio;
    // On a page longer than the window, the planets wait at its end, after the text.
    const below = (document.documentElement.scrollHeight - canvas.clientHeight) * ratio - scroll;
    pixels.fill(0);
    for (const s of stars) {
      const x = ((s.x - camera * s.depth) % 1 + 1) % 1, y = ((s.y - scroll / H * s.depth) % 1 + 1) % 1;
      put(Math.floor(x * W / cw), Math.floor(y * H / ch), s.light * (0.8 + 0.2 * Math.sin(time * 1.5 + s.x * 90)), s.color);
    }
    PLACES.forEach((planets, n) => { for (const p of planets) planet(p, (n - camera) * 1.6, below); });
    ctx.putImageData(image, 0, 0);
    gtx.clearRect(0, 0, glow.width, glow.height);
    gtx.drawImage(canvas, 0, 0, glow.width, glow.height);
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = 0.5;
    ctx.drawImage(glow, 0, 0, W, H);
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  }

  function frame(now) {
    const travelling = camera !== place;
    if (!travelling && place === 0) canvas.hidden = true;
    if (canvas.hidden) return;
    if (now - last > (travelling ? 15 : 45)) {
      const dt = Math.max(0, Math.min(0.1, (now - last) / 1000));
      last = now;
      if (!still) time += dt;
      // Same time and same curve as the content of the tabs.
      gone += Math.min(dt * 1000, 34);
      const t = still ? 1 : Math.min(1, gone / TRAVEL);
      camera = t < 1 ? start + (place - start) * (1 - (1 - t) ** 3) : place;
      draw();
    }
    requestAnimationFrame(frame);
  }

  // The home tab, place 0, has its own sky around the black hole.
  window.goToPlace = n => {
    const asleep = canvas.hidden;
    camera ??= n;
    if (n === place && n === camera && !asleep) return;
    start = camera; place = n; gone = 0;
    if (asleep && (n || camera)) { canvas.hidden = false; resize(); last = performance.now(); requestAnimationFrame(frame); }
  };
  addEventListener("resize", () => { if (!canvas.hidden) { resize(); draw(); } });
})();
