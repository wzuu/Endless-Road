/* Painted sprite parts, aligned at whole pixels. X points in the direction of travel. */
(() => {
  'use strict';
  const { round, floor, sin, cos, PI } = Math;
  const ink = '#161426';
  const fire = '#ff5341',
    gold = '#ffcc61',
    ice = '#fffde6';
  const palette = {
    x: ink,
    v: '#281f42',
    n: '#27345a',
    b: '#365689',
    c: '#7295c0',
    m: '#abcde3',
    w: '#e4f6fb',
    W: ice,
    o: '#f09a46',
    g: gold,
    G: '#fff895',
    t: '#127191',
    u: '#29b6bc',
    i: '#62ede4',
    a: '#b8fff5',
    k: '#601938',
    h: '#ad1d39',
    r: '#e82b32',
    R: fire,
    y: '#ff9662',
  };
  function rect(c, col, x, y, w = 1, h = 1) {
    c.fillStyle = col;
    c.fillRect(round(x), round(y), round(w), round(h));
  }
  function part(ox, oy, grid, extra) {
    const rows = grid.trim().split(/\s+/);
    const img = document.createElement('canvas');
    img.width = Math.max(...rows.map((s) => s.length));
    img.height = rows.length;
    const c = img.getContext('2d'),
      colors = { ...palette, ...extra };
    rows.forEach((s, y) => {
      for (let x = 0; x < s.length; ++x) if (colors[s[x]]) rect(c, colors[s[x]], x, y);
    });
    return (dst, x, y, w = img.width, h = img.height) =>
      dst.drawImage(img, round(x + ox), round(y + oy), round(w), round(h));
  }
  // Rasterized strokes stay crisp even as the arm rotates.
  function line(c, col, x, y, u, v, size = 1) {
    const n = Math.max(Math.abs(round(u - x)), Math.abs(round(v - y)), 1);
    const d = (size - 1) / 2;
    c.fillStyle = col;
    for (let j = 0; j <= n; ++j)
      c.fillRect(round(x + ((u - x) * j) / n - d), round(y + ((v - y) * j) / n - d), size, size);
  }
  function begin(c, x, y, dir = 1) {
    c.save();
    c.imageSmoothingEnabled = false;
    c.translate(round(x), round(y));
    if (dir < 0) c.scale(-1, 1);
  }
  const mask = part(
    -14,
    -19,
    `
    ...xx...............xx
    ...xWx.............xWx
    ...xWWxx..........xWWx
    ...xWRWWx...xxxxxxWRWx
    ....xmhrWxxxWWWWWWrhWx
    ...xwckhWWWWWWWWWWrhWx
    .xxmwWmrWWWWWWWrWWWmWx
    ..xbmwWWWWWmWWrRrWWWWxx
    ...xmWwmWWWmWWWrWWWWwwx
    ..xwwmWWWWrrWWWWWrWWrx
    xxmmwwWmWWWrrWWWrWWrxx
    .xxbmmWWmWWWxxrWWWxxgx
    ...xwmwWmWrWxGGxxWWxx
    ..xwmcmWmWWrrxxxWWWmWx
    .xmmxbmwmWrrWWWWWWWxxx
    .xxxbmcmcWWWWWWWWmmxx
    ...xbccbkcmmwwWWWxx
    ...xxbbxxkkbcmmxx
    .....xx...xxxxx
  `,
  );
  const body = part(
    -9,
    -2,
    `
    .....xxxxxxx
    ....xbcmbbgbx
    ...xnbcnvngtxx
    ..xnttbnvgtiox
    ..xnunvnbtnnxx
    ..xbtnvnnggox
    ..xnnnkkkrrhx
    .xnbvvrrroghx
    .xnbbbvvnoxbtx
    xbbnnnnxvbxbux
    xuttnnvxvbtxx
    xxiuutxxvttgx
    ..xxxx..xxxx
  `,
  );
  const sleeve = part(
    -4,
    -3,
    `
    ..xxxx
    .xtiubx
    xtutnbx
    xbtnvvx
    xnnbux
    xnvigx
    .xxgox
    ...xx
  `,
  );
  const collar = part(
    -9,
    -3,
    `
    ..xxxxx
    .xRRryyxxxxxx
    .xhryRRRRRryyx
    .xkhrRRrrRrrrx
    xrhkkhhrrrhhx
    .xxxhkkkkkxx
    ....xxxxxx
  `,
  );
  const tail = part(
    -14,
    -6,
    `
    ...........xxx
    .......xxxxiux
    ....xxxbutttnx
    ..xxuttnbbnvx
    .xbtnvnnvvxx
    xognvvxxxx
    .xxxxx
  `,
  );
  const boot = part(
    -3,
    -8,
    `
    .xxxx
    xbnbvx
    xnnbbx
    .xcmx
    .xbnx
    .xvvxx
    .xnnbbx
    .xxxxxx
  `,
  );
  const bootFar = part(
    -3,
    -8,
    `
    .xxxx
    xvnvx
    xvvnx
    .xbnx
    .xvnx
    .xvvxx
    .xvnnbx
    .xxxxxx
  `,
  );
  let worn = [0,0,0,0,0];
  const dress = (look) => { worn = look; };
  const tints = [ice, '#69fff2', '#ffbc49', '#d999ff', '#98baff'];
  const shades = [ink, '#117b93', '#bd3f2a', '#6034a0', '#3d55be'];
  const heads = [
    mask,
    part(-9,-21,`
      ...xxx........xxx
      ..xWWx.......xWWx
      ..xWiWx.....xWiWx
      ...xWiWx...xWiWWx
      ...xWiWx...xWiWx
      ....xWiWx.xWiWx
      ....xWiWx.xWiWx
      .....xWWxxxWWx
      ....xWWWaaaWWWxx
      ...xWWWaaiiaWWWWx
      ..xWWwaaiiiiawWWWx
      .xWWwmwwaiuawwwWWx
      .xWwmwWWwuwWWwwwwx
      xWwmxWWWWiWWWxWwwx
      .xmmwxxWWWWWxWwwx
      .xwmwxixWWWxixwwx
      xwwmwwxxWWWxxwwwx
      .xwmwwWWWhWWWwwx
      ..xwmwwWWWWWwwx
      ...xxmmmwwwmmxx
      .....xxmmmmxx
      .......xxxx
    `),
    part(-10,-19,`
      ....xx...xxx...xx
      ...xgox.xggox.xogx
      ...xoogxgGgggxxgox
      ..xxooggGGGgggggoxx
      .xgogGGggoggGggggogx
      .xogggggoroggggggox
      xgggoooogGgooooggggx
      .xgogGGggoggGGGgogox
      xgoxxxxxgggxxxxxxggx
      .xggxGWxxgxxWGxxgogx
      xooggxxxggggxxxgggx
      .xogggoowwwwoogggox
      xggogowwwxxwwwoogogx
      .xxogowWxxxxWwogoxx
      ..xoggooWxxWooggox
      .xogoogwwwwwwgoox
      ..xxoogggggggoxx
      ....xxoogggoxx
      ......xxooxx
      ........xx
    `),
    part(-9,-18,`
      ..xx....xx
      ..xnx...xvx...xx
      ...xnnxxxvnxxxvx
      .xxxnnbnnbbbnvvxx
      ..xnbbccbbnbbnnnx
      xxnnbcvnbbnnnbbbnx
      .xnbbnnnnbbnnnccbnx
      .xnnbbbnnnnbbbnnnnx
      xxnbnvvbbbnnnnnvvvx
      .xnnvxxxnbbbbbxxxvx
      xnbnvxGGxxnnxxGGxnx
      .xnnvvxxxnggooxxnnx
      ..xnnnvvxgGGgggggox
      .xnbbbbbnxgggoooooox
      ..xnnnbbnvxgoxxxxxx
      ...xnbnnnbxxxxnx
      ..xxvvnbnnnnnvx
      .....xxvvvvvxx
      .......xxxxx
    `),
    part(-10,-20,`
      ..xx..............xx
      ..xgx..x.....x...xgx
      ...xgxxgx...xgxxxgx
      ...xggggx...xgggggx
      ....xggox...xoggox
      ...xxooxxiiixxooxx
      x..xiiiaaaaaiiiiix..x
      xixaiiittuutttiiiaxix
      .xaiitttiaaittttiiix
      xxiuutttiaaittttuixx
      .xuiittttiittttiiux
      xuaixxxuutttuuuxxxiax
      .xutxGGxxuuuuxxGGxtux
      .xittxxxuuaauuxxxtiix
      xaiuuiiuwaaaawiiuuiiax
      .xxiiuuaaxxxxaauuiixx
      ...xiuuwwaaawwwuuix
      ..xuxuiiwaaawiixuux
      .xx..xxuiwiwiuxx..xx
      .......xxiiixx
      .........xxx
    `),
  ];
  function ornaments(c, x, h, t, look) {
    const [wing,, , , aura] = look;
    if (aura) for (let i=0;i<5+aura;i++) {
      const a = i*2.4+t*(1+aura*.25);
      const px=x+22*cos(a), py=h+16-((i*13+t*18)%42);
      rect(c, shades[aura], px-1, py-1, 3, 3);
      rect(c, tints[aura], px, py, i%2+1, 1);
      if (aura===4) rect(c, ice, px, py-2, 1, 4);
    }
    if (!wing) return;
    for (let j=0;j<2;j++) {
      const span=(j ? 1 : .67)*(1+wing*.07), flap=sin(t*5)*5;
      for(let i=6;i>=0;i--) {
        const d=wing===3 ? 21+7*cos(i*1.12) : 30-i*2;
        const u=x-span*d, v=h+5+span*(-23+i*5+flap);
        line(c,ink,x,h+3,u,v,5);
        line(c,j ? shades[wing] : '#384470',x,h+3,u,v,3);
        line(c,j ? tints[wing] : '#a2bed3',x-6,h+1,u,v-1,1);
        if (wing===4 || wing===2) rect(c,ice,u-2,v-2,2,2);
      }
    }
  }
  function crown(c,x,y,id) {
    if (!id) return;
    for (let i=-6;i<=6;i++) {
      const a=Math.abs(i);
      const size=2+(a===6?3:a===0?4+id:a===3?id:0);
      rect(c,ink,x+i,y-size-1,1,size+2);
      rect(c,gold,x+i,y-size,1,size);
      rect(c,ice,x+i,y-size);
    }
    rect(c,shades[id],x-2,y-4,5,4);
    rect(c,tints[id],x-1,y-5,3,5);
    rect(c,ice,x,y-4);
  }
  function scarf(c, x, y, t, speed) {
    const span = speed ? 32 : 24;
    for (let i = span; i >= 0; --i) {
      const k = i / span,
        b = i * 0.27 - t * (speed ? 15 : 7);
      const z = round(y + k * (speed ? -4 : 1) + sin(b) * 3 * k + 1.7 * sin(b * 0.57) * k);
      const a = round(y + 2 + k * (speed ? 3 : 6) + sin(b + 2) * 2.8 * k);
      if (i < span - 3) {
        rect(c, '#591630', x - i, a, 1, 1 + round((1 - k) * 4));
        rect(c, i < span - 6 ? '#ba1e35' : '#ff5337', x - i, a, 1, 1 + round((1 - k) * 2));
      }
      const h = 4 + round(1.5 * sin(b + 0.4)) - (k > 0.85 ? round((k - 0.85) * 20) : 0);
      if (h >= 0) {
        rect(c, '#75152b', x - i, z - 1, 1, h + 2);
        rect(c, sin(b + 1) < -0.55 ? '#c41830' : '#f62928', x - i, z, 1, h);
        rect(c, k > 0.85 ? '#ffbf61' : fire, x - i, z);
        if (k > 0.22 && k < 0.37 && h > 3)
          rect(c, '#ffb156', x - i, z + 1 + Math.abs(i - round(span * 0.29)));
      }
    }
  }
  function blade(c, x, y, angle, time, id) {
    if (id >= 5 && window.Regalia) return Regalia.sword(c,x,y,angle,time,id);
    const a = cos(angle),
      b = sin(angle);
    const X = (d) => x + a * d,
      Y = (d) => y + b * d;
    const ux = X(22),
      uy = Y(22),
      tipX = X(27) + b,
      tipY = Y(27) - a;
    line(c, ink, X(-6), Y(-6), X(4), Y(4), 3);
    line(c, ink, X(3), Y(3), ux, uy, 4);
    line(c, ink, ux, uy, tipX, tipY, 3);
    line(c, '#6eace3', X(3), Y(3), ux, uy, 2);
    line(c, ice, X(4) + b * 0.7, Y(4) - a * 0.7, ux + b * 0.7, uy - a * 0.7);
    line(c, ice, ux, uy, tipX, tipY);
    line(c, ink, X(4) + b * 3, Y(4) - a * 3, X(4) - b * 3, Y(4) + a * 3, 3);
    line(c, gold, X(4) + b * 3, Y(4) - a * 3, X(4) - b * 3, Y(4) + a * 3);
    rect(c, gold, X(-6) - 0.5, Y(-6) - 0.5, 2, 2);
    if (id) {
      const w = [0,2,4,3,5][id], end=26+id;
      line(c,shades[id],X(6),Y(6),X(end),Y(end),w);
      line(c,tints[id],X(6)+b,Y(6)-a,X(end)+b,Y(end)-a,2);
      if(id===3) line(c,tints[id],X(end),Y(end),X(20)+b*11,Y(20)-a*11,3);
      if(id===4) for(const offset of [-4,4])
        line(c,tints[id],X(9)+b*offset,Y(9)-a*offset,X(22),Y(22),1);
      for (let i=8;i<end;i+=5) rect(c,ice,X(i),Y(i));
    }
    const d = (time * 24) % 78;
    if (d > 6 && d < 24) {
      rect(c, '#d7ffff', X(d) - 2, Y(d), 5, 1);
      rect(c, '#d7ffff', X(d), Y(d) - 2, 1, 5);
    }
  }
  const clamp = (f) => Math.max(0, Math.min(1, f));
  function hero(c, x, y, dir, pose = 'idle', phase = 0, t = 0, look = worn) {
    begin(c, x, y, dir);
    const run = pose === 'run',
      air = pose === 'jump' || pose === 'fall';
    const dash = pose === 'dash',
      struck = pose === 'hurt';
    const lunge = pose.startsWith('attack'),
      cast = pose === 'cast';
    const f = floor(t * 16) / 16;
    const step = f * PI * 4;
    const swing = sin(PI * clamp((phase - 0.1) * 1.32));
    const bend = dash ? 6 : run ? 3 : lunge ? swing * 5 : struck ? -3 : air ? 1 : 0;
    const h =
      -20 +
      (dash
        ? 6
        : run
          ? 2 + 1.5 * Math.abs(cos(step))
          : air
            ? 1
            : struck
              ? 2
              : cast
                ? -2 * sin(PI * phase)
                : lunge
                  ? 2 * swing
                  : sin(f * 3) * 0.65);
    const pace = run ? 7 * cos(step) : dash ? 8 : air ? -5 : lunge ? 5 : 3;
    const frontY = run ? Math.min(0, -sin(step) * 4) : air ? -4 : 0;
    const backY = run ? Math.min(0, sin(step) * 4) : dash ? -2 : 0;
    const lean = round(bend);
    if (!window.Cinema?.active) ornaments(c, lean-3, h, f, look);
    let angle = 0.23,
      handX = 4,
      handY = h + 10;
    if (run || dash) {
      angle = 2.98 + 0.09 * sin(step);
      handX = -8;
      handY = h + 6 + cos(step);
    }
    if (air) {
      angle = pose === 'jump' ? 1.93 : -0.62;
      handX = 6;
      handY = h + 9;
    }
    if (struck) {
      angle = 0.72;
      handX = 3;
      handY = h + 1;
    }
    if (cast) {
      angle = -1.3;
      handX = 11;
      handY = h + 1 - 3 * sin(PI * phase);
    }
    if (lunge) {
      const ease = clamp((phase - (pose === 'attack2' ? 0.23 : 0.12)) * 2.5);
      const arc = ease * ease * (3 - 2 * ease);
      const recover = clamp((phase - 0.65) / 0.35);
      // A low follow-through leads directly into the next upward cut.
      if (pose === 'attack1') angle = -2.6 + 3 * arc - 0.1 * recover;
      if (pose === 'attack2') angle = 0.37 - 1.6 * arc + 0.23 * recover;
      if (pose === 'attack3') angle = -1 + 1.04 * arc + 0.2 * recover;
      handX = 7 + lean + cos(angle) * 5 - recover * 6;
      handY = h + 5 + sin(angle) * 4 + recover * 4;
    }
    if (window.Cinema?.active) {
      Cinema.hero(c,look,lean,h,pace,frontY,backY,handX,handY,angle,t,pose);
      c.restore();
      return;
    }
    if (look[1]>=5 && window.Regalia) {
      Regalia.hero(c,look,lean,h,pace,frontY,backY,handX,handY,angle,f,pose,blade);
      crown(c,lean+1,h-17,look[2]);
      c.restore();
      return;
    }
    scarf(c, lean - 5, h - 2, f, dash || run || lunge || air);
    line(c, ink, 0, h + 7, pace, frontY - 5, 6);
    line(c, ink, -1, h + 7, -pace - 1, backY - 5, 6);
    line(c, '#304772', -1, h + 7, -pace - 1, backY - 5, 4);
    bootFar(c, pace, frontY);
    boot(c, -pace - 1, backY);
    if (run || dash || air || lunge) tail(c, -4, h + 10);
    line(c, ink, 4, h + 9, -17, h + 12, 4);
    line(c, '#425080', 4, h + 8, -17, h + 11, 1);
    rect(c, gold, -17, h + 11, 2, 2);
    rect(c, '#9b682f', -13, h + 10, 1, 3);
    rect(c, gold, -11, h + 10, 1, 2);
    if (run || dash) {
      // The forward arm counterbalances the trailing sword.
      const reach = run ? 13 + 3 * cos(step) : 12;
      line(c, ink, lean, h + 4, reach, h + 7, 5);
      line(c, '#37658b', lean, h + 4, reach, h + 7, 3);
      rect(c, gold, reach - 2, h + 6, 1, 3);
      rect(c, '#5aa5b2', reach, h + 6, 2, 2);
    } else {
      line(c, ink, 2, h + 4, 7, h + 9, 4);
      rect(c, '#426689', 5, h + 5, 2, 2);
    }
    body(c, lean * 0.36, h + 2);
    blade(c, handX, handY, angle, t, look[3]);
    const shoulder = lean - 5;
    line(c, ink, shoulder, h + 5, handX, handY, 6);
    line(c, '#254069', shoulder, h + 5, handX, handY, 4);
    line(c, '#438295', shoulder, h + 4, handX, handY - 1);
    line(c, '#57d0bf', shoulder + 1, h + 3, handX * 0.5 + shoulder * 0.5, handY - 3);
    sleeve(c, shoulder - 1, h + 6);
    rect(c, gold, handX - 2, handY - 2, 2, 3);
    rect(c, '#9cc5d7', handX, handY - 2, 2, 2);
    rect(c, ink, handX, handY + 1, 2, 1);
    heads[look[1]](c, lean + 1, h + 1);
    crown(c, lean + 1, h - [15, 11, 14, 13, 12][look[1]], look[2]);
    collar(c, lean, h + 1);
    c.restore();
  }
  // Dedicated portrait, painted at 1:1 for the top bar.
  const face = part(
    0,
    0,
    `
    ...xxx.....................xx
    ...xWWxx..................xWx
    ...xmWWWxx...............xWWx
    ...xmWRWWWx............xxWRWx
    ...xcWrrWWWxx...xxxxxxxWWrrWx
    ....xmWhrWWWWxxxWWWWWWWWhhmWx
    ....xcmkhrRWWWWWWWWWWWWWhhcWx
    ...xmmwckhRWWWWWWWWrWWWWrhxwx
    .xxmwwWmkrrWWWWWWWrRrWWWWrcmx
    ...xcmmWrWWWWWWWWWrRrWWWWWWmx
    ..xmwWwwmWWWWWWWWrRWRrWWWWWWx
    xxxwwmmWWmmWWWWWWWrWrWWWWWWwwx
    .xbmcwwWWwmWWrrWWWWrWWWWWrrwmx
    ..xcwwwmwmmwWWrrrWWWWWrWrrWWx
    ..xmWmWwwmmwWwWrrrWWWWWrrWWxx
    .xmmwmwwmmwwWWwwxxrWWWrxWxxgx
    xcmcmmWmmwWWWrxxxggxxxxWWxxx
    xxbcmmwmcwWrrrWWxGGggxxWWWmx
    .xmbmmwmcwwWWWWWWxxxxWWWWWWmx
    xbcmmcmwccwWWrrrrrWWWWWWWwwWxx
    xxbcmbcwmmwwrrrWWWWWWWWWwxxxx
    .xbmcbbcwmwwWWWWWWWWWWwmcxxx
    xxcbcbxbcwmwwwwWWWWWWwmccbx
    .xbbcbkxxxccmmwwWWWWwmmxx
    xxbxkhRRRrrhhxxccmmmxxxhhhx
    xhhRRRyyRRrrrrrrxxxhhrrrRrx
    hrrRRRrryRRRRRRRRRRRRRyyrrx
    rhhrryyyyyRRrrrrrrrrRrrhhx
    rkkhhrrrRRRRRRRRRRRrrhkkx
    hxttxkkkhhrrrRRrrrrhkkxbtux
    xxuiiutxkkkhhhhkkkxvbxnnuubx
    xiuttbutubnxxxxxnnvgoxnnvtuux
  `,
  );
  function portrait(c, x, y) {
    begin(c, x, y);
    rect(c, '#205063', 0, 0, 32, 32);
    rect(c, '#27798a', 0, 19, 32, 13);
    rect(c, '#56bbbf', 0, 26, 32, 6);
    if (worn[1]>=5 && window.Regalia) Regalia.portrait(c,worn[1]);
    else if (!worn[1]) face(c, 0, 0);
    else {
      c.save();
      c.scale(1.25,1.25);
      heads[worn[1]](c,12,24);
      c.restore();
    }
    crown(c,17,9,worn[2]);
    c.restore();
  }
  // Twilight creatures.
  const amethyst = {
    p: '#352056',
    d: '#4f297e',
    l: '#7340ae',
    s: '#a867de',
    j: '#df9fff',
    f: '#ffcede',
    F: '#f24f78',
    H: '#982866',
  };
  const ooze = part(
    0,
    0,
    `
    ...xx...............xx
    ...xfx.............xfx
    ...xFfx...........xfFx
    ...xHFfx...xxxx..xfFHx
    ....xHFHxxxjjsjxxFHHx
    ....xdHHjsjjjjsjsHHpx
    .....xsffsslllsjlldx
    ....xsjjslllllllldddx
    ....xjfslllddddddddddx
    ...xsjslldddpppppppddx
    ...xssldddpppHfpppfppx
    ...xslslddppHGGhppgGpx
    ..xsllldddpxhWWgppgWpx
    ..xsllldddpphGGgppgGpx
    .xsllldddppppggppppgpx
    .xsllddhdppHHppppppHHx
    xsllddpppppppppppppppdx
    xsddpppvppvvvpppppppddx
    xdppvppdppvvxvvvvvppldx
    xppvvpdlldpvxvvvvvppppx
    .xxxvppppvxxxxxxxxvvxx
    ....xxxxxx........xx
  `,
    amethyst,
  );
  const imp = part(
    -10,
    -19,
    `
    ...xx............xx
    ...xjx..........xjx
    ...xsFx..x..x..xFsx
    ...xsdFx.xjxxxFsdx
    ....xldHxsjjsHdldx
    ....xlpslllsllppx
    ....xpllppppppppx
    .....xdpjjpppjppx
    ......xpGWjppWGpx
    ......xpjGjppjGpx
    ....x.xppppppppx
    ...xsxpldVffVpx
    ..xslplddffffx
    ...xpmspddppx
    ....xpldspdx
    .....xppppx
    ....xmx.xmx
    ....xx..xx
  `,
    { ...amethyst, V: ice },
  );
  const wingUp = part(
    0,
    0,
    `
    ..............xxx
    ...........xxxjsx
    ........xxxsjssx
    ......xxsslllx
    .....xjldddHHx
    ....xsddppFHHx
    ....xdpFppFFHx
    ...xspHFpxxFHx
    ...xdxHppx.xxx
    ..xspxHppx
    .xspppHpx
    xspppppx
    xxxppxx
    ...xxx
  `,
    amethyst,
  );
  const wingOut = part(
    0,
    0,
    `
    ........xxxxxxx
    ....xxxxsjsssssxxx
    ..xxsslllddppddllsxx
    .xsllpppppFFFFHpppllx
    xsldpFHHHpxxHFFHHpppdx
    xlpFHHHHppx.xppxxxxxxx
    xppHpppppx...xx
    xppppxxxx
    .xpxx
    ..x
  `,
    amethyst,
  );
  const wingDown = part(
    0,
    0,
    `
    .xxxxxxx
    xsjjjsssxx
    xllpllllldx
    .xpppHppppldx
    ..xpxFHppppllx
    ...xxFHHppppdx
    ....xHFHppppdlx
    .....xpxpHHppdx
    ......xxpHFFppx
    ........xpHHFpx
    .........xxxxxpx
    ..............xx
  `,
    amethyst,
  );
  function bat(c, pose, phase, t) {
    const beat = sin(t * 19);
    const rush = pose === 'attack';
    const y = round((rush ? 1 : 0) + sin(t * 38));
    if (rush) c.translate(3, 0);
    for (let d = -1; d <= 1; d += 2) {
      c.save();
      c.scale(d, 1);
      if (beat > 0.52 || pose === 'windup') wingUp(c, 5, y - 21);
      else if (beat < -0.52 && !rush) wingDown(c, 5, y - 11);
      else wingOut(c, 5, y - 15);
      c.restore();
    }
    imp(c, 0, y);
  }
  const hood = part(
    -9,
    -17,
    `
    ...........xxxx
    ......xxxxxuiux
    ....xxuittttxx
    ..xxittttbnx
    .xiuttttttbbxx
    xtutttbbbxgobux
    xuttnnbbxogGgbx
    xtnbnbbxgoxxogx
    xbnnnbxgoxvxxox
    xnvnbbgoxvvvxox
    xtnvbogxvaxxaox
    xbnbogxxviuxixo
    .xtooxxvxiuxixx
    .xoxnxxvvxxxxvx
    .xxbtnxxvvvxxx
    ...xxgogxxgx
    .....xxxxx
  `,
  );
  const robe = part(
    -10,
    0,
    `
    ....xxxxxxxxxxxx
    ....xutbnbbbnbox
    ...xntbbtnnnbggx
    ..xbnbtxbtttoxgbx
    ..xtnbtnxbbgoxtgx
    .xtbbbtuxogxnbxox
    .xbnnbuxogxvnbtox
    xtnbnbioxnvvgxttx
    xnbbtnugxbnvognbx
    xbntxgoxnnnngbnxtx
    xnbxgxnbnntgubx.ox
    xtxoxbnxnbobgx..xx
    xuoxbnvxbtuxx
    xgxxtvx.xox
    xx.xtx..xx
    ...xx
  `,
  );
  const orb = part(
    -5,
    -5,
    `
    ....xx
    ..xxGoxx
    .xgxxogox
    .xoxuuxox
    xgoaWWaugo
    xoxuaWuoxx
    .xgxauxgx
    .xxoxxox
    ...xggx
    ....xx
  `,
  );
  function mage(c, pose, phase, t) {
    const wind = pose === 'windup',
      rush = pose === 'attack',
      z = round(sin(t * 4));
    const offset = -20 + z + (wind ? -2 : 0);
    const a = wind ? -0.13 : rush ? 0.64 : 0.13;
    const dx = 16 * sin(a),
      dy = 16 * cos(a);
    for (let i = 0; i < 5; i++) {
      const n = (t * 12 + i * 4) % 18;
      rect(c, n < 8 ? '#4ef5dc' : '#2984a3', -3 + cos(4 * i + t * 3) * 6, -n, 1, 3);
    }
    robe(c, 0, offset);
    hood(c, wind ? -1 : rush ? 3 : 0, offset + 1);
    line(c, ink, 11 - dx, -18 + dy, 11 + dx, -18 - dy, 3);
    line(c, gold, 11 - dx, -18 + dy, 11 + dx, -18 - dy);
    line(c, ink, 11, -18, 5, offset + 4, 6);
    line(c, '#186989', 10, -18, 5, offset + 4, 4);
    rect(c, gold, 8, -20, 1, 5);
    rect(c, '#71e6ff', 10, -19, 3, 2);
    orb(c, 11 + dx, -18 - dy);
    if (wind) {
      rect(c, ice, 9 + dx, -18 - dy, 5, 1);
      rect(c, ice, 11 + dx, -21 - dy, 1, 7);
    }
  }
  // Scarlet gate guard.
  const bruteFace = part(
    -13,
    -19,
    `
    .........x...x.......xx
    ....xx..xnx.xbx..x...xWx
    ....xoxxnbxxbbxxxbx..xGx
    .....xGgnnbbnnbbbnxxxgox
    ..xxbxWGgbbnnbnnbbnxgox
    ...xbcxgGgnnvvvvvvooox
    ..xcnnbxogRrRRRyyRRox
    xxbcnbnnxrrRhhrRRhhrx
    .xbnbbvxxkxxxkhRrkxx
    ..xnvnRryxWGGxxrxGWx
    .xbnvrokhrxggxRyroxh
    xxnvxxghrrhkkhxxrrrx
    .xvxxrhkkhrrWWxxxWxx
    xnvxkhrhkxxkWxxxxWx
    xxvxkkhkxxgWxxxrxWgx
    .xxnkxkkhrorrryrrrox
    .xnvvxxxxkhrrrrrrhx
    ..xvx.....xkkkkkkx
    ...x.......xxxxxx
  `,
  );
  const bruteBody = part(
    -11,
    -1,
    `
    .....xxxxxx.xxxxxx
    ...xxrRRRrrxrryRRrxx
    ..xhhrRRRRhhrrRRRrrx
    .xrhkkhrrrhhrrrrrhkx
    xrrkhhkkhxxhkkhhkkx
    xhkrrRhhhkxrrrrhhkx
    .xkhhhkkxxxhkkkrhkx
    .xxkkggonnbxnnnbogx
    .xnnovnvvggoonvnvbx
    xbxxnnbbxgGgonbbnxxx
    xcnvxvnvxxogxxnvnvbx
    xbnvxxbbbbvxnbbbvvnx
    xxnbbxxvvvxvvvvbbbbx
    .xvgogxxxxxnvxvoogxx
    .xxxxxx...xxxxxxx
  `,
  );
  const bruteArm = part(
    -5,
    -4,
    `
    ....xxxx
    ..xxrRRrx
    .xrRRRRrhx
    xrrRrrrrkx
    xrrhhhrhhx
    xhhrrrhkkx
    xkkkgggox
    xgnnbbnvx
    xnbbvvvnx
    .xvvvggox
    .xggovvvx
    ..xxxxxx
  `,
  );
  const fist = part(
    -4,
    -4,
    `
    ..xxxxx
    .xryRrrx
    xrRrrhrhx
    xrhhhhrhx
    xhrrrhhkx
    .xhhrrkx
    ..xkkkx
    ...xxx
  `,
  );
  const guardFoot = part(
    -4,
    -9,
    `
    ..xxxxxx
    .xbnvvnx
    xnnvnvxx
    xnnbnbx
    .xvvvxx
    .xogoox
    .xvnvvxx
    .xnvnnbbx
    .xxxxxxxx
  `,
  );
  function brute(c, pose, phase, t) {
    const wind = pose === 'windup',
      run = pose === 'run';
    const rush = pose === 'attack' ? sin(clamp(0.2 + phase * 0.97) * PI) : 0;
    const stride = run ? sin(t * 12) : 0;
    const x = round(wind ? -3 : pose === 'hurt' ? -4 : 7 * rush);
    const y = round(-20 + (wind ? 2 : run ? Math.abs(stride) * 2 : sin(t * 5)));
    const forward = x + 14;
    guardFoot(c, 5 + stride * 5, Math.min(0, -cos(t * 12) * 3 * run));
    guardFoot(c, -6 - stride * 5, Math.min(0, cos(t * 12) * 3 * run));
    bruteArm(c, x + 9, y + 3);
    fist(c, forward, y + 11);
    rect(c, ink, x - 4, y - 4, 9, 10);
    bruteBody(c, x / 2, y - 1);
    bruteFace(c, x + 3, y + 1);
    const a = round(x - 9 + (wind ? -6 : rush * 24 + stride * 4));
    const b = round(y + (wind ? -7 : 11 - 12 * rush));
    line(c, ink, x - 6, y + 3, a, b, 10);
    line(c, '#b82234', x - 6, y + 3, a, b, 8);
    bruteArm(c, x - 8 + 6 * rush, y + 1);
    line(c, ink, a - 3, b + 1, a - 3, b - 3, 3);
    line(c, gold, a - 3, b + 1, a - 3, b - 3);
    fist(c, a, b + 1);
    if (wind) {
      rect(c, gold, x - 1, y - 9, 3, 1);
      rect(c, ice, x - 1, y - 9, 1, 1);
      rect(c, gold, a - 4, b + 1, 3, 1);
      rect(c, gold, a + 3, b - 1, 1, 3);
    }
  }
  // An old warlord with a fire crest and two articulated pauldrons.
  const bronze = {
    f: '#8c3d34',
    j: '#ce652c',
    l: '#e19837',
    Q: '#ffe481',
    d: '#403353',
    e: '#64455c',
    s: '#a6766a',
  };
  // Frost on silver and cooling obsidian are two palette variants of the lamellae.
  const silver = {
    x: '#101731',
    n: '#567ba6',
    v: '#264377',
    l: '#a9e8ff',
    g: '#ecffff',
    o: '#5dbef5',
    f: '#466094',
    j: '#269fda',
    b: '#7ba4ce',
    s: '#f7ffff',
    d: '#4588c4',
    e: '#9acefa',
    h: '#103866',
    r: '#0d7ca6',
    k: '#10193b',
    R: '#05c3dd',
    y: '#80faff',
  };
  const obsidian = {
    x: '#160d21',
    n: '#332234',
    v: '#1d172b',
    l: '#b6211e',
    g: '#ff6228',
    o: '#d22d1e',
    f: '#640f20',
    j: '#d42e15',
    b: '#52374e',
    s: '#d74a40',
    d: '#421c32',
    e: '#764058',
    h: '#cc1e18',
    r: '#ff5618',
    k: '#8a1621',
    R: '#ffa828',
    y: '#fff88e',
  };
  function armour(ox, oy, grid) {
    const pieces = [bronze, silver, obsidian].map((p) => part(ox, oy, grid, p));
    return (c, x, y, biome) => pieces[biome](c, x, y);
  }
  // Arctic spirit beneath a broad silver kasa.
  const frost = part(
    -17,
    -18,
    `
    .xxxxxxxnnnvnxxxxxxvvvvvxx
    xlgnbooxvvvnnnnvnvvvvvvvvxx
    xnvbgglxnnnnvvxxxxvvxxxxnvx
    xrvvnnnxvvvvvxxiiixvxiaixx
    xRxlgggxvvvxxxxWaaixxWaiux
    xrxnnnvxvvvvvxxxiiiuxiuux
    xhxogglxxvnnvvxxxxxixxxx
    xhxxvvvbxvvnnnvxvxvxxxvx
    xrxxogglgxnnvvngnxixnogx
    xrxvnvnnvxnnnnvngxigxgnx
    xixoxllggxvvnnvvxvixxxx
    xixoxvvnnbxvvnnnvxixvnx
    xaxaoxggggoxxvvnvvixvx
    .xrxvxxxnvvxxnnvvvnxx
    .xixxvnnnggxxxxnnnxx
    .xaxxnnnvnnnnvxxxxx
    .xrxxvvvvgogllllgox
    ..x..xxxxxxxxxxxx
  `,
    silver,
  );
  const brim = part(
    -26,
    -31,
    `
    ............................xx
    ..........................xxaixx
    ........................xxaagGgixi
    ......................xxglongonglgxx
    ....................xxglnnvngvnnvnlgxx
    ..................xxglnnnvnnlnvnnnnnolxx
    ...............xxxglonnbvnnngoovnbnnvvnogxxx
    ............xxxggnonnbvnnnnglnovnbnbnvvnonglxxx
    .........xxxgllnonnnbvnnnnggnngovvnbbnvvnvonnggxxx
    ......xxxggnnnonnbbbvnnnnggnnngovvnnbbnvvnnonngglxxx
    ...xxxglllnoonnbbbvvnnnngggnnggovvnnbbbbvvnnnonngglxx
    .xxgggnglllllllllllllggggggggggggggggggggggggggggggggx
    xiaaaaaaaaaaauuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuuaaaaix
    xxnnggggggggggggggggxonnbnnnnnnnnnooxnnnnnnnnnnnnnnxx
    ..xxvvnonnnnnnnnnvvxixvxvvvvvvvnnvloxvvvvvvvvvvvvxx
    ....xxxvvbbbbbbvvxxuxxxxxvvvvvvvvvnggxxxxxxxxxxx
    .......xxxxxxxxxx..x....xxxxxxxxxxxxxx
  `,
    silver,
  );
  const basalt = part(
    -18,
    -29,
    `
    ...........xxx
    ...........xggx.........xx
    .......xx..xlggx...xx..xgx
    .......xgx.xnlgox..xgxxogoxxxx
    .......xlgxxnvlggxxogglglgognoxx
    ........xvgglvnxjxxxnlgglgognnxx
    ....xx..xnvglglxvvvxvnogoggnnngx
    ....xgxxnvnvllglllxvvvxnnRgnvgxx
    .....xlgnvvvnnxxoloxvvvxoRoyogx
    ......xnlgnvlonnvvlgooxxxRogoxx
    .....xxvnnolnollvvvxlggyRRgoxlgx
    ....xngxxnngnngolnvxxxnogoogxggx
    ....xnnngxllonnngggloovvlnvnngnx
    .....xxnxxllvxvnxxxlnvyxvvxynvvx
    .....xgvnxlvnxxRnyyyxxlgnolxRRgx
    ....xolnnxvnnvlxgWWWWyxxglxyWWyx
    ....xvvvoxlgonoxxgGyyyxvgvxyRglx
    ...xlnonxnooogvvvxxgoxlvRjvxxvvx
    ....xxlvlxonngllxxvvxllogolvvlgx
    ....xnlovnngovvllnnggxvvxxvvlvgx
    ...xgoxxnvnvgnnyyvvogggggggnnyyx
    ....xnnxlvxxnnvyovnnyryryrvnnyxx
    ....xlxgvnxxxxxygvnvygygygnvnyxx
    .....xxxvnxvxxvyRggggggggggggyox
    .......xlnvnoggloxxogovvovnggox
    .......xnvvonongolllvvvvlllloxx
    ........xgllgvxxoogglvvvlggoox
    ..........xxoxxxvnnooglggovxx
    ................xxxxxxgxxxx
  `,
    obsidian,
  );
  const horn = part(
    -14,
    -18,
    `
    .........xx
    ........xgx
    ......xxlgx
    .....xnlgx
    ....xnnlx
    ...xnnolx
    ..xvngygx
    ..xvllvnx
    .xvvvnnolx
    .xvvoooggx
    .xnggyrnngx
    .xlgvnnnnngx
    ..xnvnnnvoogxx
    ..xnnnllgggggnx
    ...xllggRovvvnxx
    ....xgynnvvngogx
    .....xxvvvlggnvx
    .......xxxxvvvxx
    ...........xxx
  `,
    obsidian,
  );
  const spike = part(
    -18,
    -13,
    `
    xx
    xgx........xx
    xlgxx......xgx
    .xogox.....xgox
    .xnlggxx...xlgox
    ..xvvogoxxxnvogx
    ..xvvnnngglxnlgoox
    ...xnvvnnvlgoxnvlgx
    ....xglnnvvnlglovvx
    .....xogognnvnggxvx
    ......xllolgglxvvxx
    ........xvnnvvnnx
    .........xxxxxxx
  `,
    obsidian,
  );
  const cold = ['#183670', '#075ccd', '#03a7d6', '#38e6ff', '#deffff'];
  const hot = ['#811123', '#d51e16', '#ff5510', '#ff9d12', '#fffe8a'];
  // Each lick of fire climbs independently, shedding a trailing ember.
  function flame(c, x, y, width, h, t, colors) {
    const k = floor(t * 16);
    const height = round(h * (0.84 + 0.16 * sin(k * 0.7 + x)));
    const radius = width * 0.5;
    for (let i = 0; i < height; i++) {
      const n = i / height;
      const base = Math.min(1, 0.32 + 4 * n);
      const a = round((1 - n) * radius * base);
      const u = round(n * (3 * sin(k * 0.54 - n * 7) + 3 * n));
      const left = x - a + u;
      rect(c, colors[n < 0.7 ? 1 : 2], left, y - i, a * 2 + 1);
      if (a > 0) rect(c, colors[3], left + 1, y - i, 2 * a - 1);
      if (a > 1 && n < 0.58) rect(c, colors[4], left + 2, y - i, 2 * a - 3);
      if (i > 2 && n < 0.63) {
        const edge = n * 2 + sin(k * 0.6 - n * 5 + x) * 2;
        rect(c, colors[2], left - 1 + edge, y - i, 2);
      }
    }
    const age = (k + Math.abs(x)) % 12;
    rect(c, colors[3], x + 4 + sin(0.62 * k), y - height - age, 2, 2);
  }
  function shroud(c, x, y, t) {
    const step = floor(t * 14);
    for (let i = 0; i < 27; i++) {
      const a = round(2 * sin(step * 0.5 + i * 0.35)),
        u = round(cos(i * 0.34 + step * 0.9));
      const w = 17 - floor(i * 0.13);
      rect(c, '#122045', x - w + a, y + i, 2 * w);
      rect(c, '#1c518a', x - w + a + 2, y + i, 2 * w - 6);
      rect(c, '#1e2c5e', x - w + a + 7, y + i, w - 4);
      rect(c, i < 20 ? '#93ddf4' : '#0ecde6', x - w + 2 + a, y + i, 2);
      rect(c, '#32a5cb', x + 3 + a + u, y + i, 2);
      rect(c, i < 20 ? '#93ddf4' : '#0ecde6', x + w - 5 + a, y + i, 2);
    }
    for (let i = 0; i < 27; i++) {
      const h = 7 + 5 * cos(step * 0.33 + i * 0.58) + 2 * cos(i * 1.6);
      const px = x - 15 + i;
      rect(c, cold[0], px, y + 26, 1, h);
      if (h > 2) rect(c, cold[1], px, y + 27, 1, h - 1);
      if (h > 4) rect(c, cold[2], px, y + 29, 1, h - 3);
      if (h > 7) rect(c, cold[3], px, y + 32, 1, h - 6);
      if (i % 6 === 0) rect(c, cold[4], px, y + 26 + h, 1, 2);
    }
  }
  const warMask = part(
    -17,
    -29,
    `
    .........xx......................xx
    .........xgx..........xxx........xgx
    .........xGox........xogox.......xQx
    .........xGGgx......xogwgox.....xggx
    ......xxxxQGgoxx...xoggGggox...xggox
    .....xseebxggglxxx.xlgxxxglx.xxgglox
    ....xsnbbbbxlggggxxxlgnnnlgxxoglglx
    ...xsbnenbnnxolgQgggggngnggggggglx
    ...xenebnbnnnxfolggggglgllllljofx
    ..xelgnbnoooonxjjoolgogGgogolljx
    ..xfnvobndvvvxnxxxxloogGgoolxxx
    ..xlovxneevvnvlggggllgggglllgogx
    .xjovvxnvnnnnvvlgooxxxRRrxxxlllgx
    .xevglxvvedvnngoxrrRyyRRyyyrrrrox
    xoodvvxvnnvlxllxrRrxxhhrRRrhxxxrx
    xoonvvvxnnbxgoxrRhxQGGxxhrxxGQhx
    xfnvlolxvvlxxhhrrhhxWWWGxRxGWWrx
    xnnxxnnxxxjgrrrrhkkkxxxrggrxxkhx
    xfogxxvnxloyhhrhkrorRhyrrRyhrrrx
    xnnndxxnxlrxhhkkRrrhkkhkkkhrhhkx
    xoogxxvxxooxkkhrrryvwWWxxxxWWrx
    xnnnxxxnvvlxrrhkxrhxxwxxxxxxwhx
    xxlgggvxxvvxohhkxxxxGxxxxxxGxxx
    .xnnnnxvnvvxkhhrhxgGGrxxxxhGGx
    ..xxxxxxxvlxkkkroooRrrhhhrrrox
    .........xxxhkkkhhrrryyrryyhx
    ...........xxxkhkhrRRRRRRrhx
    ..............xvxxhrrrrrrhx
    ...............xxxxxxxxxxx
  `,
    bronze,
  );
  const pauldron = armour(
    -12,
    -7,
    `
    ...........xxxxx
    ........xxxggllgxx
    .....xxxssdddnnolgx
    ....xssednnnvvnnjlgx
    ...xsenndnnnnvvvnlox
    ..xlgggggggggggooffx
    ..xnnnvvnvlllndnlgggx
    .xlggllgnvngllnvvvlxx
    .xnnvngooxxggovvvvlox
    .xeeenvooggolnnednvlx
    .xvvxxlojxxjgoxvvvvlx
    xlgllogoxxnxogolggllfx
    xvvnnbnvxgrgxvnnnnvnox
    xenndnvnxxGxxennvnnvfx
    xvvvxxvlglglgxvvvnnvox
    xlgllggoxxxfolglllgllx
    xbbdnvnvnvvnenvnnnvvfx
    xvvvnnnnvxxvvvvnvnvnox
    xxlggggggx.xxxogggglx
    ..xxxxxxx.....xxxxxx
  `,
  );
  const cuirass = armour(
    -17,
    -4,
    `
    .......xxxxxxxxxxxxxxxxxxxxxx
    .....xxeeeednnnlgnneddnnennlgx
    ....xennnnvnnnnnjlgllggllglgnx
    ....xnnvvvvnnnvnnvglglololoovx
    ....xvnvnlgnnxlggllnvxxvllvvnnx
    ....xnnggvvnngggxvvxxnnxvngllnx
    ....xgnvvnnnbbgoxvvxlgloxvvxnox
    ....xnvvnnbnvlggllglxgxxgglllox
    ....xnnnvvnxgvvxvjjloGoovxvxxox
    ....xlggllvxneddnvxgoQolxnnnvnx
    ....xnvvvxnxlgggggnxogoaggggnx
    ....xlgggvvxxnnvvvnlgnjnvnvnnx
    ....xvnnvnnggggggoxoooooxggggx
    ...xrrhrrhhrhrrRrxlgggglxrrrrx
    ...xkhhrRRrrrRhhxxgoxooggxxhhx
    ...xlxxxxxxxxxxxxolgogogogxxxx
    ..xgnngxnnenvnvgvfxjgggxfgvnngx
    ..xnvnggnnvvvnlgnnnxllxvnlvnnox
    .xgxxvnxolggglggovvvxxxvvlolgglx
    .xfnnvngnvvvnnlgennvxnnelgvnvnnx
    xgllgggolgvvvlglgglgxgggllggggglx
    xennnvgxxlgllggnvvnvxnnvnvnvnvvgx
    xlvvvlxnvxvvvnlnvnnvxnvnbxvnnnvox
    xggllgxvvnnbvggllgggxggglxggglglx
    .xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
  `,
  );
  const greave = armour(
    -6,
    -19,
    `
    ..xxxxxxxxxx
    .xennnnbnnngx
    xndndnnvvnngx
    xevvnnnnvnggx
    .xnnvvvvvnvox
    .xlggggggllx
    ..xnnennnvox
    .xnooggggoox
    .xnvvlggvvnx
    .xogglgggoox
    .xnnvvvnvvox
    .xlgoggglgox
    .xvvvnvvvvnx
    .xennnvvnvox
    .xlgggggggox
    .xvnnvnvnnnxx
    xnbnnnnvvvnnbxx
    xnnnvnnnnnnnnnox
    xxxxxxxxxxxxxxx
  `,
  );
  const claw = armour(
    -7,
    -5,
    `
    ....xxxxxxxxx
    ..xxlggglgggox
    .xogglolggggllx
    xolxxRRrrrRrrxx
    xjxRyRrRrRrhrrhx
    xlxrrrrhhrrhrrhx
    xoxhrrhhkhhkhhkx
    .xxrrhhkkhkxghx
    ..xhkhkoglxgox
    ...xxlgoxgoxx
    .....xxx.xx
  `,
  );
  function warlord(c, pose, phase, t, biome) {
    const run = pose === 'run',
      wind = pose === 'windup';
    const frostLord = biome === 1,
      giant = biome === 2;
    if (giant) c.scale(1.14, 1.14);
    const rush = pose === 'attack' ? sin(clamp(0.18 + phase * 1.05) * PI) : 0;
    const stride = run ? sin(t * 8) : 0;
    const x = round(wind ? -4 * phase : pose === 'hurt' ? -4 : 6 * rush);
    const y = round(
      (frostLord ? -43 : -36) +
        (wind ? 3 : frostLord ? 2 * sin(t * 4) : run ? Math.abs(stride) * 3 : sin(t * 4)),
    );
    if (frostLord) {
      shroud(c, x * 0.5, y + 3, t);
      for (let d = -1; d <= 1; d += 2) {
        const a = x + d * (36 + 3 * sin(t * 2)),
          b = y + 1 + 4 * sin(4 * t + d);
        flame(c, a, b + 4, 12, wind ? 29 : 19, t, cold);
        flame(c, x + d * 16, y + 2, 12, 24, t, cold);
      }
    } else {
      if (giant) {
        for (let i = 0; i < 6; i++)
          flame(c, x - 24 + 8 * i, y - 5, 17, (wind ? 45 : 37) + (i % 3) * 3, t, hot);
      } else {
        const tick = floor(t * 12);
        for (let i = 0; i < 30; i++) {
          const n = (tick + 30 - i) % 30;
          const dx = x - i - 2,
            dy = round(y - 13 - 5 * cos(i * 0.15) + 4 * sin(0.33 * i - tick * 0.55));
          const h = round((30 - i) * (wind ? 0.78 : 0.54));
          rect(c, '#7e122a', dx, dy - h * 0.5, 1, h + 1);
          rect(c, '#e6242f', dx, dy - h * 0.5, 1, h * 0.62);
          rect(c, '#ff7b32', dx, dy - h * 0.42, 1, h * 0.25);
          if (i % 7 === 0) rect(c, n < 10 ? gold : fire, dx - n * 0.4, dy - n, 2, 2);
        }
      }
      greave(c, 9 + stride * 6, Math.min(0, -cos(t * 8) * 5 * run), biome);
      greave(c, -10 - stride * 6, Math.min(0, cos(t * 8) * 5 * run), biome);
    }
    const armShadow = ['#9b1935', '#28558b', '#a31811'][biome];
    const armLight = ['#e73533', '#78e0ff', '#fd420c'][biome];
    for (let d = 1; d >= -1; d -= 2) {
      const px = round(x + (d === 1 ? 17 : -14));
      const py = y + (d === 1 ? 2 : 5);
      const handX = round(px + d * (5 + (wind ? 6 : 0)) + rush * (d === 1 ? 18 : 32));
      const handY = round(
        y + 17 + (wind ? -23 * clamp(phase * 1.6) : 0) - rush * 15 + d * stride * 4 + sin(t * 5 + d),
      );
      line(c, ink, px, py, handX, handY, 13);
      line(c, armShadow, px, py, handX, handY, 10);
      line(c, armLight, px - 2, py, handX - 2, handY, 4);
      if (giant) {
        c.save();
        c.scale(-d, 1);
        spike(c, -px * d, py - 2);
        c.restore();
      }
      pauldron(c, d === 1 ? px : px - 2, d === 1 ? py - 1 : py - 4, biome);
      claw(c, handX, handY, biome);
      if (wind && biome) flame(c, handX, handY + 1, 12, 19 * phase + 4, t, giant ? hot : cold);
      if (d === 1) {
        cuirass(c, x / 2, y, biome);
        if (giant) {
          basalt(c, x, y);
          horn(c, x - 9, y - 18);
          c.save();
          c.scale(-1, 1);
          horn(c, -x - 14, y - 18);
          c.restore();
        } else if (frostLord) {
          frost(c, x, y);
          brim(c, x, y);
        } else warMask(c, x, y);
        if (wind) {
          rect(c, frostLord ? '#3fefff' : '#ff912e', x + 1, y - 13, 17, 1);
          rect(c, ice, x + 3, y - 13, 4, 1);
          rect(c, ice, x + 10, y - 13, 4, 1);
          rect(c, ice, x + 4, y - 15, 1, 5);
        }
      }
    }
  }
  // Each creature is assembled around the same foot origin as the player.
  const wild = {
    boar: part(
      -13,
      -16,
      `
    .........x...x...........
    .......xxrx.xxrx.xx......
    .....xxrRyrxrRRrxRrx.....
    ....xrRyggRRyyRyhhrxx....
    ...xkrrooRRrrrhhxvxxrx...
    ..xvkkhhrkkhhhkkxnbxrxx..
    .xknbnnkkxgxkkkvxxxyyvx..
    .xnbbnnvkkxgxxvvbbvxGGxx.
    xknbnnvbvvxogxxvnxxrrxcox
    xvnvvkkvvvxkxgxxvxgxxxxox
    xvvkkvvnnbxkoxkkvxggxkxxW
    .xvvvxxnvvvxxkkvxxgWWWWxW
    ..xvvxxvvvxxxxkvvxggWWggx
    ...xxx.xxxx...xvvxxxxxxx.
    ...............xx........`,
    ),
    cap: part(
      -10,
      -16,
      `
    .......xxxxxx.......
    .....xxlpppddxx.....
    ....xlWWllpppddx....
    ...xlpWlllpaappdx...
    ..xlppppdppWWppddx..
    ..xpjGpdddddpppggx..
    .xdpppddvvvdddppddx.
    xdddvxxjjjjjxxvvdddx
    xxxjiijGGGGGjjiijxxx
    ...xxjxxvvvxjjxx....
    .....xwwmmmmmxx.....
    ....xWmxxmxxmccx....
    ....xWmxjmxjmnmx....
    .....xwmmbbmmcx.....
    ......xxccccxx......
    ........xxxx........`,
      { l: '#efafff', p: '#af52de', d: '#5a269b', j: '#a8fd64' },
    ),
    drum: part(
      -10,
      -19,
      `
    ...xxx.......xxx....
    ..xggoxxxxxxxogox...
    ..xokxoygggyoxkox...
    ...xxoygggggyoxx....
    ...xooxxxxxxooox....
    ..xogxvGxwxGxvgox...
    ..xoyxkkxmxkkxyox...
    ...xwWWxxkxxWWwx....
    ...xkwmmWWWmmwkx....
    ..xrrhxxxxxxxhrrx...
    ..xhxxgWWWWggxxhx...
    ..xxogwooooyygoxx...
    ..xxgyogggggoogyx...
    ..xxgogxxgxxgoggx...
    ..xxgogxggxggogox...
    ...xxgogxxxgogox....
    ...xkxgyoooyggxkx...
    ....xxxgggggxxxx....
    .......xxxxx........`,
    ),
    stag: part(
      -11,
      -17,
      `
    ..............x...x...
    ...........xxxiaxxaxxx
    ............xtiiaaaix.
    .............xwWWwmxx.
    ............xawmxGxwwx
    ............ximwnmmcbx
    ............xtiawmxxx.
    ...xxxxxxxxxtiuwwmx...
    ..xaiaiiuuiuitiwmax...
    .xawuiwtituitiawmx....
    xaittuiiuwiuiiwmcx....
    .xxuiibttubtuigox.....
    ..xtttbbbtbtbggx......
    ..xbtbxxxxxbttx.......
    ...xxx.....xxx........`,
    ),
    moth: part(
      -5,
      -8,
      `
    .x......x.
    ..x.xx.x..
    ..xgGGgx..
    .xpplpppx.
    .xGxppxGx.
    ..xpgppx..
    ...xGGx...
    ...xppx...
    ....xx....`,
      { p: '#ad62eb', l: '#ffc3ff' },
    ),
    shell: part(
      -13,
      -18,
      `
    ...........x..............
    ......x...xax...x.........
    .....xix..xWix.xax........
    .....xWaxxiWiaxWWx........
    ...xxiiWWiWWWmiiaxx..x....
    .xxiaxxaiimmmixxiiixaax...
    .xWaxbbxxmaiaxbbxxiWiax...
    .xibnbcbximmixcbbnxiax....
    xabnxcmmbxxxxbcmxbnxxx....
    xibbbxmbbxGGxbmxbbbxnxxx..
    xbcmbbxbbxggxbbxbbcxcbnxx.
    xncmmbxbxxxxxxbxbmcxnxGmx.
    xnbbmmxxcmWWmcxxmbnxnxxxax
    xbbnnbbbxxxxxxbbbnnbmWWmx.
    .xWiaaaiaaaaiaaaiaWxbbxx..
    ..xxxxxnbbbbbnxxxxxx......
    .......xxxxxxx............`,
    ),
    scorpion: part(
      -11,
      -10,
      `
    ..............x....x
    .....xxxxxx..xRx..xR
    ...xxrrhhkkxxxyRxxRx
    ..xRyhxxhrrkkxRRrrx.
    .xrrhxggxhhrrxxkkx..
    xRrhxhkkxkkxgGxRhhx.
    xhhxxxhhxxvxxxvkhhx.
    .xkkhxxvvknnkxxkkx..
    ..xxxxxxxxxxxxxxx...`,
    ),
    wheel: part(
      -7,
      -12,
      `
    xggx......xggx
    .xogxxxxxxgox.
    .xWgWWWWWWgWx.
    .xgWrogrorWgx.
    .xWkxWWWWxkWx.
    .xrxGxkkxGxrx.
    .xoxxxWWxxxox.
    ..xWWgxxgWWx..
    ..xgWrrrrWgx..
    ...xWxxxxWx...
    ....xgWWgx....
    .....xxxx.....`,
    ),
    raven: part(
      -7,
      -10,
      `
    ....xx..xx....
    ....xrxxRrx...
    ...xxkkrhx....
    ..xnvbbnxxx...
    ..xvbnnxGGx...
    .xnbvvvhxoggo.
    xnnvrrkvvxoooox
    xvvrRyhhxx....
    .xkkrogx......
    ..xvvxx.......
    ...xx.........`,
    ),
  };
  function wildPose(c, type, pose, f, t) {
    const wind = pose === 'windup',
      strike = pose === 'attack',
      run = pose === 'run';
    const beat = sin(t * (run ? 17 : 5)),
      swing = strike ? sin(PI * f) : 0;
    const limb = (x, y, u, v, col, w = 2) => {
      line(c, ink, x, y, u, v, w + 2);
      line(c, col, x, y, u, v, w);
    };
    c.save();
    if (type === 'boar' || type === 'stag' || type === 'shell' || type === 'drum') {
      const gap = type === 'drum' ? 8 : 12;
      for (const side of [-1, 1])
        for (const z of [-1, 1]) {
          const x = side * gap + z * 3,
            dx = run || strike ? side * z * beat * 5 : 0;
          limb(
            x,
            -12,
            x + dx,
            -3,
            z < 0 ? '#364068' : type === 'stag' ? '#86dfef' : '#75405a',
            type === 'stag' ? 2 : 4,
          );
          rect(c, z > 0 ? gold : ink, x + dx - 2, -3, 5, 2);
        }
    }
    c.translate(0, round(beat * (run ? 2 : 1) + (wind ? f * 3 : 0) - swing * 2));
    if (type === 'stag') {
      for (const j of [-1, 1]) {
        const y = -29 + 2 * j;
        limb(10, y, 10 + j * 8, y - 10, ice);
        limb(10 + j * 8, y - 10, 10 + j * 8, y - 16, '#7effff');
        limb(10 + j * 4, y - 5, 10 + j * 4, y - 12, gold, 1);
        limb(10 + j * 8, y - 10, 10 + j * 13, y - 12, '#7effff', 1);
      }
    } else if (type === 'drum') {
      for (let j = 0; j < 4; j++)
        limb(-13 - j * 3, -8 - j * 4, -16 - j * 3, -12 - j * 4, j % 2 ? '#de8c39' : '#4d2947', 7);
    } else if (type === 'scorpion') {
      let x = -12,
        y = -11;
      for (let i = 0; i < 8; i++) {
        const a = PI + i * 0.365 + swing * 0.65 + beat * 0.09;
        const u = x + cos(a) * 5,
          v = y + sin(a) * 5;
        limb(x, y, u, v, i % 2 ? '#b82b43' : '#612041', 4);
        x = u;
        y = v;
      }
      limb(x, y, x + 2, y + 7, fire, 3);
      rect(c, gold, x + 2, y + 6, 2, 3);
      for (let i = -1; i < 3; i++) limb(i * 6 - 7, -9, i * 8 - 10 + beat * 2, -1, '#b32c49');
      for (const j of [-1, 1]) limb(11, -8, 21 + swing * 5, -8 + j * 6, fire, 4);
    } else if (type === 'wheel') {
      for (let i = 0; i < 14; i++) {
        const a = t * (wind ? 7 : 2) + (i * PI) / 7,
          dx = cos(a),
          dy = sin(a);
        limb(14 * dx, -12 + 14 * dy, 21 * dx - 4 * dy, -12 + 21 * dy + 4 * dx, i % 2 ? fire : gold, 3);
      }
    } else if (type === 'moth' || type === 'raven') {
      const pale = type === 'moth';
      for (const j of [-1, 1]) {
        c.save();
        c.translate(0, -10);
        c.scale(j, 1);
        c.rotate(sin(t * 11) * 0.4 + (wind ? -0.6 : 0));
        for (let i = 0; i < 6; i++) {
          const x = 25 - i * 2,
            y = -14 + i * 5;
          limb(3, i - 3, x, y, pale ? '#9a4cb6' : '#372a60', 5);
          line(c, pale ? '#edbaff' : '#f75143', x * 0.66, y * 0.62, x, y, 3);
          rect(c, pale ? '#ffffff' : gold, x, y, 2, 2);
        }
        if (pale) {
          limb(13, -3, 14, -5, ink, 6);
          rect(c, '#55ffe7', 12, -6, 4, 4);
        }
        c.restore();
      }
    } else if (type === 'cap') {
      for (let j = 0; j < 4; j++) limb(j * 6 - 10, -9, j * 7 - 11 + beat * 2, -1, '#9664c8');
    }
    c.save();
    c.scale(2, 2);
    wild[type](c, 0, 0);
    c.restore();
    if (type === 'drum')
      for (const j of [-1, 1]) {
        const x = j * (20 - swing * 15);
        limb(j * 14, -19, x, -29 + swing * 18, gold);
        rect(c, ice, x - 2, -31 + swing * 18, 5, 5);
      }
    c.restore();
  }

  function enemy(c, type, x, y, dir, pose = 'idle', phase = 0, t = 0, biome = 0) {
    begin(c, x, y, dir);
    if (window.Cinema?.active) {
      Cinema.enemy(c,type,pose,phase,t,biome);
      c.restore();
      return;
    }
    const wind = pose === 'windup',
      rush = pose === 'attack',
      hit = pose === 'hurt';
    if (type === 'slime') {
      const squash = wind ? 5 * phase : rush ? -2 : hit ? 4 : sin(t * (pose === 'run' ? 15 : 5)) * 1.65;
      ooze(c, -11 - squash * 0.5, -22 + squash, 23 + squash, 22 - squash);
    }
    if (wild[type]) wildPose(c, type, pose, phase, t);
    if (type === 'oni') brute(c, pose, phase, t);
    if (type === 'boss') warlord(c, pose, phase, t, biome);
    if (type === 'bat') bat(c, pose, phase, t);
    if (type === 'mage') mage(c, pose, phase, t);
    c.restore();
  }
  window.Actors = { hero, portrait, enemy, dress, blade };
})();
