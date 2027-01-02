// Cooking by your own hand: three moments, a needle that swings, and one button. Nothing to read, only to time.
const Stove = (() => {
  const $ = s => document.querySelector(s); let id = null, no = 0, hits = 0, zone = [.4, .2], t = 0, raf = 0, prev = 0, live = false, lock = 0, res = [];
  const FISH = ['Clean it', 'Turn it', 'Off the fire'], stepsOf = i => { const [k, n] = parseItem(i); return k === 'dish' ? DISHES[n].steps : FISH; }, speed = () => .62 + no * .2;
  // the needle swings to and fro; the better you cook, the wider the green part
  const pos = () => { const q = (t * speed()) % 2; return q > 1 ? 2 - q : q; };
  function next() { const S = Play.S, r = RECIPES[id], w = Math.min(.34, .17 + (Core.lv(S, 'cooking') - r.req) * .005); zone = [.12 + Math.random() * (.76 - w), w]; t = Math.random() < .5 ? 0 : 1 / speed(); const z = $('#stove .good'); z.style.left = zone[0] * 100 + '%'; z.style.width = w * 100 + '%'; $('#stove .hit').textContent = stepsOf(id)[no]; }
  function open(i) { const S = Play.S; if (!Core.canCraft(S, i) || Core.lv(S, 'cooking') < RECIPES[i].req) return; id = i; no = hits = 0; res = []; lock = 0; Play.P.stove = 1; if (S.task) Play.stop(); UI.openWin('stove', i); setTimeout(begin, 0); }
  const pot = c => `<svg viewBox="0 0 200 150" aria-hidden="true"><g class="steam" fill="none" stroke="#f4efe6" stroke-width="5" stroke-linecap="round" opacity=".5"><path d="M72 40c-9-10 9-16 0-28"/><path d="M100 34c-9-10 9-16 0-28"/><path d="M128 40c-9-10 9-16 0-28"/></g><g class="fire"><path d="M52 146c-8-14 6-18 4-30 14 8 12 18 22 12-2-10 8-14 10-24 12 10 6 22 18 22 4-6 0-14 8-20 4 10 16 12 14 24 8-2 8-8 6-14 14 8 14 20 4 30z" fill="#ff7a2a"/><path d="M74 146c-4-8 6-10 6-18 10 6 8 12 16 10 4-6 2-10 8-14 6 8 14 10 14 22z" fill="#ffd76a"/></g><path d="M34 58h132l-10 48q-4 16-22 16H66q-18 0-22-16z" fill="#3c3f4e"/><path d="M34 58h132l-3 14H37z" fill="#4e5266"/><ellipse cx="100" cy="58" rx="68" ry="13" fill="#5d6278"/><ellipse class="soup" cx="100" cy="58" rx="59" ry="9" fill="${c}"/><path d="M26 62q-14 4-6 20M174 62q14 4 6 20" fill="none" stroke="#5d6278" stroke-width="6" stroke-linecap="round"/></svg>`;
  function view(S, i) {
    const r = RECIPES[i], [k, n] = parseItem(i), c = ladder(k)[n].col, list = r.inp;
    return `<div id="stove"><div class="hob">${pot(c)}<div class="ing">${list.map(([q], j) => `<span style="left:${50 + (j - (list.length - 1) / 2) * 17}%">${UI.item(q)}</span>`).join('')}</div><div class="done" hidden></div></div><p class="dots">${stepsOf(i).map(() => '<u></u>').join('')}</p><div class="gauge"><i class="good"></i><i class="pin"></i></div><p class="btns"><button class="b gold hit" data-act="stovehit"></button></p><p class="note end">Tap when the needle is in the green. Three times right makes a fine ${k === 'dish' ? 'dish, that works stronger and longer' : 'meal and more XP'}.</p></div>`;
  }
  function begin() { if (!$('#stove')) return; live = true; next(); prev = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(run); }
  function run(now) { if (!live || !$('#stove')) { live = false; Play.P.stove = null; return; } const dt = Math.min(.1, (now - prev) / 1000); prev = now; if (lock > 0) lock -= dt; else t += dt; $('#stove .pin').style.left = pos() * 100 + '%'; raf = requestAnimationFrame(run); }
  function hit() {
    if (!live || lock > 0) return; Play.touch(); const p = pos(), ok = p >= zone[0] - .012 && p <= zone[0] + zone[1] + .012, L = $('#stove').querySelectorAll('.ing span'), u = $('#stove').querySelectorAll('.dots u'); lock = .55; if (ok) hits++; u[no].className = ok ? 'yes' : 'no'; Sound.play(ok ? 'coin' : 'no');
    const a = Math.floor(no * L.length / 3), b = Math.max(a + 1, Math.floor((no + 1) * L.length / 3)); for (let j = a; j < b && j < L.length; j++) L[j].classList.add('in'); $('#stove .hob').classList.remove('yes', 'no'); void $('#stove').offsetWidth; $('#stove .hob').classList.add(ok ? 'yes' : 'no'); Sound.play('range');
    no++; if (no > 2) { live = false; setTimeout(serve, 520); } else setTimeout(() => { if (live && $('#stove')) next(); }, 420);
  }
  function serve() {
    if (!$('#stove')) return; const S = Play.S, ev = { at: null }, out = Core.handCook(S, id, hits, ev), box = $('#stove .done'); if (!out) return UI.close(); Core.count(S, 'handmade'); for (const i in ev.items || {}) if (Play.awake()) Core.questHit(S, 'get', i, ev.items[i], ev); Play.emit(ev);
    const burnt = out === 'burnt', fine = hits > 2; box.hidden = false; box.className = 'done ' + (burnt ? 'burnt' : fine ? 'fine' : ''); box.innerHTML = burnt ? '<b>Burnt</b>' : UI.item(out) + `<b>${itemName(out)}</b>`; Sound.play(burnt ? 'no' : fine ? 'level' : 'card');
    const [k, n] = parseItem(id), again = Core.canCraft(S, id); $('#stove .end').textContent = burnt ? 'Nobody will ever know.' : k === 'dish' ? effectText(n, fine) + `, for ${MEAL_TIME[fine ? 1 : 0] / 60} minutes` : fine ? 'Just right, and extra XP.' : 'Good enough to eat.';
    $('#stove .gauge').hidden = true; $('#stove .btns').innerHTML = `${again ? `<button class="b gold" data-act="hand:${id}">Cook another</button>` : ''}${burnt ? '' : `<button class="b" data-act="eat:${out}">Eat it</button>`}<button class="b" data-act="open:range">Back</button>`; UI.dirty();
  }
  return { open, view, hit, begin, get live() { return live; }, get state() { return { p: pos(), zone, no, hits, lock }; } };
})();
