// The inside of houses. Only where things stand; what they look like is in furn.js, and world.js makes the tiles.
// In a house u runs to the right and v to the front door, both from the middle. Everything faces the way of its turn: 0 is towards the door.
const Rooms = (() => {
  const DOOR = 1.3, WALL = .22, SIZE = { bed: [1, 1.9], bigbed: [1.7, 2.1], chest: [.9, .5], shelf: [1.3, .4], books: [1.3, .4], robe: [1.2, .5], hearth: [1.5, .6], table: [.8, .8], round: [.8, .8], bench: [1.6, .6], crates: [.9, .9], barrels: [.9, .6], plant: [.4, .4], wheel: [.8, .6], hay: [1, .8], ware: [1.6, .6], stairs: [1.1, 2.2] };
  // h: a house with its size; n: how many people sleep there; r: a number that decides between the variants
  function furnish(h, n, r) {
    const W = h.w / 2 - .14, F = h.l / 2 - .14, B = -F, L = [], beds = [], seats = [], put = (k, u, v, t = 0, o = {}) => { L.push({ k, u, v, t, size: SIZE[k], ...o }); return L[L.length - 1]; }, q = r % 2 ? 1 : -1, wide = h.w > 5.1, deep = h.l > 4.9;
    if (h.kind === 'barn' || h.kind === 'stable') { for (const [u, v] of [[-1, 0], [1, 0], [-1, .9], [1, .9]]) if (h.l > 4.4 || !v) put('hay', u * (W - .6), B + .5 + v, 0, { no: v ? 0 : 1 }); put('barrels', W - .55, F - .5, -90); return { L, beds, seats }; }
    if (h.shop) {
      const cw = wide ? h.w - 2.1 : h.w - 1.7, cu = (h.w - .3 - cw) / 2 * -q, cv = B + 1.7; put('rug', 0, (cv + F) / 2 + .1, 0, { w: 1.8, l: Math.max(1, F - cv - 1) }); put('counter', cu, cv, 0, { w: cw, size: [cw, .5], shop: h.shop });
      for (const e of wide ? [-1, 0, 1] : [-.5, .5]) put('stock', e * 1.55, B + .22, 0, { shop: h.shop, no: e * 2 + 3, size: [1.4, .4] });
      if (F - cv > 1.6) { put('ware', -(W - .42), F - .95, 90, { shop: h.shop, size: [1.3, .6] }); put(r % 3 ? 'barrels' : 'crates', W - .5, F - .75, -90); } put('lamp', cu, cv, 0, {});
      return { L, beds, seats, till: [cu, cv], keep: [cu, B + .85], front: [cu, cv + 1.1] };
    }
    if (h.kind === 0) { // an inn: bar in one back corner, fire in the other, tables where there is room
      const bw = Math.min(3.4, h.w * .42), bu = -q * (W - bw / 2 - .1), bv = B + 1.55, T = []; put('bar', bu, bv, 0, { w: bw, size: [bw, .5] }); for (const e of [-.5, .5]) put('stock', bu + e * bw * .52, B + .22, 0, { shop: 'inn', no: e > 0 ? 1 : 2, size: [1.4, .4] }); put('hearth', q * (W * .5), B + .28, 0);
      put('rug', 0, .3, 0, { w: Math.min(3.4, h.w - 3.4), l: Math.min(2.6, h.l - 2.6) }); T.push([q * (W - .95), B + 2.2], [-q * (W - .95), F - 1.05], [q * (W - .95), F - (deep ? 1.05 : .9)]); if (h.l > 6.2) T.push([-q * (W - .95), bv + 1.6]); if (h.w > 7.9) T.push([q * (W - 2.9), F - 1.1]);
      const ok = []; for (const [u, v] of T) if (ok.every(o => Math.hypot(o[0] - u, o[1] - v) > 1.75) && Math.abs(u) > 1.5) { ok.push([u, v]); put('round', u, v, 0, { no: ok.length }); for (const a of [90, 270, 0]) { const s = Math.sin(a * Math.PI / 180) * .78, c = Math.cos(a * Math.PI / 180) * .78; if (Math.abs(u + s) > W - .1) continue; put('stool', u + s, v + c, 0); seats.push([u + s, v + c, u, v]); } }
      put('lamp', bu, bv, 0); put('plant', q * (W - .3), F - .3, 0); return { L, beds, seats, till: [bu, bv], front: [bu, bv + 1.05] };
    }
    // a home: beds against the back wall, something of a trade, a table and a fire
    const spots = [[-q * (W - .62), B + 1.04], [q * (W - .62), B + 1.04]]; for (let i = 0; i < (n > 1 ? 2 : 1); i++) { put('bed', ...spots[i], 0, { no: r + i }); beds.push(spots[i]); }
    if (n < 2) { put(['robe', 'books', 'shelf'][r % 3], q * (W - .72), B + .28, 0, { no: r }); if (deep || r % 2) put('chest', q * (W - .32), B + 1.35, -90 * q); } else put('chest', 0, B + .3, 0);
    put('rug', 0, .35, 0, { w: Math.min(2.2, h.w - 2.4), l: Math.min(2, h.l - 2) }); if (deep) { put('hearth', -q * (W - .28), .55, 90 * q); if (h.kind === 2) put('bench', q * (W - .32), .5, -90 * q); else if (h.kind === 1) put('shelf', q * (W - .22), .4, -90 * q, { no: r + 1 }); else put('wheel', q * (W - .45), .4, -90 * q); }
    put('table', q * (W - .55), F - .6, 0, { no: r }); put('stool', q * (W - 1.25), F - .6, 0); put(h.kind === 3 ? 'plant' : 'crates', -q * (W - (h.kind === 3 ? .3 : .5)), F - (h.kind === 3 ? .35 : .5), 0); seats.push([q * (W - 1.25), F - .6, q * W, F - .6]);
    return { L, beds, seats };
  }
  return { DOOR, WALL, furnish };
})();
