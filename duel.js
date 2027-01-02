// The duel arena: a sand ring west of Riftgate where two players fight each other for honour. Nobody loses anything.
// Everybody has a separate health bar for the duel. The one who strikes rolls the blow, the one who is struck takes it off and says what is left,
// so nobody can lower somebody else's number further than one blow allows. Nothing that arrives is trusted: read() keeps known fields only.
// "Fair" gives both the same health and blows that follow from the kind of weapon alone; "own strength" counts levels and gear.
const Duel = (() => {
  const X = -81, Zc = -15, R = 7.6, TAU = Math.PI * 2, IN = (x, z, more = 0) => Math.hypot(x - X, z - Zc) < R + more;
  // laid in the land after everything else, so nothing else in the world moves
  function world({ decor, ents, blocked, idx, nearestFree, HALF, hv, W, heightAt }) {
    const y = heightAt(X, Zc); for (let b = -19; b <= 19; b++) for (let a = -19; a <= 19; a++) { const q = Math.hypot(a - .5, b - .5); if (q < 18) { const t = Math.max(0, Math.min(1, (q - 12) / 6)), e = t * t * (3 - 2 * t), o = (Zc + b + HALF) * W + X + a + HALF; hv[o] = y + (hv[o] - y) * e; } }
    for (let i = decor.length; i--;) if (Math.hypot(decor[i].x - X, decor[i].z - Zc) < 12.5) { blocked[idx(decor[i].x, decor[i].z)] = 0; decor.splice(i, 1); }
    for (const e of ents) if (!e.zone && Math.hypot(e.x - X, e.z - Zc) < 19) { if (Math.hypot(e.x - X, e.z - Zc) < 13) { const a = Math.atan2(e.x - X, e.z - Zc), [x, z] = nearestFree(Math.round(X + Math.sin(a) * 16), Math.round(Zc + Math.cos(a) * 16)); if (e.type === 'node') blocked[idx(e.x, e.z)] = 0; Object.assign(e, { x, z }); if (e.type === 'mob') Object.assign(e, { hx: x, hz: z, px: x, pz: z }); if (e.type === 'node') blocked[idx(x, z)] = 1; } e.y = heightAt(e.x, e.z); }
    for (let b = -13; b <= 13; b++) for (let a = -13; a <= 13; a++) { const q = Math.hypot(a, b), ang = Math.atan2(a, b), gate = Math.abs(Math.sin(ang)) > .965; if (!gate && (q > R + .2 && q < R + 1.5 || q > 9.9 && q < 11.3 && Math.abs(Math.cos(ang)) > .6)) blocked[idx(X + a, Zc + b)] = 1; }
    return { x: X, z: Zc };
  }
  const paveAt = (x, z) => Math.max(0, Math.min(.92, (Duel.R + 1.3 - Math.hypot(x - X, z - Zc)) * .9));
  return { paveAt, world, IN, X, Z: Zc, R };
})();
