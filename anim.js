// How people move. Every pose is written as targets: where the tool is, how the body leans, where the feet stand.
// Arms and legs are then bent so that hands really hold the tool and feet stay on the ground.
// Coordinates: the person stands on 0,0,0 and faces +z; the right side is -x. Hands: 0 = right, 1 = left.
const Anim = (() => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), HIP = V(0, .9, 0), UP = .28, LOW = .32, THIGH = .42;
  // a full pose; keyframes only name what differs from it
  const BASE = { lean: 0, twist: 0, roll: 0, crouch: 0, dz: 0, hx: 0, hy: 0, O: [-.36, .86, .14], d: [0, .1, 1], f: [0, -1, 0], g: 0, o: null, L: [.35, .84, .06], pr: [-.45, -.5, -.7], pl: [.45, -.5, -.7], fr: [-.12, -.04], fl: [.12, .04], draw: 0, arrow: 0, extra: 0, cast: 0, sx: 0, d2: null };
  const P = (b, o) => ({ ...BASE, ...b, ...o });
  const mix = (a, b, k) => { const r = {}; for (const n in BASE) { const x = a[n], y = b[n]; r[n] = x == null || y == null ? (k < .5 ? x : y) : typeof x === 'number' ? x + (y - x) * k : x.map((v, i) => v + (y[i] - v) * k); } return r; };
  const EASE = { io: k => k * k * (3 - 2 * k), out: k => 1 - (1 - k) * (1 - k), in: k => k * k, lin: k => k };
  // frames: [time, pose, ease towards it]; time 0 is the moment of the blow, before it is negative
  const at = (l, t) => { if (t <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (t <= l[i][0]) return mix(l[i - 1][1], l[i][1], EASE[l[i][2] || 'io']((t - l[i - 1][0]) / (l[i][0] - l[i - 1][0]))); return l[l.length - 1][1]; };
  // where in a blow we are, from the seconds since the last one and until the next one; short beats play faster
  function blow(l, pre, post) { const a = -l[0][0], b = l[l.length - 1][0], k = Math.max(1, (a + b) / Math.max(.2, pre + post)); return pre * k < a && post * k >= b * .999 ? at(l, -pre * k) : at(l, Math.min(b, post * k)); }

  // ---- working ----
  const ST = { fr: [-.2, -.16], fl: [.17, .24] };
  // axe: from behind the right shoulder, around, into the right side of the trunk
  const chopR = P(ST, { O: [-.12, 1.03, .36], d: [-.42, .5, .7], f: [.75, 0, .5], g: .16, o: -.2, twist: -.1, lean: .1, crouch: .03 }), chopI = P(ST, { O: [-.1, .93, .42], d: [-.32, -.13, .93], f: [1, -.1, .3], g: .08, o: -.2, twist: .3, lean: .34, crouch: .1, dz: .05, hx: -.12 }), chopW = P(ST, { O: [-.27, 1.42, .1], d: [-.4, .62, -.62], f: [-.8, 0, .55], g: .3, o: -.18, twist: -.8, lean: -.04, dz: -.06, hy: .62, crouch: .02 });
  const CHOP = [[-.66, chopR], [-.27, chopW, 'io'], [-.19, P(chopW, { twist: -.9, hy: .7, O: [-.29, 1.45, .06] }), 'out'], [-.075, P(chopW, { O: [-.3, 1.2, .32], d: [-.88, .2, .36], f: [.36, 0, .92], twist: -.2, lean: .14, g: .18, crouch: .06, hy: .2, dz: 0 }), 'in'], [0, chopI, 'lin'], [.05, P(chopI, { crouch: .13, lean: .37 }), 'out'], [.17, chopI], [.3, P(chopI, { O: [-.22, .98, .33], d: [-.62, -.02, .78], twist: .08, lean: .16, crouch: .05, g: .12, dz: -.03 }), 'out'], [.44, chopR]];
  // pickaxe: straight up over the right shoulder and down into the rock
  const mineR = P(ST, { O: [-.1, 1.04, .38], d: [-.08, .72, .7], f: [0, -.7, .72], g: .16, o: -.2, lean: .08, crouch: .03 }), mineI = P(ST, { O: [-.05, .95, .4], d: [0, -.16, .98], f: [0, -.98, -.16], g: .08, o: -.2, lean: .46, crouch: .13, dz: .04, hx: -.22, twist: .08 }), mineW = P(ST, { O: [-.19, 1.6, .2], d: [-.2, .42, -.88], f: [0, .9, .42], g: .3, o: -.16, lean: -.16, twist: -.28, dz: -.05, hx: .05, hy: .2, pr: [-.8, 0, -.3], pl: [.8, .1, .1] });
  const MINE = [[-.68, mineR], [-.27, mineW, 'io'], [-.18, P(mineW, { lean: -.21, O: [-.19, 1.64, .17] }), 'out'], [-.07, P(mineW, { O: [-.12, 1.5, .42], d: [-.05, .86, .5], f: [0, -.5, .86], lean: .12, g: .18, twist: -.05, hy: 0, dz: 0, crouch: .05 }), 'in'], [0, mineI, 'lin'], [.05, P(mineI, { crouch: .17, lean: .5 }), 'out'], [.18, mineI], [.31, P(mineI, { O: [-.08, 1.04, .33], d: [-.02, .1, .98], f: [0, -.98, .1], lean: .24, crouch: .07, g: .12, dz: -.03 }), 'out'], [.45, mineR]];
  // hammer on the anvil; the left hand keeps the hot bar in place
  const HOT = { L: [.2, .98, .46], extra: 1, fr: [-.16, -.12], fl: [.16, .14] }, hamR = P(HOT, { O: [-.24, 1.18, .42], d: [.08, .62, .75], f: [0, -.75, .62], lean: .14 }), hamI = P(HOT, { O: [-.13, 1.0, .5], d: [.3, -.02, .95], f: [0, -1, 0], lean: .24, twist: .1, hx: -.1, crouch: .04 }), hamW = P(HOT, { O: [-.36, 1.56, .2], d: [.02, .82, -.5], f: [0, .5, .85], lean: .04, twist: -.22, hy: .16, pr: [-.8, -.2, -.4] });
  const HAMMER = [[-.42, hamR], [-.17, hamW, 'io'], [-.11, P(hamW, { O: [-.36, 1.59, .17] }), 'out'], [0, hamI, 'in'], [.05, hamI], [.14, P(hamI, { O: [-.16, 1.12, .46], d: [.2, .3, .9], f: [0, -.9, .3] }), 'out'], [.3, hamR]];
  // saw: the left hand holds the log, the blade goes to and fro and sinks into the wood. u: 0 = pushed out, .5 = drawn back; k: how far through
  const SAW = { fr: [-.2, -.24], fl: [.16, .2], L: [.2, 1.17, .62], pl: [.9, -.1, -.3], pr: [-.7, -.1, -.8], f: [0, -1, -.1], d: [0, -.1, .99], crouch: .05 };
  function sawing(pre, post, k) { const u = post / Math.max(.05, pre + post), s = Math.cos(u * 6.283), y = 1.27 - .15 * k; return P(SAW, { O: [-.1, y + s * -.012, .3 + s * .14], lean: .27 + s * .07, twist: .02 + s * .13, hx: -.02, hy: -.08 - s * .08, dz: s * .02 }); }
  // herbs: down on one knee, grip, pull loose, into the pouch
  const KNEEL = { crouch: .4, lean: .72, fr: [-.14, -.42], fl: [.16, .3], hx: -.3, L: [.2, .56, .42], pr: [-.6, .2, -.6], pl: [.7, -.1, -.4] }, plR = P(KNEEL, { O: [-.12, .62, .5] }), plG = P(KNEEL, { O: [-.04, .3, .68], lean: .82, L: [.1, .36, .62] }), plP = P(KNEEL, { O: [-.08, .74, .44], lean: .5, extra: 1, twist: -.08 });
  const PLUCK = [[-.5, plR], [-.2, plG, 'io'], [-.06, P(plG, { O: [-.02, .33, .64], lean: .78 })], [.08, plP, 'out'], [.2, plP], [.42, P(plP, { O: [.1, .6, .4], twist: .08, lean: .6 }), 'io'], [.43, P(plR, { O: [.1, .6, .4], extra: 0 })], [.6, plR]];

  // ---- fighting ----
  const FS = { fr: [-.2, -.3], fl: [.14, .26], crouch: .08, L: [.17, 1.12, .36], pl: [.8, -.5, -.1] }, guard = P(FS, { O: [-.26, 1.02, .34], d: [.16, .72, .66], f: [1, 0, -.2], lean: .08, twist: -.2, hy: .2 });
  const melee = (w, m, i, e) => [[-.5, guard], [-.2, w, 'io'], [-.13, w], [-.05, m, 'in'], [0, i, 'lin'], [.1, e, 'out'], [.2, e], [.48, guard]];
  // sword: f is the flat of the blade, so the edge leads
  const step = { fr: [-.2, -.42], fl: [.12, .5], crouch: .15, dz: .2 }, SW = [
    melee(P(FS, { O: [-.42, 1.52, .0], d: [-.35, .7, -.62], f: [.3, .7, .6], twist: -.65, hy: .55, lean: -.04, dz: -.08, pr: [-.8, -.3, -.4] }), P(FS, { O: [-.34, 1.42, .36], d: [-.6, .45, .66], f: [.2, .85, -.4], twist: -.2, hy: .2, lean: .1, dz: .08 }), P(FS, { ...step, O: [-.05, 1.2, .54], d: [.02, .02, 1], f: [.5, .86, 0], twist: .2, lean: .2, hy: -.1 }), P(FS, { ...step, O: [.2, .98, .42], d: [.86, -.36, .36], f: [.3, .93, .2], twist: .55, lean: .24, hy: -.4, L: [.36, 1.02, .02] })),
    melee(P(FS, { O: [.16, 1.34, .3], d: [.8, .5, -.3], f: [-.5, .8, 0], twist: .55, hy: -.45, lean: .04, dz: -.05, L: [.36, .98, .02] }), P(FS, { O: [.1, 1.3, .46], d: [.82, .2, .5], f: [-.2, 1, 0], twist: .3, hy: -.2, lean: .12, dz: .08, L: [.36, .98, .02] }), P(FS, { ...step, O: [-.06, 1.2, .54], d: [-.02, .04, 1], f: [-.15, 1, 0], twist: 0, lean: .18 }), P(FS, { ...step, O: [-.44, 1.12, .3], d: [-.9, -.06, .36], f: [0, 1, 0], twist: -.5, lean: .14, hy: .4 })),
    melee(P(FS, { O: [-.26, 1.66, .12], d: [-.1, .55, -.82], f: [1, 0, 0], twist: -.3, lean: -.14, hy: .25, dz: -.1, pr: [-.8, 0, -.3] }), P(FS, { O: [-.2, 1.6, .4], d: [0, .9, .42], f: [1, 0, 0], twist: -.1, lean: .06, dz: .08 }), P(FS, { ...step, O: [-.1, 1.22, .55], d: [.04, .1, 1], f: [1, 0, 0], twist: .15, lean: .26 }), P(FS, { ...step, O: [-.06, .92, .5], d: [.08, -.5, .85], f: [1, 0, 0], twist: .25, lean: .36, hx: -.2 }))];
  // greatsword: both hands on the grip, big slow arcs. Also the rhythm of the warhammer
  const heavy = (g, w, m, i, e) => [[-.95, g], [-.44, w, 'io'], [-.27, P(w, { twist: w.twist * 1.1, lean: w.lean - .05 }), 'out'], [-.09, m, 'in'], [0, i, 'lin'], [.14, e, 'out'], [.34, e], [.85, g]];
  const FG = { ...FS, o: -.2, fr: [-.22, -.34], fl: [.16, .3] }, gG = P(FG, { O: [-.16, 1.04, .38], d: [.2, .86, .32], f: [1, 0, -.2], lean: .08, twist: -.2, hy: .2 }), GREAT = [
    heavy(gG, P(FG, { O: [-.24, 1.5, .1], d: [-.35, .6, -.72], f: [.3, .7, .6], twist: -.75, hy: .6, lean: -.06, dz: -.08 }), P(FG, { O: [-.28, 1.36, .36], d: [-.72, .42, .55], f: [.2, .85, -.4], twist: -.25, hy: .2, lean: .12, dz: .08 }), P(FG, { ...step, O: [-.02, 1.12, .5], d: [.02, -.02, 1], f: [.5, .86, 0], twist: .2, lean: .26, hy: -.1 }), P(FG, { ...step, O: [.16, .94, .4], d: [.84, -.4, .36], f: [.3, .93, .2], twist: .6, lean: .3, hy: -.4 })),
    heavy(gG, P(FG, { O: [.12, 1.2, .32], d: [.82, .36, -.44], f: [-.4, .9, 0], twist: .7, hy: -.55, lean: .02, dz: -.05 }), P(FG, { O: [.1, 1.16, .42], d: [.86, .14, .5], f: [-.1, 1, 0], twist: .35, hy: -.2, lean: .14, dz: .08 }), P(FG, { ...step, O: [-.04, 1.1, .5], d: [0, .02, 1], f: [-.1, 1, 0], twist: -.05, lean: .22 }), P(FG, { ...step, O: [-.28, 1.1, .32], d: [-.92, .1, .36], f: [0, 1, 0], twist: -.65, lean: .18, hy: .5 })),
    heavy(gG, P(FG, { O: [-.14, 1.66, .14], d: [-.05, .5, -.86], f: [1, 0, 0], twist: -.25, lean: -.18, hy: .2, dz: -.1, pr: [-.8, 0, -.3], pl: [.8, .1, .1] }), P(FG, { O: [-.1, 1.56, .4], d: [0, .86, .5], f: [1, 0, 0], twist: -.05, lean: .1, dz: .08 }), P(FG, { ...step, O: [-.04, 1.06, .5], d: [.02, .02, 1], f: [1, 0, 0], twist: .1, lean: .34 }), P(FG, { ...step, O: [-.02, .86, .46], d: [.05, -.42, .9], f: [1, 0, 0], twist: .15, lean: .42, hx: -.24 }))];
  // warhammer: f is where the face of the head points, and that is always the way the blow goes (with a sword it is the flat of the blade)
  const mlG = P(FS, { O: [-.27, 1.02, .32], d: [.12, .88, .36], f: [0, -.36, .9], lean: .08, twist: -.2, hy: .2 }), mlUp = heavy(mlG, P(FS, { O: [-.28, 1.62, .08], d: [-.1, .5, -.86], f: [0, .86, .5], twist: -.35, lean: -.18, hy: .28, dz: -.1, pr: [-.8, 0, -.3] }), P(FS, { O: [-.24, 1.58, .4], d: [-.02, .84, .54], f: [0, -.54, .84], twist: -.1, lean: .08, dz: .08 }), P(FS, { ...step, O: [-.12, 1.14, .54], d: [.03, .02, 1], f: [0, -1, .02], twist: .15, lean: .3 }), P(FS, { ...step, O: [-.1, .9, .5], d: [.06, -.4, .92], f: [0, -.92, -.4], twist: .22, lean: .4, hx: -.22 })),
    mlSide = heavy(mlG, P(FS, { O: [-.44, 1.42, .02], d: [-.5, .6, -.62], f: [-.62, .2, .5], twist: -.7, hy: .6, lean: -.05, dz: -.08, pr: [-.8, -.3, -.4] }), P(FS, { O: [-.36, 1.34, .36], d: [-.75, .3, .56], f: [.56, 0, .75], twist: -.25, hy: .25, lean: .1, dz: .08 }), P(FS, { ...step, O: [-.06, 1.18, .54], d: [.04, .02, 1], f: [1, 0, -.04], twist: .2, lean: .22, hy: -.1 }), P(FS, { ...step, O: [.18, 1.0, .42], d: [.82, -.26, .44], f: [.44, 0, -.82], twist: .6, lean: .26, hy: -.4, L: [.36, 1.02, .02] })), MAUL = [mlUp, mlSide, mlUp];
  // spear: the left hand in front lets the shaft slide, the right hand pushes
  const FP = { ...FS, o: .46, f: [0, 1, 0], fr: [-.22, -.4], fl: [.12, .3] }, spG = P(FP, { O: [-.38, 1.04, .1], d: [.22, .16, .97], twist: -.45, hy: .42, lean: .08 }), thrust = (w, i) => [[-.6, spG], [-.24, w, 'io'], [-.15, w], [0, i, 'in'], [.1, P(i, { O: [i.O[0], i.O[1], i.O[2] + .03] }), 'out'], [.2, i], [.56, spG]], SPEAR = [
    thrust(P(FP, { O: [-.38, 1.08, -.2], d: [.18, .1, .98], twist: -.8, hy: .75, lean: -.02, dz: -.1 }), P(FP, { ...step, O: [-.3, 1.1, .5], d: [.22, .05, 1], o: .18, twist: .3, hy: -.2, lean: .26, dz: .24 })),
    thrust(P(FP, { O: [-.48, 1.52, -.1], d: [.24, -.1, .98], twist: -.75, hy: .7, lean: -.06, dz: -.1, pr: [-.8, .3, -.4] }), P(FP, { ...step, O: [-.1, 1.44, .46], d: [.06, -.24, .97], o: .16, twist: .3, hy: -.2, lean: .24, dz: .22, pr: [-.8, .2, -.4] })),
    melee(P(FP, { O: [-.3, 1.12, .34], d: [-.72, .2, .5], o: .34, twist: -.8, hy: .6, lean: 0, dz: -.06 }), P(FP, { O: [-.34, 1.1, .36], d: [-.45, .1, .7], o: .34, twist: -.4, hy: .3, lean: .12, dz: .08 }), P(FP, { ...step, O: [-.34, 1.08, .4], d: [.16, 0, 1], o: .32, twist: 0, lean: .2 }), P(FP, { ...step, O: [-.16, 1.06, .5], d: [.76, -.08, .5], o: .3, twist: .5, lean: .22, hy: -.35 })).map((f, i, l) => i === 0 || i === l.length - 1 ? [f[0], spG, f[2]] : f)];
  // hands nearer the end of the grip: the weapon slides k forward in them, so the end of it stays out of the belly; far = arms further out at the blow
  const ahead = (l, k, far = 0) => l.map(s => s.map(([t, p, e]) => { const n = Math.hypot(...p.d), q = t > -.1 && t < .4 ? far * Math.max(.6, p.d[2] / n) : 0; return [t, { ...p, O: p.O.map((v, i) => v + p.d[i] / n * k + (i > 1 ? q : 0)), g: p.g - k, o: p.o == null ? null : p.o - k }, e]; }));
  // two daggers: right, left, and both across. d2 = where the left one points
  const FD = { ...FS, L: [.22, 1.06, .36], d2: [-.2, .45, .86], f: [1, 0, -.2] }, dgG = P(FD, { O: [-.24, 1.06, .34], d: [.2, .5, .84], lean: .14, twist: -.05 }), quick = (w, i, e) => [[-.34, dgG], [-.14, w, 'io'], [0, i, 'in'], [.08, e || i, 'out'], [.3, dgG]], DAG = [
    quick(P(FD, { O: [-.34, 1.2, -.08], d: [.1, .1, 1], twist: -.6, hy: .55, lean: .04 }), P(FD, { ...step, O: [-.04, 1.24, .6], d: [.06, .02, 1], d2: [-.3, .6, .7], L: [.28, 1.04, .22], twist: .45, hy: -.35, lean: .24 })),
    quick(P(FD, { O: [-.26, 1.04, .26], d: [.3, .6, .7], L: [.34, 1.2, -.08], d2: [-.1, .1, 1], twist: .6, hy: -.55, lean: .04 }), P(FD, { ...step, fr: [-.12, .5], fl: [.2, -.42], O: [-.28, 1.04, .2], d: [.3, .6, .7], L: [.04, 1.24, .6], d2: [-.06, .02, 1], twist: -.45, hy: .35, lean: .24 })),
    quick(P(FD, { O: [-.42, 1.46, .12], d: [-.5, .8, .2], L: [.42, 1.46, .12], d2: [.5, .8, .2], lean: -.06 }), P(FD, { ...step, O: [-.08, 1.16, .52], d: [.3, .1, .95], L: [.08, 1.12, .48], d2: [-.3, .1, .95], lean: .26 }), P(FD, { ...step, O: [.16, .96, .42], d: [.85, -.3, .4], L: [-.14, .92, .36], d2: [-.85, -.3, .4], pr: [-.7, .1, .3], pl: [.7, .1, .3], lean: .34 }))];
  // crossbow: the stock against the shoulder, a knock back, and the string pulled up again
  const XS = { fr: [-.18, -.3], fl: [.1, .26], o: .3, f: [0, 1, 0], pl: [.5, -.9, 0], pr: [-.8, -.5, -.2] }, xA = P(XS, { O: [-.1, 1.37, .28], d: [.02, 0, 1], twist: -.5, hy: .46, hx: .04, lean: .05 }), xR = P(XS, { O: [-.14, 1.02, .32], d: [.12, -.42, .9], f: [0, .9, .42], twist: -.25, hy: .2, lean: .14, hx: .2, crouch: .06 }), XBOW = [[-2, xR], [-1.5, P(xR, { o: .36 }), 'io'], [-1.1, P(xR, { o: .02, lean: .04 }), 'io'], [-.8, xR, 'io'], [-.45, xA, 'io'], [0, xA], [.05, P(xA, { O: [-.1, 1.41, .18], d: [.02, .16, .98], lean: -.06, dz: -.04 }), 'lin'], [.3, xA, 'out'], [.5, xA], [.9, xR]];
  const SWING = ahead(SW, 0, .12), STYLE = { great: ahead(GREAT, .16, .2), maul: ahead(MAUL, .2, .14), spear: SPEAR, dagger: DAG }, bowed = k => k === 'bow' || k === 'long', staffed = k => k === 'staff' || k === 'life';
  // staff: gather with the free hand, then thrust the crystal at the target
  const SF = { fr: [-.2, -.26], fl: [.16, .22], crouch: .05, g: .1 }, stR = P(SF, { O: [-.36, 1.06, .32], d: [.02, 1, .1], f: [0, 0, 1], L: [.22, 1.16, .4], pl: [.8, -.4, -.2], twist: -.15, hy: .15 }), stW = P(SF, { O: [-.4, 1.26, .02], d: [.06, .95, -.22], f: [0, .2, 1], L: [.12, 1.42, .5], twist: -.45, hy: .42, lean: -.08, dz: -.05, cast: 1, pr: [-.8, -.3, -.4] }), stI = P(SF, { O: [-.3, 1.16, .54], d: [.14, .5, .84], f: [0, -.84, .5], L: [.34, 1.28, -.02], twist: .3, hy: -.25, lean: .2, dz: .14, crouch: .11, fl: [.13, .42], cast: 1, g: .02 });
  const CAST = [[-.75, stR], [-.3, stW, 'io'], [-.13, P(stW, { O: [-.4, 1.31, -.02] }), 'out'], [0, stI, 'in'], [.24, P(stI, { cast: 0 }), 'out'], [.55, stR]];
  // bow in the left hand, side to the target; the right hand draws the string to the chin
  const BS = { fr: [-.12, -.3], fl: [.08, .28], twist: -1.05, hy: 1.0, L: [.05, 1.42, .74], pl: [.7, -.6, .3], pr: [-.8, .25, -.6], d: [0, 0, -1], f: [0, 1, 0] }, bowR = P(BS, { L: [.12, 1.16, .62], O: [-.02, 1.12, .32], twist: -.8, hy: .75, f: [.35, .93, 0] }), bowN = P(BS, { L: [.1, 1.22, .62], O: [.09, 1.22, .37], twist: -.85, hy: .8, arrow: 1, f: [.2, .98, 0] }), bowD = P(BS, { O: [-.02, 1.47, .1], arrow: 1, draw: 1, lean: -.03 });
  const SHOOT = [[-1.5, bowR], [-1.22, P(bowR, { O: [-.24, 1.56, -.2], pr: [-.7, .6, -.2], hy: .6 }), 'io'], [-.95, bowN, 'io'], [-.85, P(bowN, { draw: .02 })], [-.35, bowD, 'io'], [0, P(bowD, { O: [-.03, 1.47, .07] })], [.04, P(bowD, { O: [-.14, 1.46, -.06], arrow: 0, draw: 0, L: [.05, 1.42, .78] }), 'lin'], [.3, P(bowD, { O: [-.18, 1.43, -.1], arrow: 0, draw: 0 }), 'out'], [.6, bowR]];

  // ---- standing and walking: how each thing is carried ----
  const CARRY = { 'great-walk': { O: [-.24, 1.5, .32], d: [-.02, .12, -.98], f: [1, 0, 0], pr: [-.7, -.7, .1] }, sword: { O: [-.38, .92, .16], d: [.1, -.22, .97], f: [1, .1, 0] }, pick: { O: [-.46, 1.06, .24], d: [-.42, .72, -.4], f: [-.2, .4, .9], pr: [-.6, -.8, .2] }, axe: { O: [-.46, 1.06, .24], d: [-.42, .72, -.4], f: [-.2, .4, .9], pr: [-.6, -.8, .2] }, rod: { O: [-.46, 1.06, .24], d: [-.36, .8, -.4], f: [-.2, .4, .9], pr: [-.6, -.8, .2] }, staff: { O: [-.42, 1.0, .24], d: [0, 1, .04], f: [0, 0, 1], g: .16 }, bow: { L: [.38, .9, .16], d: [.1, 1, -.15], f: [0, .15, 1] }, hammer: { O: [-.38, .86, .12], d: [0, -.2, 1], f: [0, -1, -.2] }, great: { O: [-.24, 1.02, .36], d: [-.48, .8, .3], f: [1, 0, .6], o: -.18, pr: [-.6, -.8, .2], pl: [.8, -.5, .1] }, maul: { O: [-.44, 1, .26], d: [-.42, .84, .1], f: [-.1, -.1, 1], pr: [-.6, -.8, .2] }, spear: { O: [-.42, 1.0, .22], d: [0, 1, .04], f: [0, 0, 1], g: .1 }, dagger: { O: [-.37, .9, .14], d: [.05, -.3, .95], f: [1, 0, 0], L: [.37, .9, .14], d2: [-.05, -.3, .95] }, cross: { O: [-.2, 1.02, .28], d: [.45, -.35, .82], f: [0, .9, .4], o: .26, pl: [.6, -.8, 0] } }; CARRY.long = CARRY.bow; CARRY.life = CARRY.staff; for (const k in CARRY) CARRY[k] = P({}, CARRY[k]);
  const REST = P({}, {});

  // ---- small habits of people with nothing in their hands: what they do while they wait, and how they talk ----
  const HABIT = {
    rest: {}, hips: { O: [-.29, 1.02, .07], L: [.29, 1.02, .07], pr: [-1, 0, -.35], pl: [1, 0, -.35], fr: [-.17, -.02], fl: [.17, .06] }, cross: { O: [.13, 1.2, .25], L: [-.12, 1.13, .28], pr: [-.9, -.7, .15], pl: [.9, -.7, .15], lean: -.03 }, back: { O: [-.06, .98, -.2], L: [.07, .96, -.21], pr: [-1, .1, -.5], pl: [1, .1, -.5], lean: -.02 },
    chin: { O: [-.05, 1.47, .2], L: [-.1, 1.17, .26], pr: [-.5, -1, .2], pl: [.9, -.7, .1], hx: -.06 }, scratch: { O: [-.12, 1.76, .06], pr: [-1, .3, .3], hx: .14, hy: .12 }, stretch: { O: [-.18, 1.94, -.04], L: [.18, 1.94, -.04], pr: [-1, .2, .1], pl: [1, .2, .1], lean: -.16, hx: -.22 }, wave: { O: [-.46, 1.74, .16], pr: [-.7, -.8, -.2], hy: 0 }, sky: { O: [-.1, 1.74, .22], pr: [-1, -.2, .2], hx: -.32, lean: -.06 }, dust: { O: [-.14, .92, .2], L: [.14, .92, .2], pr: [-.9, -.2, -.3], pl: [.9, -.2, -.3], lean: .16, hx: .3 }, talk: { O: [-.24, 1.16, .34], L: [.26, 1.08, .3], pr: [-.8, -.7, -.2], pl: [.8, -.7, -.2], lean: .04 },
  }, HABITS = Object.keys(HABIT).filter(k => !/rest|wave|talk/.test(k)); for (const k in HABIT) HABIT[k] = P({}, HABIT[k]);
  // b.npc: { talk: in conversation, look: how far to turn the head to somebody close by, or null }
  function habit(a, act, dt, b, T) {
    const n = b.npc, h = a.habit || (a.habit = { k: 'rest', t: Math.random() * 3, met: 0, side: 1, look: 0, lx: 0 }), kind = Math.abs(Math.sin(a.seed * 91.7)); if ((h.t -= dt) < 0) { h.side = -h.side; h.t = 2.6 + Math.random() * 3.6; h.k = h.k !== 'rest' && Math.random() < .6 ? 'rest' : HABITS[Math.floor((kind * .5 + Math.random() * .5) * HABITS.length) % HABITS.length]; if (h.k === 'stretch' || h.k === 'scratch' || h.k === 'dust') h.t = 1.9; h.want = (Math.random() - .5) * 1.3; h.wx = (Math.random() - .5) * .3; }
    if (n.look != null && !h.met && !n.talk && Math.random() < .5) { h.k = 'wave'; h.t = 1.7; h.met = 1; } if (n.look != null) h.met = 1; else if (h.met && Math.random() < dt * .05) h.met = 0; const k = n.talk ? 'talk' : h.k, p = { ...HABIT[k] }, w = T * 1.0 + a.seed * 5;
    if (k === 'talk') { // hands that say something, now one and then the other
      const u = Math.max(0, Math.sin(w * 1.7)), v = Math.max(0, Math.sin(w * 1.7 + 2.6)); p.O = [-.24 - u * .14, 1.02 + u * .3 + Math.sin(w * 5.3) * .035 * u, .28 + u * .12]; p.L = [.24 + v * .16, 1.0 + v * .28 + Math.sin(w * 4.7) * .035 * v, .26 + v * .12]; p.hx += Math.sin(w * 4.1) * .06 * (Math.sin(w * .9) > 0 ? 1 : .2); p.hy += Math.sin(w * 1.3) * .1; p.roll += Math.sin(w * .8) * .03; p.twist += (u - v) * -.1;
    } else if (k === 'wave') p.O = [p.O[0] + Math.sin(T * 11) * .09, p.O[1], p.O[2]]; else if (k === 'scratch') p.O = [p.O[0], p.O[1] + Math.sin(T * 17) * .018, p.O[2] + Math.cos(T * 17) * .015]; else if (k === 'dust') { p.O = [p.O[0], p.O[1] + Math.abs(Math.sin(T * 8)) * .09, p.O[2]]; p.L = [p.L[0], p.L[1] + Math.abs(Math.cos(T * 8)) * .09, p.L[2]]; }
    const near = n.look != null, e = 1 - Math.exp(-dt * (near ? 5 : 3)); h.look += ((near ? n.look : k === 'talk' ? 0 : h.want || 0) - h.look) * e; h.lx += ((near ? 0 : h.wx || 0) - h.lx) * e; p.hy += h.look; p.hx += h.lx; p.twist += h.look * .16;
    // weight on one leg, the other knee loose; now and then it changes over
    h.sx = (h.sx || 0) + (h.side - (h.sx || 0)) * (1 - Math.exp(-dt * 2.4)); const x = h.sx * (k === 'stretch' ? .3 : 1); p.sx = x * .045; p.roll += x * .035; const f = { fr: [p.fr[0] - .02, p.fr[1] + Math.max(0, x) * .12], fl: [p.fl[0] + .02, p.fl[1] + Math.max(0, -x) * .12] }; p.fr = f.fr; p.fl = f.fl; p.crouch += .012; h.key = k; return p;
  }

  // ---- bending limbs ----
  const t1 = V(), t2 = V(), t3 = V(), t4 = V(), m4 = new THREE.Matrix4(), q1 = Q(), q2 = Q();
  // turn limb g (with g.low at its end) so that the point at length b below the joint reaches p; pole says where the joint points
  function reach(g, p, pole, a, b, knee) {
    const d = t1.copy(p).sub(g.position), l = Math.min(a + b - .004, Math.max(Math.abs(a - b) + .03, d.length())); d.normalize();
    const c = (a * a + l * l - b * b) / (2 * a * l), u = t2.copy(pole).addScaledVector(d, -pole.dot(d)).normalize().multiplyScalar(Math.sqrt(Math.max(0, 1 - c * c))).addScaledVector(d, c); // towards the joint
    const y = t3.copy(u).negate(), z = t4.copy(d).addScaledVector(u, -d.dot(u)); if (z.lengthSq() < 1e-6) z.copy(pole).negate().addScaledVector(u, pole.dot(u)); z.normalize(); if (knee) z.negate(); const x = d.crossVectors(y, z); m4.makeBasis(x, y, z); g.quaternion.setFromRotationMatrix(m4);
    const bendBy = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - l * l) / (2 * a * b)))); g.low.rotation.set(knee ? bendBy : -bendBy, 0, 0);
  }
  const basis = (q, d, f) => { const y = t2.set(...d).normalize(), z = t3.set(...f); z.addScaledVector(y, -z.dot(y)).normalize(); return q.setFromRotationMatrix(m4.makeBasis(t4.crossVectors(y, z), y, z)); };

  // put a person in pose p. `free`: legs are already walking
  const target = V(), pole = V(), O = V(), D = V(), qt = Q(), inv = Q();
  function apply(a, p, free) {
    const b = a.body; b.rotation.set(p.lean, p.twist, p.roll, 'YXZ'); b.updateMatrix(); const c = a.robe ? p.crouch * .5 : p.crouch; b.position.copy(HIP).applyQuaternion(b.quaternion).negate().add(HIP); b.position.y -= c; b.position.z += p.dz; b.position.x += p.sx; inv.copy(b.quaternion).invert();
    const local = v => v.sub(b.position).applyQuaternion(inv), t = a.tool, two = t && p.o != null, bow = t && bowed(t.kind);
    if (!free) a.legs.forEach((g, i) => { g.position.y = .88 - c; g.position.z = p.dz; g.position.x = (i ? .098 : -.098) + p.sx; const f = i ? p.fl : p.fr; const w = a.robe ? .4 : 1; reach(g, target.set(f[0], .04, f[1] * w + p.dz * (1 - w)), pole.set(i ? .12 : -.12, 0, 1), THIGH, THIGH, true); }); else a.legs.forEach((g, i) => { g.position.y = .88; g.position.z = 0; g.position.x = (i ? .098 : -.098) + p.sx; });
    basis(qt, p.d, p.f); O.set(...p.O); D.set(...p.d).normalize();
    const h0 = target.copy(O); if (t && !bow) h0.addScaledVector(D, p.g); reach(a.arms[0], local(h0), pole.set(...p.pr), UP, LOW); if (two) h0.copy(O).addScaledVector(D, p.o); else h0.set(...p.L); reach(a.arms[1], local(h0), pole.set(...p.pl), UP, LOW);
    if (a.head) a.head.rotation.set(p.hx, p.hy, 0);
    if (t) { // the tool goes where the hand really is, so it never floats
      const s = bow ? 1 : 0, g = a.arms[s], hand = target.set(0, -LOW, 0).applyQuaternion(g.low.quaternion).add(t1.set(0, -UP, 0)).applyQuaternion(g.quaternion).add(g.position); t.quaternion.copy(inv).multiply(qt); t.position.copy(hand).addScaledVector(D.applyQuaternion(inv), bow ? 0 : -p.g);
      if (bow) string(a, t, p);
      if (a.twin) { const g = a.arms[1], y = p.d2 || [-p.d[0], p.d[1], p.d[2]]; a.twin.position.set(0, -LOW, 0).applyQuaternion(g.low.quaternion).add(t1.set(0, -UP, 0)).applyQuaternion(g.quaternion).add(g.position); a.twin.quaternion.copy(inv).multiply(basis(q2, y, [1, 0, .2])); }
    }
    // in a fight the shield faces the enemy
    if (a.shield && a.shield.visible) { const s = a.shield, g = a.arms[1]; if (p.guard) { q1.copy(g.quaternion).multiply(g.low.quaternion).invert(); s.quaternion.copy(q1).multiply(inv).multiply(q2.setFromEuler(new THREE.Euler(-.08, .25, 0))); s.position.set(0, -.2, 0).add(t1.set(0, 0, .1).applyQuaternion(s.quaternion)); } else { s.quaternion.setFromEuler(new THREE.Euler(0, 1.45, 0)); s.position.set(.08, -.12, .03); } }
    if (a.extra) a.extra.visible = p.extra > .5 || a.extra.always === true;
  }
  const stretch = (m, a, b) => { m.position.copy(a).add(b).multiplyScalar(.5); t1.copy(b).sub(a); m.scale.set(1, t1.length() || .001, 1); m.quaternion.setFromUnitVectors(t2.set(0, 1, 0), t1.normalize()); };
  // bow model: grip at 0, limbs along z, string on the +y side
  function string(a, t, p) {
    const [s0, s1, arrow] = t.parts, [ty, tz] = t.tip, n = V(0, ty, 0); if (p.draw > .001 || p.arrow > .5) { const g = a.arms[0]; const h = V(0, -LOW, 0).applyQuaternion(g.low.quaternion).add(V(0, -UP, 0)).applyQuaternion(g.quaternion).add(g.position).sub(t.position).applyQuaternion(q1.copy(t.quaternion).invert()); if (h.y > .2) n.copy(h); }
    else if (a.twang > 0) n.y += Math.sin(a.twang * 90) * .05 * a.twang * 3; stretch(s0, V(0, ty, -tz), n); stretch(s1, n, V(0, ty, tz)); arrow.visible = p.arrow > .5; arrow.position.copy(n); arrow.quaternion.setFromUnitVectors(V(0, 0, 1), V(0, .02, 0).sub(n).normalize());
  }

  // legs and arms while walking, the thing in the hand stays in its place and rides along
  function walk(a, p, s, c) {
    p.lean += .08; p.twist += -s * .1; p.hy += s * .08; p.crouch = Math.abs(c) * -.04 + .03; const sh = a.tool && /pick|axe|rod|great|maul/.test(a.tool.kind), bow = a.tool && bowed(a.tool.kind), k = sh ? .02 : a.tool && !bow ? .1 : .3, kl = bow ? .1 : .3;
    p.O = [p.O[0], p.O[1] + (sh ? 0 : Math.abs(s) * k * .25), p.O[2] - s * k]; p.L = [p.L[0], p.L[1] + Math.abs(s) * kl * .25, p.L[2] + s * kl]; if (a.tool && /^(staff|life|spear)$/.test(a.tool.kind)) { p.O[1] += Math.max(0, c) * .07; p.d = [0, 1, .1 - s * .12]; }
  }

  // everybody walks in their own way: long or short swing of the arms, stooped or upright, rolling hips
  function own(a, p, s, c, amp) {
    const r = i => { const x = Math.sin(a.seed * 37.3 + i * 12.9) * 43758.5; return x - Math.floor(x); }, sw = (.55 + r(1) * .7) * amp; p.lean += (r(2) - .35) * .14; p.roll += s * (.015 + r(3) * .05); p.sx = s * -.02 * (1 + r(3)); p.twist += -s * r(4) * .1; p.hx += Math.cos(a.phase * 2) * .03 * r(5) - (r(2) - .35) * .1; p.hy += Math.sin(a.phase * .19 + a.seed) * .35;
    if (!a.tool) { const q = Math.abs(s); p.O = [-.35 - r(6) * .06, .85 + q * .07 * sw, .1 - s * .32 * sw]; p.L = [.35 + r(6) * .06, .85 + q * .07 * sw, .1 + s * .32 * sw]; if (r(7) > .82) { p.O = HABIT.back.O; p.L = HABIT.back.L; p.pr = HABIT.back.pr; p.pl = HABIT.back.pl; } }
  }
  // wrists, fingers and ankles: a hand that holds nothing trails behind the arm, a foot stays flat and pushes off with the toes
  function ends(a, act, p, free, s, c, b, T) {
    const tool = a.tool && a.tool.kind; a.arms.forEach((g, i) => { if (!g.wrist) return; const holds = tool && (i === (bowed(tool) ? 1 : 0) || p.o != null || tool === 'dagger') || i && a.shield && a.shield.visible, up = Math.min(1, Math.max(0, ((i ? p.L : p.O)[1] - .95) * 3)), lag = free ? Math.cos(a.phase - .6) * (i ? .35 : -.35) : 0; if (holds) { g.wrist.rotation.set(0, 0, 0); g.fingers.rotation.set(-1.1, 0, 0); } else { g.wrist.rotation.set(lag - .12 + Math.sin(T * 1.3 + i * 2 + a.seed) * .05 + up * Math.sin(T * 3.1 + i) * .12, 0, (i ? 1 : -1) * up * .12); g.fingers.rotation.set(-.35 - lag * .5 + up * .2 + Math.sin(T * 1.9 + i * 1.7 + a.seed) * .1, 0, 0); } });
    a.legs.forEach((g, i) => { if (!g.foot) return; const flat = -(2 * Math.acos(Math.min(1, Math.abs(g.quaternion.w))) * Math.sign(g.quaternion.x * g.quaternion.w || 1) + g.low.rotation.x); if (free) { const u = a.phase + i * 3.14, q = Math.cos(u); g.foot.rotation.set(q > 0 ? .35 * q - Math.max(0, Math.sin(u)) * .3 : Math.max(-.5, Math.min(.5, flat)) + Math.max(0, -Math.sin(u)) * .35, 0, 0); } else { q1.copy(g.quaternion).multiply(g.low.quaternion).invert().multiply(q2.setFromEuler(E1.set(0, i ? .2 : -.2, 0))); g.foot.quaternion.identity().slerp(q1, .9); } });
  }
  const E1 = new THREE.Euler();

  // dancing: everybody on the same beat (so a whole ring moves as one), everybody with their own favourite steps
  function dance(a, T) {
    const q = T * 2.1, B = Math.floor(q), u = q - B, s = B % 2 ? 1 : -1, hop = Math.sin(u * Math.PI), step = (Math.floor(B / 8) + Math.floor(a.seed * 7)) % 4, w = Math.sin(q * Math.PI), h = { crouch: .1 - hop * .13, roll: w * .07, sx: w * .07, hy: w * .15 };
    if (step === 0) return P(REST, { ...h, O: [-.34 - hop * .08, 1.62 + hop * .2, .1], L: [.34 + hop * .08, 1.62 + hop * .2, .1], pr: [-1, -.2, 0], pl: [1, -.2, 0], fr: [-.16, s > 0 ? .2 * hop : 0], fl: [.16, s < 0 ? .2 * hop : 0] });
    if (step === 1) return P(REST, { ...h, twist: w * .55, O: [-.36, 1.1 + w * .25, .2 - w * .1], L: [.36, 1.1 - w * .25, .2 + w * .1], fr: [-.2, -.05 - w * .1], fl: [.2, -.05 + w * .1] });
    if (step === 2) return P(REST, { ...h, O: s > 0 ? [-.12, 1.86, .1] : [-.3, 1.02, .06], L: s > 0 ? [.3, 1.02, .06] : [.12, 1.86, .1], pr: [-1, 0, -.2], pl: [1, 0, -.2], twist: w * .3, fr: [-.14, s > 0 ? .3 * hop : 0], fl: [.14, s < 0 ? .3 * hop : 0] });
    const c = hop > .5 ? 1 : 0; return P(REST, { ...h, O: [-.05 - (1 - hop) * .24, 1.34 + hop * .1, .34], L: [.05 + (1 - hop) * .24, 1.34 + hop * .1, .34], lean: .05 * c, hx: -.1, fr: [-.22, s * .12], fl: [.22, -s * .12] });
  }
  // act: what the person does. b: { pre, post } seconds to and since the blow, swing 1..0, kind of craft, el/left for fishing, water [x, y, z], fresh
  function pose(a, act, dt, b, T) {
    const tool = a.tool && a.tool.kind; let p, free = false; let rate = 8.5, amp = 1, mood = ''; if (b.npc && act === 'walk') { const R = a.root.position, l = a.last || (a.last = [R.x, R.z]), v = Math.min(6, Math.hypot(R.x - l[0], R.z - l[1]) / Math.max(dt, .004)) / (a.g.scale.x || 1); a.last = [R.x, R.z]; a.speed = (a.speed ?? 1.7) + (v - (a.speed ?? 1.7)) * Math.min(1, dt * 6); amp = Math.min(1.05, Math.max(.45, .3 + a.speed * .22)); rate = a.speed * 1.87 / Math.sin(.62 * amp); } // steps as long as the way they go
    a.phase += dt * (act === 'walk' ? rate : 2); const s = Math.sin(a.phase), c = Math.cos(a.phase); let pre = b.pre, post = b.post;
    if (pre == null) { const beat = act === 'craft' ? .8 : 1.15, u = ((T + a.seed) / beat) % 1; if (/chop|mine|split|pluck|craft/.test(act)) { post = u * beat; pre = beat - post; } else if (b.swing > 0) { const k = (1 - b.swing) / 2.6; if (k < .13) { pre = .13 - k; post = 9; } else { pre = 9; post = k - .13; } } else pre = post = 9; }
    if (b.fresh && post < pre) { post = 9; pre = Math.max(pre, .5); } // the very first blow starts from rest, not from inside the tree
    if (post < .3) a.hit = 1; else if (a.hit && post > .5) { a.hit = 0; a.combo = (a.combo + 1) % 3; } // the next blow is a different one
    a.twang = post < .35 && bowed(tool) ? .35 - post : 0;
    if (act === 'chop') p = { ...blow(CHOP, pre, post) }; else if (act === 'mine' || act === 'split') p = { ...blow(MINE, pre, post) }; else if (act === 'pluck') p = { ...blow(PLUCK, pre, post) };
    else if (act === 'craft') {
      const w = T * 4.2; if (b.at === 'range') p = P(HOT, { extra: 0, O: [-.1 + Math.cos(w) * .08, 1.6, .5 + Math.sin(w) * .06], d: [.14 + Math.cos(w) * .14, -.8, .5 + Math.sin(w) * .1], f: [0, .4, .9], L: [.34, .98, .16], pl: [.9, .1, -.4], lean: .1, hx: -.12 });
      else if (b.at === 'lab') p = P(HOT, { O: [-.03 + Math.cos(w) * .035, 1.27 + Math.sin(w * .5) * .02, .5 + Math.sin(w) * .035], d: [.05 - Math.cos(w) * .14, -1, .08 - Math.sin(w) * .14], f: [0, 0, 1], L: [.13, 1.08, .5], lean: .16, hx: -.25, crouch: .02 });
      else if (tool === 'saw') p = sawing(pre, post, b.prog ?? .5);
      else p = { ...blow(HAMMER, pre, post) };
    } else if (act === 'fish') {
      const el = b.el ?? 5, left = b.left ?? 5, hold = P(ST, { O: [-.08, 1.0, .34], d: [.02, .5, .87], f: [0, -.87, .5], g: .05, o: -.17, lean: .04, hx: -.12 }), back = P(hold, { O: [-.2, 1.4, .16], d: [-.1, .9, -.45], f: [0, .45, .9], lean: -.08, twist: -.25, hy: .2 }), flick = P(hold, { O: [-.08, 1.1, .46], d: [0, .22, .97], f: [0, -.97, .22], lean: .14 }), pull = P(hold, { O: [-.1, 1.22, .24], d: [0, .92, .4], f: [0, -.4, .92], lean: -.16, crouch: .08 });
      p = el < .9 ? { ...at([[0, hold], [.35, back], [.42, back], [.58, flick, 'in'], [.9, hold]], el) } : left < .7 ? { ...at([[-.7, hold], [-.58, P(hold, { d: [.02, .3, .95], lean: .1 })], [-.5, P(hold, { d: [.02, .3, .95], lean: .1 })], [-.2, pull, 'out'], [0, pull]], -left) } : { ...hold }; p.d = [p.d[0], p.d[1] + Math.sin(T * 1.7) * .02, p.d[2]]; a.cast = el < .42 ? 0 : el < .72 ? (el - .42) / .3 : left < .25 ? Math.max(0, left / .25) : 1;
    } else if (act === 'fight' || act === 'aim' || act === 'cast') p = { ...(bowed(tool) ? blow(SHOOT, pre, post) : tool === 'cross' ? blow(XBOW, pre, post) : staffed(tool) ? blow(CAST, pre, post) : blow((STYLE[tool] || SWING)[a.combo], pre, post)), guard: 1 };
    else if (act === 'hang') { const u = Math.sin(T * 2.3 + a.seed * 9), w = Math.sin(T * 1.1 + a.seed * 5); p = P(REST, { O: [-.13 + u * .05, 1.76 + w * .05, .24], L: [.14 + u * .04, 1.8 - w * .05, .24], pr: [-1, -.3, .2], pl: [1, -.3, .2], hx: -.3, hy: w * .12, lean: -.03 }); }
    else if (act === 'dance') p = dance(a, T);
    else if (b.swing > 0) p = { ...blow((STYLE[tool] || SWING)[a.combo], pre, post), guard: 1 };
    else if (act === 'sleep') { p = P(REST, { O: [-.2, .98, .16], L: [.2, .98, .16], hx: 0 }); free = true; mood = 'bed'; }
    else if (b.npc && !tool && act !== 'walk') { p = habit(a, act, dt, b, T); mood = a.habit.key; }
    else { p = { ...(act === 'walk' && CARRY[tool + '-walk'] || CARRY[tool] || REST) }; if (act === 'walk') { free = true; walk(a, p, s, c); if (b.npc) own(a, p, s, c, amp); } else { p.hy += Math.sin(a.phase * .23) * .16; p.hx += Math.sin(a.phase * .4) * .04; p.O = [p.O[0], p.O[1] + s * .006, p.O[2]]; p.L = [p.L[0], p.L[1] + s * .006, p.L[2]]; } }
    if (!free) { p.crouch += s * .004 + .004; if (post < .17 && /chop|mine/.test(act)) { const k = (.17 - post) / .17 * .012; p.O = [p.O[0] + Math.sin(post * 160) * k, p.O[1] + Math.cos(post * 130) * k, p.O[2]]; } }
    if (a.flinch > 0) { a.flinch -= dt * 3.6; const k = Math.sin(Math.max(0, a.flinch) * Math.PI) * .2; p.lean -= k; p.dz -= k * .35; p.hx -= k * .6; }
    if (b.dy && /chop|mine|pluck/.test(act)) { const y = b.dy * (post < .3 || pre < .1 ? .8 : .3); p.O = [p.O[0], p.O[1] + y, p.O[2]]; if (y < 0) p.crouch -= y * .4; }
    // glide from one act into the next instead of jumping
    const key = act + tool + mood; if (key !== a.act) { if (a.act) a.from = snap(a); a.act = key; a.ease = 0; }
    if (act === 'sit') free = true; apply(a, p, free);
    if (act === 'sit' || act === 'sleep') a.legs.forEach((g, i) => { const k = act === 'sit' ? 1 : 0; g.rotation.set(-1.42 * k, 0, (i ? 1 : -1) * .06); g.low.rotation.x = 1.42 * k + .03; }); else if (free) a.legs.forEach((g, i) => { const u = a.phase + i * 3.14, k = a.robe ? .55 : 1; g.rotation.set(-Math.sin(u) * .62 * k * amp, 0, 0); g.low.rotation.x = Math.max(0, Math.cos(u)) * 1.05 * (.4 + amp * .6) * (a.robe ? .4 : 1) + .04; });
    ends(a, act, p, free, s, c, b, T); a.ease += dt * (/walk/.test(act) ? 7 : b.npc && !tool ? 2.6 : 5.5); if (a.from && a.ease < 1) glide(a, EASE.io(a.ease)); else a.from = null;
    if (a.line) line(a, act, b); trail(a, tool, pre, post);
    if (a.cape) a.cape.rotation.x = act === 'walk' ? .3 + s * s * .1 : .04 + Math.max(0, p.lean) * -.3 + Math.sin(T * 1.3) * .025 + (post < .4 ? post * .4 : 0);
    a.pose = p;
  }
  const bones = a => [a.body, a.head, ...a.arms, ...a.arms.map(g => g.low), ...a.legs, ...a.legs.map(g => g.low), ...(a.shield ? [a.shield] : []), ...(a.tool ? [a.tool] : [])];
  const snap = a => ({ tool: a.tool, l: bones(a).map(o => [o.position.clone(), o.quaternion.clone()]) });
  function glide(a, k) { const n = a.from.tool === a.tool ? 99 : a.shield ? 11 : 10; bones(a).forEach((o, i) => { const f = a.from.l[i]; if (!f || i >= n) return; o.position.lerpVectors(f[0], q1 && t1.copy(o.position), k); q2.copy(o.quaternion); o.quaternion.copy(f[1]).slerp(q2, k); }); }

  // ---- what is in the hands ----
  const lineM = new THREE.MeshBasicMaterial({ color: '#efe9da' }), cyl = r => new THREE.CylinderGeometry(r, r, 1, 4), free = o => o.traverse(m => { if (m.geometry) m.geometry.dispose(); });
  // own: villagers bring their own anvil or chopping block
  function wield(a, kind, tier = 0, col, own) {
    const key = kind ? kind + tier + (col || '') : ''; if (a.toolKey === key) return; a.toolKey = key;
    for (const n of ['tool', 'twin', 'extra', 'line', 'trail']) if (a[n]) { a[n].parent.remove(a[n]); free(a[n]); a[n] = null; } if (a.shield) a.shield.visible = !kind || kind === 'sword' || kind === 'maul'; if (a.quiver) a.quiver.visible = bowed(kind) || kind === 'cross'; if (!kind) return;
    const t = a.tool = new THREE.Group(); t.kind = kind; t.col = Models.tint(kind, tier); t.add(Models.mesh(Models.held(kind, tier, col))); a.body.add(t);
    if (kind === 'dagger') { a.twin = Models.mesh(Models.held(kind, tier, col)); a.body.add(a.twin); } if (bowed(kind)) { t.tip = kind === 'long' ? [.3, .86] : [.255, .66]; const m = [new THREE.Mesh(cyl(.006), lineM), new THREE.Mesh(cyl(.006), lineM), Models.mesh(Models.held('arrow', tier))]; t.parts = m; t.add(...m); }
    if (kind === 'hammer') { const x = a.extra = Models.mesh(Models.held('hot', tier)); a.g.add(x); if (own) { const o = Models.mesh(Models.held('anvil', tier)); x.add(o); } } if (own && kind === 'axe') { const x = a.extra = Models.mesh(Models.held('block', tier)); x.always = true; a.g.add(x); } if (kind === 'pestle') { const x = a.extra = Models.mesh(Models.held('mortar', tier)); a.g.add(x); }
    if (kind === 'rod') { const g = a.line = new THREE.Group(); g.parts = [new THREE.Mesh(cyl(.005), lineM), new THREE.Mesh(cyl(.005), lineM), Models.mesh(Models.held('float', tier))]; g.add(...g.parts); a.g.add(g); }
  }
  // fishing line: from the top of the rod to the float on the water, hanging through a little
  const tip = V(), fl = V(), mid = V();
  function line(a, act, b) {
    a.line.visible = act === 'fish'; if (act !== 'fish') return; a.body.updateMatrix(); a.tool.updateMatrix(); tip.set(0, 1.4, .1).applyMatrix4(a.tool.matrix).applyMatrix4(a.body.matrix); const w = b.water || [0, -.1, 2.1], k = a.cast ?? 1; fl.set(...w); if (k < 1) { mid.set(tip.x, tip.y - .45, tip.z + .1); fl.lerpVectors(mid, t3.set(...w), k); fl.y += Math.sin(k * Math.PI) * .7; } else fl.y += Math.sin(performance.now() / 420) * .02; mid.copy(tip).add(fl).multiplyScalar(.5); mid.y -= k < 1 ? .02 : .14; stretch(a.line.parts[0], tip, mid); stretch(a.line.parts[1], mid, fl); a.line.parts[2].position.copy(fl);
  }
  // a fading streak behind the edge of a blade while it comes down
  const N = 9, root = V(), end = V();
  function trail(a, tool, pre, post) {
    const len = { great: [.5, 1.4], dagger: [.14, .46], maul: [.5, .74], sword: [.35, .92], axe: [.5, .74], pick: [.5, .8] }[tool]; if (!len) return; const on = pre < .11 || post < .09 && /sword|great|dagger/.test(tool); let t = a.trail; if (!on && !(t && t.n > 0)) return;
    if (!t) { const g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); for (let i = 0; i < N - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); t = a.trail = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(a.tool.col).lerp(new THREE.Color('#ffffff'), .55), transparent: true, opacity: .4, side: THREE.DoubleSide, depthWrite: false })); t.frustumCulled = false; t.n = 0; t.l = []; a.g.add(t); }
    if (on) { a.body.updateMatrix(); a.tool.updateMatrix(); root.set(0, len[0], 0).applyMatrix4(a.tool.matrix).applyMatrix4(a.body.matrix); end.set(0, len[1], 0).applyMatrix4(a.tool.matrix).applyMatrix4(a.body.matrix); if (!t.n) t.l = []; t.l.unshift([root.x, root.y, root.z, end.x, end.y, end.z]); t.n = Math.min(N, t.l.length); t.l.length = t.n; } else { t.l.pop(); t.n = t.l.length; }
    t.visible = t.n > 1; if (!t.visible) return; const q = t.geometry.attributes.position; for (let i = 0; i < N; i++) q.array.set(t.l[Math.min(i, t.n - 1)], i * 6); q.needsUpdate = true; t.material.opacity = /sword|great|dagger/.test(tool) ? .38 : .2;
  }
  return { CARRY,  pose, wield, reach };
})();
