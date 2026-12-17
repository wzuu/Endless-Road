function arc(x, y, r, from, to, color, width) {
  c.beginPath();
  c.arc(x, y, r, from, to);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
function textAt(text, x, y, size, color) {
  labels.save();
  labels.scale(labels.canvas.width / W / renderScale, labels.canvas.height / H / renderScale);
  const { a, b, c: skew, d, e, f } = c.getTransform();
  labels.transform(a, b, skew, d, e, f);
  labels.globalAlpha = c.globalAlpha;
  labels.font = '900 ' + size + 'px Arial,Road,sans-serif';
  labels.textAlign = 'center';
  labels.lineJoin = 'round';
  labels.strokeStyle = '#1f102a';
  labels.lineWidth = 2.15;
  labels.strokeText(text, x, y);
  labels.fillStyle = color;
  labels.fillText(text, x, y);
  labels.restore();
}
function drawItem(q, t) {
  const x = round(q.x),
    y = round(q.y + (q.type === 'chest' ? 0 : sin(t * 3 + q.seed) * 2));
  if (x < G.cam - 28 || x > G.cam + W + 28) return;
  c.save();
  c.translate(x, y);
  const a = sin(t * 4 + q.seed);
  if (q.type === 'coin' && window.Cinema?.active) {
    Cinema.coin(t,q.seed);
  } else if (q.type === 'coin') {
    const w = 2 + round(3 * abs(sin(t * 3.4 + q.seed * 0.34)));
    light(0, 0, 13, '#ffb500', 0.4);
    rect(-w + 1, -6, 2 * w - 2, 12, '#8e3b1a');
    rect(-w, -4, w * 2, 8, '#702536');
    rect(1 - w, -4, 2 * w - 2, 8, '#ffb40b');
    rect(2 - w, -5, 2 * w - 4, 9, '#ffec5a');
    rect(-1, -2, 2, 4, '#c1641d');
    rect(1 - w, -3, 1, 5, '#fff9b2');
    rect(-2, -5, 4, 1, '#fffde9');
    if (a > 0.7) star(-3, -4, 2, '#ffffe9');
  } else if (q.type === 'seal') {
    light(0, 0, 21, '#ffd43f', 0.68 + 0.17 * a);
    c.rotate(a * 0.13);
    rect(-6, -8, 12, 17, '#661738');
    rect(-3, -10, 6, 2, '#8b2131');
    rect(-5, -7, 10, 15, '#f77c14');
    rect(-4, -6, 8, 13, '#fff5b0');
    rect(-1, 8, 2, 6, '#ac1621');
    rect(-2, 10, 4, 2, '#f84525');
    rect(-3, -3, 6, 6, '#e43920');
    star(0, 0, 2, '#fff794');
    rect(-2, -5, 4, 2, '#e43920');
    if (a > 0.33) star(-5, -7, 3, '#fffef3');
  } else if (q.type === 'chest') {
    shadow(0, 10, 15);
    light(0, -6, 21, '#ffd53d', 0.5 + 0.15 * a);
    rect(-13, -6, 26, 16, '#2c1630');
    rect(-11, -9, 22, 18, '#2c1630');
    rect(-11, -5, 22, 13, '#ab4327');
    rect(-10, -7, 20, 5, '#f66c31');
    for (let i = 0; i < 2; i++) rect(-10, 3 + i * 3, 20, 1, '#772536');
    rect(-11, -1, 22, 3, '#562034');
    rect(-10, -7, 20, 1, '#ffcd63');
    for (const xx of [-10, 7]) {
      rect(xx, -7, 3, 15, '#ffbc37');
      rect(xx, -3, 1, 10, '#fcf089');
    }
    rect(-11, 0, 22, 1, '#ffbb19');
    rect(-4, -2, 8, 7, '#7b2c26');
    rect(-3, -2, 6, 6, '#ffe05c');
    rect(-1, 0, 2, 3, '#641b29');
    star(8, -7, 3, '#fff');
    star(-5, -14 + a * 3, 2, '#fffac2');
  } else {
    const col = { heart: '#ef2946', blue: '#2afcff', fury: '#ff8d1c', ward: '#68ddff' }[q.type];
    light(0, 0, 23, col, 0.6);
    if (q.type === 'heart') {
      for (let j = 0; j < 2; j++) {
        rect(-7 + j * 7, -4, 7, 5, '#661739');
        rect(-6 + j * 7, -6, 5, 2, '#661739');
        rect(-5 + j * 7, -5, 3, 3, col);
        rect(-6 + j * 7, -3, 5, 4, col);
      }
      for (let i = 0; i < 7; i++) {
        rect(i - 7, i, 14 - 2 * i, 1, '#661739');
        rect(i - 6, i, 12 - 2 * i, 1, col);
      }
      rect(-5, -3, 3, 2, '#fffbd9');
    } else {
      for (let i = -8; i <= 8; i++) {
        const w = 7 - floor(abs(i) * 0.78);
        rect(-w, i, w * 2, 1, '#421b3b');
        rect(1 - w, i, w * 2 - 2, 1, col);
        rect(1 - w, i, w - 1, 1, '#ffffff8c');
      }
      star(0, -2, 3, '#fffcec');
    }
  }
  c.restore();
}
function thorns(x, t) {
  if (x < G.cam - 40 || x > G.cam + W + 40) return;
  c.save();
  c.translate(x, 0);
  light(0, -6, 44, '#e72316', 0.58, 20);
  rect(-22, -3, 44, 6, '#35132a');
  rect(-21, -2, 42, 1, '#f72822');
  for (let i = -2; i <= 2; i++) {
    const xx = i * 8,
      h = 16 - abs(i) * 2;
    for (let j = 0; j < h; j++) {
      const w = floor(4 * (1 - j / h));
      rect(xx - w, -j - 2, w * 2 + 1, 1, '#39122f');
      if (w > 0) {
        rect(xx - w + 1, -j - 2, w * 2 - 1, 1, '#ba1926');
        rect(xx - w + 1, -j - 2, w, 1, j < 5 ? '#fb4622' : '#ffa951');
      }
    }
    rect(xx, -h - 2, 1, 3, '#fff3a6');
    rect(xx, -2, 3, 1, '#ffd64b');
    const f = mod(t * 1.3 + i * 0.39, 1);
    rect(xx + 3 * sin(f * 6), -4 - 20 * f, 1, 1, '#ff553d');
  }
  c.restore();
}
function beastWarning(e, b, f) {
  const col = b.color;
  function lane(x, w) {
    rect(x, -5, w, 5, '#4a0f26dd');
    rect(x, -4, w, 2, '#ff4534');
    rect(x, -4, w * f, 2, col);
    for (const edge of [x, x + w]) line(edge, -4, edge, -10, col, 2);
  }
  if (e.type === 'boar') {
    lane(e.x + (e.dir < 0 ? -178 : 0), 178);
    for (let i = 1; i < 5; i++) {
      const x = e.x + e.dir * (i * 34 + f * 10);
      for (const dy of [-5, 5]) line(x, -13, x - 5 * e.dir, -13 + dy, col, 2);
    }
  } else if (e.type === 'shell') lane(e.x - 78, 156);
  else if (e.type === 'scorpion' || e.type === 'cap') lane(e.tx - 19, 38);
  else if (e.type === 'stag') {
    for (const x of [e.tx, e.tx - 65 * e.dir]) {
      lane(x - 14, 28);
      rect(x, -125, 1, 118, '#80efff80');
      for (let i = 0; i < 5; i++) rect(x - 4 + i, -130 + i * 3, 9 - 2 * i, 3, col);
    }
  } else if (e.type === 'wheel') {
    const dx = e.dir * 176;
    for (const dir of [-1, 1]) {
      const y = -17 - dir * 4;
      line(e.x, y, e.x + dx, y, col, 1);
      const x = e.x + dx * (dir > 0 ? f : 1 - f);
      for (const dy of [-3, 3]) line(x, y, x - 5 * dir * e.dir, y + dy, col, 2);
    }
  } else if (e.type === 'drum') {
    lane(e.x - 75, 150);
    for (const ally of G.enemies)
      if (ally !== e && ally.hp > 0 && abs(ally.x - e.x) <= 135)
        line(e.x, -24, ally.x, ally.y - 14, '#ffdf899c', 1);
  } else {
    const y = e.y - e.h * 0.66,
      a = Math.atan2(e.ty - y, e.tx - e.x);
    for (const offset of e.type === 'raven' ? [-0.29, 0, 0.29] : [0]) {
      for (let i = 0; i < 12; i++) {
        const dist = (i + f) * 12;
        rect(e.x + cos(a + offset) * dist, y + sin(a + offset) * dist, 3, 2, col);
      }
    }
  }
  light(e.x, e.y - 16, 32, col, 0.48 * f);
}
function wildShot(q) {
  const { x, y, species } = q,
    col = beasts[species].color;
  light(x, y, 21, col, 0.68);
  if (species === 'wheel') {
    for (let j = 0; j < 6; j++) {
      const a = q.life * 12 + (PI * j) / 3;
      line(x + 5 * cos(a), y + 5 * sin(a), x + 10 * cos(a + 0.5), y + 10 * sin(a + 0.5), col, 2);
    }
    arc(x, y, 6, 0, PI * 2, '#fff5b4', 2);
  } else if (species === 'stag') {
    for (let j = 0; j < 5; j++) rect(x - 4 + j, y - 10 + j * 4, 9 - j * 2, 4, col);
    rect(x - 1, y - 9, 2, 14, '#ffffff');
  } else if (species === 'drum') {
    const a = q.vx < 0 ? PI : 0;
    for (let i = 0; i < 3; i++) arc(x + sign(q.vx) * i * 5, y, 8, a - PI / 2, a + PI / 2, col, 2);
  } else if (species === 'raven') {
    line(x - q.vx * 0.12, y - q.vy * 0.12, x, y, col, 4);
    line(x - q.vx * 0.06, y - q.vy * 0.06, x, y, '#fff2a1', 2);
  } else {
    oval(x, y, 7, 7, '#3f1456');
    oval(x, y, 5, 5, col);
    star(x - 1, y - 1, 3, '#ffffff');
    for (let i = 0; i < 3; i++) {
      const a = i * 2.09 + q.life * 6;
      rect(x + cos(a) * 9, y + sin(a) * 9, 2, 2, col);
    }
  }
}

function telegraph(e) {
  if (beasts[e.type]) beastWarning(e, beasts[e.type], clamp(1 - e.t / e.time, 0, 1));
  const f = 1 - e.t / e.time,
    x = round(e.x),
    y = round(e.y - e.h - 9);
  const col = f > 0.65 ? '#ff3e1a' : '#ffa327';
  if (e.move === 'rush' || e.move === 'oni' || e.move === 'slam' || e.move === 'rain') {
    const slam = e.move === 'slam',
      len = slam ? 170 : e.move === 'oni' ? 97 : 210;
    const starts =
      e.move === 'rain' ? [e.tx - 79, e.tx, e.tx + 79] : [x - (slam ? 85 : e.dir === -1 ? len : 0)];
    for (const left of starts) {
      const r = e.move === 'rain' ? 26 : len,
        l = r === 26 ? left - 13 : left;
      rect(l, -4, r, 5, '#ff243990');
      rect(l, -4, r * f, 2, '#fff08a');
      rect(l, -17, r, 14, '#ff183842');
    }
  }
  if (e.move === 'mage' || e.move === 'rain') light(e.x + e.dir * 12, -21, 23, '#ff2140', f);
  rect(x - 2, y - 9, 5, 13, '#480e22');
  rect(x - 1, y - 8, 3, 7, col);
  rect(x - 1, y, 3, 3, col);
  light(x, y, 15, '#ff2721', f * 0.65);
  light(x, e.y - 12, 35, '#ff310c', 0.16 + f * 0.4);
}
function enemyView(e) {
  if (e.hp <= 0 || e.x < G.cam - 80 || e.x > G.cam + W + 80) return;
  const { x, y, h, type, state } = e;
  shadow(x, 0, h * 0.53);
  if (e.mark > 0) {
    light(x, y - h * 0.45, h, '#994eff', 0.43);
    for (let i = 0; i < 3; i++)
      star(x + 19 * cos(G.age * 6 + i * 2.1), y - h + 4 * sin(G.age * 6 + i * 2.1), 2, '#efafff');
  }
  if (e.warn > 0) {
    for (const dx of [-83, 0, 83]) {
      const tx = e.target + dx;
      rect(tx - 18, -165, 36, 165, '#ff15492a');
      rect(tx - 18, -4, 36, 5, '#ff2544');
      const w = round((18 * e.warn) / 1.35);
      rect(tx - w, -5, 2 * w, 2, '#fff093');
      light(tx, -28, 23, '#ff4635', 0.5, 73);
    }
  }
  if (state === 'windup') telegraph(e);
  if (e.move === 'scorpion' && state === 'attack') {
    const lift = sin(PI * clamp(1 - e.t / e.time, 0, 1)) ** 0.45;
    for (let j = -1; j <= 1; j++) {
      const height = lift * (j ? 32 : 55),
        cx = e.tx + j * 12;
      for (let i = 0; i < 6; i++)
        rect(
          cx - 6 + i,
          (-height * i) / 6 - height / 6,
          13 - 2 * i,
          ceil(height / 6),
          i < 3 ? '#ae1748' : '#ff6357',
        );
      line(cx - 4, 0, cx, -height, '#ffe294', 2);
    }
  }
  if (e.move === 'shell' && state === 'attack') {
    for (let i = -5; i <= 5; i++) {
      const h = sin(PI * clamp(e.t / e.time, 0, 1)) * (i % 2 ? 25 : 16);
      line(x + 14 * i, -2, x + 14 * i, -h, '#70bcff', 5);
      line(x + 14 * i, -3, x + 14 * i, -h, '#d3ffff', 2);
    }
  }

  const pose =
    e.flash > 0.04 && state !== 'attack' && state !== 'windup'
      ? 'hurt'
      : ['wait', 'recover'].includes(state)
        ? 'idle'
        : state;
  const progress = e.t > 0 ? 1 - e.t / e.time : 0;
  if (type !== 'bat' && !beasts[type]?.fly)
    castShadow(x, y, x - G.cam, 1, (ctx) =>
      Actors.enemy(ctx, type, 0, 0, e.dir, pose, progress, G.age, region()),
    );
  Actors.enemy(c, type, x, y, e.dir, pose, progress, G.age, region());
  if (e.frost > 0) {
    for (let i = -2; i <= 2; i++) {
      const u = x + i * 7,
        h = 18 + 7 * (2 - abs(i));
      line(u, -3, u + i * 2, -h, '#65e5ffac', 5);
      line(u, -2, u + i * 2, -h, '#ddffff', 1);
    }
    star(x, y - e.h - 5, 5, '#cfffff');
  }
  if (e.barrier > 0) arc(x, y - h * 0.5, h * 0.64 + 4, 0, PI * 2, '#ffdb59', 2);
  if (type === 'shell' && state !== 'recover') {
    const a = e.dir === 1 ? 0 : PI;
    arc(x, y - 14, 28, a - 0.65, a + 0.65, '#8bf7ff', 2);
  }
  if (beasts[type] && state === 'windup') textAt(beasts[type].name, x, y - h - 23, 8, beasts[type].color);
  if (e.flash) light(x, y - h * 0.52, h * 0.82, '#fff2dc', e.flash * 8);
  if (e.hp < e.max && type !== 'boss' && state !== 'windup') {
    rect(x - 12, y - h - 10, 24, 4, '#1c1027');
    rect(x - 11, y - h - 9, (22 * e.hp) / e.max, 2, '#ff5955');
  }
}
function bulletView(q) {
  if (q.species) return wildShot(q);
  const { x, y, kind, vx, vy } = q;
  if (kind === 'wave') {
    light(x, y, 28, '#20dfff', 0.8);
    arc(x - 15 * sign(vx), y, 21, vx > 0 ? -1.35 : 1.8, vx > 0 ? 1.35 : 4.5, '#9bffff', 3);
  } else {
    const ice = kind === 'ice',
      col = ice ? '#57eaff' : '#ff203c',
      r = ice ? 4 : 6;
    for (let j = 4; j > 0; j--) {
      const kx = x - vx * j * 0.018,
        ky = y - vy * j * 0.018;
      oval(kx, ky, r - j, r - j, col + '9c');
    }
    oval(x, y, r + 1, r + 1, ice ? '#22468b' : '#680e48');
    oval(x, y, r, r, col);
    light(x, y, 21, col, 0.68);
    star(x, y, r - 2, '#fffbd6');
  }
}
function heroView(p) {
  let pose = 'idle',
    phase = 0;
  if (p.hurt || G.fallen) pose = 'hurt';
  else if (p.dash) {
    pose = 'dash';
    phase = 1 - p.dash / 0.19;
  } else if (p.cast) {
    pose = 'cast';
    phase = 1 - p.cast / 0.58;
  } else if (p.lift > 0) {
    pose = 'attack3';
    phase = 1 - p.lift / 0.26;
  } else if (p.atk) {
    pose = 'attack' + p.combo;
    phase = 1 - p.atk / p.duration;
  } else if (p.y < 0) pose = p.vy > 0 ? 'fall' : 'jump';
  else if (abs(p.vx) > 9 || p.sideStep) pose = 'run';
  const x = round(p.x),
    y = round(p.y);
  shadow(x, 1, 18 + y * 0.065);
  castShadow(x, y, x - G.cam, 1, (ctx) => Actors.hero(ctx, 0, 0, p.dir, pose, phase, G.age));
  if (G.guard > 0) {
    light(x, y - 18, 33, '#168aff', 0.5);
    for (let i = 0; i < 4; i++) {
      const a = (i * PI) / 2 + G.age * 3;
      arc(x, y - 18, 28, a, a + 1.18, '#92faff', 2);
      star(x + 28 * cos(a), y - 18 + 28 * sin(a), 2, '#eefaff');
    }
  }
  if (G.boost > 0) light(x, y - 13, 33, '#ff6c14', 0.75);
  c.save();
  if (p.immune > 0 && floor(G.age * 14) % 2 && !p.cast && !p.dash) c.globalAlpha = 0.54;
  if (G.fallen) {
    c.translate(x, y);
    c.rotate(-p.dir * (0.74 - G.fallen) * 1.8);
    c.translate(-x, -y);
  }
  Actors.hero(c, x, y, p.dir, pose, phase, G.age);
  c.restore();
  if ((equipped('cast') && p.energy >= 100) || p.cast) {
    for (let i = 0; i < 3; i++) {
      const a = (i * PI * 2) / 3 + G.age * (p.cast ? 15 : 3),
        r = p.cast ? 36 : 20;
      const xx = x + r * cos(a),
        yy = y - 17 + 13 * sin(a);
      light(xx, yy, 13, '#24ebff', 0.85);
      rect(xx - 1, yy - 3, 3, 5, '#8affff');
      star(xx, yy, 1, '#ffffff');
    }
    light(x, y - 6, 32, '#27ddfc', p.cast ? 0.9 : 0.2);
  }
  if (G.ward) {
    arc(x, y - 18, 24, 0, PI * 2, '#7ffbff', 1);
    light(x, y - 16, 38, '#57fcff', 0.25);
  }
}
function effectView(a) {
  const { x, y, r, dir } = a,
    color = (a.type==='slash' || a.type==='lift') ? window.Regalia?.trail(meta.outfit[3]) || a.color : a.color,
    f = 1 - a.life / a.total;
  c.save();
  c.translate(round(x), round(y));
  c.globalAlpha = clamp((1 - f) * 1.5, 0, 1);
  switch (a.type) {
    case 'form': {
      const { k, n } = a;
      const t = 1 - (1 - f) ** 3;
      light(0, 0, min(85, r), color, 0.48);
      if (a.art === 'grave') {
        for (let i = -3; i <= 3; i++) {
          const dx = i * 36,
            h = round((66 - abs(i) * 6) * min(1, t * 1.6));
          rect(dx - 10, 17 - h, 20, h, '#332244');
          rect(dx - 8, 19 - h, 16, max(0, h - 2), '#655281');
          rect(dx - 7, 18 - h, 15, 2, color);
          line(dx, 26 - h, dx, 42 - h, color, 2);
          for (const d of [-1, 1]) line(dx, 32 - h, dx + d * 5, 27 - h, color, 2);
          star(dx, 15 - h, 4, '#fffada');
        }
        break;
      }
      if (a.art === 'wheel' || a.art === 'lotus' || a.art === 'tempest') {
        const bloom = a.art === 'lotus';
        c.scale(1, bloom ? 0.43 : 0.69);
        const radius = max(3, r * (0.25 + t * 0.74));
        for (let i = 0; i < 8; i++) {
          c.save();
          c.rotate(f * 2.7 + n * 0.81 + (i * PI) / 4);
          if (bloom) {
            c.translate(radius * 0.56, 0);
            c.beginPath();
            c.ellipse(0, 0, radius * 0.42, 9, 0, 0, 2 * PI);
            c.lineWidth = 2;
            c.strokeStyle = color;
            c.stroke();
          } else {
            arc(0, 0, radius, -0.35, 0.04, color, 4);
            line(radius, 0, radius * 0.48, a.art === 'wheel' ? 13 : -29, color, 3);
            star(radius, 0, 3, '#ffffee');
          }
          c.restore();
        }
        break;
      }
      if (k === 'quake') {
        for (let side of [-1, 1])
          for (let i = 0; i < 7; i++) {
            const dx = side * (8 + i * 14),
              h = max(0, 1 - abs(t - i / 8) * 1.6) * (52 - i * 4);
            if (!h) continue;
            line(dx, 17, dx + side * 7, 17 - h, color, 7);
            line(dx, 16, dx + side * 7, 16 - h, '#fff3c2', 2);
          }
      } else if (k === 'vortex' || k === 'echo' || k === 'blood') {
        c.scale(1, 0.32);
        for (let i = 0; i < 3; i++) {
          const angle = (i * 2 * PI) / 3 + f * 4 + n,
            rad = r * (k === 'echo' ? t : 1 - t * 0.78);
          arc(0, 0, rad, angle, angle + 1.65, color, 7);
          if (rad > 2) arc(0, 0, rad - 2, angle + 0.6, angle + 1.65, '#fffdeb', 2);
          if (k === 'blood') light(rad * cos(angle), rad * sin(angle), 21, color, 0.85);
        }
      } else if (k === 'fox') {
        c.translate((n % 2 ? 1 : -1) * 10, -124 * (1 - t));
        c.rotate(0.32);
        line(0, -145, 0, 6, color, 3);
        line(-10, -30, 10, -30, color, 4);
        line(0, -39, 0, 11, '#fff9cf', 2);
        light(0, 0, 30, color, 0.84);
      } else {
        c.rotate(k === 'edge' ? -0.065 : (n % 2 ? 1 : -1) * (k === 'shadow' ? 0.95 : 0.64));
        const l = r * (0.45 + 0.55 * t);
        line(-l, 0, l, 0, color, 10 * (1 - f) + 1);
        line(-l * 1.1, 0, l * 1.1, 0, '#fff8ed', 2);
        for (let i = -2; i <= 2; i++) line(i * l * 0.36, -4, i * l * 0.36 + 12, 4, color, 1);
      }
      break;
    }
    case 'spark':
      line(0, 0, -a.vx * 0.028, -a.vy * 0.028, color, a.r);
      break;
    case 'ghost':
      c.globalAlpha *= 0.33;
      Actors.hero(c, 0, 0, dir, 'dash', 0.5, G.age);
      light(0, -13, 28, color, 0.5);
      break;
    case 'ring':
      arc(0, 0, r * (0.28 + f * 0.72), 0, 2 * PI, color, 3 * (1 - f) + 0.4);
      break;
    case 'bolt':
      for (let j = 0; j < 2; j++) {
        let dx = 0;
        for (let i = 0; i < 16; i++) {
          const tx = sin(i * 18 + floor(a.life * 22) + j) * 11;
          line(dx, -i * 14, tx, -i * 14 - 14, j ? '#fafffc' : color, j ? 1 : 4);
          dx = tx;
        }
      }
      light(0, 0, 54, color, 0.8);
      break;
    case 'dust':
      c.globalAlpha *= 0.5;
      oval(0, 0, r * (1 + f), r, color);
      break;
    case 'impact':
      light(0, 0, 26, color, 0.9);
      line(-10, 12, 10, -12, '#fff3b7', 2);
      line(7, 8, -7, -8, '#ffffff', 1);
      break;
    case 'text':
      textAt(a.text, 0, -sin(f * PI) * 7, a.size * (1 + max(0, 0.28 - f * 2)), color);
      break;
    case 'lift': {
      c.scale(dir, 1);
      const turn = f * 1.35;
      for (let j = 0; j < 3; j++)
        arc(6, -26, 45 - j * 4, -turn - 0.72, 0.84 - turn, j === 1 ? '#fffbd8' : color, j === 1 ? 3 : 5);
      star(6 + 45 * cos(turn + 0.72), -26 - 45 * sin(turn + 0.72), 6, '#fff6b8');
      break;
    }
    case 'slash':
      c.scale(dir, a.combo === 2 ? -1 : 1);
      c.scale(1, a.combo === 3 ? 0.49 : 0.72);
      light(27, 0, 44, color, 0.47);
      light(37, 18, 40, color, 0.56, 10);
      for (let j = 0; j < 3; j++) {
        c.fillStyle = [color + '77', color + 'bb', '#ffffee'][j];
        const radius = r - j * 1.6;
        c.beginPath();
        c.arc(3, -2, radius, -1.34 + f, 1.08 + f * 0.76);
        c.quadraticCurveTo(
          radius * (0.75 + 0.23 * j),
          0,
          3 + radius * cos(-1.34 + f),
          -2 + radius * sin(-1.34 + f),
        );
        c.fill();
      }
      break;
  }
  c.restore();
}
function renderRun() {
  const p = player(),
    cam = round(G.cam),
    b = region();
  const dx = meta.shake ? round((random() * 2 - 1) * shake) : 0,
    dy = meta.shake ? round((random() * 2 - 1) * shake) : 0;
  landscape(cam, b, G.age, false);
  if (window.Cinema?.active) Cinema.road(B+dy,cam-dx,b);
  else Ground.draw(c, W, H, B + dy, cam - dx, G.age, b);
  c.save();
  c.translate(dx - cam, B + dy);
  if (!G.arena) {
    for (const x of G.traps) thorns(x, G.age);
    const guard = roadGuard();
    if (guard && guard.exit - p.x < 154) {
      const x = guard.exit + 12;
      light(x, -32, 13, '#ff5440', 0.6, 48);
      rect(x, -70, 2, 70, '#ff905d99');
      for (let i = 0; i < 6; i++)
        rect(x + 4 * sin(i + G.age * 4), -mod(i * 12 + G.age * 32, 70), 2, 3, '#ffd17c');
      if (guard.exit - p.x < 24) {
        const left = G.enemies.filter(e => e.exit === guard.exit && e.hp > 0).length;
        textAt('击败拦路妖兽 ×' + left, x, -78, 9, '#ffe294');
        star(guard.x, guard.y - guard.h - 10, 4, '#ffbd55');
      }
    }
  }
  for (const q of G.items) drawItem(q, G.age);
  if (G.arena) {
    for (const gate of [arenaGate() - 124, arenaGate() + 205]) {
      light(gate, -40, 15, '#ed315f', 0.78, 75);
      rect(gate, -92, 2, 92, '#ff587461');
      for (let i = 0; i < 6; i++)
        rect(gate + 4 * sin(i + G.age * 4), -mod(i * 17 + G.age * 41, 90), 2, 3, '#ff9b61');
    }
  }
  function drawAtDepth(actor, draw) {
    c.save();
    c.translate(0, round(actor.depth));
    draw(actor);
    if (actor.hp > 0 && abs(actor.x - G.cam - W / 2) < W / 2 + 40) {
      const x = actor.x,
        y = actor.y,
        h = actor.h || 34;
      if (actor.armor > 0) {
        arc(x, y - h * 0.5, h * 0.65, G.age * 3, G.age * 3 + 4.8, '#ffc44d', 2);
        light(x, y - h * 0.5, h, '#ffb234', 0.27);
      }
      if (actor.daze > 0)
        for (let j = 0; j < 3; j++) {
          const a = G.age * 7 + j * 2.094;
          star(x + cos(a) * 13, y - h - 12 + sin(a) * 4, 3, '#ffef7a');
        }
      if (actor.stone > 0) {
        for (let j = 0; j < 4; j++)
          for (let i = -1; i <= 1; i++) {
            const u = x + i * 9 - 5 + (j % 2 ? 2 : 0),
              v = y - j * 8 - 8;
            rect(u, v, 9, 8, '#444058');
            rect(u, v, 8, 7, '#8e899b');
            rect(u, v, 7, 2, '#d7cbd4');
          }
      }
      if (actor === p && actor.frost > 0)
        for (let i = -2; i <= 2; i++) line(x + i * 5, y, x + i * 7, y - 42 + abs(i) * 8, '#86ebffcd', 4);
    }
    c.restore();
  }
  for (const e of G.enemies) if (e.depth <= p.depth) drawAtDepth(e, enemyView);
  if (!G.cut) drawAtDepth(p, heroView);
  for (const e of G.enemies) if (e.depth > p.depth) drawAtDepth(e, enemyView);
  for (const q of G.bullets) drawAtDepth(q, bulletView);
  if (!G.cut) for (const a of effects) effectView(a);
  c.restore();
  wind(b, G.age, cam, false);
  if (flash > 0) {
    c.globalAlpha = flash;
    rect(0, 0, W, H, '#fff6d5');
    c.globalAlpha = 1;
  }
  if (p.hurt) {
    c.globalAlpha = p.hurt * 2;
    rect(0, 0, W, H, '#ed1f20');
    c.globalAlpha = 1;
  }
  if (G.cut) vision();
}
