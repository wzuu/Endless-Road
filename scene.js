const $ = (s) => document.querySelector(s);
const { round, floor, ceil, max, min, abs, sin, cos, PI, random, hypot, sign } = Math;
const clamp = (x, a, b) => max(a, min(x, b)),
  mod = (x, n) => ((x % n) + n) % n;
const stage = $('#stage'),
  sky = $('#sky'),
  world = $('#world');
const labels = $('#labels').getContext('2d');
const c = world.getContext('2d'),
  bg = sky.getContext('2d', { alpha: false });
let renderScale = 1;
let W = 480,
  H = 270,
  B = 206,
  T = 0,
  skyKey = '',
  portrait = false;
const skies = ['sunset', 'night', 'fire'];
const images = {};
async function loadArt(name) {
  if (name in images) return;
  images[name] = null;
  const img = new Image();
  img.src = window.roadArt?.[name] || 'art/' + name + '.webp';
  try {
    await img.decode();
    images[name] = img;
    skyKey = '';
  } catch (error) {
    delete images[name];
    throw error;
  }
}
function preloadSky(stageIndex) {
  loadArt(skies[stageIndex % skies.length]).catch(() => {
    if (G && G.stage === stageIndex) toast('部分场景加载失败，请检查资源后刷新');
  });
}
function resize() {
  portrait = innerWidth < innerHeight;
  const w = max(innerWidth, innerHeight),
    h = min(innerWidth, innerHeight);
  const unit = min(w / 391, max(w / 680, h / 270));
  stage.classList.toggle('rotated', portrait);
  document.documentElement.style.fontSize = unit + 'px';
  stage.style.width = w + 'px';
  stage.style.height = h + 'px';
  W = round(w / unit);
  H = round(h / unit);
  // Text is rendered independently at display resolution, even on rotated phones.
  const density = min(2, window.devicePixelRatio || 1);
  labels.canvas.width = round(w * density);
  labels.canvas.height = round(h * density);
  stage.classList.toggle('compactTitle',!!window.Cinema && W<460);
  renderScale = window.Cinema?.active ? clamp(ceil(unit*density),2,4) : 1;
  world.width = sky.width = W*renderScale;
  world.height = sky.height = H*renderScale;
  c.scale(renderScale,renderScale);
  bg.scale(renderScale,renderScale);
  B = round(H * 0.765);
  stage.style.setProperty('--fit', min(1, H / 262));
  stage.style.setProperty('--pad', min(1, W / 463, H / 245));
  stage.style.setProperty('--title', min(213, H * 0.812) + 'rem');
  skyKey = '';
  c.imageSmoothingEnabled = renderScale > 1;
}
const rect = (x, y, w, h, color) => {
  c.fillStyle = color;
  c.fillRect(round(x), round(y), round(w), round(h));
};
function oval(x, y, w, h, color) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, 2 * PI);
  c.fill();
}
function line(x, y, a, b, color, size = 1) {
  if (renderScale>1) {
    c.beginPath(); c.moveTo(x,y); c.lineTo(a,b);
    c.strokeStyle=color; c.lineWidth=size; c.stroke();
    return;
  }
  const n = ceil(max(abs(a - x), abs(b - y))) || 1;
  for (let i = 0; i <= n; i++) rect(x + ((a - x) * i) / n, y + ((b - y) * i) / n, size, size, color);
}
// Draw the current silhouette flattened along the bridge, away from the
// strongest nearby light. Airborne shadows separate from the character.
const maskCanvas = document.createElement('canvas');
maskCanvas.width = 180;
maskCanvas.height = 44;
const mask = maskCanvas.getContext('2d');
let sunX = 0;
const lamps = [];
function castShadow(x, y, screenX, scale, draw) {
  let angle = clamp((screenX - sunX) * 0.004, -1.1, 1.1);
  for (const lamp of lamps) {
    const dx = screenX - lamp;
    if (abs(dx) < 74) angle += (dx / 42 - angle) * (1 - abs(dx) / 74);
  }
  mask.setTransform(1, 0, 0, 1, 0, 0);
  mask.clearRect(0, 0, 180, 44);
  mask.save();
  mask.translate(90, 5);
  mask.transform(scale, 0, -angle * 0.86 * scale, -0.21 * scale, 0, 0);
  draw(mask);
  mask.restore();
  mask.globalCompositeOperation = 'source-in';
  mask.fillStyle = '#0c0b29';
  mask.fillRect(0, 0, 180, 44);
  mask.globalCompositeOperation = 'source-over';
  c.save();
  c.globalAlpha = clamp(0.48 + y * 0.005, 0.09, 0.48);
  c.drawImage(maskCanvas, round(x - 90 - angle * y * 0.27), round(-4 - y * 0.069));
  c.restore();
}
const halos = new Map();
function light(x, y, r, color = '#ff9037', strength = 0.5, ry = r) {
  if (!halos.has(color)) {
    const sheet = document.createElement('canvas'),
      s = sheet.getContext('2d');
    sheet.width = sheet.height = 128;
    const g = s.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, color);
    g.addColorStop(0.24, color + '92');
    g.addColorStop(0.56, color + '31');
    g.addColorStop(1, color + '00');
    s.fillStyle = g;
    s.fillRect(0, 0, 128, 128);
    halos.set(color, sheet);
  }
  c.save();
  c.globalCompositeOperation = 'lighter';
  c.globalAlpha *= clamp(strength, 0, 1);
  c.drawImage(halos.get(color), round(x - r), round(y - ry), round(2 * r), round(2 * ry));
  c.restore();
}
function star(x, y, r, color) {
  rect(x - r, y, r * 2 + 1, 1, color);
  rect(x, y - r, 1, r * 2 + 1, color);
  if (r >= 3) rect(x - 1, y - 1, 3, 3, color);
}
function shadow(x, y, r, h = 3) {
  oval(x, y, r, h, '#10112d77');
  oval(x, y, r * 0.72, h * 0.63, '#15102899');
}
function lantern(x, y, t, scale = 1) {
  lamps.push(x);
  c.save();
  c.translate(round(x), round(y));
  c.scale(scale, scale);
  const edge = '#29112a',
    a = 0.8 + 0.1 * sin(t * 4.5 + x) + 0.06 * sin(t * 11);
  rect(-5, 0, 10, 22, edge);
  rect(-7, 4, 14, 14, edge);
  rect(-4, 1, 8, 1, '#da8241');
  rect(-5, 3, 10, 16, '#9b2131');
  rect(-6, 5, 12, 12, '#dc3520');
  rect(-4, 4, 8, 14, '#fc5c1e');
  rect(-3, 4, 6, 14, '#ffa32e');
  rect(-2, 5, 4, 12, '#ffec70');
  for (let i = 6; i < 18; i += 3) rect(-6, i, 12, 1, '#aa172366');
  rect(-4, 20, 8, 1, '#f08930');
  rect(-1, 22, 2, 7, '#ad1634');
  rect(-2, 23, 4, 2, '#ffba3d');
  rect(-2 + sin(t * 3), 26, 1, 5, '#e73626');
  rect(sin(t * 3), 26, 1, 6, '#fa5337');
  light(0, 11, 30, '#ff6218', a * 0.8);
  light(0, 11, 13, '#ffb32a', a * 0.5);
  light(0, (B - y) / scale, 32, '#ff711d', a * 0.4, 9);
  c.restore();
}
function post(x, y, t, dir = -1) {
  c.save();
  c.translate(round(x), round(y));
  c.scale(dir, 1);
  const block = (...args) => rect(...args),
    dark = '#1b1229';
  block(-6, -75, 12, 78, dark);
  block(-4, -75, 8, 70, '#4e2431');
  block(1, -75, 3, 70, '#953a2b');
  block(4, -72, 1, 60, '#ff9b4a');
  block(-3, -74, 1, 65, '#31172b');
  for (const yy of [-68, -53, -20]) {
    block(-6, yy, 12, 5, dark);
    block(-5, yy + 1, 10, 1, '#c27b3d');
    block(2, yy + 3, 2, 1, '#f5ba66');
  }
  block(-9, -7, 18, 12, dark);
  block(-7, -12, 14, 9, dark);
  block(-6, -10, 12, 4, '#463049');
  block(2, -11, 5, 2, '#a66546');
  block(-9, -7, 18, 1, '#a56b43');
  block(-4, -5, 9, 7, '#382538');
  line(4, -50, 20, -66, dark, 5);
  line(7, -48, 22, -63, '#a84e28', 2);
  block(-12, -68, 51, 7, dark);
  block(-10, -67, 47, 3, '#932e2b');
  block(-8, -66, 46, 1, '#cd4d30');
  block(-15, -73, 56, 6, dark);
  block(-15, -74, 56, 1, '#ed9150');
  block(-15, -72, 56, 2, '#453047');
  block(-17, -75, 6, 5, dark);
  block(37, -75, 6, 5, dark);
  block(39, -76, 4, 2, '#cd7537');
  block(-5, -78, 10, 4, dark);
  block(-3, -80, 6, 3, dark);
  block(-2, -80, 5, 1, '#ffb458');
  for (let j = 0; j < 3; j++) block(24 + j * 3, -73, 2, 12, '#bf8747');
  block(27, -62, 2, 8, dark);
  block(26, -56, 4, 2, '#e7a149');
  for (let i = 0; i < 34; i++) {
    let yy = -57 + 4 * sin(i / 13);
    block(i + 5, yy, 1, 2, i % 3 ? '#71362a' : '#d58444');
  }
  for (const i of [9, 16, 36]) {
    let yy = round(-56 + 4 * sin((i - 5) / 13));
    for (let j = 0; j < 3; j++)
      block(i + (j % 2) + sin(t * 3) * j * 0.5, yy + j * 3, 3, 3, j % 2 ? '#e39350' : '#fff3c2');
  }
  c.restore();
  lantern(x + 28 * dir, y - 54, t, 1.15);
}
function stone(x, y, t) {
  lamps.push(x);
  c.save();
  c.translate(round(x), round(y));
  const d = '#211835',
    s = '#42334b',
    p = '#8a5960',
    e = '#d58958';
  const band = (yy, w, h, color = d) => rect(-w, yy, 2 * w, h, color);
  band(-5, 12, 9);
  band(-8, 9, 6);
  band(-22, 5, 15);
  band(-19, 3, 10, s);
  rect(2, -19, 2, 10, p);
  band(-6, 10, 2, s);
  band(-8, 9, 1, p);
  band(-23, 9, 5);
  band(-22, 8, 1, p);
  band(-34, 7, 12);
  rect(-5, -32, 10, 9, '#fe6c23');
  rect(-3, -32, 6, 9, '#ffcf47');
  rect(-1, -30, 3, 6, '#ffffb3');
  rect(-1, -32, 1, 9, '#70322a');
  band(-29, 6, 1, '#883625');
  for (let j = 0; j < 7; j++) {
    band(-34 - j, 13 - j * 1.6, 2, j === 1 ? s : d);
    rect(11 - j * 1.6, -34 - j, 2, 1, p);
  }
  band(-43, 2, 4);
  band(-45, 1, 2, e);
  band(-42, 2, 1, p);
  light(0, -27, 31, '#ff6314', 0.6 + 0.1 * sin(t * 6 + x));
  light(0, -27, 14, '#ffb918', 0.7);
  c.restore();
}
// Silhouettes behind the trail, at two different scrolling speeds.
// Preserve proportions of the sun, moon and keep on ultra-wide displays.
// The extra panorama width goes to open sky and mountain foothills.
function panorama(img, x, y, width, height, b) {
  const landmarks = [[0.318, 0.847], [0.136, 0.873], [0.532]][b];
  let prev = 0,
    lastX = x;
  const strip = (end, right) => {
    bg.drawImage(
      img,
      prev * img.width,
      0,
      (end - prev) * img.width,
      img.height,
      lastX,
      y,
      right - lastX,
      height,
    );
    prev = end;
    lastX = right;
  };
  const half = min(width * 0.09, height * 0.16);
  for (const center of landmarks) {
    strip(center - 0.09, round(x + width * center - half));
    strip(center + 0.09, round(x + width * center + half));
  }
  strip(1, x + width);
}
function landscape(cam, b, t, home) {
  lamps.length = 0;
  if (window.Cinema?.active) return Cinema.landscape(cam,b,t,home);
  const drift = clamp(2 / (W / H) - 0.91, 0.05, 0.18);
  const shift = home ? 0 : round((0.5 + 0.5 * sin(cam / 880)) * W * drift);
  const key = b + ':' + shift + ':' + home;
  if (skyKey !== key) {
    const img = images[skies[b]] || images.sunset;
    if (img) {
      bg.imageSmoothingQuality = 'high';
      const wide = clamp((W / H - 1.8) * 0.21, 0, 0.115);
      panorama(
        img,
        home ? -round(W * 0.088) : -shift,
        -round(H * wide * 0.5),
        round(W * (home ? 1.088 : 1 + drift)),
        round(H * ((home ? 0.935 : 0.93) + wide)),
        b,
      );
      skyKey = key;
    }
  }
  sunX = (home ? 0.258 : [0.318, 0.873, 0.532][b] * (1 + drift)) * W - shift;
  if (b === 0) {
    // Reflected sunlight, birds in loose migrating flocks.
    const sx = (home ? 0.258 : 0.318 * (1 + drift)) * W - shift;
    light(sx, H * 0.421, 63, '#ffa428', 0.16 + 0.025 * sin(t * 2));
    for (let i = 1; i < 30; i++) {
      const n = sin(t * 3 + i * 498);
      if (n > 0.2) rect(sx + sin(i * 56) * 25 + n * 6, H * 0.66 + ((i * 29) % 30), 1 + n * 6, 1, '#fff6b8bf');
    }
    for (let j = 0; j < 8; j++) {
      const x = mod(W * 0.28 + t * 7 + j * 8 - cam * 0.065, W + 80) - 40,
        y = H * (home ? 0.36 : 0.29) + abs(j - 4) * 3 + sin(t + j) * 3;
      const flap = round(sin(t * 5 + j * 0.7));
      rect(x, y, 2, 1, '#56273b');
      rect(x - 2, y - flap, 2, 1, '#56273b');
      rect(x + 2, y - flap, 2, 1, '#56273b');
    }
  } else {
    for (let i = 1; i < 60; i++) {
      if (sin(t * 1.9 + i * 718) > 0.77)
        star(mod(i * 92.4 - cam * 0.04, W), mod(i * 51.7, B * 0.7), i % 3 ? 0 : 1, '#fff5bca6');
    }
  }
  if (!home) {
    const pan = cam * 0.44;
    c.save();
    c.globalAlpha = 0.83;
    for (let j = floor(pan / 326) - 1; j * 326 < pan + W; j++) {
      const x = round(j * 326 - pan - 82),
        size = round(184 + 40 * sin(72 * j));
      c.drawImage(images.pines, x, B - round(size * 0.43), size, round(size * 0.5));
    }
    c.restore();
    const p = cam * 0.75;
    for (let i = floor(p / 340) - 1; i * 340 < p + W + 75; i++) {
      const x = i * 340 - p + 24;
      if (i % 3 === 2 && b !== 1) {
        c.save();
        c.globalAlpha = 0.78;
        c.drawImage(images.maple, round(x - 57), B - 149, 154, 158);
        c.restore();
      }
      if (i % 3 === 1) post(x, B - 6, t, i % 2 ? 1 : -1);
      else stone(x + 23, B - 6, t);
    }
  } else {
    const size = min(248, W * 0.56);
    c.drawImage(images.maple, round(-size * 0.149), round(B - size + 8), round(size * 0.93), round(size));
    const x = round(size * 0.225);
    rect(x, round(B - size * 0.63), 1, round(size * 0.201), '#452033');
    lantern(x, B - size * 0.44, t, 1.1);
    post(W * 0.953, B - 6, t);
    stone(W * 0.075, B - 6, t);
  }
}
function wind(b, t, cam, home) {
  if (window.Cinema?.active) return Cinema.weather(b,t,cam);
  for (let i = 0; i < (home ? 48 : 30); i++) {
    const x =
      mod(i * 145.7 + sin(t + i) * 8 - t * (15 + (i % 3) * 8) - cam * (0.43 + (i % 5) * 0.19), W + 40) - 20;
    const y = mod(i * 94.8 + cos(t * 1.4 + i) * 7 + t * (9 + (i % 3) * 5), B + 15) - 5;
    if (i % 3) {
      const a = sin(t * 2 + i * 41);
      if (a > 0) {
        light(x, y, 5, '#ffbf3d', a * 0.52);
        rect(x, y, 1, 1, b === 1 ? '#96fbea' : '#fff9a7');
      }
    } else {
      const k = sin(i + t * 4),
        col = ['#dc3424', '#67cfed', '#fd5833'][b];
      rect(x, y, 3 + k, 1, col);
      rect(x + k, y + 1, 2, 1, b === 1 ? '#d4f7ff' : '#ff9032');
      rect(x + 2 * k, y - 1, 1, 1, col);
    }
  }
}
function titleScene() {
  landscape(0, 0, T, true);
  if (window.Cinema?.active) Cinema.road(B,0,0);
  else Ground.draw(c, W, H, B, 0, T, 0);
  const x = round(W * 0.234);
  shadow(x, B + 1, 24, 4);
  const scale = clamp(W / 311, 1.29, 1.48);
  c.save();
  c.translate(x, B);
  castShadow(0, 0, x, scale, (ctx) => Actors.hero(ctx, 0, 0, 1, 'idle', 0, T));
  c.scale(scale, scale);
  Actors.hero(c, 0, 0, 1, 'idle', 0, T);
  c.restore();
  light(x + 16, B - 37, 25, '#ff911c', 0.16);
  wind(0, T, 0, true);
}
