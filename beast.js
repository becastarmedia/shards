// How four-legged animals move. Paws stand on the ground and the legs bend to reach them, each with three joints;
// hips, chest, neck, head, jaw, ears and tail turn on their own and follow each other a little late.
// Lengths are in the animal's own size; h is the height of its hips. Turning by a positive angle around x points the nose down.
const Beast = (() => {
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = k => k * k * (3 - 2 * k), TAU = Math.PI * 2;
  // z, y: body; pitch, roll, yaw: whole body; hp hy: hips; cp cy: chest; np ny: neck; dp dy dr: head; jaw 0..1; ear: laid back; tp ty: tail; fz fy: front paws; bz by: hind paws; sx sy sz: the paw that strikes
  const BASE = { x: 0, z: 0, y: 0, pitch: 0, roll: 0, yaw: 0, hp: 0, hy: 0, cp: 0, cy: 0, np: 0, ny: 0, dp: 0, dy: 0, dr: 0, jaw: 0, ear: 0, tp: 0, ty: 0, fz: 0, fy: 0, bz: 0, by: 0, sx: 0, sy: 0, sz: 0 }, NAMES = Object.keys(BASE);
  const K = o => ({ ...BASE, ...o }), mix = (a, b, k) => { const r = {}; for (const n of NAMES) r[n] = a[n] + (b[n] - a[n]) * k; return r; };
  const at = (l, t) => { if (t <= l[0][0]) return { ...l[0][1] }; for (let i = 1; i < l.length; i++) if (t <= l[i][0]) { const k = (t - l[i - 1][0]) / (l[i][0] - l[i - 1][0]); return mix(l[i - 1][1], l[i][1], l[i][2] ? k * k : ease(k)); } return { ...l[l.length - 1][1] }; };
  // the stance of an animal that means it: low, head down, ears back, teeth bare
  const prowl = K({ y: -.08, pitch: .04, np: .34, dp: -.24, jaw: .22, ear: .8, tp: .12, fz: .05, bz: -.05 });
  const STRIKE = {
    // coil, leap, snap shut on the blow, shake, spring back
    bite: [[-.62, prowl], [-.24, K({ z: -.22, y: -.21, pitch: .02, hp: .16, cp: -.06, np: .5, dp: -.42, jaw: .3, ear: 1, tp: .35 })], [-.15, K({ z: -.26, y: -.23, hp: .2, cp: -.08, np: .52, dp: -.45, jaw: .34, ear: 1, tp: .4 })], [-.025, K({ z: .46, y: .08, pitch: -.24, hp: -.2, cp: .02, np: -.12, dp: -.02, jaw: 1, ear: 1, tp: -.35, fz: .72, fy: .32, bz: .04 }), 1], [.035, K({ z: .54, y: .02, pitch: -.1, hp: -.12, np: .08, dp: .24, jaw: .02, ear: 1, tp: -.2, fz: .72, fy: .14, bz: .22 })], [.13, K({ z: .5, y: -.08, pitch: .1, np: .22, dp: .16, jaw: .04, ear: 1, fz: .6, bz: .36 })], [.36, K({ z: .42, y: -.1, pitch: .07, np: .26, dp: .1, jaw: .06, ear: 1, tp: .1, fz: .5, bz: .32 })], [.52, K({ z: .16, y: .03, pitch: -.05, np: .2, dp: -.1, jaw: .3, ear: .9, tp: .3, fz: .24, fy: .16, bz: .12, by: .1 })], [.72, K({ ...prowl, y: -.14 })], [.95, prowl]],
    // rise on the hind legs and strike down with one paw
    swipe: [[-.66, prowl], [-.3, K({ z: -.12, y: -.18, hp: .1, np: .4, dp: -.35, jaw: .25, ear: 1, tp: .3 })], [-.14, K({ z: .1, y: .17, pitch: -.52, hp: .22, cp: -.12, np: .3, dp: .22, jaw: .7, ear: 1, tp: -.1, fz: .22, fy: .34, sx: .16, sy: .5, sz: .1 })], [0, K({ z: .4, y: -.02, pitch: -.12, cp: .1, np: .3, dp: .05, jaw: 1, ear: 1, tp: -.3, fz: .42, fy: .04, bz: .12, sx: -.2, sy: .12, sz: .42 }), 1], [.1, K({ z: .42, y: -.12, pitch: .12, np: .3, dp: 0, jaw: .6, ear: 1, fz: .42, bz: .2, sx: -.26, sy: 0, sz: .2 })], [.34, K({ z: .3, y: -.1, pitch: .06, np: .32, dp: -.1, jaw: .4, ear: 1, fz: .34, bz: .2 })], [.56, K({ z: .1, y: .02, np: .3, dp: -.15, jaw: .3, ear: 1, fz: .15, fy: .12, bz: .1, by: .08 })], [.9, prowl]],
    // head down, charge, and throw the tusks up
    gore: [[-.66, prowl], [-.24, K({ z: -.24, y: -.12, pitch: .12, np: .62, dp: .2, ear: 1, tp: -.4 })], [-.16, K({ z: -.28, y: -.14, pitch: .14, np: .66, dp: .24, ear: 1, tp: -.4 })], [-.02, K({ z: .5, y: -.04, pitch: .14, np: .66, dp: .24, jaw: .2, ear: 1, tp: -.6, fz: .6, fy: .12, bz: .3, by: .08 }), 1], [.08, K({ z: .58, y: .06, pitch: -.24, np: -.42, dp: -.36, jaw: .5, ear: .6, tp: -.6, fz: .62, fy: .2, bz: .42 })], [.26, K({ z: .5, y: -.03, pitch: .02, np: .1, jaw: .2, ear: .8, fz: .5, bz: .4 })], [.55, K({ z: .16, np: .3, ear: .8, fz: .2, fy: .1, bz: .1, by: .08 })], [.9, prowl]],
  };
  const LIMP = K({ y: -.34, np: .7, dp: .4, jaw: .5, ear: .6, tp: -.5, fz: .2, bz: -.2 });

  const t1 = V(), t2 = V(), foot = V(), hock = V(), pole = V(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), X = V(1, 0, 0), m4 = new THREE.Matrix4();
  // walk: left hind, left front, right hind, right front; trot: opposite pairs. Order here: right front, left front, left hind, right hind
  const WALK = [.75, .25, 0, .5], TROT = [1, .5, 0, .5];

  function pose(a, act, dt, b, T, ground) {
    const q = a.beast, h = q.h, R = a.root.position, size = a.g.scale.x || 1; if (!a.st) { a.st = { ...BASE }; a.at = [R.x, R.z]; a.v = a.w = a.cyc = 0; a.tail = [0, 0, 0]; a.tv = [0, 0, 0]; a.look = [0, 0]; a.lt = 0; a.me = Math.random() * 9; a.feet = q.legs.map(() => V()); a.side = 1; }
    const t = T + a.me, step = Math.hypot(R.x - a.at[0], R.z - a.at[1]); a.at = [R.x, R.z]; const now = step > 1.5 || act !== 'walk' ? 0 : step / Math.max(dt, .004) / size; a.v += (now - a.v) * Math.min(1, dt * 9);
    const w = a.w += ((a.v > .12 ? 1 : 0) - a.w) * Math.min(1, dt * 9), run = clamp((a.v - 1.7) / 1.3, 0, 1), A = h * (.74 + .5 * run), duty = .64 - .16 * run; a.cyc = (a.cyc + dt * a.v * duty / A) % 1; const c = a.cyc * TAU;
    const fight = act === 'fight' || b.pre != null; let p, rate = 11;
    if (b.fall) { p = { ...LIMP }; rate = 9; } else if (fight && w < .5) {
      p = { ...prowl }; const pre = b.pre ?? 9, post = b.post ?? 9, l = STRIKE[q.style]; if (pre < -l[0][0]) { p = at(l, -pre); rate = 40; } else if (post < l[l.length - 1][0]) { p = at(l, post); rate = 40; if (post < .06) a.done = 1; if (post > .07 && post < .36 && q.style === 'bite') { const k = Math.sin((post - .07) / .29 * Math.PI); p.dy += Math.sin(post * 40) * .5 * k; p.ny += Math.sin(post * 40 - .7) * .3 * k; p.dr += Math.cos(post * 40) * .3 * k; p.cy += Math.sin(post * 40 - 1.4) * .08 * k; } }
      if (post > 1 && a.done) { a.done = 0; a.side = -a.side; }
      // between bites it never stands still: weight from paw to paw, eyes on you
      if (post > .8 && pre > .5) { const s = Math.sin(t * 2.1); p.x += s * .05; p.roll += s * .04; p.cy += s * .07; p.hy -= s * .08; p.ny -= s * .1; p.y += Math.sin(t * 4.2) * .014; p.jaw += Math.max(0, Math.sin(t * 9)) * .08; p.step = (t * .67) % 1; }
    } else if (b.swing > 0) { const k = 1 - b.swing; p = at(STRIKE[q.style], k < .4 ? -.25 + k / .4 * .25 : (k - .4) * .9); rate = 40; } else {
      p = { ...BASE }; if ((a.lt -= dt) < 0) { const r = Math.random(); a.sniff = r < .3 && w < .3 ? 1 : 0; a.look = a.sniff ? [(Math.random() - .5) * .5, 0] : [(Math.random() - .5) * 1.5, (Math.random() - .5) * .3]; a.lt = 1.2 + Math.random() * 2.6; }
      const o = 1 - w * .75; p.ny += a.look[0] * .5 * o; p.dy += a.look[0] * .6 * o; p.dp += a.look[1] * o; p.dr += a.look[0] * .15 * o; p.y += Math.sin(t * 2) * .006; p.tp += Math.sin(t * .7) * .1; p.x += Math.sin(t * .5) * .02 * o; p.hy += Math.sin(t * .5) * .05 * o;
      if (a.sniff && w < .4) { p.np += .85; p.dp += .15 + Math.sin(t * 13) * .04; p.cp += .1; p.y -= .04; p.jaw += .04; p.ny += Math.sin(t * 1.7) * .16; } else p.jaw += Math.max(0, Math.sin(t * .4)) * (.12 + Math.sin(t * 11) * .05); // panting
      p.ear += Math.max(0, Math.sin(t * 1.3 + 1) - .93) * 9;
    }
    // walking: shoulders and hips swing against each other, the head stays calm
    if (w > .02) { const s = Math.sin(c), s2 = Math.sin(c * 2 + .6), k = w; p.y += (s2 * .018 * (1 + run) - .02 * run) * k; p.pitch += Math.sin(c * 2 + 1.6) * .03 * (1 + run) * k; p.roll += s * .035 * k; p.hy += s * .13 * (1 - run * .5) * k; p.cy -= s * .1 * (1 - run * .5) * k; p.cp += s2 * .04 * run * k; p.ny += s * .07 * k; p.np += (.12 + run * .12 + Math.sin(c * 2) * .05) * k; p.dp -= (.08 + run * .1 + Math.sin(c * 2 - .3) * .05) * k; p.ear += run * .5 * k; p.tp += run * .5 * k; p.jaw += run * .3 * k; }
    // a hit: the head snaps aside, the body gives way and one paw comes up
    let f = 0; if (a.flinch > 0) { if (!a.hurt) { a.hurt = 1; a.hs = Math.random() < .5 ? 1 : -1; } a.flinch -= dt * 2.7; f = Math.sin(Math.pow(clamp(1 - a.flinch, 0, 1), .55) * Math.PI); const s = a.hs; rate = 34; p.z -= .2 * f; p.y -= .1 * f; p.yaw += s * .2 * f; p.roll += s * .16 * f; p.cy += s * .2 * f; p.hy -= s * .16 * f; p.ny += s * .55 * f; p.dy += s * .4 * f; p.dr += s * .4 * f; p.np -= .25 * f; p.jaw = Math.max(p.jaw, .75 * f); p.ear = 1; p.tp -= .4 * f; p.bz -= .1 * f; } else a.hurt = 0;

    const S = a.st, k = 1 - Math.exp(-dt * rate); for (const n of NAMES) S[n] += (p[n] - S[n]) * k;
    // ground under the paws
    const cy = Math.cos(a.yaw), sy = Math.sin(a.yaw), G = (x, z) => ground ? clamp((ground(R.x + (x * cy + z * sy) * size, R.z + (z * cy - x * sy) * size) - R.y) / size, -.3, .3) : 0, gf = b.fall ? 0 : G(0, .35), gb = b.fall ? 0 : G(0, -.35), slope = Math.atan2(gb - gf, .7); a.slope = (a.slope || 0) + (slope - (a.slope || 0)) * Math.min(1, dt * 8);
    const B = a.body; B.rotation.set(S.pitch + a.slope * .85, S.yaw, S.roll, 'YXZ'); B.position.set(S.x, h * .97 + S.y * h / .64 + (gf + gb) / 2, S.z);
    q.hips.rotation.set(S.hp, S.hy, -S.roll * .3); q.chest.rotation.set(S.cp, S.cy, S.roll * .4); const br = 1 + Math.sin(t * (fight ? 5 : 2.2)) * .018; q.chest.scale.set(br, br, 1);
    q.neck.rotation.set(S.np - a.slope * .5, S.ny, 0); a.head.rotation.set(S.dp, S.dy, S.dr, 'YXZ'); q.jaw.rotation.x = S.jaw * .62; q.ears.forEach((e, i) => { const s = i ? 1 : -1, tw = Math.max(0, Math.sin(t * (1.1 + i * .37) + i * 2) - .96) * 12; e.rotation.set(-S.ear * .85 - tw * .3, 0, -s * (S.ear * .25 + tw * .4)); });
    // the tail is dragged along by the hips, one part after the other
    const pull = -S.hy * 1.6 - S.yaw * 1.5 + S.ty + Math.sin(t * (fight ? 3.1 : 1.6)) * (fight ? .12 : .2) + Math.sin(c - .8) * .25 * w; q.tail.forEach((g, i) => { const want = i ? a.tail[i - 1] * .9 : pull; a.tv[i] += ((want - a.tail[i]) * 90 - a.tv[i] * 11) * Math.min(dt, .03); a.tail[i] += a.tv[i] * Math.min(dt, .03); g.rotation.set(q.droop[i] + S.tp * (i ? .45 : 1) - S.hp * (i ? 0 : .7), a.tail[i], 0); });

    B.updateMatrix(); q.hips.updateMatrix(); q.chest.updateMatrix();
    q.legs.forEach((l, i) => {
      const front = i < 2, s = i === 0 || i === 3 ? -1 : 1, part = front ? q.chest : q.hips; l.u.position.copy(l.at).applyMatrix4(part.matrix).applyMatrix4(B.matrix);
      // where this paw goes: on the ground passing under the body, or through the air to its next place
      const u = (a.cyc + WALK[i] + (TROT[i] - WALK[i]) * run) % 1; let fz = 0, fy = 0, curl = 0; if (u < duty) { const g = u / duty; fz = A * (.5 - g); curl = Math.max(0, g - .72) * 1.9; } else { const g = (u - duty) / (1 - duty); fz = A * (ease(g) - .5); fy = Math.sin(g * Math.PI) * h * (.2 + .1 * run); curl = .53 + Math.sin(g * Math.PI) * .75 - g * .6; }
      foot.set(s * q.wide * (1 - run * .35), fy * w, l.stand + fz * w); curl *= w; foot.z += front ? S.fz * h / .64 : S.bz * h / .64; const up = front ? S.fy : S.by; foot.y += up * h / .64; curl += up * 1.6;
      if (front && (s === a.side) && q.style === 'swipe') { foot.x -= s * -S.sx; foot.y += S.sy; foot.z += S.sz; curl += S.sy * 1.1; } if (f && front && s === a.hs) { foot.y += f * .2 * h; curl += f; }
      // restless paws while it waits for its moment
      if (p.step != null && w < .1) { const g = (p.step + [0, .5, .75, .25][i]) % 1; if (g < .2) { const e = Math.sin(g / .2 * Math.PI); foot.y += e * .1 * h; curl += e * .6; } }
      if (b.fall) { foot.x += s * -.02; foot.y += .12; curl += .7; } foot.y += b.fall ? 0 : G(foot.x, foot.z);
      if (!a.feet[i].lengthSq()) a.feet[i].copy(foot); a.feet[i].lerp(foot, 1 - Math.exp(-dt * (w > .5 ? 40 : Math.max(rate, 14)))); foot.copy(a.feet[i]);
      // the last bone stands on the paw: upright in front, slanting back to the heel behind
      const lean = (front ? .06 : -.42) + curl * (front ? 1 : .8); hock.set(0, Math.cos(lean) * l.c, front ? -Math.sin(lean) * l.c * -.2 - Math.sin(curl) * l.c * .8 : -Math.abs(Math.sin(front ? 0 : .42 + curl * .8)) * l.c).add(foot);
      Anim.reach(l.u, hock, pole.set(s * .08, 0, front ? -1 : 1), l.a, l.b, !front); qa.copy(l.u.quaternion).multiply(l.u.low.quaternion).invert(); t1.copy(foot).sub(t2.set(0, 0, 0)); // where the bone really starts, when the leg is too short to reach
      const y = t1.copy(hock).sub(foot).normalize(), x = t2.copy(X).addScaledVector(y, -y.x).normalize(), z = pole.crossVectors(x, y); qb.setFromRotationMatrix(m4.makeBasis(x, y, z)); l.p.quaternion.copy(qa).multiply(qb); l.toe.rotation.x = -Math.atan2(z.y, z.z) * -1 * .85 + curl * .35;
    });
  }
  return { pose };
})();
