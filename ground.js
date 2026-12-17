// The causeway. Paint once per season into a pair of seamless indexed strips.
// Heights are measured from the hero's feet, positive down the screen.
(() => {
  'use strict';
  const span = 1536,
    above = 27,
    depth = 92,
    front = 25;
  const { floor, ceil, round, max, abs, sin, cos } = Math;
  const cache = [];

  // Stone 0–10, sandstone 11–19, leaves 20–29, flowers 30–34.
  const palettes = [
    `0a1021 11152b 191b32 20203a 2d2b45 393653 484364 5f5371 83627b a36f78 d7917a
      916177 b37173 ca8074 dd906c eea06b fbb773 ffcf82 ffe294 fff9c2
      102036 17333d 20514d 39715a 5d8951 8f9c42 b4ac3b dcb63e fcd052 ffe87c
      b92646 f64b35 ff8844 ffcabd fffbd3`,
    `070c1e 0b1229 0e1a34 152343 1c2f53 253d64 314e71 43658a 53849b 5ea9ae 6bc4c1
      43688d 4f7a9a 5b8caf 599fc2 60b4c8 7ecdd7 8adedc bcf8de e7ffe7
      071f33 0a3241 0b4650 13615b 18816b 25977b 2ab68f 47dba1 77eabc c0ffbd
      8c3877 d2569d ff92c7 99d5fb ffffff`,
    `100b1f 180f26 21132d 2d1734 3f1c3e 572448 743150 913e59 b04953 c05c57 f8824f
      964153 bc4750 d0564d e86147 f67546 ff9045 ffa856 ffd473 fff4ae
      23102c 3c1734 5e1b34 822438 af3434 d74826 ec6528 ff892e ffb338 ffdd62
      db1832 ff4947 ff9064 ffdca6 fffbcd`,
  ].map((p) => p.split(/\s+/).map((s) => '#' + s));

  function paint(season) {
    const colors = palettes[season];
    let seed = 40987 + season;
    const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
    const roll = (lo, hi) => lo + floor(random() * (hi - lo + 1));
    const pixels = new Uint8Array(span * (depth + above));
    const index = (x, y) => (y + above) * span + ((x + span) % span);
    const dot = (x, y, color) => {
      pixels[index(x, y)] = color + 1;
    };
    const dash = (x, y, size, color) => {
      for (let i = 0; i < size; i++) dot(x + i, y, color);
    };
    function line(x, y, dx, dy, color) {
      const n = max(1, abs(dx), abs(dy));
      for (let i = 0; i <= n; i++) dot(x + round((dx * i) / n), y + round((dy * i) / n), color);
    }
    function bake(h, offset) {
      const sheet = document.createElement('canvas');
      sheet.width = span;
      sheet.height = h;
      const ctx = sheet.getContext('2d');
      const img = ctx.createImageData(span, h);
      const rgb = colors.map((c) => parseInt(c.slice(1), 16));
      for (let j = 0; j < img.data.length; j += 4) {
        const col = pixels[offset * span + j / 4];
        if (!col) continue;
        const v = rgb[col - 1];
        img.data[j] = v >> 16;
        img.data[j + 1] = (v >> 8) & 255;
        img.data[j + 2] = v & 255;
        img.data[j + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      return sheet;
    }

    // Angular shards in the face of each hewn stone.
    function chip(x, y, width, height, dir, color) {
      const drift = roll(-1, 1);
      for (let i = 0; i < height; i++) {
        const w = ceil(width * (1 - i / height));
        dash(x + i * drift - floor(w / 2), y + dir * i, w, color);
      }
    }
    function split(x, y, len, shade) {
      let dx = roll(0, 1) ? 1 : -1;
      for (let i = 0; i < len; i++) {
        if (random() < 0.18) dx *= -1;
        if (random() < 0.5) dot(x - 1, y + i, shade + 3);
        dot(x, y + i, shade);
        if (random() < 0.8) x += dx;
      }
    }
    pixels.fill(1, index(0, -5));
    let y = 12;
    for (const height of [19, 16, 24, 20]) {
      const origin = roll(-46, 0);
      for (let x = origin; x < origin + span; ) {
        const remaining = origin + span - x;
        const w = remaining < 66 ? remaining : roll(18, 49);
        const tone = max(1, roll(4, 5) - floor(y / 16));
        const top = y + roll(0, 2);
        const bottom = y + height - roll(0, 1);
        const left = roll(1, 4),
          right = roll(1, 4);
        for (let v = top; v < bottom; v++) {
          const a = x + max(0, left + top - v, v - bottom + 3, sin(v * 1.1 + x) > 0.55 ? 1 : 0);
          const b = x + w - 1 - max(0, right + top - v, v - bottom + right, sin(v * 0.9 - x) > 0.75 ? 1 : 0);
          dash(a, v, b - a, v >= bottom - 2 ? tone - 1 : tone);
          if (v === top) dash(a, v, b - a, tone + 1);
          if (random() < 0.8) dot(a, v, tone + 1);
          dash(b - 2, v, 2, max(1, tone - 2));
        }
        chip(x + roll(8, w - 8), bottom - 2, roll(7, 15), roll(3, 10), -1, tone - 1);
        chip(x + roll(6, w - 6), top + 1, roll(4, 12), roll(2, 7), 1, tone + 1);
        chip(x + roll(6, w - 6), top + 2, roll(3, 7), roll(1, 5), 1, tone + 1);
        for (let i = 0; i < 20; i++) {
          dash(x + roll(2, w - 5), top + roll(2, 9), roll(1, 3), tone + roll(-1, 1));
        }
        if (random() < 0.68) split(x + roll(5, w - 5), top, roll(5, 14), max(0, tone - 3));
        x += w;
      }
      y += height;
    }

    // Capstones. The bevel runs between the lit plane and a cool broken edge.
    for (let x = 0; x < span; ) {
      const w = span - x < 53 ? span - x : roll(22, 39);
      const bevel = roll(4, 5);
      const shade = roll(5, 7);
      const light = roll(14, 16);
      const base = roll(11, 13);
      for (let v = bevel; v <= base; v++) {
        const inset = max(0, v - base + 2);
        dash(x + inset, v, w - 1 - 2 * inset, v >= base - 1 ? shade - 2 : shade);
        dot(x + inset, v, shade + 1);
        dash(x + w - 4 - inset, v, 3, shade - 2);
      }
      chip(x + roll(6, w - 7), bevel + 1, roll(5, 12), roll(2, 4), 1, shade + 1);
      chip(x + roll(8, w - 7), base - 1, roll(4, 12), roll(2, 5), -1, shade - 1);
      for (let i = 0; i < 8; i++)
        dash(x + roll(1, w - 5), bevel + roll(1, 5), roll(1, 3), shade + roll(-2, 2));
      if (random() < 0.35) split(x + roll(5, w - 5), bevel + 1, roll(3, 6), shade - 4);
      for (let v = -5; v < bevel; v++) dash(x, v, w, light - (v > 2 ? 1 : 0));
      dash(x, bevel - 1, w - 2, light + 1);
      dash(x + 1, bevel, w - 3, shade + 3);
      dash(x + roll(1, 5), bevel - 1, roll(5, w - 6), 18);
      for (let i = 0; i < 10; i++) dash(x + roll(0, w - 6), roll(-3, 2), roll(1, 6), light + roll(-2, 2));
      const crack = roll(1, 4);
      line(x, -5, crack, 4, 10);
      line(x + crack, -1, -crack - 1, bevel + 1, 9);
      line(x + crack - 1, -1, -crack - 1, bevel, 17);
      dot(x - 1, bevel - 1, 7);
      x += w;
    }

    // Jagged pools of shade across the flagstones.
    for (let i = 0; i < 23; i++) {
      const a = roll(0, span),
        w = roll(9, 51);
      for (let v = -5; v <= 6; v++) {
        const start = a + v + roll(-3, 3),
          end = start + w + roll(-3, 3);
        for (let x = start; x < end; x++) {
          const k = index(x, v);
          if (pixels[k] > 11) pixels[k] -= 6;
        }
      }
    }

    function grass(x, y, len, tilt, dark, lit) {
      for (let k = 0; k < len; k++) {
        const u = x + round((tilt * k * k) / (len * len));
        const color = round(dark + ((lit - dark) * k) / len);
        if (k < len * 0.54) dot(u + 1, y - k, max(dark, color - 2));
        dot(u, y - k, color);
      }
    }
    // Wildflowers between backlit blade clusters.
    for (let x = 0; x < span; ) {
      const width = roll(15, 77),
        tall = roll(3, 12);
      for (let i = 0; i < width * 1.3; i++) {
        const u = roll(0, width);
        const len = round(3 + roll(0, tall) * sin((u * Math.PI) / width));
        grass(x + u, roll(-6, -4), len, round((len * roll(-7, 1)) / 10), 20, roll(23, 28));
      }
      for (let i = 0; i < width; i++) dash(x + roll(0, width), roll(-5, -3), roll(1, 6), roll(21, 25));
      for (let i = 0; i < width * 0.72; i++)
        grass(x + roll(0, width), -4, roll(2, 6), roll(-3, 2), 21, roll(24, 29));
      if (random() < 0.7) {
        const red = random() < 0.55;
        const a = x + roll(7, width),
          flowers = roll(3, 7);
        for (let k = 0; k < flowers; k++) {
          const u = a + roll(-11, 11),
            h = roll(6, tall + 6);
          const v = -4 - h;
          line(u + 2, -4, -2, -h, 22);
          line(u, v + 5, -2, -2, 25);
          dash(u - 1, v, 4, red ? 31 : 33);
          dot(u, v + 1, red ? 30 : 32);
          dot(u + 1, v, red ? 32 : 34);
          dash(u - 1, v - 1, roll(1, 2), red ? 32 : 34);
          dot(u + 2, v - 1, red ? 31 : 33);
        }
      } else {
        // A handful of silver grass plumes.
        const n = roll(2, 4);
        for (let k = 0; k < n; k++) {
          const u = x + roll(3, width),
            v = roll(-24, -15);
          line(u + 3, -6, -3, v + 8, 23);
          line(u, v + 2, -4, -3, 27);
          line(u - 1, v, -4, -2, 19);
        }
      }
      x += width + roll(0, 24);
    }

    // Ivy anchored under the lip. Each tendril has its own dark cast shadow.
    function ivy(x, length) {
      let dir = 1;
      for (let k = 0, u = x; k < length; k++) {
        const v = 6 + k;
        if (random() < 0.18) u += roll(-1, 1);
        dot(u + 1, v + 2, 1);
        dot(u, v, 21);
        if (k % 3 === 0 && random() < 0.84) {
          dir *= -1;
          const c = max(21, roll(22, 25) - floor(k / 10));
          const a = u + (dir === 1 ? 1 : -3);
          dash(a + 1, v + 2, 3, 1);
          dot(a + 2, v + 3, 1);
          dash(a, v, 3, c);
          dash(a, v + 1, 3, c - 1);
          dot(a + 1, v + 2, c - 1);
          dot(a, v, c + 1);
        }
      }
    }
    for (let x = 0; x < span; ) {
      const width = roll(7, 46),
        h = roll(3, 9);
      const drapes = roll(1, round(width * 0.22));
      for (let k = 0; k < drapes; k++) ivy(x + roll(0, width), roll(5, 43));
      for (let u = 0; u < width; u++) {
        const v = roll(2, 5),
          len = round(sin((u * Math.PI) / width) * h) + roll(0, 4);
        dash(x + u, v - 1, roll(1, 4), roll(24, 28));
        for (let k = 0; k < len; k++) dot(x + u, v + k, round(25 - (k / len) * 5));
        dot(x + u, v + len, 20);
      }
      for (let k = 0; k < width * 1.5; k++) dash(x + roll(0, width), roll(4, 8), roll(1, 4), roll(21, 25));
      for (let k = 0; k < width * 0.6; k++)
        grass(x + roll(0, width), 4, roll(1, 4), roll(-2, 2), 23, roll(25, 29));
      x += width + roll(5, 58);
    }

    // Petals lodged in the joints of the pavement.
    for (let i = 0; i < 28; i++) {
      const x = roll(0, span),
        n = roll(2, 6);
      for (let j = 0; j < n; j++) {
        const u = x + roll(-12, 12),
          v = roll(-4, 3);
        dash(u, v, roll(1, 3), roll(31, 32));
        dot(u - 1, v, 30);
      }
    }

    const stone = bake(above + depth, 0);
    const c = stone.getContext('2d');
    const fade = c.createLinearGradient(0, above + 21, 0, above + 75);
    fade.addColorStop(0, colors[0] + '00');
    fade.addColorStop(1, colors[0]);
    c.fillStyle = fade;
    c.fillRect(0, above + 15, span, depth - 15);

    // Separate the flower bed and bridge lip to make room for a walkable stone deck.
    const deck = document.createElement('canvas');
    deck.width = span;
    deck.height = stone.height + 24;
    const road = deck.getContext('2d');
    road.drawImage(stone, 0, 0, span, above, 0, 0, span, above);
    road.drawImage(stone, 0, above, span, depth, 0, above + 24, span, depth);
    for (let row = 0; row < 4; row++) {
      for (let x = -roll(1, 32); x < span; ) {
        const w = roll(20, 46),
          y = above + row * 6;
        road.fillStyle = colors[2];
        road.fillRect(x, y, w, 6);
        road.fillStyle = colors[roll(4, 6)];
        road.fillRect(x + 1, y, w - 1, 5);
        road.fillStyle = colors[8];
        road.fillRect(x + 2, y, roll(3, w - 3), 1);
        for (let i = 0; i < 5; i++) {
          road.fillStyle = colors[roll(3, 7)];
          road.fillRect(x + roll(1, w - 4), y + roll(1, 4), roll(1, 3), 1);
        }
        x += w;
      }
    }
    // Low foreground silhouettes, moving faster than the road.
    pixels.fill(0);
    for (let pass = 0; pass < 2; pass++) {
      const c = pass ? 0 : 20;
      for (let x = 0; x < span; ) {
        const w = roll(10, 55),
          h = roll(6, 18);
        for (let i = 0; i < w * 2; i++) {
          const u = roll(0, w),
            len = ceil(sin((u * Math.PI) / w) * roll(1, h));
          grass(x + u, 0, len, round((roll(-7, 2) * len) / 10), c, c);
        }
        // Wide arched leaves to punctuate the finer grass.
        if (random() < 0.7) {
          for (let j = 0; j < 6; j++) {
            const dir = j % 2 ? 1 : -1;
            const u = x + round(w / 2),
              reach = roll(5, 22),
              len = roll(7, 23);
            for (let k = 0; k < reach; k++) {
              const v = -round(len * sin((k / reach) * 1.77));
              const size = round(4 * sin((k / reach) * Math.PI));
              line(u + k * dir, v, 0, size, c);
              line(u + k * dir, v + 1, 0, size, c);
            }
          }
        }
        x += w + roll(0, 45);
      }
    }

    const glow = document.createElement('canvas');
    glow.width = glow.height = 15;
    const g = glow.getContext('2d'),
      aura = g.createRadialGradient(7, 7, 0, 7, 7, 7);
    aura.addColorStop(0, colors[27] + '80');
    aura.addColorStop(1, colors[27] + '00');
    g.fillStyle = aura;
    g.fillRect(0, 0, 15, 15);
    g.fillStyle = colors[19];
    g.fillRect(7, 7, 1, 1);
    return { stone: deck, plants: bake(front, above - front + 1), glow, bottom: colors[0] };
  }

  function draw(ctx, width, height, groundY, cameraX, t, biome = 0) {
    const { stone, plants, glow, bottom } = (cache[biome] ||= paint(biome));
    const floorY = round(groundY),
      near = round(cameraX * 1.23);
    const start = (x) => -((x % span) + span) % span;
    if (height > floorY + depth) {
      ctx.fillStyle = bottom;
      ctx.fillRect(0, floorY + depth, width, height - floorY - depth);
    }
    for (let x = start(round(cameraX)); x < width; x += span) ctx.drawImage(window.PixelHD?.detail(stone,true) || stone, x, floorY - above - 12, stone.width, stone.height);
    for (let x = start(near); x < width; x += span) ctx.drawImage(window.PixelHD?.detail(plants,true) || plants, x, height - front, plants.width, plants.height);
    const alpha = ctx.globalAlpha;
    for (let i = floor((near - 50) / 84); i * 84 < near + width + 50; i++) {
      const u = round(i * 84 - near + 29 * cos(i * 3) + 15 * sin(i * 27 + t));
      const v = height - 25 + round(14 * cos(i * 83 + t * 0.73));
      if (v <= floorY + 15) continue;
      ctx.globalAlpha = alpha * (0.5 + 0.5 * sin(i * 17 + t * 2.7)) ** 2;
      ctx.drawImage(glow, u - 7, v - 7);
    }
    ctx.globalAlpha = alpha;
  }
  window.Ground = { draw };
})();
