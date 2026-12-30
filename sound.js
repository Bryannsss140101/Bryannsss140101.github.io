// The inside of an empty ship, made while it plays: engines, air, a radar, the computer on board
// and the hull. Browsers only allow sound after the visitor clicks or presses a key.
(() => {
  const button = document.getElementById("sound");
  const VOLUME = 0.5;
  let ctx, master, hall, playing = false;

  const between = (a, b) => a + Math.random() * (b - a);
  const gain = value => new GainNode(ctx, { gain: value });
  const filter = (type, frequency, Q = 1) => new BiquadFilterNode(ctx, { type, frequency, Q });

  function noise(seconds, shape) {
    const buffer = new AudioBuffer({ length: seconds * ctx.sampleRate, numberOfChannels: 2, sampleRate: ctx.sampleRate });
    for (let c = 0; c < 2; c++) {
      const data = buffer.getChannelData(c);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * shape(i / data.length);
    }
    return buffer;
  }

  // Moves a value slowly up and down.
  function sway(param, seconds, amount) {
    const slow = new OscillatorNode(ctx, { frequency: 1 / seconds });
    slow.connect(gain(amount)).connect(param);
    slow.start();
  }

  function setup() {
    ctx = new AudioContext();
    master = gain(0);
    master.connect(ctx.destination);
    // Echo of a very large and empty room.
    hall = new ConvolverNode(ctx, { buffer: noise(6, t => (1 - t) ** 3) });
    hall.connect(filter("lowpass", 2600)).connect(gain(0.9)).connect(master);

    // Engines: notes almost equal, which beat against each other, and one that doesn't fit.
    const engines = filter("lowpass", 420, 2), hum = gain(0.1);
    for (const [type, frequency, volume] of [["sawtooth", 36.7, 1], ["sawtooth", 37.1, 1], ["triangle", 73.6, 1.1], ["triangle", 110.4, 0.6], ["sawtooth", 155.6, 0.3], ["triangle", 220.8, 0.4]]) {
      const wave = new OscillatorNode(ctx, { type, frequency });
      wave.connect(gain(volume)).connect(engines);
      wave.start();
    }
    engines.connect(hum).connect(master);
    sway(engines.frequency, 23, 200);
    sway(hum.gain, 17, 0.03);

    // Air in the corridors.
    const air = new AudioBufferSourceNode(ctx, { buffer: noise(9, () => 1), loop: true });
    const pipe = filter("bandpass", 420, 3), breath = gain(0.16);
    air.connect(pipe).connect(breath).connect(master);
    air.start();
    sway(pipe.frequency, 31, 230);
    sway(breath.gain, 13, 0.1);
  }

  // One sound that rises, falls and stays in the hall.
  function sound({ type = "sine", from, to = from, at, rise = 0.005, length, volume, dry = 0.3, pan = 0 }) {
    const wave = new OscillatorNode(ctx, { type, frequency: from }), level = gain(0), side = new StereoPannerNode(ctx, { pan });
    wave.frequency.setValueAtTime(from, at);
    wave.frequency.exponentialRampToValueAtTime(to, at + length);
    level.gain.setValueAtTime(0.0001, at);
    level.gain.exponentialRampToValueAtTime(volume, at + rise);
    level.gain.exponentialRampToValueAtTime(0.0001, at + length);
    wave.connect(level).connect(side);
    side.connect(hall);
    side.connect(gain(dry)).connect(master);
    wave.start(at);
    wave.stop(at + length + 0.05);
    return wave;
  }

  function radar(at) {
    sound({ from: 1180, to: 1140, at, length: 0.5, volume: 0.13 });
    sound({ from: 1180, to: 1140, at: at + 0.62, length: 0.4, volume: 0.04, dry: 0 });
  }

  // The computer writes a line: short square beeps, all from three tones.
  function computer(at) {
    const pan = between(-0.8, 0.8), count = Math.round(between(7, 16));
    for (let i = 0; i < count; i++) {
      if (Math.random() < 0.25) continue;
      sound({ type: "square", from: [880, 1320, 1760][Math.floor(Math.random() * 3)], at: at + i * 0.075, length: 0.05, volume: 0.022, dry: 0.7, pan });
    }
  }

  // Something far away: two notes a semitone apart that slide down together.
  function voice(at) {
    const low = [220, 233.1, 311.1][Math.floor(Math.random() * 3)], length = between(6, 9), pan = between(-0.6, 0.6);
    for (const from of [low, low * 1.0595]) {
      const wave = sound({ from, to: from * 0.94, at, rise: length * 0.45, length, volume: 0.09, dry: 0.25, pan });
      const tremble = new OscillatorNode(ctx, { frequency: between(4, 5.5) });
      tremble.connect(gain(3)).connect(wave.frequency);
      tremble.start(at);
      tremble.stop(at + length);
    }
  }

  // The hull bends: a low note whose pitch is shaken by another, like metal.
  function hull(at) {
    const length = between(2.5, 4), from = between(85, 130), pan = between(-0.9, 0.9);
    const wave = sound({ type: "triangle", from, to: from * 0.6, at, rise: 0.5, length, volume: 0.16, pan });
    const metal = new OscillatorNode(ctx, { frequency: from * 1.41 }), force = gain(0);
    force.gain.setValueAtTime(0, at);
    force.gain.linearRampToValueAtTime(from * 1.6, at + length * 0.4);
    force.gain.linearRampToValueAtTime(0, at + length);
    metal.connect(force).connect(wave.frequency);
    metal.start(at);
    metal.stop(at + length);
  }

  // Each event, the seconds until it is first heard, and the least and most between two of them.
  const EVENTS = [[radar, 1.5, 6, 9], [voice, 4, 14, 24], [computer, 9, 15, 28], [hull, 14, 20, 38]].map(([make, at, least, most]) => ({ make, at, least, most }));
  function compose() {
    for (const event of EVENTS) if (event.at < ctx.currentTime + 0.5) {
      event.make(Math.max(event.at, ctx.currentTime + 0.05));
      event.at = ctx.currentTime + between(event.least, event.most);
    }
  }

  let timer, rest;
  function play(on) {
    if (on && !ctx) setup();
    playing = on;
    button.setAttribute("aria-pressed", on);
    button.title = on ? "Mute" : "Play sound";
    if (!ctx) return;
    clearInterval(timer);
    clearTimeout(rest);
    if (on) {
      ctx.resume();
      compose();
      timer = setInterval(compose, 200);
    }
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(on ? VOLUME : 0, ctx.currentTime, on ? 1 : 0.06);
    if (!on) rest = setTimeout(() => ctx.suspend(), 400);
  }

  const saved = {
    get muted() { try { return localStorage.getItem("sound") === "off"; } catch { return false; } },
    set muted(off) { try { localStorage.setItem("sound", off ? "off" : "on"); } catch {} },
  };
  function first(e) {
    if (button.contains(e.target) || e.key === "Escape" || e.key === "Tab") return;
    forget();
    if (!saved.muted) play(true);
  }
  function forget() {
    removeEventListener("pointerup", first);
    removeEventListener("keydown", first);
  }
  addEventListener("pointerup", first);
  addEventListener("keydown", first);

  button.onclick = () => {
    forget();
    play(!playing);
    saved.muted = !playing;
  };
  // Silent while the visitor is in another tab of the browser.
  let resume = false;
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { resume = playing; if (playing) play(false); }
    else if (resume) { resume = false; play(true); }
  });
})();
