// 无尽之路 • "Wind on the pass". All voices and effects are synthesized locally.
(() => {
  'use strict';
  let ctx, output, music, effects, hall, air, warm, reed;
  let mode = 'title',
    musicLevel = 1,
    fxLevel = 1,
    musicOn = true,
    effectsOn = true,
    step = 0,
    next = 0;
  let roadStep = 0,
    lastMode = mode;
  const samples = {},
    lastFx = {};
  const rand = (low, high) => low + Math.random() * (high - low);
  const ratio = (semitones) => 2 ** (semitones / 12);
  const hz = (midi) => 440 * ratio(midi - 69);
  const tau = 2 * Math.PI;

  function gain(out, volume) {
    const node = ctx.createGain();
    node.gain.value = volume;
    node.connect(out);
    return node;
  }
  function filter(kind, frequency, q) {
    const node = ctx.createBiquadFilter();
    node.type = kind;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
  }
  function fade(node, value, time = 0.035) {
    node.gain.setTargetAtTime(value, ctx.currentTime, time);
  }
  function pan(out, amount) {
    if (!amount || !ctx.createStereoPanner) return out;
    const node = ctx.createStereoPanner();
    node.pan.value = amount;
    node.connect(out);
    return node;
  }

  // Short, reusable instrument samples. A slightly stiff, double-strung bridge
  // produces inharmonic upper partials, with a much faster decay near the pick.
  const rate = 24000;
  function sample(name, length, fn) {
    const data = new Float32Array(Math.ceil(length * rate));
    for (let i = 0; i < data.length; i++) data[i] = fn(i / rate);
    samples[name] = data;
  }
  function prepareSamples() {
    if (samples.noise) return;
    sample('noise', 2, () => Math.random() * 2 - 1);
    const partials = [1, 1.004, 2, 3, 4, 5, 6, 7, 9, 12].map((n, i) => ({
      phase: 0,
      speed: (tau * hz(62) * n * (1 + n * n * 0.00017)) / rate,
      amp: [0.54, 0.23, 0.36, 0.12, 0.17, 0.08, 0.03, 0.05, 0.035, 0.02][i],
      decay: Math.exp(-(2.2 + n * n * 0.27) / rate),
    }));
    sample('silk', 2.45, (t) => {
      const tension = 1 + 0.029 * Math.exp(-t * 44);
      let v = 0;
      for (let i = 0; i < partials.length; i++) {
        const p = partials[i];
        p.phase += p.speed * tension;
        p.amp *= p.decay;
        v += Math.sin(p.phase) * p.amp;
      }
      return (v + rand(-0.3, 0.3) * Math.exp(-t * 260)) * Math.min(1, t * 610);
    });
    let skin = 0;
    sample('drum', 0.8, (t) => {
      skin += (tau / rate) * (82 + 94 * Math.exp(-t * 52));
      return (
        Math.min(t * 900, 1) *
        (Math.sin(skin) * 0.8 * Math.exp(-t * 7) +
          Math.sin(1.59 * skin) * 0.6 * Math.exp(-t * 15) +
          (Math.sin(2.74 * skin) * 0.5 + rand(-0.65, 0.65)) * Math.exp(-t * 56))
      );
    });
    sample(
      'rim',
      0.17,
      (t) =>
        Math.min(1, t * 1800) *
        (Math.sin(755 * tau * t) * 0.47 * Math.exp(-t * 52) +
          (Math.sin(1135 * tau * t) * 0.65 + rand(-0.65, 0.65)) * Math.exp(-t * 107)),
    );
  }

  // Bake waveforms in spare time before the first gesture. Unlocking the
  // actual audio context still happens synchronously from that gesture.
  if (window.requestIdleCallback) window.requestIdleCallback(prepareSamples);
  function makeInstruments() {
    prepareSamples();
    for (const [name, data] of Object.entries(samples)) {
      const buf = ctx.createBuffer(1, data.length, rate);
      buf.getChannelData(0).set(data);
      samples[name] = buf;
    }
    const wave = (levels) =>
      ctx.createPeriodicWave(new Float32Array(levels.length), new Float32Array(levels));
    warm = wave([0, 1, 0.34, 0.18, 0.07, 0.04]);
    reed = wave([0, 1, 0.27, 0.075, 0.03, 0.01, 0.018]);
  }

  function play(out, name, at, speed, volume, length = 0, position = 0) {
    const src = ctx.createBufferSource();
    src.buffer = samples[name];
    src.playbackRate.value = speed;
    const env = gain(pan(out, position), volume);
    src.connect(env);
    src.start(at);
    if (length && length * speed < src.buffer.duration) {
      env.gain.setValueAtTime(volume, at + length * 0.64);
      env.gain.exponentialRampToValueAtTime(0.0001, at + length);
      src.stop(at + length + 0.01);
    }
  }
  function envelope(out, at, volume, attack, hold, decay) {
    const env = gain(out, 0),
      g = env.gain;
    g.setValueAtTime(0, at);
    g.linearRampToValueAtTime(volume, at + attack);
    g.setValueAtTime(volume, at + attack + hold);
    g.exponentialRampToValueAtTime(0.00001, at + attack + hold + decay);
    return env;
  }
  function tone(out, at, pitch, to, volume, duration, attack = 0.003, shape = 'sine') {
    const osc = ctx.createOscillator();
    if (typeof shape === 'string') osc.type = shape;
    else osc.setPeriodicWave(shape);
    osc.frequency.setValueAtTime(pitch, at);
    osc.frequency.exponentialRampToValueAtTime(to, at + duration);
    osc.connect(envelope(out, at, volume, attack, 0, duration));
    osc.start(at);
    osc.stop(at + duration + attack);
  }
  function wind(out, at, from, to, volume, length, attack = 0.008, resonance = 0.8) {
    const src = ctx.createBufferSource(),
      bp = filter('bandpass', from, resonance);
    src.buffer = samples.noise;
    src.loop = true;
    bp.frequency.setValueAtTime(from, at);
    bp.frequency.exponentialRampToValueAtTime(to, at + length * 0.72);
    const env = envelope(out, at, volume, attack, 0, length);
    src.connect(bp);
    bp.connect(env);
    src.start(at, rand(0, 0.8));
    src.stop(at + length + attack);
  }
  function bell(out, at, midi, volume, len = 1) {
    const f = hz(midi);
    tone(out, at, f * 1.003, f, volume, len);
    tone(out, at, f * 2.006, f * 2, volume * 0.33, len * 0.5);
    tone(out, at, f * 4.12, f * 4.1, volume * 0.14, len * 0.29);
  }
  function flute(at, midi, length, scoop) {
    const osc = ctx.createOscillator(),
      f = hz(midi);
    osc.setPeriodicWave(reed);
    osc.frequency.setValueAtTime(f * (scoop ? 0.914 : 0.975), at);
    osc.frequency.exponentialRampToValueAtTime(f, at + 0.07);
    for (let i = 1; i < length * 10; i++) {
      osc.detune.linearRampToValueAtTime((i % 2 ? 1 : -1) * Math.min(i * 2.5, 14), at + i * 0.1);
    }
    osc.detune.linearRampToValueAtTime(-27, at + length + 0.09);
    osc.connect(envelope(music, at, 0.11, 0.073, Math.max(0.03, length - 0.21), 0.55));
    osc.start(at);
    osc.stop(at + length + 0.45);
    wind(music, at, f * 3, f * 1.8, 0.044, length + 0.2, 0.07, 2);
  }

  // Each line is a bar. Chords contain a bass root followed by five zither
  // strings. Melodic events use [sixteenth, MIDI pitch, length] triples.
  const chords = {
    d: [38, 57, 62, 65, 69, 74],
    b: [34, 53, 57, 62, 65, 69],
    f: [41, 57, 60, 65, 69, 72],
    c: [36, 55, 60, 62, 67, 72],
    g: [43, 55, 58, 62, 67, 69],
    a: [33, 55, 60, 64, 69, 72],
    A: [33, 52, 57, 61, 67, 69],
    e: [39, 55, 58, 63, 67, 70],
  };
  const dusk = [
    ['d', 0, 69, 6, 7, 67, 1, 8, 65, 4, 12, 62, 2, 14, 60, 2],
    ['b', 0, 62, 8, 10, 57, 2, 12, 60, 2, 14, 62, 2],
    ['f', 0, 65, 6, 6, 67, 2, 8, 69, 5, 14, 72, 2],
    ['c', 0, 67, 10, 12, 65, 2, 14, 67, 2],
    ['g', 0, 69, 4, 4, 72, 2, 6, 74, 7, 14, 72, 2],
    ['d', 0, 69, 7, 8, 65, 3, 12, 62, 4],
    ['b', 4, 65, 3, 7, 67, 1, 8, 69, 4, 13, 65, 2],
    ['a', 0, 64, 7, 10, 60, 2, 12, 62, 2, 14, 64, 2],
  ];
  const horizon = [
    ['f', 0, 65, 6, 8, 72, 4, 12, 69, 4],
    ['c', 0, 67, 5, 6, 72, 2, 8, 74, 4, 12, 72, 4],
    ['d', 0, 77, 5, 6, 76, 2, 8, 74, 6],
    ['b', 0, 69, 9, 10, 67, 2, 12, 69, 2, 14, 72, 2],
    ['g', 0, 74, 6, 6, 69, 2, 8, 67, 4, 12, 65, 3],
    ['f', 0, 69, 7, 10, 67, 2, 12, 65, 2, 14, 60, 2],
    ['b', 0, 62, 10, 12, 60, 4],
    ['c', 0, 55, 5, 6, 60, 2, 8, 62, 6],
  ];
  const lanterns = [
    ['d'],
    ['d', 8, 62, 2, 10, 65, 2, 12, 69, 4],
    ['b', 0, 74, 8],
    ['c', 6, 72, 2, 8, 67, 5],
    ['d'],
    ['f', 4, 57, 3, 8, 60, 2, 10, 65, 2, 12, 69, 3],
    ['b', 0, 65, 6, 8, 62, 6],
    ['a', 10, 57, 2, 12, 60, 2, 14, 62, 2],
  ];
  const battle = [
    ['d', 0, 62, 3, 3, 65, 3, 6, 69, 5, 12, 67, 2, 14, 65, 2],
    ['e', 0, 63, 7, 10, 62, 2, 12, 63, 4],
    ['d', 0, 62, 5, 6, 57, 2, 8, 62, 4, 12, 65, 4],
    ['A', 0, 64, 5, 6, 61, 2, 8, 57, 5],
    ['g', 0, 67, 3, 3, 69, 3, 6, 74, 6, 12, 72, 4],
    ['b', 0, 70, 6, 6, 69, 2, 8, 65, 6],
    ['e', 0, 67, 6, 6, 65, 2, 8, 63, 6],
    ['A', 0, 64, 3, 3, 61, 3, 6, 57, 4, 10, 61, 2, 12, 64, 2, 14, 67, 2],
  ];
  const scores = {
    title: [76, dusk.concat(lanterns)],
    road: [92, dusk.concat(horizon, lanterns)],
    rest: [69, lanterns.concat(dusk)],
    boss: [126, battle],
  };
  const picking = [
    [1, 0, 2, 0, 3, 0, 0, 1, 0, 0, 4, 0, 3, 0, 2, 0],
    [1, 0, 0, 2, 0, 0, 3, 0, 5, 0, 4, 0, 0, 0, 2, 0],
    [1, 0, 2, 0, 3, 0, 1, 0, 2, 0, 3, 0, 4, 0, 3, 0],
  ];
  const taiko = [0.32, 0, 0, 0.1, 0, 0, 0.18, 0, 0.25, 0, 0.11, 0, 0, 0, 0.2, 0];

  function score(at, index) {
    const [tempo, bars] = scores[mode];
    const beat = 15 / tempo,
      bar = index >> 4,
      i = index % 16;
    const line = bars[bar % bars.length],
      notes = chords[line[0]];
    const boss = mode === 'boss',
      road = mode === 'road';
    const alt = Math.floor(bar / bars.length) % 2;
    const solo = !boss && (mode === 'rest' || (bar >> 2) % 3 === (alt ? 1 : 2));
    if (i === 0) {
      const bed = pan(music, 0.23);
      tone(music, at, hz(notes[0]), hz(notes[0]), 0.14, beat * 25, 0.048, warm);
      for (const n of [1, 3]) {
        const f = hz(notes[n]);
        tone(bed, at, f * 0.995, f * 1.006, 0.066, beat * 28, beat * 5, warm);
      }
      if (!boss && bar % 2 === 0) wind(air, at, 440, 1260, 0.13, 6, 1.6);
      if (!boss && bar % 4 === 3) bell(air, at + beat * 10, notes[4] + 12, 0.078, 2.6);
    }
    const pick = picking[boss ? 2 : (bar + alt) % 2][i];
    if (pick && (mode !== 'rest' || i % 4 === 0)) {
      const pitch = notes[pick] - (boss ? 12 : 0);
      play(
        music,
        'silk',
        at + rand(0.001, 0.009),
        ratio(pitch - 62),
        rand(0.084, 0.115),
        boss ? 0.36 : 1.5,
        -0.32,
      );
    }
    for (let j = 1; j < line.length; j += 3) {
      if (line[j] !== i) continue;
      const pitch = line[j + 1],
        duration = line[j + 2] * beat;
      if (solo || line[j + 2] <= 2 || (boss && !alt)) {
        play(music, 'silk', at, ratio(pitch - 62), 0.23, duration + 0.5, 0.15);
      } else {
        flute(at, pitch, duration, i === 0);
      }
      if (boss && i % 4 === 0) {
        play(music, 'silk', at, ratio(pitch - 74), 0.25, duration + 0.12, -0.18);
      }
    }
    if (boss || road) {
      const strong = boss || (bar % 24 >= 8 && bar % 24 < 16);
      const volume = taiko[i];
      if (volume && (strong || !i || i === 6 || (i === 10 && bar % 2))) {
        play(music, 'drum', at, i % 8 ? rand(1.2, 1.5) : 0.93, volume * (boss ? 1.05 : 0.62));
      }
      if ((i === 4 || i === 12) && (strong || bar % 2 === 1)) {
        play(music, 'rim', at, rand(0.78, 0.92), boss ? 0.13 : 0.067, 0, 0.36);
      }
      if (strong && i === 15 && bar % 4 === 3) play(music, 'drum', at, 1.56, 0.125);
    }
  }

  function pump() {
    if (!musicOn || !scores[mode] || document.hidden || ctx.state !== 'running') return;
    if (next < ctx.currentTime) next = ctx.currentTime + 0.012;
    while (next < ctx.currentTime + 0.18) {
      score(next, step++);
      next += 15 / scores[mode][0];
    }
  }

  function updateMix() {
    if (!ctx) return;
    fade(music, musicOn && scores[mode] ? musicLevel * (mode === 'boss' ? 0.61 : 0.78) : 0, 0.07);
    fade(effects, effectsOn ? fxLevel * 0.72 : 0, 0.008);
    fade(output, document.hidden ? 0 : 0.92);
  }
  function scene(name) {
    if (mode === name) return;
    if (mode === 'road') roadStep = step;
    if (name === 'title' || name === 'over') roadStep = 0;
    if (name !== 'pause' && lastMode !== name) {
      step = name === 'road' ? roadStep : 0;
      lastMode = name;
      // Crossfade. Previously scheduled notes release into their old bus.
      if (ctx && scores[name]) {
        fade(music, 0, 0.08);
        openBus();
      }
    }
    mode = name;
    next = 0;
    updateMix();
  }
  function set(musicEnabled, effectsEnabled, ml = 1, el = 1) {
    musicLevel = ml;
    fxLevel = el;
    musicOn = !!musicEnabled;
    effectsOn = !!effectsEnabled;
    updateMix();
  }
  function openBus() {
    music = gain(output, 0);
    air = gain(music, 0.53);
    music.connect(hall);
  }
  function start() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    if (!ctx) {
      try {
        ctx = new Audio({ latencyHint: 'interactive' });
      } catch {
        return;
      }
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -10;
      compressor.knee.value = 9;
      compressor.ratio.value = 9;
      compressor.attack.value = 0.002;
      compressor.release.value = 0.13;
      compressor.connect(ctx.destination);
      output = gain(compressor, 0);
      effects = gain(output, 0);
      hall = ctx.createGain();
      openBus();
      for (const [seconds, position] of [
        [0.244, -0.69],
        [0.376, 0.69],
      ]) {
        const delay = ctx.createDelay();
        delay.delayTime.value = seconds;
        const rolloff = filter('lowpass', 2400, 0.45);
        hall.connect(delay);
        delay.connect(rolloff);
        rolloff.connect(gain(delay, 0.32));
        rolloff.connect(gain(pan(output, position), 0.175));
      }
      makeInstruments();
      document.addEventListener('visibilitychange', updateMix);
      updateMix();
      setInterval(pump, 55);
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
  }

  // Short cues share a tuning with the score. Throttle clustered contacts
  // (several hits in the same frame) without masking different cues.
  const cues = {
    start: [[62, 69, 74, 77, 81], 0.082, 0.19],
    chest: [[57, 62, 69, 74], 0.075, 0.2],
    level: [[74, 77, 81, 84, 86], 0.085, 0.15],
    learn: [[67, 69, 74, 81], 0.062, 0.16],
    heal: [[69, 74, 77], 0.088, 0.14],
    buy: [[74, 81], 0.064, 0.14],
    bosskill: [[50, 57, 62, 65, 69, 72, 74], 0.114, 0.23],
    over: [[69, 65, 62, 57, 50], 0.23, 0.21],
  };
  function fx(name) {
    if (!ctx || !effectsOn || document.hidden) return;
    const t = ctx.currentTime + 0.004,
      out = effects;
    const gap = name === 'hit' || name === 'kill' ? 0.067 : 0.037;
    if (t - lastFx[name] < gap) return;
    lastFx[name] = t;
    const r = rand(0.94, 1.06);
    const clang = (midi, level, length) => bell(out, t, midi, level, length);
    const sweep = (lo, hi, volume, length) => tone(out, t, lo * r, hi * r, volume, length, 0.003, warm);
    const thud = (speed, level) => play(out, 'drum', t, speed * r, level, 0.33);
    if (name === 'ascend') {
      wind(out, t, 90, 2800, 0.24, 1.9, 0.45);
      [50, 57, 62, 69, 74, 81].forEach((m, i) => bell(out, t + i * 0.17, m, 0.15, 1.4));
      return;
    }
    if (name === 'crash') {
      thud(0.54, 0.88);
      sweep(156, 27, 0.42, 0.8);
      wind(out, t, 3500, 100, 0.42, 1);
      return;
    }
    const cue = cues[name];
    if (cue) {
      const [notes, interval, volume] = cue;
      notes.forEach((note, i) => {
        const at = t + i * interval;
        play(out, 'silk', at, ratio(note - 62), volume, 2.2, i % 2 ? -0.16 : 0.16);
        if (note > 60) bell(out, at, note + (note < 74 ? 12 : 0), volume * 0.5, 1.38);
      });
      if (name === 'bosskill' || name === 'over') {
        thud(0.67, 0.44);
        wind(out, t, 640, 78, 0.43, 1.85, 0.12);
      }
      return;
    }
    switch (name) {
      case 'tap':
        play(out, 'rim', t, 1.16 * r, 0.17);
        clang(74, 0.096, 0.34);
        break;
      case 'slash1':
      case 'slash2':
      case 'slash3': {
        const heavy = name === 'slash3';
        const scale = r * (name === 'slash2' ? 1.28 : heavy ? 0.69 : 1);
        wind(out, t, 3030 * scale, 360 * scale, 0.42, heavy ? 0.42 : 0.29, 0.029, 0.9);
        wind(out, t + 0.017, 640 * scale, 120, 0.61, 0.32, 0.022);
        tone(out, t + 0.011, 670 * scale, 83, 0.121, 0.18, 0.018, 'triangle');
        if (heavy) thud(0.97, 0.27);
        break;
      }
      case 'crit':
      case 'hit':
        thud(1.37, 0.44);
        wind(out, t, 3670, 400, 0.58, 0.14, 0.002);
        sweep(260, 70, 0.31, 0.23);
        if (name === 'crit') {
          clang(83, 0.15, 0.55);
          clang(90, 0.1, 0.45);
        }
        break;
      case 'parry':
        clang(81, 0.21, 1.13);
        clang(88, 0.16, 0.64);
        wind(out, t, 4900, 1050, 0.54, 0.25, 0.002);
        thud(1.68, 0.47);
        break;
      case 'jump':
        wind(out, t, 330, 1380, 0.31, 0.38, 0.022);
        sweep(170, 395, 0.15, 0.35);
        break;
      case 'land':
        wind(out, t, 810, 240, 0.24, 0.24);
        thud(1.91, 0.21);
        break;
      case 'dash':
        wind(out, t, 1500, 280, 0.55, 0.45, 0.05);
        wind(out, t, 380, 2400, 0.32, 0.35, 0.02);
        sweep(321, 78, 0.18, 0.31);
        break;
      case 'cast':
        [62, 69, 74, 77, 81, 86].forEach((n, i) => bell(out, t + i * 0.027, n, 0.11, 0.83));
        wind(out, t, 3800, 145, 0.49, 0.86, 0.068);
        play(out, 'drum', t + 0.11, 0.7, 0.49);
        break;
      case 'hurt':
        thud(0.81, 0.47);
        wind(out, t, 1480, 166, 0.54, 0.55, 0.004);
        sweep(170, 40, 0.37, 0.64);
        sweep(182, 59, 0.25, 0.37);
        break;
      case 'coin':
        clang(88, 0.116, 0.27);
        bell(out, t + 0.055, 93, 0.091, 0.4);
        break;
      case 'gem':
        clang(81, 0.104, 0.39);
        bell(out, t + 0.061, 88, 0.087, 0.58);
        break;
      case 'kill':
        wind(out, t, 1540, 103, 0.34, 0.6, 0.043);
        sweep(480, 105, 0.17, 0.41);
        break;
      case 'warning':
        tone(out, t, 143, 148, 0.21, 0.94, 0.08, warm);
        tone(out, t, 208, 221, 0.15, 0.92, 0.08, warm);
        thud(0.76, 0.35);
        break;
      case 'error':
        sweep(220, 147, 0.18, 0.3);
        break;
    }
  }

  window.Sound = { start, set, scene, fx };
})();
