// The puzzles of the quests, shown in a window. Every kind: make(p, dice) gives a fresh board, html draws it, tap(i) changes it, won says
// whether it is solved and solve puts it right. p comes from tales.js. A wrong answer never costs anything but a new try.
const Riddle = (() => {
  const dicer = s => () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; }, mix = (l, r) => { l = l.slice(); for (let i = l.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const b = (i, t, c = '', st = '') => `<button class="pb ${c}" data-i="${i}" style="${st}">${t}</button>`, same = (x, y) => x.length === y.length && x.every((v, i) => v === y[i]);
  const lit = (p, on) => p.levers.reduce((a, l, k) => { if (on >> k & 1) l.forEach(n => { a[n] = !a[n]; }); return a; }, Array(p.n).fill(false));
  const beings = m => { const i = MOBS.findIndex(q => q.id === m); return [i % 8, i / 8 | 0]; };
  const K = {
    // a picture in nine pieces, one is missing
    slide: {
      make: (p, r) => { const s = { l: [0, 1, 2, 3, 4, 5, 6, 7, 8] }; let e = 8, was = -1; for (let n = 0; n < 44 || same(s.l, [0, 1, 2, 3, 4, 5, 6, 7, 8]); n++) { const o = K.slide.near(e).filter(q => q !== was), q = o[r() * o.length | 0]; s.l[e] = s.l[q]; s.l[q] = 8; was = e; e = q; } return s; },
      near: e => [e % 3 && e - 1, e % 3 < 2 && e + 1, e > 2 && e - 3, e < 6 && e + 3].filter(q => q !== false && q !== 0 || q === 0 && (e === 1 || e === 3)),
      html: (p, s) => { const [x, y] = beings(p.pic); return `<div class="slide">${s.l.map((v, i) => v === 8 && !K.slide.won(p, s) ? '<i></i>' : b(i, `<em>${v + 1}</em>`, '', `background-position:${(x * 3 + v % 3) / 23 * 100}% ${(y * 3 + (v / 3 | 0)) / 35 * 100}%`)).join('')}</div>`; },
      tap: (p, s, i) => { const e = s.l.indexOf(8); if (K.slide.near(e).includes(+i)) { s.l[e] = s.l[i]; s.l[i] = 8; } }, won: (p, s) => s.l.every((v, i) => v === i), solve: (p, s) => { s.l = [0, 1, 2, 3, 4, 5, 6, 7, 8]; }, help: 'Tap a piece next to the gap to slide it.',
    },
    // turn the pieces until it runs from the left to the right
    pipes: {
      // sides: 1 up, 2 right, 4 down, 8 left
      make: (p, r) => { const w = p.w || 5, h = p.h || 4, go = [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]]; let c; for (;;) { c = Array(w * h).fill(0); let x = 0, y = 0, n = 0; c[0] = 8; for (; n < 60; n++) { const o = mix(go, r).find(([a, d]) => { const X = x + a, Y = y + d; return X >= 0 && Y >= 0 && X < w && Y < h && !c[X + Y * w]; }); if (!o) break; c[x + y * w] |= o[2]; x += o[0]; y += o[1]; c[x + y * w] = o[3]; if (x === w - 1 && y === h - 1) { c[x + y * w] |= 2; n = 99; } } if (n >= 99 && c.filter(v => v).length > w + h) break; } const good = c.map(v => v || (r() < .5 ? 5 : 3)); return { w, h, good, l: good.map(v => { for (let n = 1 + (r() * 3 | 0); n--;) v = (v << 1 | v >> 3) & 15; return v; }) }; },
      wet: s => { const out = new Set(), q = s.l[0] & 8 ? [0] : []; while (q.length) { const i = q.pop(); if (out.has(i)) continue; out.add(i); const x = i % s.w, y = i / s.w | 0; for (const [a, d, me, it] of [[0, -1, 1, 4], [1, 0, 2, 8], [0, 1, 4, 1], [-1, 0, 8, 2]]) { const X = x + a, Y = y + d, j = X + Y * s.w; if (s.l[i] & me && X >= 0 && Y >= 0 && X < s.w && Y < s.h && s.l[j] & it) q.push(j); } } return out; },
      html: (p, s) => { const on = K.pipes.wet(s); return `<div class="pipes" style="grid-template-columns:repeat(${s.w},1fr)">${s.l.map((v, i) => b(i, `<svg viewBox="0 0 40 40">${[[1, 'M20 20V0'], [2, 'M20 20H40'], [4, 'M20 20V40'], [8, 'M20 20H0']].filter(q => v & q[0]).map(q => `<path d="${q[1]}"/>`).join('')}<circle cx="20" cy="20" r="6"/></svg>`, (on.has(i) ? 'wet' : '') + (i === 0 ? ' in' : i === s.l.length - 1 ? ' out' : ''))).join('')}</div>`; },
      tap: (p, s, i) => { s.l[i] = (s.l[i] << 1 | s.l[i] >> 3) & 15; }, won: (p, s) => K.pipes.wet(s).has(s.l.length - 1) && !!(s.l[s.l.length - 1] & 2), solve: (p, s) => { s.l = s.good.slice(); }, help: 'Tap a piece to turn it. It comes in at the top left and must go out at the bottom right.',
    },
    // three crates, every label is wrong, and you may look into only one of them, once
    crates: {
      make: (p, r) => ({ is: r() < .5 ? [1, 2, 0] : [2, 0, 1], say: [0, 1, 2], look: -1, got: 0 }),
      html: (p, s) => `<div class="three">${[0, 1, 2].map(i => `<div><small>The old label</small><s>${p.names[i]}</s><div class="cr">${s.look === i ? `<em>${p.names[s.got]}</em>` : '?'}</div>${b('look' + i, 'Take one out', '', s.look >= 0 ? 'visibility:hidden' : '')}<small>Your label</small>${b('say' + i, p.names[s.say[i]], 'gold')}</div>`).join('')}</div><p class="btns">${b('ok', 'These labels are right', 'gold wide')}</p>`,
      tap: (p, s, i) => { if (i === 'ok') { if (!K.crates.won(p, s, 1)) { s.bad = 1; return 'No. The crates have been shuffled, and you start again.'; } s.ok = 1; } else if (i.startsWith('look')) { s.look = +i[4]; const w = s.is[s.look]; s.got = w === 2 ? Math.random() * 2 | 0 : w; } else { const k = +i[3]; s.say[k] = (s.say[k] + 1) % 3; } }, won: (p, s, t) => (t || s.ok) && same(s.is, s.say), solve: (p, s) => { s.say = s.is.slice(); s.ok = 1; }, help: 'Every label is wrong. Take out one thing and work out the rest. Tap your label to change it.',
    },
    // over the water with things that eat each other
    river: {
      make: p => ({ l: p.items.map(() => 0), boat: 0, on: -1 }),
      html: (p, s) => { const bank = q => s.l.map((v, i) => v === q && s.on !== i ? b(i, p.items[i], s.boat === q ? '' : 'off') : '').join('') || '<small>nobody</small>'; return `<div class="river"><div>${bank(0)}</div><div class="wtr ${s.boat ? 'far' : ''}"><span>${s.on >= 0 ? b(s.on, p.items[s.on], 'gold') : '<small>empty seat</small>'}</span></div><div>${bank(1)}</div></div><p class="btns">${b('row', p.row || 'Row across', 'gold wide')}</p>`; },
      tap: (p, s, i) => { if (i === 'row') { const o = s.boat; if (s.on >= 0) s.l[s.on] = 1 - o; s.boat = 1 - o; s.on = -1; for (const [x, y, t] of p.eats) if (s.l[x] === s.l[y] && s.l[x] !== s.boat) { s.bad = 1; return t; } } else if (s.on === +i) s.on = -1; else if (s.l[i] === s.boat) s.on = +i; }, won: (p, s) => s.l.every(v => v === 1) && s.boat === 1, solve: (p, s) => { s.l = s.l.map(() => 1); s.boat = 1; s.on = -1; }, help: 'You can take one along at a time. Tap it to put it in, then go across. Going back empty is allowed.',
    },
    // put the cards in the right order
    order: {
      make: (p, r) => { let l; do l = mix(p.cards.map((_, i) => i), r); while (same(l, p.cards.map((_, i) => i))); return { l, put: [] }; },
      html: (p, s) => `<ol class="put">${p.cards.map((_, i) => `<li>${s.put[i] != null ? b('x' + i, p.cards[s.put[i]], 'gold') : '<span>...</span>'}</li>`).join('')}</ol><div class="cards">${s.l.filter(i => !s.put.includes(i)).map(i => b(i, p.cards[i])).join('')}</div>`,
      tap: (p, s, i) => { if (i[0] === 'x') s.put.splice(+i.slice(1), 1); else { s.put.push(+i); if (s.put.length === p.cards.length && !K.order.won(p, s)) { const n = s.put.filter((v, i) => v === i).length; s.put = []; return p.bad || `No, that is not it. ${n ? `${n} of them ${n === 1 ? 'was' : 'were'} in the right place.` : 'Not one was in the right place.'}`; } } }, won: (p, s) => s.put.length === p.cards.length && s.put.every((v, i) => v === i), solve: (p, s) => { s.put = p.cards.map((_, i) => i); }, help: 'Tap them in the right order. Tap one again to take it back.',
    },
    // choose exactly the right ones
    pick: {
      make: (p, r) => ({ l: mix(p.all.map((_, i) => i), r), on: [] }), html: (p, s) => `<div class="cards">${s.l.map(i => b(i, p.all[i], s.on.includes(i) ? 'gold' : '')).join('')}</div><p class="btns">${b('ok', p.ok || 'That is it', 'gold wide')}</p>`,
      tap: (p, s, i) => { if (i === 'ok') { if (same(s.on.slice().sort(), p.right.slice().sort())) s.ok = 1; else { const n = s.on.filter(v => p.right.includes(v)).length; return `${p.bad || 'Not quite.'} ${n} of your ${s.on.length} ${s.on.length === 1 ? 'choice is' : 'choices are'} right, and it takes ${p.right.length}.`; } } else if (s.on.includes(+i)) s.on = s.on.filter(v => v !== +i); else s.on.push(+i); }, won: (p, s) => !!s.ok, solve: (p, s) => { s.on = p.right.slice(); s.ok = 1; }, help: 'Tap to choose, tap again to leave out.',
    },
    // a lock with rings
    code: {
      make: p => ({ l: p.right.map(() => 0) }), html: (p, s) => `<div class="code">${s.l.map((v, i) => `<div>${b('u' + i, '▲')}<b>${(p.signs || '0123456789'.split(''))[v]}</b>${b('d' + i, '▼')}</div>`).join('')}</div><p class="btns">${b('ok', 'Pull the lock', 'gold wide')}</p>`,
      tap: (p, s, i) => { const n = (p.signs || '0123456789').length; if (i === 'ok') { if (same(s.l, p.right)) s.ok = 1; else return p.bad || 'It does not move.'; } else { const k = +i.slice(1); s.l[k] = (s.l[k] + (i[0] === 'u' ? 1 : n - 1)) % n; } }, won: (p, s) => !!s.ok, solve: (p, s) => { s.l = p.right.slice(); s.ok = 1; }, help: 'Turn the rings with the arrows.',
    },
    // every lever turns several lamps at once
    lights: {
      make: (p, r) => { const n = p.n || 5, levers = p.levers || [[0, 1], [1, 2, 3], [0, 3], [2, 4], [3, 4]], q = { n, levers }, all = [...Array(2 ** levers.length).keys()].filter(on => lit(q, on).filter(v => v).length === n); const want = all[0], bits = v => v.toString(2).split('1').length - 1, far = [...Array(2 ** levers.length).keys()].filter(on => all.every(w => bits(on ^ w) >= Math.min(3, levers.length - 1))), l = far.length ? far : [0]; return { ...q, want, on: l[r() * l.length | 0] }; },
      html: (p, s) => { const l = lit(s, s.on); return `<div class="lamps">${l.map(v => `<i class="${v ? 'on' : ''}"></i>`).join('')}</div><div class="levers">${s.levers.map((_, i) => b(i, p.sign ? p.sign[i] : 'I II III IV V VI'.split(' ')[i], s.on >> i & 1 ? 'gold down' : '')).join('')}</div>`; },
      tap: (p, s, i) => { s.on ^= 1 << +i; }, won: (p, s) => lit(s, s.on).every(v => v), solve: (p, s) => { s.on = s.want; }, help: 'All lamps must burn at the same time. Every lever changes more than one of them.',
    },
    // one of eight is heavier
    scales: {
      make: (p, r) => ({ bad1: r() * 8 | 0, at: Array(8).fill(0), left: 3, said: '', pick: 0 }),
      html: (p, s) => { const side = q => s.at.map((v, i) => v === q ? b(i, i + 1, 'coin') : '').join(''); return `<div class="scale"><div>${side(1)}</div><b>${s.said || (s.left + ' times left')}</b><div>${side(2)}</div></div><p class="cards">${side(0)}</p><p class="btns">${b('w', `Weigh (${s.left} left)`, 'gold', s.left ? '' : 'opacity:.4')}${b('p', s.pick ? 'Now tap the false one' : 'I know which one', s.pick ? 'gold' : '')}</p>`; },
      tap: (p, s, i) => { if (i === 'w') { if (!s.left) return 'The scale has had enough of you. Choose one.'; const n = q => s.at.filter(v => v === q).length; if (n(1) !== n(2) || !n(1)) return 'Put the same number on both sides.'; s.left--; const v = s.at[s.bad1]; s.said = v === 1 ? 'The left side sinks' : v === 2 ? 'The right side sinks' : 'It stays level'; } else if (i === 'p') s.pick = 1 - s.pick; else if (s.pick) { if (+i === s.bad1) s.ok = 1; else { s.bad = 1; return 'No, that one is honest. Somebody shuffles them, and you start again.'; } } else { s.at[i] = (s.at[i] + 1) % 3; s.said = ''; } }, won: (p, s) => !!s.ok, solve: (p, s) => { s.ok = 1; }, help: 'One of the eight is a little heavier. Tap one to move it: left, right, off. You may weigh three times.',
    },
    // listen, and play it back
    tune: {
      make: (p, r) => ({ l: Array.from({ length: p.len || 6 }, () => r() * 4 | 0), n: 3, at: 0, show: -1 }),
      html: (p, s) => `<div class="tune">${[0, 1, 2, 3].map(i => b(i, (p.names || ['Low', 'Soft', 'Clear', 'High'])[i], `t${i} ${s.show === i ? 'lit' : ''}`)).join('')}</div><p class="btns">${b('play', 'Listen', 'gold wide')}</p><p class="note">${s.at} of ${s.n} notes, ${s.l.length} in all</p>`,
      note: i => Sound.note([262, 330, 392, 523][i]),
      play(p, s) { clearTimeout(K.tune.t); s.at = 0; let k = 0; const f = () => { if (!cur || cur.s !== s) return; if (k % 2 === 0 && k / 2 < s.n) { s.show = s.l[k / 2]; K.tune.note(s.show); } else s.show = -1; paint(); if (++k <= s.n * 2) K.tune.t = setTimeout(f, k % 2 ? 380 : 170); }; f(); },
      tap: (p, s, i) => { if (i === 'play') return void K.tune.play(p, s); s.show = -1; clearTimeout(K.tune.t); K.tune.note(+i); if (s.l[s.at] !== +i) { s.at = 0; return 'That was not the note. Listen again.'; } if (++s.at === s.n) { if (s.n === s.l.length) s.ok = 1; else { s.n++; s.at = 0; setTimeout(() => cur && cur.s === s && K.tune.play(p, s), 700); } } }, won: (p, s) => !!s.ok, solve: (p, s) => { s.ok = 1; }, help: 'Press Listen, then tap the notes in the same order. Every time you get it right there is one more.',
    },
    // two jugs, one amount
    jugs: {
      make: () => ({ l: [0, 0] }), html: (p, s) => `<div class="jugs">${[0, 1].map(i => `<div><div class="jug" style="height:${p.size[i] / Math.max(...p.size) * 126 + 10 | 0}px"><i style="height:${s.l[i] / p.size[i] * 100}%"></i></div><b>${s.l[i]} of ${p.size[i]}</b>${b('f' + i, 'Fill')}${b('e' + i, 'Empty')}${b('p' + i, i ? 'Pour left' : 'Pour right')}</div>`).join('')}</div>`,
      tap: (p, s, i) => { const k = +i[1], o = 1 - k; if (i[0] === 'f') s.l[k] = p.size[k]; else if (i[0] === 'e') s.l[k] = 0; else { const q = Math.min(s.l[k], p.size[o] - s.l[o]); s.l[k] -= q; s.l[o] += q; } }, won: (p, s) => s.l.includes(p.want), solve: (p, s) => { s.l[p.size[0] >= p.want ? 0 : 1] = p.want; }, help: 'Fill them, empty them, and pour from one into the other.',
    },
  };
  let cur = null;
  function paint(msg) { const el = document.getElementById('pz'); if (!el || !cur) return; if (msg !== undefined) cur.msg = msg; const { k, p, s } = cur; el.innerHTML = `<div class="say"><p class="ask">${p.ask || ''}</p><p class="msg">${cur.msg || K[k].help}</p></div><div class="play">${K[k].html(p, s)}</div><p class="btns foot"><button class="b dim" data-act="rhint">Hint</button>${cur.hints ? '<button class="b dim" data-act="rskip">Do it for me</button>' : ''}<button class="b dim" data-act="close">Later</button></p>`; }
  const kept = {};
  function open(id, st, seed, done) { const p = typeof st.p === 'function' ? st.p(seed, Play.S.qc[id] || 0) : st.p, key = id + (Play.S.q[id] || [0])[0] + ':' + seed, s = kept[key] || (kept[key] = K[st.kind].make(p, dicer(seed * 131 + st.kind.length * 7 + 5))); cur = { k: st.kind, p, s, done, key, seed, hints: 0, msg: '' }; UI.openWin('puz'); document.querySelector('#win h2').textContent = questDef(id).name; paint(); }
  function end() { const c = cur; paint(c.p.win || 'That is it!'); Sound.play('level'); delete kept[c.key]; setTimeout(() => { if (cur !== c) return; cur = null; c.done(); }, 750); c.over = 1; }
  function tap(i) { const c = cur; if (!c || c.over) return; const m = K[c.k].tap(c.p, c.s, i); if (m) Sound.play('no'); else Sound.play('talk'); if (c.s.bad) { c.tries = (c.tries || 0) + 1; c.s = kept[c.key] = K[c.k].make(c.p, dicer(c.seed * 131 + c.tries * 977 + 3)); } if (K[c.k].won(c.p, c.s)) return end(); paint(m || ''); }
  const hint = () => { if (cur && !cur.over) { cur.hints++; paint(cur.p.hint || K[cur.k].help); } }, skip = () => { if (cur && !cur.over) { K[cur.k].solve(cur.p, cur.s); end(); } };
  document.addEventListener('click', e => { const t = e.target.closest('#pz [data-i]'); if (t) { Play.touch(); tap(t.dataset.i); } });
  return { open, tap, hint, skip, K, dicer, get cur() { return cur; } };
})();
