// The world map as ready pictures (baked from oldmap.js by tests/kaartbak.js), because drawing it takes a phone seconds and a weak phone may not manage at all.
// One small picture of everything shows at once; when you zoom in, only the sharper squares you look at are fetched, and the ones out of sight are let go.
const MapArt = (() => {
  const ART = [
    ['art/map000.webp'],
    ['art/map100.webp', 'art/map110.webp', 'art/map101.webp', 'art/map111.webp'],
    ['art/map200.webp', 'art/map210.webp', 'art/map220.webp', 'art/map230.webp', 'art/map201.webp', 'art/map211.webp', 'art/map221.webp', 'art/map231.webp', 'art/map202.webp', 'art/map212.webp', 'art/map222.webp', 'art/map232.webp', 'art/map203.webp', 'art/map213.webp', 'art/map223.webp', 'art/map233.webp']];
  const PX = 992, KEEP = 10, got = new Map(); let base = null, state = '', tries = 0, tick = 0;
  // a picture counts only when it can really be unpacked, not when the file has merely arrived
  const fetchOne = src => new Promise((ok, no) => { const im = new Image(); im.decoding = 'async'; im.onload = () => im.decode ? im.decode().then(() => ok(im), no) : ok(im); im.onerror = no; im.src = src; });
  // done() is called when it is there; lost() when it failed three times, then the game draws the map itself
  function start(done, lost) {
    if (state) return; state = 'wait'; if (document.fonts) Promise.all(['20px "IM Fell English"', '20px "IM Fell English SC"'].map(f => document.fonts.load(f))).then(() => base && done(), () => 0);
    fetchOne(ART[0][0]).then(im => { base = im; state = 'ok'; done(); }, () => { state = ''; if (++tries < 3) setTimeout(() => start(done, lost), 700 * tries); else { tries = 0; lost(); } });
  }
  function square(L, i, done) {
    const key = L + ':' + i, t = got.get(key); if (t) { t.at = ++tick; return t.im; } const n = { im: null, at: ++tick }; got.set(key, n);
    fetchOne(ART[L][i]).then(im => { n.im = im; done(); }, () => setTimeout(() => got.delete(key), 3000)); return null;
  }
  // X and Z turn the world into pixels of the sheet, k is pixels per step, dpr the sharpness of the screen
  function paint(g, X, Z, k, dpr, w, h, done) {
    const N = World.N, H = World.HALF, r = v => Math.round(v * dpr) / dpr; g.imageSmoothingQuality = 'high'; g.drawImage(base, X(-H), Z(-H), N * k, N * k);
    const need = N * k * dpr / PX, L = need > 2.3 ? 2 : need > 1.15 ? 1 : 0; if (!L) return; const c = 1 << L, s = N / c;
    for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) { const a = r(X(x * s - H)), b = r(Z(y * s - H)), a2 = r(X((x + 1) * s - H)), b2 = r(Z((y + 1) * s - H)); if (a2 < 0 || b2 < 0 || a > w || b > h) continue; const im = square(L, y * c + x, done); if (im) g.drawImage(im, a, b, a2 - a, b2 - b); }
    if (got.size > KEEP) for (const [key] of [...got].filter(q => q[1].im).sort((p, q) => p[1].at - q[1].at).slice(0, got.size - KEEP)) if (tick - got.get(key).at > 16) got.delete(key);
  }
  return { start, paint, get ok() { return !!base; }, get base() { return base; }, got };
})();
