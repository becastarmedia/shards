
// Trade + Grand Exchange for Shards. No server and no accounts: everything
// travels over the same public MQTT broker as presence (window.ShardsBus).
// Safety model: both sides first put their offer in escrow (deducted locally,
// persisted in localStorage) and publish a retained "prepared" receipt. Only
// when both receipts exist does each side claim the other's offer. If the
// other side never prepares, the escrow is refunded after a timeout. A
// determined cheater with a modified client can still misbehave; there is no
// server to stop that. Normal play between honest clients cannot duplicate.
const MarketCore = (() => {
  const cleanOffer = (o, parseItem) => {
    if (!o || typeof o !== 'object') return null;
    const items = {}; let entries = 0;
    for (const id in o.items || {}) {
      const q = Math.floor(o.items[id]);
      if (!parseItem(id) || !(q > 0) || q > 1e6) return null;
      items[id] = q; if (++entries > 28) return null;
    }
    const coins = Math.floor(o.coins || 0);
    if (!(coins >= 0) || coins > 1e12) return null;
    return { items, coins };
  };
  const offerKey = o => JSON.stringify([Object.keys(o.items).sort().map(id => [id, o.items[id]]), o.coins]);
  const emptyOffer = o => !o.coins && !Object.keys(o.items).length;

  function create(env) {
    const bus = env.bus, parseItem = env.parseItem;
    const now = env.now || Date.now;
    // What you have laid out at the market belongs to the character, so it lies in the save (S.mk): in one piece with your bank, and it
    // comes along to your other device. Before 0.49 it was kept per device; that is moved over once.
    const ID = /^[\w-]{1,70}$/, OLD = 'shards-market-v1', int = (v, hi) => Number.isInteger(v) && v > 0 && v <= hi;
    function clean(o) {
      const d = { orders: [], pending: {}, done: {} }; if (!o || typeof o !== 'object') return d; const t = v => Number.isFinite(v) ? Math.min(v, now()) : now();
      for (const q of Array.isArray(o.orders) ? o.orders : []) if (d.orders.length < 24 && q && ID.test(q.id) && parseItem(q.item) && (q.side === 'sell' || q.side === 'buy') && int(q.qty, 1e6) && int(q.price, 1e9)) d.orders.push({ id: q.id, side: q.side, item: q.item, qty: q.qty, of: int(q.of, 1e6) ? q.of : q.qty, price: q.price, t: t(q.t) });
      for (const tx in o.pending || {}) { const p = o.pending[tx], a = p && cleanOffer(p.myOffer, parseItem), b = p && cleanOffer(p.theirOffer, parseItem); if (a && b && ID.test(tx) && ID.test(p.peer) && !p.claimed) d.pending[tx] = { peer: p.peer, myOffer: a, theirOffer: b, t: t(p.t), kind: p.kind === 'ge' ? 'ge' : 'trade', orderId: ID.test(p.orderId) ? p.orderId : null }; }
      for (const tx in o.done || {}) { const p = o.done[tx], a = p && cleanOffer(p.offer, parseItem); if (a && ID.test(tx)) d.done[tx] = { offer: a, t: t(p.t) }; } return d;
    }
    let data = clean(env.state().mk);
    const persist = () => { env.state().mk = data; };
    // after another save was loaded. settled: this save is the one that counts, so what this device still kept apart can move in
    function adopt(settled) {
      const s = env.state(); data = clean(s.mk); s.mk = data; let o = null; if (settled && s.made) try { o = JSON.parse(env.storage.get(OLD)); } catch (e) { }
      if (o) { const q = clean(o); for (const r of q.orders) if (!data.orders.some(x => x.id === r.id)) data.orders.push(r); for (const k of ['pending', 'done']) for (const tx in q[k]) if (!data[k][tx]) data[k][tx] = q[k][tx]; env.save && env.save(); env.storage.set(OLD, null); }
      for (const k in pendingFills) delete pendingFills[k]; publishOrders(); env.onChange && env.onChange();
    }
    const uid = p => p + '-' + bus.me + '-' + Math.random().toString(36).slice(2, 9) + now().toString(36);
    const log = (m, k) => env.log && env.log(m, k);
    const words = o => [...Object.entries(o.items).map(([id, q]) => `${q.toLocaleString('en-GB')} ${env.itemName ? env.itemName(id) : id}`), ...(o.coins ? [`${o.coins.toLocaleString('en-GB')} coins`] : [])].join(', ');
    const changed = () => { env.save && env.save(); env.onChange && env.onChange(); };

    const canAfford = o => env.state().coins >= o.coins && Object.entries(o.items).every(([id, q]) => env.have(id) >= q);
    function deduct(o) { env.state().coins -= o.coins; for (const [id, q] of Object.entries(o.items)) env.take(id, q); }
    function grant(o) { env.state().coins += o.coins; for (const [id, q] of Object.entries(o.items)) env.give(id, q); }

    // ---- escrow exchange (used by trade and by GE fills) ----
    // opts.preEscrowed: myOffer was already deducted (GE order escrow).
    function startExchange(peer, myOffer, theirOffer, tx, opts = {}) {
      myOffer = cleanOffer(myOffer, parseItem); theirOffer = cleanOffer(theirOffer, parseItem);
      if (!myOffer || !theirOffer || !tx || data.pending[tx]) return false;
      if (!opts.preEscrowed) { if (!canAfford(myOffer)) return false; deduct(myOffer); }
      data.pending[tx] = { peer, myOffer, theirOffer, t: now(), kind: opts.kind || 'trade', orderId: opts.orderId || null };
      persist(); changed();
      bus.publish('receipt', { tx, offer: myOffer, t: now() }, { retain: true });
      bus.publish('trade', { kind: 'prepared', to: peer, tx });
      return true;
    }
    function claim(tx) {
      const p = data.pending[tx]; if (!p || p.claimed) return false;
      p.claimed = 1; persist();
      grant(p.theirOffer); changed();
      bus.publish('ack', { tx, t: now() }, { retain: true });
      data.done[tx] = { offer: p.myOffer, t: now() }; // tombstone: re-send receipt if counterpart prepares late
      delete data.pending[tx]; persist();
      log(p.kind === 'ge' ? `The deal is done: ${words(p.theirOffer)}${Object.keys(p.theirOffer.items).length ? ', in your bank' : ''}.` : 'Trade complete.', 'good');
      return true;
    }
    function onReceipt(from, msg) {
      if (!msg || !msg.tx) return;
      const p = data.pending[msg.tx];
      if (!p || from === bus.me || p.claimed) return;
      const theirs = cleanOffer(msg.offer, parseItem);
      if (theirs && offerKey(theirs) === offerKey(p.theirOffer)) claim(msg.tx);
    }
    function refundStale() {
      let dirty = false;
      for (const tx in data.pending) { const p = data.pending[tx]; if (!p.claimed && now() - p.t > 6000) { bus.publish('receipt', { tx, offer: p.myOffer, t: now() }, { retain: true }); bus.publish('trade', { kind: 'prepared', to: p.peer, tx }); } }
      for (const tx in data.pending) {
        const p = data.pending[tx];
        if (!p.claimed && now() - p.t > 15 * 60 * 1000) {
          grant(p.myOffer); delete data.pending[tx]; dirty = true;
          bus.publish('receipt', null, { retain: true });
          log('A trade did not finish, so your offer was returned.', 'bad');
        }
      }
      if (dirty) { persist(); changed(); }
    }

    // ---- player trade session ----
    let session = null; // {id, peer, name, mine, theirs, myAccept, theirAccept, stage}
    const hashOf = s => [offerKey(s.mine), offerKey(s.theirs)].sort().join('|');
    function tradeRequest(peer, name) {
      if (incomingReq && incomingReq.from === peer && !session) { const r = incomingReq; incomingReq = null; return tradeAnswer(r, true); }      // they asked first
      if (session) return log('Finish your current trade first.', 'bad');
      session = { id: uid('tr'), peer, name, mine: { items: {}, coins: 0 }, theirs: { items: {}, coins: 0 }, myAccept: false, theirAccept: false, stage: 'waiting', t: now() };
      bus.publish('trade', { kind: 'req', to: peer, id: session.id, name: env.name(), v: 2 });
      env.onChange && env.onChange();
    }
    function tradeAnswer(req, ok) {
      if (!ok) return bus.publish('trade', { kind: 'decline', to: req.from, id: req.id });
      if (session && session.stage === 'waiting') tradeCancel();
      if (session) return bus.publish('trade', { kind: 'decline', to: req.from, id: req.id });
      session = { id: req.id, peer: req.from, name: req.name, mine: { items: {}, coins: 0 }, theirs: { items: {}, coins: 0 }, myAccept: false, theirAccept: false, stage: 'open' };
      bus.publish('trade', { kind: 'acceptReq', to: req.from, id: req.id, name: env.name() });
      env.onChange && env.onChange();
    }
    function tradeSetOffer(offer) {
      if (!session || session.stage !== 'open') return false;
      offer = cleanOffer(offer, parseItem); if (!offer || !canAfford(offer)) return false;
      session.mine = offer; session.myAccept = false; session.theirAccept = false;
      bus.publish('trade', { kind: 'offer', to: session.peer, id: session.id, offer });
      env.onChange && env.onChange(); return true;
    }
    // said again every few seconds until the other side heard it: messages do get lost, and a trade may never hang on that
    const recent = {}, tellAccept = s => bus.publish('trade', { kind: 'accept', to: s.peer, id: s.id, hash: hashOf(s), offer: s.mine });
    const again = setInterval(() => { if (!(env.rest && env.rest()) && session && session.stage === 'open' && session.myAccept) tellAccept(session); }, 2500); if (again.unref) again.unref();
    function tradeAccept() {
      if (!session || session.stage !== 'open' || !canAfford(session.mine)) return;
      session.myAccept = true; session.changed = false;
      tellAccept(session); maybeCommit(); env.onChange && env.onChange();
    }
    function maybeCommit() {
      if (!session || session.stage !== 'open' || !session.myAccept || !session.theirAccept) return;
      const s = session; session = null; recent[s.id] = { peer: s.peer, hash: hashOf(s), mine: s.mine };
      if (!startExchange(s.peer, s.mine, s.theirs, s.id, { kind: 'trade' })) log('Trade failed: you no longer have what you offered.', 'bad');
      env.onChange && env.onChange();
    }
    function tradeCancel() {
      if (!session) return;
      bus.publish('trade', { kind: 'cancel', to: session.peer, id: session.id });
      session = null; env.onChange && env.onChange();
    }
    let incomingReq = null;
    function onTrade(from, msg) {
      if (!msg || msg.to !== bus.me) return;
      if (msg.kind === 'prepared') { // counterpart escrowed: re-send my receipt in case they missed it
        const p = data.pending[msg.tx], d = data.done[msg.tx];
        if (p && !p.claimed) bus.publish('receipt', { tx: msg.tx, offer: p.myOffer, t: now() }, { retain: true });
        else if (d) bus.publish('receipt', { tx: msg.tx, offer: d.offer, t: now() }, { retain: true });
        return;
      }
      if (msg.kind === 'req') {
        const name = String(msg.name || 'A player').slice(0, 16); if (typeof msg.id !== 'string' || !/^[\w-]{1,70}$/.test(msg.id)) return;
        // both asked each other: that is a yes from both. Two new games take the same of the two signs; an older game only knows its own
        if (session && session.stage === 'waiting' && session.peer === from) { const own = session.id; session.id = msg.v === 2 && own < msg.id ? own : msg.id; session.stage = 'open'; session.name = name; if (msg.v !== 2) bus.publish('trade', { kind: 'acceptReq', to: from, id: msg.id, name: env.name() }); env.onChange && env.onChange(); return; }
        incomingReq = { from, id: msg.id, name, t: now() }; log(incomingReq.name + ' wants to trade with you.', 'folk'); env.onChange && env.onChange(); return; }
      if (!session || msg.id !== session.id || from !== session.peer) {
        // a trade I know nothing about (any more): done already, then say so again; otherwise the other one need not wait
        if (!/^(accept|acceptReq|offer)$/.test(msg.kind) || typeof msg.id !== 'string' || !/^[\w-]{1,70}$/.test(msg.id)) return; const d = Object.hasOwn(recent, msg.id) && recent[msg.id];
        if (d) { if (d.peer === from && msg.kind === 'accept') bus.publish('trade', { kind: 'accept', to: from, id: msg.id, hash: d.hash, offer: d.mine, last: 1 }); return; }
        bus.publish('trade', { kind: 'cancel', to: from, id: msg.id }); return;
      }
      if (msg.kind === 'acceptReq') { session.stage = 'open'; session.name = String(msg.name || session.name).slice(0, 16); }
      else if (msg.kind === 'decline') { log(session.name + ' cannot trade right now.', 'bad'); session = null; }
      else if (msg.kind === 'cancel') { log(session.name + ' cancelled the trade.', 'bad'); session = null; }
      else if (msg.kind === 'offer' || msg.kind === 'accept') {
        const o = msg.offer && cleanOffer(msg.offer, parseItem); if (o && offerKey(o) !== offerKey(session.theirs)) { session.theirs = o; session.changed = session.myAccept; session.myAccept = false; session.theirAccept = false; }
        if (msg.kind === 'accept') {
          if (msg.hash === hashOf(session)) { session.theirAccept = true; maybeCommit(); }
          else { session.theirAccept = false; bus.publish('trade', { kind: 'offer', to: from, id: session.id, offer: session.mine }); }      // they said yes to something else: show them again what I offer
        } else if (o) session.theirAccept = false;
      }
      env.onChange && env.onChange();
    }

    // ---- Grand Exchange ----
    const remote = new Map(); // orderId -> {...order, peer, name, seen}
    const publishOrders = () => { for (const o of data.orders) bus.publish('ge', { kind: 'order', order: o, name: env.name() }); };
    function geCreate(side, item, qty, price) {
      qty = Math.floor(qty); price = Math.floor(price);
      if (!parseItem(item) || !(qty > 0) || qty > 1e6 || !(price > 0) || price > 1e9) return null;
      if (data.orders.length >= 8) { log('You can have at most 8 offers at the Great Market.', 'bad'); return null; }
      const escrow = side === 'sell' ? { items: { [item]: qty }, coins: 0 } : { items: {}, coins: qty * price };
      if (!canAfford(escrow)) { log(side === 'sell' ? 'You do not have that many.' : 'You do not have enough coins.', 'bad'); return null; }
      deduct(escrow);
      const o = { id: uid('ge'), side, item, qty, of: qty, price, t: now() };
      data.orders.push(o); persist(); changed(); publishOrders(); match();
      return o;
    }
    function geCancel(id) {
      const i = data.orders.findIndex(o => o.id === id); if (i < 0) return false;
      const o = data.orders[i]; if (busy[id] > now()) { log('Somebody is just answering this offer. Try again in a moment.', 'bad'); return false; }
      grant(o.side === 'sell' ? { items: { [o.item]: o.qty }, coins: 0 } : { items: {}, coins: o.qty * o.price });
      data.orders.splice(i, 1); persist(); changed();
      bus.publish('ge', { kind: 'cancel', id });
      return true;
    }
    // I fill somebody else's order. Their game answers by itself, when it is open. own = my standing offer that pays for it
    const WAITING = 12000, busy = {};
    function askFill(order, qty, more) {
      const tx = uid('tx');
      pendingFills[tx] = { orderId: order.id, qty, peer: order.peer, name: order.name, item: order.item, side: order.side, price: order.price, t: now(), ...more };
      bus.publish('ge', { kind: 'fill', to: order.peer, orderId: order.id, qty, price: order.price, tx, name: env.name() });
    }
    function geFill(order, qty, tries = 0) {
      qty = Math.min(Math.floor(qty), order.qty);
      if (!(qty > 0)) return;
      const mine = order.side === 'sell' ? { items: {}, coins: qty * order.price } : { items: { [order.item]: qty }, coins: 0 };
      if (!canAfford(mine)) return log(order.side === 'sell' ? 'You do not have enough coins.' : 'You do not have that many.', 'bad');
      askFill(order, qty, { tries });
      if (!tries) log('Asking ' + order.name + '…');
    }
    // My offers to buy take what is for sale at that price or less, the cheapest first. Only the buyer does this, so two games never do it at once
    function match() {
      for (const o of data.orders) {
        if (o.side !== 'buy' || busy[o.id] > now()) continue;
        const r = [...remote.values()].filter(r => r.side === 'sell' && r.item === o.item && r.price <= o.price && !(r.rest > now())).sort((a, b) => a.price - b.price)[0]; if (!r) continue;
        busy[o.id] = now() + 20000; askFill(r, Math.min(o.qty, r.qty), { own: o.id });
      }
    }
    const pendingFills = {};
    function onGE(from, msg) {
      if (!msg) return;
      if (msg.kind === 'order' && from !== bus.me) {
        const o = msg.order;
        if (o && /^[\w-]{1,70}$/.test(o.id) && /^[a-z]{1,12}\d{1,2}$/.test(o.item) && parseItem(o.item) && (o.side === 'sell' || o.side === 'buy') && o.qty > 0 && o.qty <= 1e6 && o.price > 0 && o.price <= 1e9)
          remote.set(o.id, { id: o.id, side: o.side, item: o.item, qty: Math.floor(o.qty), price: Math.floor(o.price), peer: from, name: String(msg.name || 'A player').slice(0, 16), seen: now(), t: +o.t || 0 });
        match(); env.onChange && env.onChange(); return;
      }
      if (msg.kind === 'cancel') { const o = remote.get(msg.id); if (!o || o.peer !== from) return; remote.delete(msg.id); env.onChange && env.onChange(); return; }
      if (msg.kind === 'fill' && msg.to === bus.me) {
        const o = data.orders.find(x => x.id === msg.orderId);
        const qty = Math.min(Math.floor(msg.qty), o ? o.qty : 0); if (typeof msg.tx !== 'string' || !/^[\w-]{1,70}$/.test(msg.tx)) return;
        if (!o || !(qty > 0) || msg.price !== o.price || busy[o.id] > now() || data.pending[msg.tx] || data.done[msg.tx]) {
          bus.publish('ge', { kind: 'fillNo', to: from, tx: msg.tx }); return;
        }
        o.qty -= qty;      // what is left can be sold again at once
        const myOffer = o.side === 'sell' ? { items: { [o.item]: qty }, coins: 0 } : { items: {}, coins: qty * o.price };
        const theirOffer = o.side === 'sell' ? { items: {}, coins: qty * o.price } : { items: { [o.item]: qty }, coins: 0 };
        if (o.qty <= 0) data.orders = data.orders.filter(x => x !== o);
        persist();
        bus.publish('ge', { kind: 'fillYes', to: from, tx: msg.tx, qty, price: o.price, item: o.item, side: o.side });
        startExchange(from, myOffer, theirOffer, msg.tx, { kind: 'ge', orderId: o.id, preEscrowed: true });
        publishOrders(); env.onChange && env.onChange(); return;
      }
      if (msg.kind === 'fillYes' && msg.to === bus.me) {
        const f = Object.hasOwn(pendingFills, msg.tx) && pendingFills[msg.tx]; if (!f || from !== f.peer) return; delete pendingFills[msg.tx]; if (f.own) delete busy[f.own];
        // the answer may not differ from what you agreed to on the screen, except that there can be fewer left
        if (msg.item !== f.item || msg.side !== f.side || msg.price !== f.price || !Number.isInteger(msg.qty) || msg.qty < 1 || msg.qty > f.qty) return log('The deal fell through.', 'bad');
        const myOffer = msg.side === 'sell' ? { items: {}, coins: msg.qty * msg.price } : { items: { [msg.item]: msg.qty }, coins: 0 };
        const theirOffer = msg.side === 'sell' ? { items: { [msg.item]: msg.qty }, coins: 0 } : { items: {}, coins: msg.qty * msg.price };
        const left = remote.get(f.orderId); if (left && (left.qty -= msg.qty) <= 0) remote.delete(f.orderId);
        if (f.own) {
          const o = data.orders.find(x => x.id === f.own); if (!o || o.qty < msg.qty) return log('The deal fell through.', 'bad');
          o.qty -= msg.qty; env.state().coins += msg.qty * (o.price - msg.price); if (o.qty <= 0) data.orders = data.orders.filter(x => x !== o); persist();
        }
        if (!startExchange(from, myOffer, theirOffer, msg.tx, { kind: 'ge', orderId: f.orderId, preEscrowed: !!f.own }))
          log('The deal fell through.', 'bad');
        if (f.own) { publishOrders(); match(); }
        env.onChange && env.onChange(); return;
      }
      if (msg.kind === 'fillNo' && msg.to === bus.me && Object.hasOwn(pendingFills, msg.tx) && pendingFills[msg.tx].peer === from) {
        const f = pendingFills[msg.tx], r = remote.get(f.orderId); delete pendingFills[msg.tx]; if (r) r.rest = now() + 9000; if (f.own) { delete busy[f.own]; return; }
        // an older game keeps an offer shut for half a minute after every sale: ask again a few times before giving up
        if (r && f.tries < 4) { if (!f.tries) log(f.name + ' is busy. One moment…'); setTimeout(() => { const r = remote.get(f.orderId); if (r && r.price === f.price) geFill(r, f.qty, f.tries + 1); else log('That offer is no longer available.', 'bad'); }, 9000); return; }
        log('That offer is no longer available.', 'bad'); env.onChange && env.onChange();
      }
    }
    function sweep() {
      if (env.rest && env.rest()) return;
      for (const tx in data.done) if (now() - data.done[tx].t > 3600000) delete data.done[tx];
      for (const [id, o] of remote) if (now() - o.seen > 25000) remote.delete(id);
      for (const tx in pendingFills) { const f = pendingFills[tx], age = now() - f.t; if (age > WAITING && !f.told) { f.told = 1; if (!f.own) log(f.name + ' does not answer. Their game must be open.', 'bad'); } if (age > 60000) delete pendingFills[tx]; }
      for (const o of data.orders) delete o.locked;
      if (incomingReq && now() - incomingReq.t > 120000) { incomingReq = null; env.onChange && env.onChange(); }
      if (session) { session.away = !env.alive || env.alive(session.peer) ? 0 : (session.away || 0) + 1; if (session.away > 3 || session.stage === 'waiting' && now() - session.t > 90000) { log(session.name + ' does not answer.', 'bad'); tradeCancel(); } }
      match();
      refundStale();
    }

    bus.subscribe('trade', onTrade);
    bus.subscribe('ge', onGE);
    bus.subscribe('receipt', onReceipt);
    bus.subscribe('ack', (from, msg) => { if (msg && msg.tx && from !== bus.me) bus.publish('receipt', null, { retain: true }); });
    publishOrders();
    const timer = setInterval(() => { publishOrders(); sweep(); }, 8000);
    if (timer.unref) timer.unref();

    return {
      tradeRequest, tradeAnswer, tradeSetOffer, tradeAccept, tradeCancel,
      get session() { return session; }, get incomingReq() { return incomingReq; },
      clearReq() { incomingReq = null; },
      geCreate, geCancel, geFill, publishOrders,
      myOrders: () => data.orders.slice(),
      remoteOrders: () => [...remote.values()],
      pending: () => Object.keys(data.pending).length,
      adopt, get _data() { return data; }, _remote: remote, _sweep: sweep
    };
  }
  return { create, cleanOffer, offerKey, emptyOffer };
})();
if (typeof module !== 'undefined') module.exports = MarketCore;

