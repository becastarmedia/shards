// Towns: houses, walls, gates and street furniture, in a building style per domain.
const Town = (() => {
  const { merge, shade, post, beam, roof, gable, barrel, crate, logs, lamp, tower, two, DECOR, gem } = Models, { L, T, S } = Shape, M4 = new THREE.Matrix4(), NM = new THREE.Matrix3();
  // wall colour and pattern, beams, roof colour, pattern and steepness, town wall
  const STYLE = {
    N: { w: '#d6c39c', k: 'plain', t: '#5c4028', r: '#9a4e36', rk: 'thatch', h: 2.1, wall: '#9a9284' }, G: { w: '#8a6640', k: 'plank', t: '#4f3824', r: '#5c8a3e', rk: 'moss', h: 2.3, wall: '#6f5134', log: 1 }, I: { w: '#94836f', k: 'brick', t: '#4a4e58', r: '#6b7688', rk: 'metal', h: 1.5, wall: '#7c7a78', chim: 1 },
    T: { w: '#efe7d6', k: 'plain', t: '#8a6f50', r: '#2f78ba', rk: 'thatch', h: 1.6, wall: '#cfc4ae' }, F: { w: '#77532f', k: 'plank', t: '#432e20', r: '#e6eef2', rk: 'thatch', h: 2.9, wall: '#5f452f', log: 1, chim: 1 }, S: { w: '#b7a276', k: 'brick', t: '#4c4566', r: '#6a5a8e', rk: 'thatch', h: 1.8, wall: '#8f8460', rod: 1 },
    E: { w: '#6e564e', k: 'brick', t: '#2e2220', r: '#9c3a24', rk: 'thatch', h: 1.9, wall: '#4c3a36', chim: 1 }, H: { w: '#5d5270', k: 'brick', t: '#2a2438', r: '#3b3252', rk: 'thatch', h: 3.2, wall: '#4a4058' }, U: { w: '#f0e2c0', k: 'plain', t: '#c89a4a', r: '#e2a23a', rk: 'thatch', h: 1.5, wall: '#e0cfa2' }, D: { w: '#dcb880', k: 'plain', t: '#8a5a34', r: '#c98a4c', rk: 'cloth', h: .9, wall: '#c9a468' },
  };
  // what stands in front of a shop: an awning in the colour of the land, a sign with the ware on it, and a table full of goods
  const steel = '#aeb7c2', plank = '#8a6238';
  const WARE = {
    weapon: c => [...[-.5, 0, .5].flatMap(x => [['box', steel, [x, 1.35, 0], [.1, 1, .04], [-.18, 0, 0], 'metal'], ['box', c, [x, .86, .08], [.34, .08, .08], , 'metal'], ['box', '#5c4028', [x, .7, .1], [.07, .26, .07], , 'plank']]), ['box', plank, [0, .5, .05], [1.6, .12, .3], , 'plank'], ['box', plank, [0, 1.5, -.12], [1.6, .1, .08], , 'plank']],
    armour: c => [post(-.35, 0, 1.1, .05), ['box', steel, [-.35, 1.2, 0], [.6, .66, .34], , 'metal'], ['box', c, [-.35, 1.2, .18], [.16, .5, .04], , 'metal'], ['ball', steel, [-.35, 1.72, 0], .3, , 'metal'], ['box', c, [.5, .75, .05], [.66, .9, .1], [-.2, 0, 0], 'metal'], ['box', steel, [.5, .75, .12], [.14, .7, .06], [-.2, 0, 0], 'metal']],
    fish: c => [['box', plank, [0, .62, 0], [1.7, .14, .7], [.18, 0, 0], 'plank'], post(-.7, 0, .6, .06), post(.7, 0, .6, .06), ...[-.6, -.2, .2, .6].flatMap((x, i) => [['oct', i % 2 ? '#8fb0c4' : c, [x, .78, .02], [.2, .16, .52], [.18, 0, 0], 'metal'], ['oct', '#6d8a9c', [x, .84, -.3], [.24, .08, .2], [.18, 0, 0], 'metal']])],
    herbs: c => [-.5, .1, .65].flatMap((x, i) => [L('#a8763c', [[0, .24], [.36, .3]], { n: 7, k: 'thatch', p: [x, 0, i % 2 * .2] }), ['ball', ['#5c8a3e', c, '#e88ab0'][i], [x, .42, i % 2 * .2], .42, , 'moss']]),
    metal: c => [['box', steel, [-.3, .14, 0], [.8, .26, .5], , 'metal'], ['box', c, [-.3, .4, 0], [.56, .24, .4], , 'metal'], ['rk0', '#77736b', [.55, .2, 0], [.7, .6, .6]], ['oct', c, [.6, .5, .1], [.26, .3, .26], , 'crystal']],
    tools: c => [-.5, 0, .5].flatMap((x, i) => [['box', '#7a5534', [x, .75, 0], [.08, 1.5, .08], [-.16, 0, 0], 'plank'], ['box', i === 1 ? c : steel, [x + (i === 1 ? .14 : 0), 1.36, -.12], i === 1 ? [.34, .34, .07] : [.66, .12, .1], [-.16, 0, 0], 'metal']]).concat([['box', plank, [0, .5, -.12], [1.5, .1, .1], , 'plank']]),
    timber: () => logs(0, 0, 4, .15, 1.5),
  };
  const SIGN = { weapon: c => [['box', steel, [0, .05, .08], [.09, .56, .04], [0, 0, .6], 'metal'], ['box', c, [.12, -.13, .09], [.3, .07, .05], [0, 0, .6], 'metal']], armour: c => [['box', c, [0, .02, .08], [.4, .46, .05], , 'metal'], ['box', steel, [0, .02, .11], [.1, .46, .04], , 'metal']], fish: c => [['oct', c, [-.04, 0, .1], [.5, .26, .08], , 'metal'], ['oct', c, [.27, 0, .1], [.16, .32, .06], , 'metal']], herbs: () => [['ball', '#6fae4a', [0, .06, .1], .3, , 'moss'], ['box', '#4f7a34', [0, -.16, .1], [.05, .24, .04], , 'plain']], metal: c => [['box', c, [0, 0, .1], [.5, .2, .1], , 'metal']], tools: () => [['box', '#7a5534', [0, 0, .08], [.07, .56, .05], [0, 0, .5], 'plank'], ['box', steel, [-.13, .2, .1], [.4, .1, .06], [0, 0, .5], 'metal']], timber: () => [['box', '#a8763c', [0, .08, .1], [.52, .14, .1], , 'bark'], ['box', '#8a5d2c', [0, -.1, .1], [.52, .14, .1], , 'bark']] };
  const shift = (l, x, y, z) => merge(l).translate(x, y, z);
  function shopFront(kind, d, w, l) { const c = TIERS[TIER_OF[d] ?? 0].col, z = l / 2; return [
    [[['box', c, [-w * .26, 2.5, z + .62], [w * .46, .1, 1.5], [.36, 0, 0], 'thatch'], ['box', '#efe3c8', [w * .26, 2.5, z + .62], [w * .46, .1, 1.5], [.36, 0, 0], 'thatch'], ['box', '#efe3c8', [-w * .26, 2.52, z + .62], [w * .14, .12, 1.52], [.36, 0, 0], 'thatch'], ['box', c, [w * .26, 2.52, z + .62], [w * .14, .12, 1.52], [.36, 0, 0], 'thatch'], post(-w * .48, z + 1.25, 2.2, .06), post(w * .48, z + 1.25, 2.2, .06), ['box', '#5c4028', [0, 3.1, z + .16], [1.5, .9, .1], , 'plank'], ['box', '#d8b888', [0, 3.1, z + .2], [1.3, .72, .08], , 'plank']], 0, 0, 0],
    [SIGN[kind](c), 0, 3.1, z + .2], [WARE[kind](c), -w * .34 - .1, 0, z + .8]]; }
  // a house with its door towards +z. Returns [solid parts, window light]
  // four walls with an opening for the door; every wall is split in a low and a high part, so that the low part has a top of its own when the rest is cut away
  const LOW = .95;
  function shell(w, l, h, door, tall, c, k) {
    const t = Rooms.WALL, X = [['box', '#857d70', [0, -.22, 0], [w + .3, .64, l + .3], , 'brick'], ['box', '#7a5c3e', [0, .06, 0], [w - .1, .1, l - .1], , 'plank']], part = (x, z, sx, sz, y0, y1) => X.push(['box', c, [x, (y0 + y1) / 2, z], [sx, y1 - y0, sz], , k]);
    for (const [y0, y1] of [[.08, LOW], [LOW, h + .1]]) { part(0, -l / 2 + t / 2, w, t, y0, y1); for (const q of [-1, 1]) { part(q * (w / 2 - t / 2), 0, t, l - t * 2, y0, y1); part(q * (w / 4 + door / 4), l / 2 - t / 2, w / 2 - door / 2, t, y0, y1); } }
    part(0, l / 2 - t / 2, door, t, tall, h + .1); return X;
  }
  // a barn has wide open doors and a hayloft; a stable has low half doors
  function barn(w, l, stable) {
    const red = stable ? '#8a6640' : '#9a3f30', h = 2.7, z = l / 2, X = [...shell(w, l, h, 2.2, 2.45, red, 'plank'), ...roof(w + .7, l + 1, h + .15, 2, 0, 0, stable ? '#b99a62' : '#6f5a48', 'thatch'), gable(w / 2, l, h + .1, 2, 0, 0, red), gable(-w / 2, l, h + .1, 2, 0, 0, red)], bale = (x, y, q, r) => ['box', '#d8b858', [x, y + .3, q], [.9, .6, .6], [0, r, 0], 'thatch'];
    for (const q of [-1, 1]) X.push(['box', '#efe6d4', [q * 1.17, 1.27, z + .02], [.14, 2.4, .1], , 'plank'], ['box', shade(red, .8), [q * 1.68, stable ? .75 : 1.25, z + .1], [1.04, stable ? 1.3 : 2.3, .08], , 'plank'], ['box', '#efe6d4', [q * 1.68, stable ? .75 : 1.25, z + .15], [.12, stable ? 1.4 : 2.3, .04], [0, 0, q * .42], 'plank']); X.push(['box', '#efe6d4', [0, 2.5, z + .02], [2.5, .14, .1], , 'plank'], ['box', '#1c1512', [0, 3.5, z * .55], [.8, .8, .1]]);
    X.push(bale(-w / 2 - .7, 0, .3, .2), bale(-w / 2 - .6, 0, -.6, -.1), bale(-w / 2 - .65, .6, -.1, .4)); return [X, [['box', '#ffc85a', [w * .42, 1.7, z + .06], [.3, .4, .05], , 'glow']]];
  }
  const tallOf = kind => kind === 0 ? 3.3 : kind === 'barn' || kind === 'stable' ? 2.7 : kind === 2 ? 2.9 : 2.3;
  // a house with its door towards +z. Returns [solid parts, window light]
  function house(d, w, l, kind) {
    if (kind === 'barn' || kind === 'stable') return barn(w, l, kind === 'stable'); const s = STYLE[d], inn = kind === 0, h = tallOf(kind), G = [], z1 = l / 2, H = s.h * (inn ? 1.15 : 1) * (1 + (l - (inn ? 4.4 : 3.8)) * .13), X = shell(w, l, h, Rooms.DOOR, 2.15, s.w, s.k), bars = (x, z, y0, y1, a) => X.push(['box', s.t, [x, (y0 + y1) / 2, z], [a, y1 - y0, a], , 'plank']);
    if (s.k !== 'brick') { for (const x of [-w / 2, w / 2]) for (const z of [-z1, z1]) { bars(x, z, .1, LOW, .24); bars(x, z, LOW, h + .1, .24); } for (const y of inn || kind === 2 ? [h * .52, h] : [h]) { if (y > 2.2) X.push(['box', s.t, [0, y + .02, z1 + .02], [w + .1, .16, .1], , 'plank']); X.push(['box', s.t, [0, y + .02, -z1 - .02], [w + .1, .16, .1], , 'plank']); } }
    X.push(...roof(w + .7, l + .9, h + .16, H, 0, 0, s.r, s.rk), gable(w / 2, l, h + .1, H, 0, 0, s.w, s.k), gable(-w / 2, l, h + .1, H, 0, 0, s.w, s.k));
    // a window is seen from both sides; at night the outside glows
    const win = (x, y, z, turn) => { const o = turn ? Math.sign(x) : Math.sign(z), at = (q, a, b, e, c, k) => [turn ? [c, [x + o * q, y, z], [e, b, a], , k] : [c, [x, y, z + o * q], [a, b, e], , k]].map(p => ['box', ...p])[0], t = Rooms.WALL; X.push(at(-t / 2, .8, .9, t + .14, s.t, 'plank'), at(.08, .62, .72, .02, '#3d4c5c', 'plain'), at(-t - .08, .62, .72, .02, '#8fa8b8', 'plain'), at(-t - .1, .06, .72, .02, s.t, 'plank')); G.push(at(.1, .62, .72, .02, '#ffc85a', 'glow'), at(.12, .06, .72, .02, s.t, 'plank')); };
    const fx = (w / 2 + Rooms.DOOR / 2) / 2; win(-fx, 1.5, z1); win(fx, 1.5, z1); win(w / 2, 1.5, 0, 1); win(-w / 2, 1.5, 0, 1); if (w > 6) for (const e of [-1, 1]) win(e * w * .3, 1.5, -z1); else win(0, 1.5, -z1); if (h > 2.8) { win(-fx, h - .4, z1); win(fx, h - .4, z1); if (inn) win(0, h - .4, -z1); }
    // step, frame and the door itself, which stands open against the wall inside
    const D = Rooms.DOOR / 2; X.push(['box', '#8b8478', [0, -.12, z1 + .5], [1.6, .4, .9], , 'brick'], ...two(q => [['box', s.t, [q * (D + .05), 1.14, z1 - .08], [.14, 2.1, .34], , 'plank']]), ['box', s.t, [0, 2.2, z1 - .08], [Rooms.DOOR + .24, .14, .34], , 'plank'], ['box', '#7a4a2c', [-D - .04, 1.12, z1 - .24 - Rooms.DOOR * .46], [.08, 1.96, Rooms.DOOR * .9], [0, .16, 0], 'plank'], ['ball', '#e0b84a', [-D + .1, 1.1, z1 - .3 - Rooms.DOOR * .78], .09, , 'metal']);
    if (kind === 1 || inn) X.push(['box', s.r, [0, 2.45, z1 + .5], [1.9, .12, 1.2], [.35, 0, 0], s.rk], post(-.95, z1 + .95, 2.2, .06, s.t), post(.95, z1 + .95, 2.2, .06, s.t));
    if (s.chim || inn) X.push(['box', '#6f665c', [w * .3, h + H * .75, -l * .18], [.6, H * 1.3, .6], , 'brick'], ['box', '#57504a', [w * .3, h + H * 1.4, -l * .18], [.74, .16, .74], , 'brick']);
    if (s.rod) X.push(T('#7c8696', [[0, h + H, 0, .05], [0, h + H + 1.6, 0, .02]], { k: 'metal', n: 5 }), ['oct', '#f5e04a', [0, h + H + 1.65, 0], [.2, .34, .2], , 'glow']);
    if (inn) X.push(T(s.t, [[1.5, 2.6, z1, .06], [1.5, 2.65, z1 + 1.1, .05]], { n: 5 }), ['box', '#8a5d34', [1.5, 2.15, z1 + .75], [.1, .7, .8], , 'plank'], ['oct', TIERS[TIER_OF[d] ?? 0].col, [1.5, 2.15, z1 + .75], [.2, .42, .3], , 'glow'], ...barrel(-2.3, z1 + .5, 1), ...barrel(-2.75, z1 + .4, .8), ['box', '#8a6238', [2.5, .55, z1 + .9], [1.3, .1, .5], , 'plank'], post(2, z1 + .9, .5, .06), post(3, z1 + .9, .5, .06));
    else if (kind === 1) X.push(...crate(-w * .36, z1 + .45, .6, 0, .3), ...barrel(w * .38, z1 + .45, .85)); else if (kind === 2) X.push(...logs(w / 2 + .5, 0, 3, .13, 1.1).map(p => ({ ...p, r: [0, 1.571, 0], p: [w / 2 + .5, 0, .6] })));
    else for (const x of [-fx, fx]) X.push(['box', '#7a5534', [x, .93, z1 + .16], [.8, .2, .24], , 'plank'], ...[-.25, 0, .25].map((q, i) => ['ball', i % 2 ? '#f4d35e' : TIERS[TIER_OF[d] ?? 0].col, [x + q, 1.08, z1 + .18], .18]));
    return [X, G];
  }
  // houses of a great city: a ground floor you can walk into, and above it whatever people build there. look 0-5 picks colours and height.
  // k: what the ground floor is made of, up: the storeys above it, see UPPER
  const CITYLOOK = {
    U: { up: 'timber', k: 'brick', stone: '#d8c394', t: '#8a5a2c', w: ['#fbf0d6', '#f3d9a0', '#f7e6c4', '#eec48e', '#fff6e2', '#e9cfa6'], r: ['#c8622e', '#d98a2a', '#a9482e', '#c8622e', '#e0a238', '#b8552c'] },
    N: { up: 'timber', k: 'brick', stone: '#8d8a84', t: '#43342a', w: ['#d9ccb0', '#c9b48c', '#b9b2a2', '#d9ccb0', '#a8a39a', '#cdbb98'], r: ['#59687a', '#7a4636', '#4e5b6a', '#6b5a48', '#59687a', '#83503c'] },
    F: { up: 'log', k: 'plank', stone: '#7a5836', t: '#432e20', w: ['#8a643e', '#79552f', '#946e46', '#6e4c2c', '#83603a', '#79552f'], r: ['#eaf1f5', '#dfe9ef', '#eaf1f5', '#e4ecf2', '#d8e4ec', '#eaf1f5'] },
    E: { up: 'block', k: 'brick', stone: '#4f4341', t: '#231a1a', w: ['#5b4d49', '#4a3e3c', '#665552', '#54464a', '#5b4d49', '#463a38'], r: ['#8f3420', '#3b3132', '#a2401f', '#3b3132', '#7a2c1e', '#3b3132'] },
    H: { up: 'tall', k: 'brick', stone: '#4d4460', t: '#231d30', w: ['#5e5474', '#50486a', '#6b5f80', '#564a66', '#4a4260', '#62587c'], r: ['#2f2843', '#3a2c4e', '#2a2a44', '#3d2f4a', '#2f2843', '#34304e'] },
    T: { up: 'plaster', k: 'plain', stone: '#ece4d4', t: '#7d95a2', w: ['#fbf8f0', '#f4ead8', '#e6f0f2', '#fbf8f0', '#f7e3d4', '#f2f4ee'], r: ['#2f78ba', '#3f8fc0', '#2a6ca8', '#d9785a', '#2f78ba', '#3f8fc0'] },
    G: { up: 'tree', k: 'plank', stone: '#7d5c3a', t: '#4a3320', w: ['#96714a', '#86633e', '#a47e54', '#7d5c3a', '#96714a', '#8d6b44'], r: ['#5c8a3e', '#6f9a44', '#4f7a38', '#7f9a3e', '#5c8a3e', '#4f7a38'] },
    I: { up: 'brick', k: 'brick', stone: '#8a5a48', t: '#3f444e', w: ['#a5644c', '#965842', '#b0745a', '#8c5444', '#a5644c', '#9c6a56'], r: ['#5c6676', '#4f5866', '#6b7688', '#58656c', '#5c6676', '#4f5866'] },
    S: { up: 'terrace', k: 'brick', stone: '#b59f74', t: '#4c4566', w: ['#cdb98c', '#c0a878', '#d8c79e', '#b8a47c', '#cdb98c', '#c7b288'], r: ['#6a5a8e', '#7a68a4', '#5a4f84', '#8a72a8', '#6a5a8e', '#7a68a4'] },
  };
  // each gets y, the height where the ground floor ends, and the tools of townhouse: bar (a beam), glass (a window that is lit at night), box, pitch (a roof)
  const UPPER = {
    // one or two storeys of timber and plaster that lean out over the street
    timber({ X, w, z1, W, R, s, look, bar, glass, pitch, box }) {
      const up = look % 3 === 1 ? 2 : 1, front = look % 2 === 0; let y = 2.8, o = .16;
      for (let n = 0; n < up; n++) { const a = w / 2 + .02, b = z1 + o, h = 2.25; X.push(['box', W, [0, y + h / 2, 0], [a * 2, h, b * 2], , 'plain']); for (const z of [-b, b]) { bar(0, y + .08, z, a * 2 + .16, .2, .16); bar(0, y + h - .06, z, a * 2 + .12, .16, .12); const m = Math.max(2, Math.round(w / 1.7)); for (let i = 0; i <= m; i++) bar((i / m - .5) * a * 2, y + h / 2, z, .15, h, .12); for (let i = 0; i < m; i++) { const x = ((i + .5) / m - .5) * a * 2; if (i % 2 === n % 2 || m === 2) glass(x, y + 1.2, z, .66, .95); else bar(x, y + h / 2, z, .12, Math.hypot(h, w / m) * .94, .1, (i % 4 ? 1 : -1) * Math.atan2(w / m, h)); } }
        for (const x of [-a, a]) { bar(x, y + .08, 0, .12, .2, b * 2); for (const z of [-b, 0, b]) bar(x, y + h / 2, z, .12, h, .15); glass(x, y + 1.2, b * .5, .6, .9, 1); } for (let i = 0; i < 4; i++) bar((i / 3 - .5) * (w - .5), y - .12, z1 + o - .06, .16, .2, .5); y += h; o += .14; }
      const H = pitch(y, o, .62, front, 'thatch');
      if (!front && up === 1) for (const e of w > 5.5 ? [-1, 1] : [0]) { const x = e * w * .24, z = z1 + o - .35; box(W, x, y + .72, z - .5, 1.1, 1.25, 1.5, 'plain'); for (const q of [-1, 1]) X.push(['box', R, [x + q * .36, y + 1.52, z - .45], [.95, .12, 1.9], [0, 0, -q * .72], 'thatch']); glass(x, y + .72, z + .25, .5, .7); }
      return [y, H];
    },
    // logs with crossed ends, a carved gable and a roof so steep that the snow slides off
    log({ X, w, z1, W, s, look, bar, glass, pitch, box }) {
      const up = look % 3 === 1, front = look % 2 === 0; let y = 2.8; const rows = (y0, n, a, b) => { for (let i = 0; i < n; i++) for (const x of [-a, a]) for (const z of [-b, b]) box(i % 2 ? shade(s.t, 1.5) : W, x + (i % 2 ? Math.sign(x) * .16 : 0), y0 + i * .4 + .2, z + (i % 2 ? 0 : Math.sign(z) * .16), i % 2 ? .5 : .32, .34, i % 2 ? .32 : .5, 'bark'); }; rows(.2, 6, w / 2 - .06, z1 - .06);
      if (up) { box(W, 0, y + .95, 0, w + .1, 1.9, z1 * 2 + .1, 'plank'); rows(y, 5, w / 2, z1); for (const x of w > 5 ? [-w * .28, 0, w * .28] : [-w * .24, w * .24]) { glass(x, y + 1, z1 + .05, .6, .7); glass(x, y + 1, -z1 - .05, .6, .7); } bar(0, y + .05, z1 + .06, w + .2, .16, .14); y += 1.9; }
      const H = pitch(y, .12, 1.12, front, 'thatch', { over: .95, wood: 1 }), e = front ? z1 + .5 : w / 2 + .72; for (const q of front ? [1, -1] : [-1, 1]) { const at = (u, v) => front ? [u, v, q * e] : [q * e, v, u]; for (const r of [-1, 1]) X.push(['box', s.t, at(r * .42, y + H + .5), front ? [.16, 1.7, .14] : [.14, 1.7, .16], front ? [0, 0, -r * .7] : [r * .7, 0, 0], 'plank']); }
      X.push(...[-1, 1].map(q => L('#f4f8fa', [[-.1, .05], [0, .9], [.18, .75], [.32, .1]], { n: 7, k: 'plain', p: [q * w * .5, 0, -z1 - .7] }))); return [y, H];
    },
    // blocks of black stone, a flat roof to stand and shoot from, fire behind the slits; the richer ones have a roof of red iron
    block({ X, w, z1, W, R, s, look, glass, pitch, box }) {
      const up = look % 3 === 1 ? 2 : 1; let y = 2.75, a = w / 2 + .12, b = z1 + .12; for (const x of [-a, a]) for (const z of [-b, b]) box(shade(s.stone, .8), x * .97, 1.5, z * .97, .62, 3.1, .62, 'brick');
      for (let n = 0; n < up; n++) { box(shade(W, .7), 0, y + .12, 0, a * 2 + .2, .26, b * 2 + .2, 'brick'); box(W, 0, y + 1.2, 0, a * 2 - .1, 2, b * 2 - .1, 'brick'); for (const z of [-b, b]) for (const x of [-w * .3, 0, w * .3]) { X.push(['box', '#1a1213', [x, y + 1.25, z - Math.sign(z) * .02], [.44, 1.2, .1], , 'plain']); glass(x, y + 1.25, z + Math.sign(z) * -.04, .16, .9); } for (const x of [-a, a]) glass(x - Math.sign(x) * .04, y + 1.25, 0, .16, .9, 1); y += 2.2; a -= .18; b -= .18; }
      if (look % 2 === 0) { const H = pitch(y, -.04, .42, look % 4 === 0, 'metal', { over: .3 }); return [y, H]; }
      box(shade(W, .7), 0, y + .1, 0, a * 2 + .5, .3, b * 2 + .5, 'brick'); const m = [3, 3]; for (const z of [-b - .1, b + .1]) for (let i = 0; i < 4; i++) box(W, (i / 3 - .5) * (a * 2), y + .6, z, .62, .8, .34, 'brick'); for (const x of [-a - .1, a + .1]) for (let i = 1; i < 3; i++) box(W, x, y + .6, (i / 3 - .5) * b * 2, .34, .8, .62, 'brick');
      box('#2a2022', a * .45, y + .8, -b * .4, .8, 1.5, .8, 'brick'); X.push(['box', '#ff7a2a', [a * .45, y + 1.56, -b * .4], [.52, .06, .52], , 'glow']); return [y, 0];
    },
    // two narrow storeys, pointed windows and a roof like a witch's hat. Some have a turret on the corner
    tall({ X, w, z1, W, R, s, look, bar, glass, pitch, box }) {
      const up = look % 3 === 2 ? 1 : 2; let y = 2.8, o = .1; const arch = (x, y, z, turn) => { glass(x, y, z, .5, 1, turn); const o = turn ? Math.sign(x) : Math.sign(z); X.push(['oct', s.t, turn ? [x + o * .06, y + .62, z] : [x, y + .62, z + o * .06], turn ? [.12, .7, .78] : [.78, .7, .12], , 'plain']); };
      for (let n = 0; n < up; n++) { box(W, 0, y + 1.15, 0, w, 2.3, (z1 + o) * 2, 'brick'); box(shade(W, .65), 0, y + .06, 0, w + .22, .2, (z1 + o) * 2 + .22, 'brick'); for (const z of [-z1 - o, z1 + o]) for (const x of w > 5 ? [-w * .3, 0, w * .3] : [-w * .23, w * .23]) arch(x, y + 1.1, z); for (const x of [-w / 2, w / 2]) arch(x, y + 1.1, 0, 1); y += 2.3; o += .12; }
      const H = pitch(y, o, 1.35, true, 'thatch', { over: .3 }); X.push(T('#1c1826', [[0, y + H - .1, z1 + o + .1, .05], [0, y + H + 1.3, z1 + o + .1, .02]], { n: 5, k: 'metal' }));
      if (look % 3 === 0) { const x = w / 2 - .1, z = z1 + o - .1; X.push(L(shade(W, .85), [[2.1, .1], [3.2, .85], [y + .9, .85]], { sides: 7, k: 'brick', p: [x, 0, z] }), L(shade(W, .6), [[y + .8, 1], [y + 1, 1]], { sides: 7, k: 'brick', p: [x, 0, z] }), L(R, [[y + .95, 1.12], [y + 2, .55], [y + 4.2, .03]], { sides: 7, k: 'thatch', p: [x, 0, z] })); glass(x, y - .4, z + .82, .34, .8); }
      return [y, H];
    },
    // white cubes that step back, blue shutters; half of them have a roof terrace with a sunshade, the others low blue tiles
    plaster({ X, w, z1, W, R, s, look, glass, box, pitch }) {
      let y = 2.8; const blue = look === 3 ? '#d9785a' : '#3f86b8', shut = (x, y, z) => { glass(x, y, z, .56, .9); for (const q of [-1, 1]) box(blue, x + q * .5, y, z + Math.sign(z) * .06, .34, 1, .07, 'plank'); }, up = look % 3 === 1 ? 2 : 1; let a = w / 2, b = z1;
      box(shade(W, .92), 0, y - .04, 0, w + .14, .14, z1 * 2 + .14, 'plain'); for (let n = 0; n < up; n++) { const back = n || look % 2 ? .7 : 0; const zf = b - back, zc = (zf - b) / 2; box(W, 0, y + 1.1, zc, a * 2, 2.2, zf + b, 'plain'); for (const x of w > 5 ? [-w * .28, w * .28] : [-w * .23, w * .23]) shut(x, y + 1.15, zf); shut(0, y + 1.15, -b); for (const x of [-a, a]) glass(x, y + 1.2, zc, .5, .8, 1); if (back) { for (const x of [-a + .1, a - .1]) box(W, x, y + .35, b - back / 2, .16, .7, back, 'plain'); box(W, 0, y + .35, b - .08, a * 2, .7, .16, 'plain'); for (let i = 0; i < 3; i++) X.push(['ball', ['#e8607a', '#f4d35e', '#e8607a'][i], [(i - 1) * w * .3, y + .8, b - .1], [.5, .34, .34], , 'moss']); } y += 2.2; b -= back / 2; }
      if (look % 2 === 0) { box(shade(W, .93), 0, y + .06, 0, w + .2, .14, b * 2 + .2, 'plain'); for (const z of [-b, b]) box(W, 0, y + .3, z, w + .1, .5, .18, 'plain'); for (const x of [-a, a]) box(W, x, y + .3, 0, .18, .5, b * 2, 'plain'); for (const x of [-a * .7, a * .5]) for (const z of [-b * .6, b * .5]) box(s.t, x, y + 1, z, .08, 1.9, .08, 'plank'); X.push(['box', look === 2 ? '#e8a23a' : blue, [-a * .1, y + 1.95, -b * .05], [a * 1.45, .06, b * 1.4], [.1, 0, .04], 'cloth']); return [y, 0]; }
      return [y, pitch(y, -.1, .4, false, 'thatch', { over: .4 })];
    },
    // planks around a living trunk, round windows and a roof of moss that hangs down low
    tree({ X, w, z1, W, R, s, look, glass, pitch, box, l }) {
      let y = 2.8; const up = look % 3 === 1; for (const x of [-w / 2, w / 2]) for (const z of [-z1, z1]) X.push(T(s.t, [[x, -.2, z, .26], [x * 1.03, 1.5, z * 1.03, .19], [x, y + .1, z, .2]], { n: 6, k: 'bark' })); const eye = (x, y, z, turn) => { const o = turn ? Math.sign(x) : Math.sign(z); X.push(['tor', s.t, turn ? [x + o * .06, y, z] : [x, y, z + o * .06], [.95, .95, .7], turn ? [0, Math.PI / 2, 0] : [0, 0, 0], 'plank']); glass(x, y, z, .5, .5, turn); };
      if (up) { X.push(L(W, [[y - .1, w * .56], [y + .2, w * .6], [y + 2, w * .52]], { sides: 8, k: 'plank' })); for (const a of [0, 1.57, 3.14, 4.71]) { const q = w * .55; a % 3.14 < .1 ? eye(0, y + 1.1, Math.cos(a) * q) : eye(Math.sin(a) * q, y + 1.1, 0, 1); } y += 2; X.push(L(R, [[y - .35, w * .82], [y + .3, w * .66], [y + 1.5, w * .34], [y + 2.6, .1]], { sides: 9, k: 'moss', jit: .08, seed: look })); }
      const H = up ? 2.6 : pitch(y, .1, .8, look % 2 === 0, 'moss', { over: .8, wood: 1 }); if (!up) { const front = look % 2 === 0; if (front) eye(0, y + H * .4, z1 + .1); }
      if (look % 3 === 0) { X.push(T('#5a4028', [[-w * .3, 0, -z1 - .25, .5], [-w * .28, 3, -z1 - .15, .4], [-w * .2, y + H + 1.6, -z1 * .5, .28]], { n: 7, k: 'bark' })); for (const [a, b, c, q] of [[-w * .2, 2.4, -z1 * .5, 2.6], [w * .12, 1.7, -z1 * .8, 1.9], [-w * .5, 1.5, 0, 1.8]]) X.push(['ico', look ? '#6f9a44' : '#4f8a3a', [a, y + H + b - .4, c], [q, q * .72, q], , 'moss']); }
      for (const q of [-1, 1]) X.push(['ball', '#7fae4a', [q * w * .42, y + .1, z1 + .55], [.7, .5, .5], , 'moss']); return [y, H];
    },
    // red brick, rows of iron windows, a pipe down the wall and a chimney that never stops
    brick({ X, w, z1, W, R, s, look, bar, glass, pitch, box }) {
      const up = look % 3 === 2 ? 1 : 2; let y = 2.8; for (let n = 0; n < up; n++) { box(W, 0, y + 1.05, 0, w, 2.1, z1 * 2, 'brick'); box(shade(s.stone, 1.25), 0, y + .04, 0, w + .16, .16, z1 * 2 + .16, 'brick'); for (const z of [-z1, z1]) for (const x of w > 5 ? [-w * .33, 0, w * .33] : [-w * .25, w * .25]) { glass(x, y + 1.05, z, .72, 1.05); box(shade(s.stone, 1.3), x, y + 1.72, z + Math.sign(z) * .05, 1.02, .16, .12, 'brick'); } for (const x of [-w / 2, w / 2]) glass(x, y + 1.05, 0, .7, 1, 1); y += 2.1; }
      let H; if (look % 2) { for (const z of [-1, 1]) { X.push(S(R, [[[-w / 2 - .15, y, z * z1 + z * .15], [w / 2 + .15, y, z * z1 + z * .15]], [[-w / 2 + .55, y + 1.5, z * (z1 - .55)], [w / 2 - .55, y + 1.5, z * (z1 - .55)]]].map(r => z > 0 ? r : [r[1], r[0]]))); } for (const x of [-1, 1]) X.push(S(shade(R, .88), [[[x * w / 2 + x * .15, y, z1 + .15], [x * w / 2 + x * .15, y, -z1 - .15]], [[x * (w / 2 - .55), y + 1.5, z1 - .55], [x * (w / 2 - .55), y + 1.5, -z1 + .55]]].map(r => x > 0 ? r : [r[1], r[0]]))); box(shade(R, 1.1), 0, y + 1.52, 0, w - 1, .1, z1 * 2 - 1, 'metal'); box(shade(s.t, 1.2), 0, y + .04, 0, w + .4, .14, z1 * 2 + .4, 'metal'); H = 1.5; } else H = pitch(y, 0, .5, look === 2, 'metal', { over: .3 });
      const cx = -w * .36, cz = -z1 * .4; X.push(L(shade(W, .8), [[y - .3, .42], [y + H + 1.7, .32], [y + H + 1.8, .44], [y + H + 2.05, .44]], { sides: 8, k: 'brick', p: [cx, 0, cz] }), T('#a8623a', [[w / 2 + .12, .2, -z1 + .4, .09], [w / 2 + .12, y - .5, -z1 + .4, .09], [w / 2 - .4, y + .1, -z1 + .4, .09]], { n: 6, k: 'metal' }), ['tor', '#c08a3a', [w / 2 + .14, 1.6, -z1 + .4], [.4, .4, .4], [0, Math.PI / 2, 0], 'metal']); return [y, H];
    },
    // sandstone that climbs in steps; caps of violet tiles, and on some a small wheel that turns with the wind
    terrace({ X, w, z1, W, R, s, look, glass, pitch, box }) {
      let y = 2.8; const half = look % 2, b2 = half ? w * .62 : w; box(shade(W, 1.1), 0, y, 0, w + .24, .2, z1 * 2 + .24, 'brick'); const cx = half ? (w - b2) / 2 : 0; box(W, cx, y + 1.1, 0, b2, 2.1, z1 * 2 - .3, 'brick'); for (const z of [-1, 1]) for (const x of b2 > 4 ? [-.25, .25] : [0]) glass(cx + x * b2, y + 1.15, z * (z1 - .15), .6, .9); glass(cx + b2 / 2, y + 1.15, 0, .56, .85, 1); glass(cx - b2 / 2, y + 1.15, 0, .56, .85, 1);
      if (half) { for (const z of [-z1, z1]) box(W, -b2 / 2, y + .4, z, w - b2, .7, .18, 'brick'); box(W, -w / 2, y + .4, 0, .18, .7, z1 * 2, 'brick'); X.push(T('#5c4028', [[-w / 2 + .3, y, z1 - .3, .05], [-w / 2 + .3, y + 2.6, z1 - .3, .03]], { n: 5 }), S(['#e8c04a', '#c84a6a', '#5a9ac8'][look >> 1], [[[-w / 2 + .3, y + 2.6, z1 - .3], [-w / 2 + 1.5, y + 2.3, z1 - .1]], [[-w / 2 + .3, y + 2, z1 - .3], [-w / 2 + 1.4, y + 1.95, z1 - .1]]])); }
      y += 2.1; let H = 2.3; if (look % 3 === 0) X.push(L(R, [[y - .05, b2 * .64], [y + .4, b2 * .56], [y + 1.4, b2 * .2], [y + 2.6, .04]], { sides: 8, k: 'thatch', p: [cx, 0, 0] })); else H = pitch(y, -.15, .72, look % 2 === 0, 'thatch', { over: .35, w: b2, cx });
      if (look % 3 === 1) { const h = y + H + .9; X.push(T('#5c4028', [[cx, y + H - .2, 0, .09], [cx, h, 0, .07]], { n: 5 }), ['ball', '#c8a24a', [cx, h, .16], .26, , 'metal']); for (let i = 0; i < 6; i++) { const a = i * 1.047; X.push(S(i % 2 ? '#f4ead0' : '#c86a8a', [[[cx, h, .2], [cx + Math.sin(a) * 1.05, h + Math.cos(a) * 1.05, .16]], [[cx + Math.sin(a + .3) * .2, h + Math.cos(a + .3) * .2, .26], [cx + Math.sin(a + .45) * .95, h + Math.cos(a + .45) * .95, .3]]])); } } else X.push(T('#7c8696', [[cx, y + H, 0, .05], [cx, y + H + 1.3, 0, .02]], { k: 'metal', n: 5 }), ['oct', '#f5e04a', [cx, y + H + 1.35, 0], [.2, .34, .2], , 'glow']);
      return [y, H];
    },
  };
  function townhouse(d, w, l, kind, look) {
    const s = CITYLOOK[d], W = s.w[look], R = s.r[look], shop = kind === 1, X = shell(w, l, 2.75, Rooms.DOOR, 2.15, s.stone, s.k), G = [], z1 = l / 2, D = Rooms.DOOR / 2, box = (c, x, y, z, a, b, e, k = 'plain') => X.push(['box', c, [x, y, z], [a, b, e], , k]);
    const bar = (x, y, z, a, b, c, rz = 0, rx = 0) => X.push(['box', s.t, [x, y, z], [a, b, c], [rx, 0, rz], 'plank']), glass = (x, y, z, a, b, turn) => { const o = turn ? Math.sign(x) : Math.sign(z), p = (q, u, v, e, c, k) => ['box', c, turn ? [x + o * q, y, z] : [x, y, z + o * q], turn ? [e, v, u] : [u, v, e], , k]; X.push(p(.03, a + .2, b + .2, .1, s.t, 'plank'), p(.09, a, b, .04, '#3d4c5c', 'plain')); G.push(p(.12, a, b, .02, '#ffc85a', 'glow'), p(.14, .06, b, .02, s.t, 'plank'), p(.14, a, .06, .02, s.t, 'plank')); };
    // a roof on two slopes. Its ridge runs along the street or, with a pointed front, across it. Returns how high it is
    const pitch = (y, o, ratio, front, k, { over = .45, w: w1 = w, cx = 0, wood } = {}) => {
      const lw = front ? l + 2 * o : w1, lz = front ? w1 : l + 2 * o, H = lz * ratio, tilt = Math.atan2(H, lz / 2), len = Math.hypot(H, lz / 2) + over, slip = (over - .45) / 2, turn = p => front ? [p[2] + cx, p[1], p[0]] : [p[0] + cx, p[1], p[2]], size = p => front ? [p[2], p[1], p[0]] : p, put = (c, p, z, rr, k) => X.push(['box', c, turn(p), size(z), front ? [0, 0, -rr] : [rr, 0, 0], k]);
      for (const q of [-1, 1]) { const cy = y + H / 2 - .02 - slip * Math.sin(tilt), cz = q * (lz / 4 + .06 + slip * Math.cos(tilt)); put(R, [0, cy, cz], [lw + .5, .17, len], q * tilt, k); for (const e of [-1, 1]) put(s.t, [e * (lw / 2 + .26), cy + .04, cz], [.1, .26, len], q * tilt, 'plank'); } put(shade(R, .8), [0, y + H + .06, 0], [lw + .54, .2, .34], 0, k);
      for (const e of [-1, 1]) { const x = e * lw / 2, T3 = [[x, y, -lz / 2], [x, y, lz / 2], [x, y + H, 0]].map(turn), f = (e > 0) !== front ? T3 : [T3[1], T3[0], T3[2]]; X.push({ ...S(W, [[f[0], f[1]], [f[2], f[2]]]) }); }
      if (front) for (const e of [-1, 1]) { glass(cx, y + H * .36, e * lw / 2, .6, .8); bar(cx, y + .06, e * lw / 2, w1, .16, .12); } return H; };
    const [y, H] = UPPER[s.up]({ X, w, l, z1, W, R, s, look, bar, glass, pitch, box });
    if (/timber|log|tree/.test(s.up)) X.push(['box', shade(s.stone, .72), [w * .32, y + H * .62, -l * .2], [.62, H * 1.3, .62], , 'brick'], ['box', shade(s.stone, .55), [w * .32, y + H * 1.27, -l * .2], [.78, .16, .78], , 'brick']);
    const fx = (w / 2 + D) / 2; for (const x of [-fx, fx]) glass(x, 1.5, z1, .74, .86); for (const x of [-w / 2, w / 2]) glass(x, 1.5, 0, .7, .8, 1); glass(0, 1.5, -z1, .74, .86);
    X.push(['box', '#8b8478', [0, -.12, z1 + .5], [1.6, .4, .9], , 'brick'], ...two(q => [['box', s.t, [q * (D + .05), 1.14, z1 - .08], [.14, 2.1, .34], , 'plank']]), ['box', s.t, [0, 2.2, z1 - .08], [Rooms.DOOR + .24, .14, .34], , 'plank'], ['box', ['#7a4a2c', '#3f6a78', '#8a3a2a', '#4f6a3a', '#6a4a7a', '#7a4a2c'][look], [-D - .04, 1.12, z1 - .24 - Rooms.DOOR * .46], [.08, 1.96, Rooms.DOOR * .9], [0, .16, 0], 'plank']);
    if (kind === 0) X.push(T(s.t, [[1.5, 2.5, z1, .06], [1.5, 2.55, z1 + 1.3, .05]], { n: 5 }), ['box', '#8a5d34', [1.5, 2.05, z1 + .9], [.1, .7, .8], , 'plank'], ['oct', TIERS[TIER_OF[d] ?? 0].col, [1.5, 2.05, z1 + .9], [.2, .42, .3], , 'glow'], ...barrel(-2.3, z1 + .5, 1), ...barrel(-2.75, z1 + .4, .8)); else if (shop) X.push(...crate(-w * .36, z1 + .45, .6, 0, .3), ...barrel(w * .38, z1 + .45, .85)); else if (look % 2) for (const x of [-fx, fx]) X.push(['box', '#7a5534', [x, .93, z1 + .2], [.8, .2, .24], , 'plank'], ...[-.25, 0, .25].map((q, i) => ['ball', i % 2 ? '#f4d35e' : TIERS[TIER_OF[d] ?? 0].col, [x + q, 1.08, z1 + .22], .18])); return [X, G];
  }
  function wallPart(d, len) { const s = STYLE[d], X = []; if (s.log) for (let i = 0; i < 11; i++) { const x = (i - 5) * len / 11; X.push(L(i % 2 ? s.wall : shade(s.wall, .86), [[-.8, .25], [2.5 + (i * 7 % 3) * .12, .22], [3.1 + (i * 7 % 3) * .12, .02]], { n: 6, k: 'bark', p: [x, 0, 0] })); } else { X.push(['box', s.wall, [0, .9, 0], [len + .25, 3.4, .8], , 'brick'], ['box', shade(s.wall, 1.1), [0, 2.65, 0], [len + .3, .18, 1.05], , 'brick']); for (let i = 0; i < 4; i++) X.push(['box', s.wall, [(i - 1.5) * len / 4, 3.05, .28], [.62, .62, .4], , 'brick']); } return X; }
  const towerPart = d => { const s = STYLE[d]; return s.log ? [...[-.9, .9].flatMap(x => [-.9, .9].map(z => post(x, z, 5, .2, s.wall))), ['box', '#8a6238', [0, 3.6, 0], [2.7, .2, 2.7], , 'plank'], ...two(q => [['box', '#7a5534', [q * 1.3, 4.1, 0], [.12, .8, 2.7], , 'plank'], ['box', '#7a5534', [0, 4.1, q * 1.3], [2.7, .8, .12], , 'plank']]), ...roof(3.2, 3.2, 5, 1.7, 0, 0, s.r, s.rk)] : tower(0, 0, 1.25, 4.8, s.wall, s.r, 2.5); };
  // gate arch with the colours of the domain
  function gate(d) { const s = STYLE[d], c = TIERS[TIER_OF[d] ?? 0].col; return [['box', s.t, [0, 4.1, 0], [8.4, .4, .5], , 'plank'], ['box', s.t, [0, 4.7, 0], [7.4, .24, .4], , 'plank'], ...two(q => [S(c, [[[q * 2.2 - .5, 3.95, .28], [q * 2.2 + .5, 3.95, .28]], [[q * 2.2 - .5, 3, .32], [q * 2.2 + .5, 3, .32]], [[q * 2.2 - .5, 2.2, .3], [q * 2.2 + .5, 2.2, .3]]]), S(c, [[[q * 2.2 + .5, 3.95, -.28], [q * 2.2 - .5, 3.95, -.28]], [[q * 2.2 + .5, 2.2, -.3], [q * 2.2 - .5, 2.2, -.3]]])]), ['oct', c, [0, 4.45, .3], [.6, .95, .3], , 'glow']]; }
  const lampPost = [...[post(0, 0, 2.5, .07, '#4a4038')], T('#4a4038', [[0, 2.45, 0, .04], [.38, 2.55, 0, .03]], { n: 5, k: 'metal' }), ...lamp(.4, 2.3, 0)];
  const well = [L('#8f897c', [[-.2, .85], [.75, .8], [.78, .92], [.9, .9]], { n: 12, k: 'brick' }), L('#2f6f9f', [[.8, .7], [.91, .7]], { n: 10 }), ...two(s => [post(s * .8, 0, 2.2, .08)]), T('#74512f', [[-.85, 1.7, 0, .09], [.85, 1.7, 0, .09]], { k: 'bark' }), T('#d8c49a', [[0, 1.7, 0, .02], [0, 1.15, 0, .02]], { n: 4 }), ...roof(2.3, 1.7, 2.2, .7, 0, 0, '#9a6a3c', 'plank')];
  const board = [post(-.8, 0, 2.1, .08), post(.8, 0, 2.1, .08), ['box', '#8a6238', [0, 1.35, 0], [1.6, 1.1, .1], , 'plank'], ...roof(2.1, .8, 2, .4, 0, 0, '#7a4a30', 'plank'), ...[[-.45, 1.55, '#f0e6c8'], [.05, 1.4, '#e8d9b0'], [.48, 1.6, '#f4efe6'], [-.35, 1.08, '#e8d9b0'], [.4, 1.1, '#f0e6c8']].map(([x, y, c], i) => ['box', c, [x, y, .07], [.34, .4, .03], [0, 0, (i % 3 - 1) * .09], 'plain'])];
  const bench = [['box', '#8a6238', [0, .45, 0], [1.6, .1, .5], , 'plank'], ['box', '#6b4a2e', [-.6, .22, 0], [.12, .44, .4], , 'plank'], ['box', '#6b4a2e', [.6, .22, 0], [.12, .44, .4], , 'plank']];
  const signpost = d => { const c = TIERS[TIER_OF[d] ?? 0].col; return [post(0, 0, 2.7, .09), ['box', '#8a6238', [.42, 2.35, 0], [1.2, .32, .09], [0, .5, .04], 'plank'], ['box', '#7a5534', [-.4, 1.95, .03], [1.15, .3, .09], [0, -.4, -.05], 'plank'], ['box', '#8a6238', [.36, 1.56, 0], [1, .28, .09], [0, -.8, .03], 'plank'], ['oct', c, [0, 2.85, 0], [.2, .34, .2], , 'glow']]; };
  const fence = [post(-1, 0, 1, .08), post(1, 0, 1, .08), ['box', '#8a6238', [0, .75, 0], [2.3, .12, .08], , 'plank'], ['box', '#7a5534', [0, .42, 0], [2.3, .12, .08], , 'plank']];
  const monument = d => { const c = TIERS[TIER_OF[d] ?? 0].col; return [L('#8f897c', [[-.2, 1.5], [.25, 1.42], [.27, 1.1], [.6, 1.02]], { n: 10, k: 'brick' }), L(c, [[.5, .03], [1.35, .55, .42], [2.3, .42, .34], [3.4, .02]], { sides: 5, k: 'crystal' }), ...[0, 1, 2, 3].map(i => L(c, [[.3, .13], [.8 + i % 2 * .3, .01]], { sides: 4, k: 'crystal', p: [Math.sin(i * 1.571 + .5) * .8, .2, Math.cos(i * 1.571 + .5) * .8], r: [Math.cos(i * 1.571 + .5) * .35, 0, -Math.sin(i * 1.571 + .5) * .35] }))]; };
  const stone = d => [L('#827b74', [[-.3, .62, .24], [.7, .56, .2], [1.35, .42, .17], [1.7, .12, .1]], { sides: 6, k: 'rock', jit: .12 }), ...[0, 1, 2, 3, 4].map(i => ['box', TIERS[TIER_OF[d] ?? 0].col, [(i % 2 ? .06 : -.07), .5 + i * .2, .2 - i * .012], [.3 - i * .03, .05, .05], [0, 0, i % 2 ? .3 : -.2], 'glow']), ['rk0', '#6f8f45', [.3, 0, .15], [.7, .25, .5], , 'moss']];
  // many placed copies in one mesh: list of [geometry, x, y, z, turn]
  function join(list) {
    let nv = 0, ni = 0; for (const [g] of list) { const c = g.attributes.position.count; nv += c; ni += g.index ? g.index.count : c; }
    const P = new Float32Array(nv * 3), Q = new Float32Array(nv * 3), C = new Float32Array(nv * 3), X = new Float32Array(nv * 3), I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let n = 0, m = 0;
    for (const [g, x, y, z, ry = 0, s = 1] of list) {
      const h = g.attributes, p = h.position.array, q = h.normal.array, k = h.position.count, u = Math.sin(ry), v = Math.cos(ry), o = n * 3; C.set(h.color.array, o); X.set(h.tx.array, o);
      for (let i = 0; i < k * 3; i += 3) { const a = p[i], b = p[i + 2], c = q[i], d = q[i + 2]; P[o + i] = (a * v + b * u) * s + x; P[o + i + 1] = p[i + 1] * s + y; P[o + i + 2] = (b * v - a * u) * s + z; Q[o + i] = c * v + d * u; Q[o + i + 1] = q[i + 1]; Q[o + i + 2] = d * v - c * u; }
      if (g.index) { const a = g.index.array; for (let i = 0; i < a.length; i++) I[m++] = a[i] + n; } else for (let i = 0; i < k; i++) I[m++] = i + n; n += k;
    }
    const g = new THREE.BufferGeometry(); for (const [k, a] of [['position', P], ['normal', Q], ['color', C], ['tx', X]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return g;
  }
  // cuts a big mesh into squares, so that only the houses in view are drawn. The corners are shared, each piece has its own list of faces
  function pieces(g, size = 22) {
    const p = g.attributes.position.array, I = g.index.array, by = new Map(); if (I.length < 9000) return [g];
    for (let i = 0; i < I.length; i += 3) { const a = I[i] * 3, k = Math.floor(p[a] / size) * 4096 + Math.floor(p[a + 2] / size); let l = by.get(k); if (!l) by.set(k, l = []); l.push(i); }
    return [...by.values()].map(l => { const J = new I.constructor(l.length * 3), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; l.forEach((i, n) => { for (let q = 0; q < 3; q++) { const v = J[n * 3 + q] = I[i + q]; for (let c = 0; c < 3; c++) { const w = p[v * 3 + c]; if (w < lo[c]) lo[c] = w; if (w > hi[c]) hi[c] = w; } } }); const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); h.setIndex(new THREE.BufferAttribute(J, 1)); h.boundingSphere = new THREE.Sphere(new THREE.Vector3((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2), Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2); return h; });
  }
  // an oasis: water in a ring of stone, with palms
  const palm = (x, z, h, t) => [T('#a8804c', [[x, 0, z, .17], [x + t * .4, h * .5, z, .13], [x + t, h, z, .1]], { n: 7, k: 'bark' }), ...Array.from({ length: 7 }, (_, i) => { const a = i * .9, q = Math.sin(a), k = Math.cos(a); return T(i % 2 ? '#6f9a44' : '#5c8a3e', [[x + t, h, z, .07], [x + t + q * .9, h + .4, z + k * .9, .16], [x + t + q * 1.7, h - .1, z + k * 1.7, .1], [x + t + q * 2.1, h - .7, z + k * 2.1, .02]], { n: 4, k: 'moss', flat: .3 }); }), ['ball', '#8a5a2c', [x + t + .15, h - .15, z + .12], .24], ['ball', '#8a5a2c', [x + t - .14, h - .18, z - .1], .22]];
  const pool = [L('#c9a468', [[-.3, 2.75], [.3, 2.7], [.34, 2.35], [.2, 2.3]], { n: 14, k: 'brick' }), L('#3aa0b4', [[.18, 2.34], [.27, 2.33], [.28, .01]], { n: 14, k: 'water' }), ...palm(-2.3, -1.6, 3.6, -.5), ...palm(2.4, -1.2, 4.2, .5), ...palm(.8, 2.5, 3.2, .3)];
  const stall = c => [...two(s => [post(s * 1, .5, 2, .05), post(s * 1, -.5, 2.3, .05)]), ...[0, 1, 2, 3].map(i => ['box', i % 2 ? '#efe3c8' : c, [-.86 + i * .575, 2.2, 0], [.575, .08, 1.5], [.2, 0, 0], 'cloth']), ['box', '#8a6238', [0, .5, .3], [2, 1, .6], , 'plank'], ...[['#d9822a', -.7], ['#c8433a', -.35], ['#6fae4a', 0], ['#e8c04a', .4], ['#a85a8a', .75]].map(([k, x], i) => ['ball', k, [x, 1.1, .3 + i % 2 * .1], .26])];
  // new shapes take time to make. Under a time limit the building stops after a few of them and goes on a moment later, with what is ready kept in memo
  let until = 0, fresh = 0; const LATER = {}, need = () => { if (until && fresh++ && performance.now() > until) throw LATER; };
  const memo = {}, once = (k, f) => memo[k] || (need(), memo[k] = merge(f()));
  function bit(c, ms) { until = performance.now() + ms; fresh = 0; try { return build(c); } catch (e) { if (e === LATER) return null; throw e; } finally { until = 0; } }
  // the houses of a great city are not kept once you are in another one: every one of them has its own shape
  let last = '', before = null; const tidy = d => { if (last === d) return; if (before) for (const k in memo) if (!before.has(k)) delete memo[k]; last = d; before = d ? new Set(Object.keys(memo)) : null; };
  // everything that stands still in one town: [solid, lit windows]
  // makes one house that this part of a city still needs, and says whether there was one
  function warm(c) {
    if (!c.part) return false; tidy(c.d); const sty = c.style || c.d;
    for (const h of c.houses) { if (typeof h.kind !== 'number' || !CITYLOOK[c.d]) continue; const tone = h.no * 5 % 6, k = 'hc' + sty + h.kind + h.w + h.l + tone; if (!memo[k]) { memo[k] = townhouse(c.d, h.w, h.l, h.shop ? 1 : h.kind, tone).map(merge); return true; } }
    return false;
  }
  function build(c) {
    if (c.part) tidy(c.d);
    const A = [], B = [], y = World.heightAt, put = (l, g, x, z, ry, s) => l.push([g, x, y(x, z), z, ry, s]);
    const sty = c.style || c.d, set = (l, g, h) => l.push([g, h.x, h.y, h.z, h.ry]), col0 = { N: '#b0433a', I: '#5f7f9a', D: '#c8603a' }[sty] || TIERS[TIER_OF[c.d] ?? 0].col;
    c.houses.forEach(h => {
      if (h.part && !c.part) return;
      const great = (h.part || c.great) && CITYLOOK[c.d] && typeof h.kind === 'number', tone = great ? h.no * 5 % 6 : 0, k = 'h' + (great ? 'c' : '') + sty + h.kind + h.w + h.l + tone, p = memo[k] || (need(), memo[k] = (great ? townhouse(c.d, h.w, h.l, h.shop ? 1 : h.kind, tone) : house(sty, h.w, h.l, h.shop ? 1 : h.kind)).map(merge)); if (h.shop) (memo['s' + c.d + h.shop + h.w + h.l] || (need(), memo['s' + c.d + h.shop + h.w + h.l] = shopFront(h.shop, c.d, h.w, h.l).map(q => shift(...q)))).forEach(g => set(A, g, h)); set(A, p[0], h); set(B, p[1], h);
      for (const f of h.room.L) A.push([once(['f', f.k, c.d, f.w, f.l, f.no, f.shop].join(), () => Furn.P[f.k](col0, { no: 0, ...f })), f.x, h.y + .11, f.z, f.ry]);
    });
    if (!c.part) c.walls.forEach(w => { put(A, once('w' + c.d, () => wallPart(c.d, 4.6)), w.x, w.z, Math.PI - w.ry); if (w.tower) put(A, once('t' + c.d, () => towerPart(c.d)), w.x, w.z, Math.PI - w.ry); });
    if (c.walls.length && !c.part) for (const q of [0, 90, 180, 270]) { const [x, z] = World.loc(c, q, World.wallR(c, q)); put(A, once('g' + c.d, () => gate(c.d)), x, z, Math.PI - c.a - q * Math.PI / 180); }
    if (c.vale) return [A, B];
    if (c.part) { City.build(c, A, put, once, y, lampPost, col0); return [join(A), join(B)]; }
    if (c.v) {
      const col = TIERS[TIER_OF[c.d]].col; put(A, c.kit.pool ? once('pool', () => pool) : once('well', () => well), c.well.x, c.well.z, c.well.ry); if (c.board) put(A, once('board', () => board), c.board.x, c.board.z, c.board.ry);
      for (const p of c.props) { const own = /mere|bells/.test(p.k), g = once(`p${p.k}${p.no ?? ''}${own ? c.id + p.x : /flag|boat|toll/.test(p.k) ? c.d : ''}`, () => Props.P[p.k]({ id: c.id, d: c.d, size: p.s }, col, p.no === 'sea' ? 0 : p.no)); A.push([g, p.x, p.no === 'sea' && p.k === 'boat' && y(p.x, p.z) < .1 ? -.1 : y(p.x, p.z), p.z, p.ry, p.k === 'mere' ? 1 : p.s]); }
      for (const w of c.lines) A.push([once('l' + w.k + w.l.toFixed(1), () => Props.LINE[w.k](w.l)), w.x, y(w.x, w.z), w.z, w.ry]); if (c.pier) A.push(...Props.pier(c.pier));
      const open = (x, z) => !World.isBlocked(Math.round(x), Math.round(z)); for (const [x, z, ry] of c.lamps) put(A, once('lamp', () => lampPost), x, z, ry);
      for (const q of [0, 2.1, 4.2]) { const [x, z, r] = c.sq, X = x + Math.sin(q + c.a) * (r + 1.3), Z = z + Math.cos(q + c.a) * (r + 1.3); if (open(X, Z) && World.roadDist(X, Z) > .9) put(A, once('bench', () => bench), X, Z, Math.atan2(x - X, z - Z)); }
      if (!c.kit.farm) for (let i = 0; i < 16; i++) { const [x, z] = World.loc(c, i * 22.5 + 7, c.r - .6 - i % 3 * .7); if (World.roadDist(x, z) > 2.2 && open(x, z) && c.houses.every(h => Math.hypot(h.x - x, h.z - z) > 3.6) && c.props.every(h => Math.hypot(h.x - x, h.z - z) > 2.4)) put(A, once('d' + (c.style || c.d), () => c.style === 'D' ? Site.DRY[0]() : DECOR[c.d]), x, z, i, .8); }
      return [join(A), join(B)];
    }
    put(A, once('well', () => well), c.well.x, c.well.z, c.well.ry); put(A, once('board', () => board), c.board.x, c.board.z, c.board.ry); put(A, once('sign' + c.d, () => signpost(c.d)), c.sign.x, c.sign.z, c.sign.ry);
    const hub = c.d === 'N'; for (const q of hub ? [22, 68, 112, 158, 202, 248, 292, 338] : [18, 64, 116, 200, 248, 296, 342]) { const [x, z] = World.loc(c, q, hub ? 15.6 : 16.4); put(A, once('lamp', () => lampPost), x, z, q); }
    for (const q of hub ? [150, 205] : [20, 160, 200, 340]) { const [x, z] = World.loc(c, q, 7.4); put(A, once('bench', () => bench), x, z, Math.atan2(c.x - x, c.z - z)); }
    if (!hub) { put(A, once('m' + c.d, () => monument(c.d)), c.x, c.z, 0); for (let i = 0; i < 12; i++) { const [x, z] = World.loc(c, i * 30 + 14, 25.6); if (!World.isBlocked(Math.round(x), Math.round(z))) put(A, once('d' + c.d, () => DECOR[c.d]), x, z, i, .75); } }
    return [join(A), join(B)];
  }
  const KIT = { lamp: lampPost, well, bench, wall: d => wallPart(d, 4), tower: towerPart, monument };
  return { KIT, warm, bit, pieces, fence, build, stone, join, once, STYLE, CITYLOOK, WARE, tallOf, LOW };
})();
