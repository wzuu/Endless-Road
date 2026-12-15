// The actors below are drawn in world pixels. Only the cutscene clock advances.
function paintPath(d, color, edge) {
  const path = new Path2D(d);
  c.fillStyle = color;
  c.fill(path);
  if (edge) {
    c.lineWidth = 1.35;
    c.strokeStyle = edge;
    c.stroke(path);
  }
}
function cetacean(t) {
  const glow = '#92ffff',
    ink = '#132453',
    sea = '#2868a2',
    aqua = '#47b9d1';
  c.save();
  c.translate(-61, 3);
  c.rotate(0.42 * sin(t * 5));
  paintPath('M4 -7 Q-22 -8 -34 -27 Q-37 -10 -21 0 Q-38 9 -43 26 Q-18 17 4 5Z', sea, glow);
  paintPath('M-3 -1 L-32 -22 -18 -3 -37 20Z', aqua);
  c.restore();
  paintPath(
    'M-68 -5 Q-42 -9 -43 -23 Q-36 -23 -25 -18 C3 -36 66 -39 80 -8 Q85 7 62 19 Q24 40 -16 20 Q-47 8 -68 7Z',
    ink,
    glow,
  );
  paintPath('M-65 -3 Q-40 -5 -8 -20 C19 -31 65 -33 78 -7 Q56 2 28 -3 Q10 15 -65 2Z', sea);
  paintPath('M-26 -14 Q14 -35 53 -24 Q24 -25 6 -15 L20 -22 -6 -13 -3 -18Z', aqua);
  paintPath('M-47 6 Q-9 13 13 7 Q51 18 80 -4 Q75 18 40 24 Q10 35 -47 6Z', '#afe9ef');
  paintPath('M-9 17 Q52 38 78 1 Q50 22 17 13Z', '#e7fff4');
  for (let i = 0; i < 5; i++) {
    c.strokeStyle = '#4b9ebc';
    c.lineWidth = 1;
    c.beginPath();
    c.moveTo(28 - i * 6, 12);
    c.quadraticCurveTo(53 - i * 4, 20 + i * 3, 76 - i * 5, 3 + i * 3);
    c.stroke();
  }
  c.save();
  c.translate(11, 7);
  c.rotate(0.24 * cos(t * 4));
  paintPath('M0 -3 Q-36 4 -57 35 Q-21 34 8 3Z', sea, glow);
  paintPath('M0 0 L-48 30 -14 18Z', aqua);
  c.restore();
  for (let j = 0; j < 21; j++)
    rect(-46 + j * 5, -3 - abs(sin(j * 2.7)) * min(17, j), (j % 3) + 1, 1, '#91e5ef');
  oval(31, 2, 6, 3, ink);
  star(32, 2, 3, '#ffec93');
  light(32, 2, 13, '#ffb745', 0.65);
  for (let j = 0; j < 4; j++) star(6 + j * 13, -11 - 6 * sin(j), j === 1 ? 4 : 2, '#eeffff');
}
function fireBird(t) {
  for (const side of [-1, 1]) {
    c.save();
    c.scale(side, 1);
    for (let j = 0; j < 11; j++) {
      c.save();
      c.rotate(-0.64 + 0.115 * j + 0.42 * sin(t * 6 - j * 0.13));
      c.scale(1 - j * 0.039, 1);
      paintPath(
        'M0 -3 Q42 -37 118 -15 Q76 -13 45 4 L59 5 Q23 19 0 7Z',
        j % 2 ? '#ee4928' : '#b42a44',
        '#ffa63c',
      );
      paintPath('M6 0 Q52 -18 102 -16 Q41 -6 33 8Z', '#ffd65b');
      c.restore();
    }
    c.restore();
  }
  for (let i = -2; i <= 2; i++) {
    c.save();
    c.rotate(0.27 * i + 0.1 * sin(t * 7 + i));
    paintPath('M0 -5 Q25 40 0 96 Q9 54 -11 8Z', '#f86120', '#ffd739');
    c.restore();
  }
  paintPath('M-13 9 L-9 -16 -22 -38 -3 -24 0 -43 5 -23 20 -38 10 -16 13 10 0 32Z', '#ffba29', '#fff9bd');
  paintPath('M-10 -12 L0 -6 10 -12 0 9Z', '#fffbdf');
  light(0, 0, 50, '#ff7335', 0.8);
}
function vision() {
  const { t, k } = G.cut,
    [name, , color] = legends[k];
  const alpha = clamp(min(t * 3, (cutDuration - t) * 2.5), 0, 1),
    u = clamp((t - 0.48) / 2.14, 0, 1),
    fall = clamp((t - 2.62) / 0.83, 0, 1);
  const x = W * 0.53,
    water = B - 3,
    h = H * 0.42,
    px = G.p.x - G.cam;
  c.save();
  c.globalAlpha = alpha * 0.76;
  rect(0, 0, W, H, '#050925');
  c.globalAlpha = alpha;
  light(x, h, H * 0.75, color, 0.34);
  for (let i = 0; i < 58; i++)
    star(mod(i * 43 + t * 7, W), mod(i * i * 13 - t * 19, H), 1 + floor(1.5 * abs(sin(t * 4 + i))), color);
  c.save();
  c.translate(x, h);
  c.rotate(t * 0.32);
  for (let j = 0; j < 32; j++) {
    c.rotate(PI / 16);
    rect(0, -95, 1, j % 4 ? 4 : 10, color);
    if (j % 4 === 0) star(0, -101, 3, '#ffebae');
  }
  arc(0, 0, 91, 0, PI * 2, color + '80', 1);
  arc(0, 0, 86, 0, PI * 2, color + '50', 1);
  c.restore();
  if (k === 'tide') {
    c.save();
    c.beginPath();
    c.rect(0, 0, W, water + 5);
    c.clip();
    const jump = 4 * u * (1 - u),
      dx = (u - 0.5) * W * 0.39;
    c.translate(x + dx, water + 63 - jump * (H * 0.38 + 63));
    c.rotate(Math.atan2((u - 0.5) * 3, 1));
    c.scale(1.44, 1.44);
    cetacean(t);
    c.restore();
    for (let layer = 0; layer < 3; layer++) {
      for (let i = 0; i < W; i += 3) {
        const surf = water + layer * 7 + 3 * sin(i * 0.053 + t * 4 + layer) + 2 * sin(i * 0.14 - t * 5);
        rect(i, surf, 3, H - surf, ['#236b9d', '#123a71', '#091940'][layer]);
        rect(i, surf, 3, 1.5, ['#c8ffff', '#4ae8ff', '#2388bd'][layer]);
      }
    }
    for (let i = 0; i < 80; i++)
      rect(
        mod(i * 167 + 34 * t, W),
        water + 7 + mod(i * 43, H - water),
        3 + (i % 15),
        1,
        i % 3 ? '#285989' : '#82ddff',
      );
    for (let i = 0; i < 80; i++) {
      const v = clamp((t - 0.52 - (i % 8) * 0.04) / 1.45, 0, 1);
      if (v > 0 && v < 1)
        rect(
          x - W * 0.16 + (i % 2 ? 1 : -1) * v * (i + 4),
          water - 4 * v * (1 - v) * (20 + (i % 61)),
          2,
          3,
          '#afffff',
        );
    }
  } else {
    c.save();
    c.translate(x, h + (water - h) * u ** 6);
    c.scale(0.06 + min(1, u * 4) * (1 - fall), 0.06 + min(1, u * 4) * (1 - fall));
    if (k === 'dawn') {
      c.rotate(0.14 * sin(t * 4));
      fireBird(t);
    }
    if (k === 'mirror') {
      for (let j = 0; j < 24; j++) {
        c.save();
        c.rotate((j * PI) / 6 + t * (j < 12 ? 0.65 : -1));
        const s = j < 12 ? 1 : 0.63;
        c.scale(s, s);
        paintPath('M0 0 L-14 -53 0 -96 14 -53Z', '#596fffaa', '#efffff');
        paintPath('M0 -6 L0 -93 10 -51Z', '#a0efff');
        c.restore();
      }
      light(0, 0, 45, color, 1);
      star(0, 0, 15, '#ffffff');
    }
    if (k === 'eclipse') {
      light(0, 0, 98, '#a435ff', 1);
      oval(0, 0, 59, 59, '#ffdbff');
      oval(-7, -6, 57, 57, '#1c103c');
      c.rotate(-0.8 + 1.6 * u ** 3);
      paintPath('M-9 -45 L0 105 9 -45 31 -57 4 -56 3 -91 -3 -91 -4 -56 -31 -57Z', '#d794ff', '#fffacf');
      line(0, -42, 0, 96, '#ffffff', 2);
    }
    if (k === 'sky') {
      for (let i = 0; i < 17; i++) {
        const xx = (i - 8) * 16,
          yy = mod(i * 23 + t * 125, 155) - 86;
        light(xx, yy, 21, color, 0.85);
        line(xx, yy, xx + 23, yy - 67, '#ffb83b', 2);
        star(xx, yy, 6, '#fffada');
      }
      c.rotate(t * 2);
      for (let i = 0; i < 8; i++) {
        c.rotate(PI / 4);
        paintPath('M0 0 L-9 -13 0 -67 9 -13Z', '#ffc248', '#fffde8');
      }
      light(0, 0, 40, color, 1);
    }
    c.restore();
  }
  // Lift the caster during the invocation, then drop into the finishing slash.
  c.save();
  c.translate(px, water - 28 * sin(u * PI));
  c.scale(1.4, 1.4);
  Actors.hero(
    c,
    0,
    0,
    px < x ? 1 : -1,
    u < 0.83 ? 'cast' : 'attack3',
    u < 0.83 ? u : clamp((t - 2.26) * 2, 0, 1),
    t,
  );
  c.restore();
  if (fall > 0) {
    const cx = k === 'tide' ? x + W * 0.15 : x;
    c.save();
    c.translate(cx, water);
    c.scale(1, 0.17);
    arc(0, 0, fall * W, 0, PI * 2, color, 9);
    c.restore();
    for (let i = 0; i < 115; i++) {
      const v = fall * (0.75 + (i % 7) * 0.08),
        dx = (i % 2 ? 1 : -1) * (20 + i * 2.3);
      const high = 25 + ((i * 29) % 137),
        y = water - v * (1 - v) * 4 * high;
      rect(cx + v * dx, y, 2 + (i % 4), 3 + (i % 8), i % 3 ? color : '#ffffff');
    }
    light(cx, water, W * 0.65, color, 1 - fall, H * 0.65);
    c.globalAlpha = alpha * 0.45 * max(0, 1 - fall * 6);
    rect(0, 0, W, H, '#ffffff');
    c.globalAlpha = alpha;
  }
  rect(0, 0, W, 14, '#090719');
  rect(0, H - 30, W, 30, '#090719');
  rect(0, H - 31, W, 1, color);
  textAt('奥 义   ·   ' + name, W / 2, H - 10, 15, color);
  c.restore();
}
