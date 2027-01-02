// Shards online shim: implementeert window.claude.use("room") bovenop een
// publieke MQTT-broker, zodat de game ongewijzigd online met vrienden werkt.
// Protocol van de game (Net-module): onPeers krijgt {joined, updated, left},
// peers hebben {peer, isMe, kind:"viewer", presence:{p}}, presence({p})
// publiceert de spelersbeschrijving (naam, x/z, yaw, actie, tool, gear,
// levels, look, kleur, chat). De game stuurt max 5x/sec en alleen bij
// verandering; chat zit in hetzelfde pakket en gaat direct door.
// Presence per room: topic shards-v1/<room>/<peerId>, payload {t, p}.
(function () {
  var BROKER = "wss://broker.emqx.io:8084/mqtt";
  var PREFIX = "shards-v1/";
  var OFFLINE = false; try { OFFLINE = localStorage.getItem("shards-online") === "off"; } catch (e) {}
  window.ShardsOnline = !OFFLINE;
  var client = null, connecting = null, maker = null, waiting = [];
  var rooms = {}; // roomName -> room object
  var busSubs = {}; // channel -> [cb]
  var rawSubs = {}; // full topic -> [cb] (cross-save retained save)
  var busQueue = []; // berichten tot de verbinding er is
  // resting: another device plays this character, so this one stays off the line. held: until it is known which save is the newest,
  // what the others send is kept apart, because a deal or a gift must never land in a save that is about to be replaced
  var resting = false, held = null, lineCbs = [], fresh = {};

  function peerId() {
    return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  }
  var ME = peerId();

  function connect() {
    if (OFFLINE || resting) return Promise.reject(new Error("offline"));
    if (client && client.connected) return Promise.resolve(client);
    if (connecting) return connecting;
    connecting = new Promise(function (resolve, reject) {
      var c = maker = maker || mqtt.connect(BROKER, { clientId: "sh-" + ME, clean: true, connectTimeout: 8000, reconnectPeriod: 2000, resubscribe: false, queueQoSZero: false });
      if (c.wired) { waiting.push([resolve, reject]); setTimeout(function () { reject(new Error("timeout")); }, 9000); return; }
      c.wired = true; waiting.push([resolve, reject]);
      setTimeout(function () { reject(new Error("timeout")); }, 9000);
      c.on("connect", function () {
        client = c; connecting = null;
        lineCbs.forEach(function (cb) { try { cb(true); } catch (e) {} });
        for (var rn in rooms) { c.subscribe(PREFIX + rn + "/+", { qos: 0 }); rooms[rn].line(true); }
        for (var ch in busSubs) c.subscribe(PREFIX + "bus/" + ch + "/+", { qos: 1 });
        for (var rt in rawSubs) listen(c, rt);
        busQueue.splice(0).forEach(function (q) { c.publish(q[0], q[1], q[2]); });
        waiting.splice(0).forEach(function (w) { w[0](c); });
      });
      c.on("close", function () {
        // a save that did not arrive may not be sent again later: by then another device can be further on
        for (var mid in fresh) { delete fresh[mid]; try { c.removeOutgoingMessage(+mid); } catch (e) {} }
        lineCbs.forEach(function (cb) { try { cb(false); } catch (e) {} });
        for (var rn in rooms) rooms[rn].line(false);
      });
      c.on("error", function () { /* mqtt.js tries again by itself */ });
      c.on("message", function (topic, payload, packet) { onMessage(topic, payload, packet); });
    });
    connecting.catch(function () { connecting = null; });
    return connecting;
  }

  function toBus(f) { if (held) { if (held.length < 800) held.push(f); } else f(); }
  var heard = {};
  function listen(c, topic) { heard[topic] = false; c.subscribe(topic, { qos: 1 }, function (e) { if (!e) heard[topic] = true; }); }

  function onMessage(topic, payload, packet) {
    if (rawSubs[topic]) {
      var rtext = payload.toString();
      rawSubs[topic].slice().forEach(function (cb) { var f = function () { try { cb(rtext); } catch (e) {} }; cb.direct ? cb(rtext, !!(packet && packet.retain)) : toBus(f); });
      return;
    }
    var parts = topic.split("/");
    if (parts[0] !== "shards-v1") return;
    // anybody can write on a public broker, and this name ends up in buttons: only the kind that peerId() makes
    if (!/^[a-z0-9]{4,20}$/.test(parts[parts.length - 1])) return;
    if (parts[1] === "bus" && parts.length === 4) {
      var subs = busSubs[parts[2]]; if (!subs || !subs.length) return;
      var text = payload.toString(), bmsg = null;
      if (text) { try { bmsg = JSON.parse(text); } catch (e) { return; } }
      toBus(function () { subs.slice().forEach(function (cb) { try { cb(parts[3], bmsg); } catch (e) {} }); });
      return;
    }
    if (parts.length !== 3) return;
    var room = rooms[parts[1]];
    if (!room) return;
    var peer = parts[2];
    if (peer === ME) return;
    var msg;
    try { msg = JSON.parse(payload.toString()); } catch (e) { return; }
    if (!msg || typeof msg.t !== "number") return;
    if (msg.bye) { if (room.peers[peer]) { delete room.peers[peer]; room.cbs.forEach(function (cb) { try { cb({ joined: [], updated: [], left: [{ peer: peer }] }); } catch (e) {} }); } return; }
    // compare only with this player's own earlier messages: clocks of two phones can differ by minutes
    var was = room.peers[peer], isNew = !was;
    if (was && msg.t < was.t && was.t - msg.t < 60000) return;
    room.peers[peer] = { presence: msg.p || {}, seen: Date.now(), t: msg.t };
    room.emit(peer, isNew);
  }

  function makeRoom(name) {
    var room = {
      name: name, peers: {}, cbs: [], errCbs: [], connCbs: [], myPresence: {},
      lastSent: 0, timer: null,
      presence: function (obj) {
        for (var k in obj) {
          if (obj[k] === null) delete room.myPresence[k];
          else room.myPresence[k] = obj[k];
        }
        var now = Date.now();
        // game stuurt al max 5x/sec; alleen coalescen als het sneller komt
        if (now - room.lastSent >= 100) { room.send(); }
        else if (!room.timer) {
          room.timer = setTimeout(function () { room.timer = null; room.send(); }, 100 - (now - room.lastSent));
        }
        return Promise.resolve();
      },
      send: function () {
        room.lastSent = Date.now(); if (held || resting) return;
        // when the line is slow, skip a message instead of putting it behind the others
        var sock = client && client.stream && client.stream.socket;
        if (sock && sock.bufferedAmount > 4000) return;
        if (client && client.connected && room.myPresence.p) {
          client.publish(PREFIX + name + "/" + ME, JSON.stringify({ t: Date.now(), p: room.myPresence }), { qos: 0, retain: false });
        }
      },
      onPeers: function (cb, errCb) {
        room.cbs.push(cb); if (errCb) room.errCbs.push(errCb);
        // bestaande peers als joined melden
        var joined = [];
        for (var id in room.peers) joined.push(peerObj(id, room.peers[id].presence));
        if (joined.length) { try { cb({ joined: joined, updated: [], left: [] }); } catch (e) {} }
      },
      onConnection: function (cb, errCb) {
        room.connCbs.push(cb); if (errCb) room.errCbs.push(errCb);
        try { cb(!!(client && client.connected)); } catch (e) {}
      },
      join: function (sub) { return openRoom(sub); },
      line: function (on) { // the connection came back or dropped
        if (room.up === on) return; room.up = on;
        if (on) { for (var id in room.peers) room.peers[id].seen = Date.now(); room.send(); }
        room.connCbs.forEach(function (cb) { try { cb(on); } catch (e) {} });
      },
      emit: function (peer, isNew) {
        var obj = peerObj(peer, room.peers[peer].presence);
        var evt = isNew ? { joined: [obj], updated: [], left: [] } : { joined: [], updated: [obj], left: [] };
        room.cbs.forEach(function (cb) { try { cb(evt); } catch (e) {} });
      },
      sweep: function () {
        if (!client || !client.connected) return;
        var now = Date.now(), left = [];
        for (var id in room.peers) {
          if (now - room.peers[id].seen > 9000) { left.push({ peer: id }); delete room.peers[id]; }
        }
        if (left.length) room.cbs.forEach(function (cb) { try { cb({ joined: [], updated: [], left: left }); } catch (e) {} });
      }
    };
    function peerObj(id, presence) {
      return { peer: id, isMe: id === ME, kind: "viewer", presence: presence };
    }
    // heartbeat: presence blijven publiceren zodat anderen ons zien + timeouts opruimen
    room.hb = setInterval(function () { if (Date.now() - room.lastSent > 1900) room.send(); room.sweep(); }, 1000);
    return room;
  }

  function openRoom(name) {
    if (OFFLINE) return Promise.reject(new Error("offline"));
    // the room is there at once; it fills when the connection is made
    if (!rooms[name]) {
      rooms[name] = makeRoom(name);
      if (client && client.connected) { client.subscribe(PREFIX + name + "/+", { qos: 0 }); rooms[name].line(true); }
      else connect().catch(function () {});
    }
    return Promise.resolve(rooms[name]);
  }

  // Generieke bus voor trade/Grand Exchange, zelfde verbinding als presence.
  // Topic: shards-v1/bus/<channel>/<peerId>. Berichten zijn JSON; een leeg
  // retained bericht wist een eerder retained bericht (receipts opruimen).
  window.ShardsBus = {
    me: ME,
    connected: function () { return !!(client && client.connected); },
    ready: function () { return connect().then(function () { return true; }).catch(function () { return false; }); },
    publish: function (channel, obj, opts) {
      if (OFFLINE || resting) return;
      var topic = PREFIX + "bus/" + channel + "/" + (opts && opts.as || ME); // as: a sign that stays the same, for a note that is kept
      var payload = obj == null ? "" : JSON.stringify(obj);
      var o = { qos: opts && opts.qos === 0 ? 0 : 1, retain: !!(opts && opts.retain) };
      if (client && client.connected) client.publish(topic, payload, o);
      else if (o.qos) { busQueue.push([topic, payload, o]); connect().catch(function () {}); }
    },
    subscribe: function (channel, cb) {
      if (OFFLINE) return;
      (busSubs[channel] = busSubs[channel] || []).push(cb);
      if (client && client.connected) client.subscribe(PREFIX + "bus/" + channel + "/+", { qos: 1 });
      else connect().catch(function () {});
    },
    // Raw topics for cross-save: one retained, encrypted save per sync code.
    // opts.now: only when there is a connection at this moment, never later. opts.done: called when it has arrived
    publishTopic: function (topic, payload, opts) {
      if (OFFLINE || resting) return;
      if (opts && opts.now) {
        if (!client || !client.connected) return false;
        var mid, done = opts.done; client.publish(topic, payload, { qos: 1, retain: !!opts.retain }, function (e) { delete fresh[mid]; if (!e && done) done(); });
        mid = client.getLastMessageId(); fresh[mid] = 1; return true;
      }
      var o = { qos: (opts && opts.qos) || 1, retain: !!(opts && opts.retain) };
      if (client && client.connected) client.publish(topic, payload, o);
      else { busQueue.push([topic, payload, o]); connect().catch(function () {}); }
    },
    onLine: function (cb) { lineCbs.push(cb); },
    hold: function (on) { if (on) { held = held || []; return; } var l = held; held = null; for (var rn in rooms) rooms[rn].send(); (l || []).forEach(function (f) { f(); }); },
    get held() { return !!held; },
    // say goodbye, so the others see at once that you left
    bye: function () { for (var rn in rooms) if (client && client.connected && rooms[rn].myPresence.p) client.publish(PREFIX + rn + "/" + ME, JSON.stringify({ t: Date.now(), bye: 1 }), { qos: 0, retain: false }); },
    rest: function (on) { if (OFFLINE || resting === !!on) return; resting = !!on; if (on) { busQueue.length = 0; held = []; if (maker) maker.end(true); } else if (maker) maker.reconnect(); },
    get resting() { return resting; },
    // ask for the kept message again
    again: function (topic) { if (client && client.connected && rawSubs[topic]) client.subscribe(topic, { qos: 1 }); },
    // true once the broker has confirmed that we listen to this topic
    listening: function (topic) { return !!heard[topic] && !!(client && client.connected); },
    subscribeTopic: function (topic, cb) {
      if (OFFLINE) return;
      rawSubs[topic] = rawSubs[topic] || []; if (rawSubs[topic].indexOf(cb) < 0) rawSubs[topic].push(cb);
      if (client && client.connected) listen(client, topic);
      else connect().catch(function () {});
    }
  };

  window.claude = window.claude || {};
  window.claude.use = function (what) {
    if (what !== "room") return Promise.resolve(null); // db/user: geen cloud, localStorage blijft leidend
    return openRoom("world").catch(function () { return null; });
  };
})();
