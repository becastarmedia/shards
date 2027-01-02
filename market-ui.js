
// Market UI: trade window + the Great Market, in the game's own style.
// Entry points: "Market" button next to the online button, Trade
// buttons in the Players window and on a player's card (data-act="trade:<id>"
// / data-act="ge", intercepted here before the game's own click handler).
(() => {
  const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  const fmt = n => Math.floor(n).toLocaleString('en-GB');
  const KINDS = ['ore', 'bar', 'log', 'plank', 'seed', 'fish', 'food', 'herb', 'pot', 'arrow', 'rune', 'cloth', 'hide', 'crop', 'dish', 'fine', 'meat',
    'sword', 'helm', 'body', 'shield', 'pick', 'axe', 'rod', 'great', 'dagger', 'maul', 'spear', 'bow', 'long', 'cross', 'staff', 'life', 'hat', 'robe', 'tome', 'cap', 'coat', 'quiver'];
  const ALL_ITEMS = [];
  for (const k of KINDS) for (let t = 0; t < 14; t++) { const id = k + t; if (parseItem(id)) ALL_ITEMS.push(id); }

  const style = document.createElement('style');
  style.textContent = `#market{position:fixed;inset:0;background:#070814b0;display:grid;place-items:center;padding:12px;z-index:6}
  #market .box{width:min(860px,100%);height:min(640px,100%);max-height:100%;display:flex;flex-direction:column;overflow:hidden;padding:0;border-color:#b98a3a}
  #market .awn{flex:none;height:22px;background:repeating-linear-gradient(90deg,#2c5c94 0 34px,#efe4c8 34px 68px);-webkit-mask:radial-gradient(circle at 17px 5px,#000 16.5px,#0000 17px) repeat-x 0 0/34px 22px;mask:radial-gradient(circle at 17px 5px,#000 16.5px,#0000 17px) repeat-x 0 0/34px 22px}
  #market header{flex:none;display:flex;align-items:center;gap:10px;padding:2px 12px 8px}
  #market h2{margin:0;font-size:21px;color:#f6dfa0;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #market .purse2{display:inline-flex;align-items:center;gap:4px;font-weight:700;color:var(--gold);background:#12142a;border:1px solid #6a5630;border-radius:14px;padding:3px 10px 3px 6px;white-space:nowrap}#market .purse2 .ic{width:20px;height:20px}
  #market .tabs{flex:none;display:grid;grid-template-columns:repeat(4,1fr);gap:5px;padding:0 12px 8px}#market .tabs .b{padding:0 4px;background:#1c1f3c}#market .tabs .on{background:#2c5c94;box-shadow:inset 0 0 0 1px #e0b04a}
  #market .in{flex:1;min-height:0;overflow:auto;padding:10px 12px;background:#14162e;overscroll-behavior:contain}
  #market input,#market select{background:#0e1024;border:1px solid var(--line);border-radius:6px;color:var(--ink);padding:8px;font:inherit;font-size:16px;min-height:40px;min-width:0}
  #market .far{display:flex;align-items:center;gap:10px;background:#3a2c14;border:1px solid #8a6a30;border-radius:8px;padding:8px 10px;margin-bottom:10px;line-height:1.35}#market .far span{flex:1}
  #market .cats{display:flex;gap:5px;overflow-x:auto;padding:0 0 8px;scrollbar-width:none}#market .cats button{flex:none;display:flex;align-items:center;gap:5px;min-height:38px;padding:0 11px 0 6px;border-radius:19px;background:#22264a;border:1px solid #3a3f68;font-weight:600;font-size:14px}#market .cats button.t{padding:0 12px}#market .cats .on{background:#8a6414;border-color:#e0b04a}#market .cats .ic{width:24px;height:24px}
  #market .find{display:flex;gap:6px;margin-bottom:8px}#market .find input{flex:1}
  #market .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(104px,1fr));gap:7px}
  #market .tile{display:grid;justify-items:center;align-content:start;gap:2px;text-align:center;padding:8px 5px 7px;border-radius:8px;background:linear-gradient(#272b52,#1b1e3d);border:1px solid #3a3f68;min-height:118px;position:relative}#market .tile:hover{border-color:#e0b04a}#market .tile .ic{width:50px;height:50px}#market .tile b{font-size:13px;line-height:1.15;font-weight:600}#market .tile small{font-size:12px;font-weight:700;color:var(--gold)}#market .tile.no2{opacity:.55}#market .tile.no2 small{color:var(--mut);font-weight:400}#market .tile em{position:absolute;right:5px;top:4px;font:700 12px Inter,sans-serif;color:#cfd4f2;background:#0e1024c0;border-radius:8px;padding:1px 6px}
  #market .deal{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px}@media(max-width:620px){#market .deal{grid-template-columns:1fr}}
  #market .show{display:flex;align-items:center;gap:12px;margin:0 0 10px}#market .show>i{display:grid;place-items:center;width:76px;height:76px;background:radial-gradient(#3c4480,#1b1e3d);border:1px solid #e0b04a;border-radius:10px;flex:none}#market .show .ic{width:60px;height:60px}#market .show b{font:700 19px Cinzel,serif;display:block;line-height:1.2}#market .show small{line-height:1.4}
  #market .card{background:#1c1f3e;border:1px solid #333858;border-radius:8px;padding:10px;min-width:0}#market .card h3{margin:0 0 6px;color:#f6dfa0}
  #market .step{display:flex;gap:5px;align-items:center;margin:4px 0}#market .step label{width:58px;color:var(--mut);font-size:14px;flex:none}#market .step input{flex:1;text-align:center;font-weight:700}#market .step .b{min-width:38px;padding:0 9px;background:#2d3260}
  #market .sum{display:flex;justify-content:space-between;align-items:center;margin:8px 0;font-weight:700}#market .sum span{color:var(--gold)}#market .wide{width:100%}
  #market .slots{display:grid;grid-template-columns:repeat(auto-fill,minmax(176px,1fr));gap:8px}#market .slot{min-height:150px;border-radius:10px;padding:10px;background:linear-gradient(#272b52,#1b1e3d);border:1px solid #3a3f68;display:flex;flex-direction:column;gap:5px}#market .slot.free{border-style:dashed;background:#171a34;align-items:center;justify-content:center;color:var(--mut);gap:8px;text-align:center}#market .slot .h{display:flex;gap:8px;align-items:center}#market .slot .ic{width:42px;height:42px;flex:none}#market .slot b{line-height:1.15}#market .slot .tag{font-size:12px;font-weight:700;color:#8fe0a8}#market .slot.buy .tag{color:#8fc4f0}#market .slot .bar{margin-top:auto;flex:none;width:100%}#market .slot .b{min-height:36px}
  #market .row .b{flex:none}
  @media(max-width:560px){#market .grid{grid-template-columns:repeat(3,1fr)}#market .slots{grid-template-columns:1fr 1fr}#market .tabs .b{font-size:14px}}
  @media(max-height:480px){#market{padding:6px}#market header{padding-bottom:4px}#market .awn{height:14px}#market .tabs .b{min-height:34px}#market .in{padding:8px 10px}}
  #market i img{display:block;width:100%;height:100%;object-fit:cover}
  #market .ask,#market .person{background:linear-gradient(#2b3060,#1b1e3d);border:1px solid #e0b04a;border-radius:12px;display:flex;gap:14px;align-items:center;padding:12px;margin-bottom:10px}#market .ask i,#market .person i,#market .who i{display:block;border-radius:50%;overflow:hidden;background:radial-gradient(#5a68a8,#1d2146);border:2px solid #e0b04a;flex:none;width:96px;height:96px}#market .ask b{display:block;font:700 20px Cinzel,serif;color:#f6dfa0}#market .ask .btns{margin:8px 0 0}#market .wait i{animation:mkp 1.4s infinite alternate ease-in-out}@keyframes mkp{to{box-shadow:0 0 0 7px #e0b04a30}}
  #market .folks{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:9px}#market .person{flex-direction:column;gap:3px;margin:0;border-color:#3a3f68;text-align:center}#market .person b{font:700 16px Cinzel,serif;max-width:100%;overflow:hidden;text-overflow:ellipsis}#market .person .b{width:100%;margin-top:5px}
  #market .halves{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;position:relative}#market .half{background:linear-gradient(#2a2f5c,#191c3a);border:2px solid #3a3f68;border-radius:12px;padding:8px;min-width:0;transition:border-color .2s,box-shadow .2s}#market .half.yes{border-color:#5fd08a;box-shadow:0 0 14px #5fd08a50}
  #market .who{display:grid;justify-items:center;text-align:center}#market .who i{width:78px;height:78px}#market .half.yes .who i{border-color:#5fd08a}#market .who b{font:700 15px Cinzel,serif;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#f6dfa0}#market .who small{font-size:12px}#market .half.yes .who small{color:#8fe0a8;font-weight:700}
  #market .swap{position:absolute;left:50%;top:36px;transform:translateX(-50%);display:grid;place-items:center;width:38px;height:38px;border-radius:50%;background:#8a6414;border:2px solid #e0b04a;font-size:20px;font-weight:700;z-index:1}
  #market .table{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:5px;margin-top:7px;padding:6px;border-radius:8px;background:linear-gradient(#6b4427,#4a2e1a);box-shadow:inset 0 2px 8px #0008}
  #market .pile{position:relative;display:grid;justify-items:center;align-content:center;min-width:0;min-height:66px;padding:5px 2px 3px;border-radius:7px;background:#12142ad0;border:1px solid #3a3f68;color:var(--ink)}#market .table .pile{border-color:#8a6a44}#market .table .ic{width:32px;height:32px}#market .pile.none{background:#0000;border-style:dashed;opacity:.5}#market .pile .ic{width:38px;height:38px}#market .pile em{position:absolute;right:3px;top:2px;font:700 12px Inter,sans-serif;color:#f6dfa0;text-shadow:0 1px 2px #000,0 0 3px #000}#market .pile small{font-size:10.5px;line-height:1.1;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#cfd4f2}#market button.pile:active{transform:scale(.94)}
  #market .worth{margin:6px 0 0;text-align:center;font-size:12px;color:var(--mut)}#market .worth b{color:var(--gold)}
  #market .bag{margin-top:10px;min-width:0}#market .amts{display:grid;grid-template-columns:repeat(5,1fr);gap:5px;margin-bottom:7px}#market .amts button{min-height:36px;border-radius:7px;background:#22264a;border:1px solid #3a3f68;font-weight:700}#market .amts .on{background:#2c5c94;border-color:#e0b04a}#market .piles{display:grid;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:5px}
  #market .foot{position:sticky;bottom:-10px;display:grid;grid-template-columns:1fr 2fr;gap:8px;margin:10px -12px -10px;padding:9px 12px;background:#14162ef0;border-top:1px solid #3a3f68}#market .foot p{grid-column:1/-1;margin:0;color:#ffb84a;font-weight:700;text-align:center}#market .foot .b{min-height:44px}#market .foot .busy{opacity:1;background:#3a3f68}
  @media(min-width:640px){#market .deal2{display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:12px;align-items:start}#market .bag{margin:0}}@media(max-height:480px),(max-width:640px){#market .who{grid-template-columns:auto minmax(0,1fr);justify-items:start;text-align:left;column-gap:9px;align-content:center}#market .who i{width:62px;height:62px;grid-row:1/3}#market .who b{align-self:end}#market .swap{display:none}}@media(max-height:480px){#market .who i{width:44px;height:44px}#market .table .pile small{display:none}#market .table .pile{min-height:46px}#market .foot{padding:5px 12px}#market .foot .b{min-height:38px}}`;
  document.head.append(style);

  const root = document.createElement('div');
  root.id = 'market'; root.hidden = true;
  root.innerHTML = `<div class="box" role="dialog" aria-label="The Great Market"><div class="awn"></div>
    <header><h2 id="mk-title">Great Market</h2><span class="purse2">${UI.ico('coin')}<span id="mk-coins2"></span></span><button class="b" data-mk="close" aria-label="Close">&times;</button></header>
    <div class="tabs"></div>
    <div class="in" id="mk-in"></div></div>`;
  document.body.append(root);

  let tab = 'buy', find = '', cat = 'on', item = null, form = { qty: 1, price: 1 }, shown = '', told = '';
  const S = () => Play.S;
  const distTo = e => Math.hypot(e.px - Play.P.x, e.pz - Play.P.z);

  const core = MarketCore.create({
    bus: window.ShardsBus,
    parseItem,
    state: S,
    have: id => Core.have(S(), id),
    take: (id, n) => Core.take(S(), id, n),
    give: (id, n) => Core.toBank(S(), id, n),
    save: () => { Play.save(true); UI.dirty(); },
    log: (m, k) => UI.log(m, k),
    name: () => S().name || 'A player', itemName, alive: id => Render.players.some(e => e.id === id),
    rest: () => Play.paused || !!(window.ShardsBus && window.ShardsBus.held),
    storage: { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} } },
    onChange: () => { if (typeof core === 'undefined') return; const q = core.incomingReq, s = core.session, k = s && s.stage === 'open' ? s.id : q && !(s && s.stage === 'open') ? q.id : ''; if (k && k !== told) { told = k; tab = 'trade'; item = null; cat = 'on'; if (root.hidden) return open(); return render(true); } if (!root.hidden) render(); }
  });
  window.Market = core;

  const ownItems = () => [...new Set([...Object.keys(S().bank), ...S().bag])].sort((a, b) => itemName(a).localeCompare(itemName(b)));

  // ---- trading with somebody next to you: both lay things on the table, both say yes ----
  let amt = 1; const faces = {}, AMT = [1, 10, 100, 1000, 'all'], COIN = 'coins';
  function face(p, side) { if (!p) return ''; const k = side + JSON.stringify([p.o, p.g, p.c, p.u, p.y, p.h, p.x2]); if (!faces[k]) { if (Object.keys(faces).length > 24) for (const q in faces) delete faces[q]; try { faces[k] = Render.bust(p, side, 96).toDataURL(); } catch (e) { faces[k] = ''; } } return faces[k] ? `<img src="${faces[k]}" alt="">` : ''; }
  const me = () => Net.read(Net.tell(S(), Play.P, null)), them = id => Render.players.find(e => e.id === id)?.p;
  const pile = (id, n, act) => `<${act ? `button data-mk="${act}:${id}"` : 'span'} class="pile" title="${id === COIN ? 'Coins' : esc(itemName(id))}">${id === COIN ? UI.ico('coin') : UI.item(id)}<em>${n >= 1e5 ? Math.floor(n / 1000) + 'K' : fmt(n)}</em><small>${id === COIN ? 'Coins' : esc(itemName(id))}</small></${act ? 'button' : 'span'}>`;
  function side(name, p, o, yes, mine) {
    const l = [...(o.coins ? [pile(COIN, o.coins, mine && 'out')] : []), ...Object.entries(o.items).map(([id, q]) => pile(id, q, mine && 'out'))], worth = o.coins + Object.entries(o.items).reduce((s, [id, q]) => s + itemValue(id) * q, 0); while (l.length < 3 || l.length % 3) l.push('<span class="pile none"></span>');
    return `<section class="half ${yes ? 'yes' : ''}"><div class="who"><i>${face(p, mine ? 1 : -1)}</i><b>${esc(name)}</b><small>${yes ? '✓ Accepted' : mine ? 'Your side' : 'Choosing…'}</small></div><div class="table">${l.join('')}</div><p class="worth">Worth about <b>${fmt(worth)}</b></p></section>`;
  }
  function tradeHtml() {
    const req = core.incomingReq, s = core.session, open = s && s.stage === 'open', near = Render.players.slice().sort((a, b) => distTo(a) - distTo(b)); let h = '';
    if (req && !open) h += `<div class="ask"><i>${face(them(req.from), 1)}</i><div><b>${esc(req.name)}</b><span>wants to trade with you</span><p class="btns"><button class="b gold" data-mk="req:yes">Trade</button><button class="b" data-mk="req:no">Not now</button></p></div></div>`;
    if (s && !open) return h + `<div class="ask wait"><i>${face(them(s.peer), 1)}</i><div><b>${esc(s.name)}</b><span>Waiting for an answer</span><p class="btns"><button class="b red" data-mk="cancel">Stop waiting</button></p></div></div>`;
    if (!s) return h + (near.length ? `<div class="folks">${near.map(e => { const d = Math.round(distTo(e)), far = d > 14, lost = d > 1e5; return `<div class="person"><i>${face(e.p, 1)}</i><b>${esc(e.p.n)}</b><small>Level ${e.p.l}${lost ? '' : ` · ${d} steps`}</small>${far ? `<button class="b" data-mk="near:${esc(e.id)}" ${lost ? 'disabled' : ''}>Walk there</button>` : `<button class="b gold" data-mk="ask:${esc(e.id)}">Trade</button>`}</div>`; }).join('')}</div>` : '<p class="note"><b>Nobody else is online right now.</b></p>');
    const left = id => have(id) - (s.mine.items[id] || 0), own = ownItems().filter(id => left(id) > 0 && (cat === 'on' || catOf(id) === cat)), purse = S().coins - s.mine.coins;
    return h + `<div class="deal2"><div class="halves">${side(S().name || 'You', me(), s.mine, s.myAccept, true)}<span class="swap">&#8644;</span>${side(s.name, them(s.peer), s.theirs, s.theirAccept, false)}</div>
      <div class="bag"><div class="amts">${AMT.map(n => `<button class="${amt === n ? 'on' : ''}" data-mk="amt:${n}">${n === 'all' ? 'All' : n === 1000 ? '1K' : n}</button>`).join('')}</div>${catsHtml(`<button class="t ${cat === 'on' ? 'on' : ''}" data-mk="cat:on">Everything</button>`)}<div class="piles">${purse > 0 && cat === 'on' ? pile(COIN, purse, 'put') : ''}${own.map(id => pile(id, left(id), 'put')).join('')}</div></div></div>
      <div class="foot">${s.changed ? `<p>${esc(s.name)} changed the offer. Look again.</p>` : ''}<button class="b red" data-mk="cancel">Leave</button><button class="b gold ${s.myAccept ? 'busy' : ''}" data-mk="accept" ${s.myAccept ? 'disabled' : ''}>${s.myAccept ? `Waiting for ${esc(s.name)}` : 'Accept'}</button></div>`;
  }
  function lay(id, n) {
    const s = core.session; if (!s || s.stage !== 'open') return; const o = { items: { ...s.mine.items }, coins: s.mine.coins }; if (id !== COIN && !parseItem(id)) return;
    const had = id === COIN ? o.coins : o.items[id] || 0, most = id === COIN ? S().coins : have(id), q = Math.max(0, Math.min(most, 1e6, had + (amt === 'all' ? most : amt) * n)); if (id === COIN) o.coins = q; else if (q) o.items[id] = q; else delete o.items[id];
    if (Object.keys(o.items).length > 28) return UI.log('The table is full.', 'bad'); if (core.tradeSetOffer(o)) Sound.play('coin');
  }

  // ---- the market itself ----
  const CATS = { weapon: ['Weapons', 'sword3', 'sword great dagger maul spear bow long cross staff life'], armour: ['Armour', 'body3', 'helm body shield hat robe tome cap coat quiver'], tool: ['Tools', 'pick3', 'pick axe rod'], metal: ['Ore and bars', 'bar2', 'ore bar'], wood: ['Wood', 'log1', 'log plank'], food: ['Food', 'food1', 'fish food meat crop dish fine seed'], magic: ['Runes and potions', 'rune6', 'herb pot rune arrow'], cloth: ['Cloth', 'cloth3', 'cloth hide'] };
  const IN = {}; for (const c in CATS) for (const k of CATS[c][2].split(' ')) IN[k] = c; const catOf = id => IN[parseItem(id)[0]];
  const here = () => Bazaar.inside(Play.P.x, Play.P.z, 2) && !World.zoneAt(Play.P.x, Play.P.z), have = id => Core.have(S(), id), usual = id => Math.max(1, Math.round(itemValue(id)));
  const offers = (id, side) => core.remoteOrders().filter(o => o.item === id && o.side === side).sort((a, b) => side === 'sell' ? a.price - b.price : b.price - a.price);
  const awayHtml = () => here() ? '' : `<div class="far"><span><b>You are looking from a distance.</b> To buy or sell you go to the market itself, just outside the north gate of Riftgate.</span><button class="b gold" data-mk="walk">Walk there</button></div>`;
  const tile = (id, small, n, cls = '') => `<button class="tile ${cls}" data-mk="item:${id}">${UI.item(id)}<b>${esc(itemName(id))}</b><small>${small}</small>${n ? `<em>${n}</em>` : ''}</button>`;
  const catsHtml = first => `<div class="cats">${first}${Object.entries(CATS).map(([k, [n, ic]]) => `<button class="${cat === k ? 'on' : ''}" data-mk="cat:${k}">${UI.item(ic)}${n}</button>`).join('')}</div>`;
  const wants = id => (!find || itemName(id).toLowerCase().includes(find.toLowerCase())) && (find || cat === 'on' || catOf(id) === cat);

  function buyHtml() {
    const low = {}, n = {}; for (const o of core.remoteOrders()) if (o.side === 'sell') { low[o.item] = Math.min(low[o.item] ?? 1e18, o.price); n[o.item] = (n[o.item] || 0) + o.qty; }
    const live = Object.keys(low).filter(wants).sort((a, b) => itemName(a).localeCompare(itemName(b))), rest = cat === 'on' && !find ? [] : ALL_ITEMS.filter(id => !low[id] && wants(id)).slice(0, 90);
    return `<div class="find"><input id="mk-search" placeholder="Search for an item" value="${esc(find)}" aria-label="Search for an item"></div>${catsHtml(`<button class="t ${cat === 'on' ? 'on' : ''}" data-mk="cat:on">For sale now</button>`)}
      ${live.length || rest.length ? `<div class="grid">${live.map(id => tile(id, `${fmt(low[id])} coins`, fmt(n[id]))).join('')}${rest.map(id => tile(id, 'Ask for it', '', 'no2')).join('')}</div>` : `<p class="note"><b>The stalls are empty right now.</b> Offers show up here while their owner is online. Pick a kind above to ask for something, or sell something yourself.</p>`}`;
  }
  function sellHtml() {
    const own = ownItems().filter(id => ALL_ITEMS.includes(id)), best = {}; for (const o of core.remoteOrders()) if (o.side === 'buy') best[o.item] = Math.max(best[o.item] || 0, o.price);
    const l = own.filter(wants).sort((a, b) => (best[b] ? 1 : 0) - (best[a] ? 1 : 0));
    return `<div class="find"><input id="mk-search" placeholder="Search in your bag and bank" value="${esc(find)}" aria-label="Search in your bag and bank"></div>${catsHtml(`<button class="t ${cat === 'on' ? 'on' : ''}" data-mk="cat:on">Everything</button>`)}
      ${l.length ? `<div class="grid">${l.map(id => tile(id, best[id] ? `Wanted: ${fmt(best[id])}` : `Worth ${fmt(usual(id))}`, fmt(have(id)))).join('')}</div>` : '<p class="note">You have nothing of this kind.</p>'}`;
  }
  const label = o => { const sell = tab === 'sell'; return `${sell ? 'Sell' : 'Buy'} ${fmt(Math.max(1, Math.min(o.qty, form.qty, sell ? have(item) || 1 : Math.floor(S().coins / o.price) || 1)))}`; };
  const step = (k, name, more) => `<div class="step"><label for="mk-${k}">${name}</label><button class="b" data-mk="less:${k}" aria-label="Less">&minus;</button><input id="mk-${k}" type="number" inputmode="numeric" min="1" value="${form[k]}"><button class="b" data-mk="more:${k}" aria-label="More">+</button>${more}</div>`;
  // as many as others have for sale and your coins allow, the cheapest first
  const most = () => { let c = S().coins, n = 0; for (const o of offers(item, 'sell')) { const q = Math.min(o.qty, Math.floor(c / o.price)); n += q; c -= q * o.price; } return n; };
  const sumOf = () => tab === 'sell' ? [`You get`, form.qty * form.price, form.qty > have(item)] : ['You pay', form.qty * form.price, form.qty * form.price > S().coins];
  function itemHtml() {
    const selling = tab === 'sell', list = offers(item, selling ? 'buy' : 'sell'), at = here(), [w, n, bad] = sumOf(), other = offers(item, selling ? 'sell' : 'buy');
    return `<div class="show"><button class="b dim" data-mk="back" aria-label="Back">&larr;</button><i>${UI.item(item)}</i><div><b>${esc(itemName(item))}</b><small>You have ${fmt(have(item))}. Usual price: ${fmt(usual(item))} coins.</small></div></div>
      ${step('qty', 'Amount', `<button class="b" data-mk="ten">+10</button><button class="b" data-mk="all">${selling ? 'All' : 'Most'}</button>`)}
      <div class="deal"><div class="card"><h3>${selling ? 'Others want to buy' : 'For sale by others'}</h3>${list.length ? list.slice(0, 12).map(o => `<div class="row"><div><b>${fmt(o.price)} coins each</b><small>${fmt(o.qty)} ${selling ? 'wanted by' : 'from'} ${esc(o.name)}</small></div><button class="b gold" data-mk="fill:${o.id}" ${at && (selling ? have(item) : S().coins >= o.price) ? '' : 'disabled'}>${label(o)}</button></div>`).join('') : `<p class="note">${selling ? 'Nobody asks for this right now.' : 'Nobody sells this right now.'} Make your own offer.</p>`}${other.length ? `<p class="note">${selling ? 'Others sell it from' : 'Others pay up to'} ${fmt(other[0].price)} coins.</p>` : ''}</div>
      <div class="card"><h3>${selling ? 'Put it up for sale' : 'Ask for it'}</h3>${step('price', 'Each', `<button class="b" data-mk="usual">Usual</button>`)}
      <div class="sum">${w}<span class="${bad ? 'no' : ''}" id="mk-sum">${fmt(n)} coins</span></div><button class="b gold wide" data-mk="place" ${at && !bad ? '' : 'disabled'}>${selling ? 'Put up for sale' : 'Place this offer'}</button><p class="note">${selling ? 'The goods' : 'The coins'} are kept safe until it is done or you take the offer back. ${selling ? 'Others can buy while your game is open.' : 'You buy by yourself as soon as somebody sells it for this price or less.'}</p></div></div>`;
  }
  function slotsHtml() {
    const l = core.myOrders(); return `<div class="slots">${Array.from({ length: 8 }, (_, i) => { const o = l[i]; if (!o) return `<div class="slot free"><span>Free place</span><button class="b" data-mk="tab:sell">Sell something</button></div>`; const all = o.of || o.qty, done = all - o.qty; return `<div class="slot ${o.side}"><div class="h">${UI.item(o.item)}<div><span class="tag">${o.side === 'sell' ? 'Selling' : 'Buying'}</span><b style="display:block">${esc(itemName(o.item))}</b></div></div><small>${fmt(o.price)} coins each</small><span class="bar"><i style="width:${Math.round(done / all * 100)}%"></i></span><small>${fmt(done)} of ${fmt(all)} done</small><button class="b red" data-mk="cancel-order:${o.id}">Take back</button></div>`; }).join('')}</div>`;
  }

  function render(force) {
    const at = document.activeElement, typing = at && root.contains(at) && at.tagName === 'INPUT'; if (typing && !force && at.id !== 'mk-search') return;      // never pull the field from under somebody who is typing
    const el = document.getElementById('mk-in'), key = tab + item + cat, top = key === shown ? el.scrollTop : 0, side = el.querySelector('.cats'), left = side ? side.scrollLeft : 0, keep = typing && at.id === 'mk-search' ? at.selectionStart : null; shown = key;
    root.querySelector('.tabs').innerHTML = [['buy', 'Buy'], ['sell', 'Sell'], ['mine', `Offers ${core.myOrders().length}/8`], ['trade', 'Trade']].map(([k, n]) => `<button class="b ${tab === k ? 'on' : ''}" data-mk="tab:${k}">${n}</button>`).join(''); document.getElementById('mk-coins2').textContent = fmt(S().coins);
    const html = tab === 'trade' ? tradeHtml() : awayHtml() + (tab === 'mine' ? slotsHtml() : item ? itemHtml() : tab === 'sell' ? sellHtml() : buyHtml()); if (el._h !== html || force) { el.innerHTML = html; el._h = html; el.scrollTop = top; const c = el.querySelector('.cats'); if (c) c.scrollLeft = left; }
    if (keep !== null) { const i = document.getElementById('mk-search'); if (i && document.activeElement !== i) { i.focus(); i.setSelectionRange(keep, keep); } }
  }
  function pick(id) { item = id; if (!id) return; const l = offers(id, tab === 'sell' ? 'buy' : 'sell'); form = { qty: 1, price: l.length ? l[0].price : usual(id) }; }
  function open(which) { if (which) { tab = which === 'ge' ? (tab === 'trade' ? 'buy' : tab) : which; if (which === 'ge') item = null; } UI.close && UI.close(); root.hidden = false; core.publishOrders(); render(true); }
  function close() { root.hidden = true; }
  const sum = () => { const [, n, bad] = sumOf(), e = document.getElementById('mk-sum'); if (!e) return; e.textContent = fmt(n) + ' coins'; e.className = bad ? 'no' : ''; root.querySelector('[data-mk=place]').disabled = bad || !here(); };

  root.addEventListener('click', e => {
    const b = e.target.closest('[data-mk]'); if (!b) { if (e.target === root) close(); return; }
    const [k, a] = b.dataset.mk.split(/:(.*)/s).filter(x => x !== '');
    if (k === 'close') close();
    else if (k === 'tab') { tab = a; item = null; find = ''; cat = 'on'; render(true); }
    else if (k === 'cat') { cat = a; find = ''; render(true); } else if (k === 'back') { item = null; render(true); } else if (k === 'item') { pick(a); render(true); }
    else if (k === 'walk') { close(); Play.walk(...World.bazaar.front); UI.log('On your way to the Great Market.', 'good'); }
    else if (k === 'less' || k === 'more') { const d = a === 'qty' ? 1 : Math.max(1, Math.round(form.price * .05)); form[a] = Math.max(1, form[a] + (k === 'more' ? d : -d)); render(true); }
    else if (k === 'all') { form.qty = tab === 'sell' ? Math.max(1, have(item)) : Math.max(1, most()); render(true); } else if (k === 'ten') { form.qty += form.qty === 1 ? 9 : 10; render(true); } else if (k === 'usual') { form.price = usual(item); render(true); }
    else if (k === 'place') { if (!here()) return; const s = tab; if (core.geCreate(s === 'sell' ? 'sell' : 'buy', item, form.qty, form.price)) { Sound.play('coin'); UI.log(s === 'sell' ? 'Your goods are on the market.' : 'Your offer is on the board.', 'good'); tab = 'mine'; item = null; } render(true); }
    else if (k === 'ask') { const p = Render.players.find(x => x.id === a); if (p) { core.tradeRequest(p.id, p.p.n); render(true); } }
    else if (k === 'req') { const r = core.incomingReq; core.clearReq(); if (r) core.tradeAnswer(r, a === 'yes'); render(true); }
    else if (k === 'amt') { amt = a === 'all' ? a : +a; render(true); } else if (k === 'put' || k === 'out') { lay(a, k === 'put' ? 1 : -1); render(true); }
    else if (k === 'near') { const e = Render.players.find(x => x.id === a); if (e) { close(); Play.walk(...World.nearestFree(Math.round(e.px), Math.round(e.pz))); } }
    else if (k === 'accept') { core.tradeAccept(); render(true); }
    else if (k === 'cancel') { core.tradeCancel(); render(true); }
    else if (k === 'cancel-order') { core.geCancel(a); render(true); }
    else if (k === 'fill') { const o = core.remoteOrders().find(x => x.id === a); if (o && here()) core.geFill(o, Math.min(o.qty, form.qty, o.side === 'buy' ? have(o.item) : Math.floor(S().coins / o.price))); render(true); }
  });
  root.addEventListener('input', e => {
    if (e.target.id === 'mk-search') { find = e.target.value; const q = e.target.selectionStart; render(true); const i = document.getElementById('mk-search'); i.focus(); i.setSelectionRange(q, q); }
    for (const k of ['qty', 'price']) if (e.target.id === 'mk-' + k) { form[k] = Math.max(1, Math.min(k === 'qty' ? 1e6 : 1e9, Math.floor(+e.target.value) || 1)); sum(); for (const b of root.querySelectorAll('[data-mk^="fill:"]')) { const o = core.remoteOrders().find(o => 'fill:' + o.id === b.dataset.mk); if (o) b.textContent = label(o); } }
  });
  root.addEventListener('change', e => { if (/^mk-(qty|price)$/.test(e.target.id)) setTimeout(() => render(), 0); }); root.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') close(); });

  // Entry points in the game's own UI (buttons patched into its windows).
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act="ge"],[data-act^="trade:"]');
    if (!b) return;
    e.stopPropagation(); e.preventDefault();
    if (b.dataset.act === 'ge') open('ge');
    else {
      const p = Render.players.find(x => x.id === b.dataset.act.slice(6));
      open('trade');
      if (p && distTo(p) <= 14) { core.tradeRequest(p.id, p.p.n); render(); }
      else if (p) UI.log('Walk closer to ' + p.p.n + ' to trade.', 'bad');
    }
  }, true);

  // A button for the market beside the online/chat buttons.
  const folk = document.getElementById('folk');
  if (folk) {
    const b = document.createElement('button');
    b.id = 'gebtn'; b.textContent = 'Market'; b.title = 'The Great Market'; b.setAttribute('aria-label', 'The Great Market');
    b.onclick = () => open('ge');
    folk.append(b);
  }
  window.MarketUI = { open, close };
})();

