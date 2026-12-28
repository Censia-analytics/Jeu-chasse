// Chute d'un animal : le tronc est un solide qui heurte le sol, roule et glisse ; les pattes et la tête sont inertes et suivent.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './fx.js';

const V3 = THREE.Vector3, Qt = THREE.Quaternion, UP = new V3(0, 1, 0), X1 = new V3(1, 0, 0);
const a = new V3(), b = new V3(), c = new V3(), d = new V3(), u = new V3(), q0 = new Qt(), q1 = new Qt(), q2 = new Qt(), qi = new Qt(), e1 = new THREE.Euler();
const G = 12, H = 1 / 180;
const turn = (v, z) => { const s = Math.sin(z), k = Math.cos(z), x = v.x; v.x = x * k - v.y * s; v.y = x * s + v.y * k; return v; };

export class Chute {
  /** o : vel (m/s, monde), sty, n (tours), side (côté où il se couche), sol(x,z) → hauteur, troncs [[x,z,r]], freine */
  constructor(cr, o) {
    const s = this.s = cr.scale, sp = cr.spec, J = cr.J, [x0, yc, x1, w] = sp.body; this.cr = cr; this.o = o; this.sty = o.sty || 'pose'; this.side = o.side ?? cr.side; this.sol = o.sol || (() => 0); this.troncs = o.troncs || [];
    this.cm = new V3((x0 + x1) / 2, yc, 0); this.L = (x1 - x0) * s; this.w = w * s; this.t = 0; this.chocs = []; this.calme = 0; this.tours = 0;
    const root = cr.root; root.updateMatrixWorld(true); this.Q = root.getWorldQuaternion(new Qt()); this.yaw = root.rotation.y;
    // assiette du corps au moment du coup
    const tp = cr.bones.pelvis.rotation.z * .5 + (cr.bones.pelvis.rotation.z + cr.bones.loin.rotation.z + cr.bones.chest.rotation.z) * .5; this.Q.multiply(q0.setFromAxisAngle(a.set(0, 0, 1), tp));
    const by = cr.bones.pelvis.position.y - J.pelvis[1] + Math.sin(tp) * (this.cm.x - J.pelvis[0]); this.X = root.localToWorld(new V3(this.cm.x, yc + by, 0));
    this.V = (o.vel || new V3()).clone(); this.W = new V3(); const h = sp.h * s; this.h = h; const v = Math.hypot(this.V.x, this.V.z); this.v0 = v;
    // inerties par unité de masse, axes du corps
    this.I = new V3(.62 * this.w * this.w, (this.L * this.L / 9 + this.w * this.w * .4), (this.L * this.L / 9 + this.w * this.w * .4));
    // points de contact : flancs et ligne du dos / du ventre, arqués quand il se roule en boule
    this.P = []; for (const [f, r] of [[-.02, .92], [.33, 1], [.67, 1], [1.02, .95]]) for (const y of [-.32, .32]) this.P.push({ x: lerp(x0, x1, f) - this.cm.x, y: y * w, f: f * 2 - 1, r: w * r * .82 * s, p: new V3() });
    if (sp.cou > 0 || cr.kind === 'boar') this.P.push({ x: J.head[0] + w * .25 - this.cm.x, y: (J.head[1] - yc) * .8, f: 1.1, r: w * .55 * s, p: new V3() }); // cou court : la tête encaisse avec le corps
    // tonus : ce qui le porte encore après le coup, avant et arrière, en secondes
    const run = v > 2, T = Math.sqrt(h), K = { foudre: [0, .02], roule: [.02, .30], culbute: [0, .38], vrille: [.05, .10], assis: [.75, .02], pose: [.16, .34], couche: [.42, .3] }[this.sty] || [.1, .1]; this.ton = [K[0] * T, K[1] * T];
    const fwd = a.copy(X1).applyQuaternion(this.Q), lat = b.set(0, 0, 1).applyQuaternion(this.Q), sd = this.side;
    if (run) { const k = v / Math.max(.25, .55 * this.L); if (this.sty === 'roule') this.W.addScaledVector(lat, -k * .55).addScaledVector(fwd, sd * 1.2); else if (this.sty === 'culbute') { this.W.addScaledVector(lat, -k * .80); this.V.y += .6 + .14 * v; } else if (this.sty === 'vrille') { this.W.addScaledVector(UP, sd * 4.2 / T).addScaledVector(fwd, sd * 5 / T); this.V.y += .6; } else if (this.sty === 'foudre') this.W.addScaledVector(lat, -k * .22).addScaledVector(UP, sd * .8); else this.W.addScaledVector(lat, k * .10); }
    else this.W.addScaledVector(fwd, sd * (this.sty === 'assis' ? .25 : .55) / T);
    if (o.coup) this.V.addScaledVector(o.coup, 1);
    this.reste = this.sty === 'roule' || this.sty === 'culbute' || this.sty === 'vrille' ? (o.n ?? 1) * Math.PI * 2 : 0;
    this.curl = 0; this.curlV = 0; this.yc = 0;
    // membres : le boulet de chaque patte et le bout du nez sont des points lestés
    cr.root.updateMatrixWorld(true); this.pied = []; const vb = this.V;
    for (let i = 0; i < 4; i++) { const hind = i < 2, sd2 = i % 2 ? 'R' : 'L', k = hind ? 'H' : '', S = J[k + 'S'], F = J[k + 'F'], zz = J.legz[hind ? 1 : 0] * (i % 2 ? -1 : 1), len = Math.hypot(J[k + 'E'][0] - S[0], J[k + 'E'][1] - S[1]) + Math.hypot(J[k + 'K'][0] - J[k + 'E'][0], J[k + 'K'][1] - J[k + 'E'][1]) + Math.hypot(F[0] - J[k + 'K'][0], F[1] - J[k + 'K'][1]); this.pied.push({ hind, s: sd2, S, F, z: zz, len: len * .97, rest: Math.hypot(F[0] - S[0], F[1] - S[1]), p: cr.bones[(hind ? 'HH' : 'FH') + sd2].getWorldPosition(new V3()), v: vb.clone().add(new V3((Math.random() - .5) * 2, Math.random() * 1.2, (Math.random() - .5) * 2)), ang0: Math.atan2(F[0] - S[0], S[1] - F[1]) }); }
    this.nd = new V3(J.head[0] - J.neck1[0], J.head[1] - J.neck1[1], 0); this.nl = this.nd.length(); this.nd.normalize(); this.nez = { p: cr.bones.head.getWorldPosition(new V3()), v: vb.clone() }; this.lourd = cr.o.antlers !== false && cr.kind === 'stag' ? 1.5 : /mouflon|buffle/.test(cr.kind) ? 1.25 : 1;
    // pose de départ, pour enchaîner sans à-coup
    this.avant = {}; for (const n in cr.bones) this.avant[n] = cr.bones[n].quaternion.clone(); this.pelv0 = cr.bones.pelvis.position.clone(); this.tl0 = cr.tilt.quaternion.clone(); this.reste0 = Math.max(.01, this.reste); this.plan();
    this.lie(0);
  }
  plan() { const x = this.X.x, z = this.X.z, k = .35; this.h0 = this.sol(x, z); this.hx = x; this.hz = z; this.gx = (this.sol(x + k, z) - this.sol(x - k, z)) / (2 * k); this.gz = (this.sol(x, z + k) - this.sol(x, z - k)) / (2 * k); this.N = (this.N || new V3()).set(-this.gx, 1, -this.gz).normalize(); }
  haut(p) { return (p.y - this.h0 - (p.x - this.hx) * this.gx - (p.z - this.hz) * this.gz) * this.N.y; }
  /** Vitesse angulaire produite par un moment m (repère monde). */
  inv(m, out) { return out.copy(m).applyQuaternion(qi).divide(this.I).applyQuaternion(this.Q); }
  pousse(r, j) { this.V.add(j); this.W.add(this.inv(c.crossVectors(r, j), d)); }
  step(dt) {
    if (this.fini) return; dt = Math.min(dt, .06); if (dt < 1e-6) return; this.t += dt; this.chocs.length = 0; this.plan(); this.imp = 0; const n = Math.ceil(dt / H); for (let i = 0; i < n; i++) this.sub(dt / n); // le pas suit le ralenti
    if (this.imp > .55 && this.t - (this.tc ?? -1) > .085) { this.tc = this.t; this.chocs.push(Math.min(1, this.imp / 4.5)); }
    this.lie(dt);
    const cr = this.cr, v = Math.hypot(this.V.x, this.V.y, this.V.z); if (v < .16 && this.W.length() < .35 && this.t > .5) this.calme += dt; else this.calme = 0;
    cr.dead = clamp(this.t / (this.t + .6), .001, .95); if (cr.tb) cr.tb.p = this.reste0 > .02 ? 1 - this.reste / this.reste0 : clamp(this.t); this.couche = this.t > .3 && this.reste <= 0 && v < 1.2;
    if (this.calme > .30 || this.t > (this.o.long ? 12 : 7)) { this.fini = true; cr.dead = 1; cr.tb = null; cr.fige = true; }
  }
  sub(h) {
    const { X, V, W, Q, N, s, w } = this; qi.copy(Q).invert(); V.y -= G * h; const vh = Math.hypot(V.x, V.z), alt = this.haut(X);
    // les pattes qui portent encore
    for (let i = 0; i < 2; i++) { const k = smooth(this.ton[i], this.ton[i] * .35, this.t); if (k <= 0) continue; const x = (i ? -.42 : .42) * this.L; a.set(x, 0, 0).applyQuaternion(Q); const want = this.cm.y * s * (.98 - .35 * smooth(0, this.ton[i], this.t)), y = this.haut(b.copy(X).add(a)); if (y < want) { u.copy(W).cross(a).add(V); const f = clamp((want - y) * 90 - u.y * 9, 0, G * 1.7) * .5 * k * h; this.pousse(a.clone(), b.set(0, f, 0)); } }
    // il se met en boule en roulant, puis se détend
    const cw = this.reste > 0 && this.t > .05 ? (this.sty === 'vrille' ? .35 : 1) : 0; this.curlV += ((cw - this.curl) * 90 - this.curlV * 13) * h; this.curl += this.curlV * h;
    const cu = this.curl * (this.cr.kind === 'boar' ? .42 : .55); let touche = 0;
    for (const p of this.P) {
      const an = -cu * p.f * .9; a.set(p.x * (1 - .13 * this.curl) * s, (p.y - Math.abs(p.x) * Math.abs(p.f) * cu * .55) * s, 0); a.applyQuaternion(Q); b.copy(X).add(a); const pen = p.r - this.haut(b); if (pen <= 0) continue; touche++;
      const r = p.p.copy(a).addScaledVector(N, -p.r); u.copy(W).cross(r).add(V); const un = u.dot(N); X.addScaledVector(N, pen * .18);
      const kn = 1 + r.clone().cross(N).dot(this.inv(a.crossVectors(r, N), d).clone()); const rest = un < -1.2 ? (this.o.long ? .30 : .13) : 0, jn = Math.max(0, -(1 + rest) * un) / kn; if (jn <= 0) continue; if (jn > this.imp) this.imp = Math.max(this.imp, -un * Math.min(1, jn * 2.2));
      u.addScaledVector(N, -un); const ut = u.length(); if (ut < 1e-4) { this.pousse(r.clone(), a.copy(N).multiplyScalar(jn)); continue; } u.multiplyScalar(1 / ut); const kt = 1 + r.clone().cross(u).dot(this.inv(a.crossVectors(r, u), d).clone()), mu = this.reste > 0 ? (this.o.long ? .15 : .28) : .62, jt = Math.min(mu * jn, ut / kt); this.pousse(r.clone(), a.copy(N).multiplyScalar(jn).addScaledVector(u, -jt));
    }
    // l'élan entretient la culbute : le sol qui défile fait tourner le corps
    if (this.reste > 0) {
      const ax = a.set(N.y * V.z - N.z * V.y, N.z * V.x - N.x * V.z, N.x * V.y - N.y * V.x), l = ax.length(); if (l > .01) ax.multiplyScalar(1 / l); const cur = W.dot(ax), tonneau = this.sty === 'vrille', R = tonneau ? w * 1.45 : .36 * this.L + .35 * w, want = Math.min(vh / R, tonneau ? 15 : 13); const g = this.t > .06 ? 1 - Math.exp(-h * (touche ? 11 : 3)) : 0; W.addScaledVector(ax, Math.max(0, want - cur) * g); this.reste -= Math.max(0, cur) * h; this.tours += Math.max(0, cur) * h;
      b.set(tonneau ? 1 : 0, 0, tonneau ? 0 : 1).applyQuaternion(Q); const m = b.dot(ax), sg = m >= 0 ? 1 : -1; c.crossVectors(b.multiplyScalar(sg), ax); W.addScaledVector(c, h * (tonneau ? 34 : 16)); // l'axe de rotation se met en travers de la course
      if (touche && vh > .5) { const e = Math.max(.5, vh - (this.o.long ? .7 : this.sty === 'culbute' ? 3.8 : 2.2) * h) / vh; V.x *= e; V.z *= e; }
      if (this.o.long) { if (vh > 12) { V.x *= 12 / vh; V.z *= 12 / vh; } if (vh < 1.3 && this.t > 1 || this.t > 8) { this.reste = 0; this.tf = this.t; } } else if (vh < 1.1 && this.t > .5 || this.t > 4) this.reste = 0;
    } else if (this.t > .22 || this.sty === 'foudre') { // il finit couché sur le flanc
      const bas = smooth(this.cm.y * s * 1.05, w * 1.1, alt); b.set(0, 0, 1).applyQuaternion(Q); const z = b.dot(N); const sg = this.sg ?? (Math.abs(z) > .1 ? Math.sign(z) : -this.side); if (Math.abs(z) > .7) this.sg ??= sg; c.crossVectors(b.multiplyScalar(sg), N); if (c.lengthSq() < .02 && z * sg < 0) c.copy(X1).applyQuaternion(Q).multiplyScalar(.3); W.addScaledVector(c, h * (40 + 70 * smooth(.3, .8, z * sg)) * bas / Math.max(.6, Math.sqrt(this.h)));
      if (touche) { const k = Math.exp(-h * (3 + 5 * smooth(2.5, .4, vh))); W.multiplyScalar(k); b.copy(X1).applyQuaternion(Q); W.addScaledVector(b, -W.dot(b) * (1 - Math.exp(-h * 10))); if (vh < 1.6) { V.x *= Math.exp(-h * 3); V.z *= Math.exp(-h * 3); } const tt = this.tf ? this.t - this.tf + 1.8 : this.t; if (tt > 2.6) { const e = Math.exp(-h * 6 * (tt - 2.6)); W.multiplyScalar(e); V.x *= e; V.z *= e; } }
    }
    const wl = W.length(); if (wl > 17) W.multiplyScalar(17 / wl);
    for (const [tx, tz, tr] of this.troncs) { const dx = X.x - tx, dz = X.z - tz, D = Math.hypot(dx, dz), m = tr + w * 1.25; if (D < m && D > .01) { const nx = dx / D, nz = dz / D, vn = V.x * nx + V.z * nz; X.x = tx + nx * m; X.z = tz + nz * m; if (vn < 0) { V.x -= nx * vn * 1.25; V.z -= nz * vn * 1.25; W.y += (V.x * nz - V.z * nx) * .8 / this.L; W.multiplyScalar(.7); this.reste *= .3; this.imp = Math.max(this.imp, -vn * .9); } } }
    X.addScaledVector(V, h); const an = W.length() * h; if (an > 1e-6) Q.premultiply(q0.setFromAxisAngle(a.copy(W).normalize(), an)).normalize();
    this.membres(h);
  }
  /** Angles de la colonne : bassin, rein, poitrail (dans le plan du corps). */
  dos() { const k = this.curl, B = this.cr.kind === 'boar' || this.cr.spec.stiff ? .75 : 1; return [.62 * k * B, 0, -.62 * k * B]; }
  hanche(f, out) { const J = this.cr.J, [ap, , ac] = this.dos(), lo = J.loin, j = f.hind ? lo : J.chest; out.set(f.S[0] - j[0], f.S[1] - j[1], 0); if (f.hind) turn(out, ap); else turn(out, ac); return out.add(c.set(j[0] - this.cm.x, j[1] - this.cm.y, f.z)); }
  membres(h) {
    const { X, Q, N, s } = this; qi.copy(Q).invert(); const rig = this.t < .8 && this.sty !== 'foudre' ? smooth(.8, .1, this.t) : 0;
    for (let i = 0; i < 4; i++) {
      const f = this.pied[i], S = this.hanche(f, u); f.v.y -= G * h; const k = Math.exp(-h * .9); f.v.multiplyScalar(k); if (rig) { const w0 = 13 / Math.sqrt(this.h); a.set(Math.sin(this.t * w0 + i * 1.9) * 26 * rig * h * Math.sqrt(this.h), 0, 0).applyQuaternion(Q); f.v.add(a); }
      a.copy(f.p); f.p.addScaledVector(f.v, h);
      // dans le repère du corps : longueur et débattement de la patte
      for (let it = 0; it < 2; it++) {
        b.copy(f.p).sub(X).applyQuaternion(qi).multiplyScalar(1 / s).sub(S); let l = b.length() || 1e-3, ang = Math.atan2(b.x, -b.y), z = Math.asin(clamp(b.z / l, -1, 1)); const sgn = f.z > 0 ? 1 : -1, plie = 1 - clamp(l / f.len);
        ang = clamp(ang, f.hind ? -1.15 : -1.25, f.hind ? 1.25 : 1.45); z = clamp(z * sgn, -.42, .62) * sgn; l = clamp(l, f.len * .42, f.len * .985);
        // le ventre et l'autre patte gardent leur place
        const pl = Math.cos(z) * l; b.set(Math.sin(ang) * pl, -Math.cos(ang) * pl, Math.sin(z) * l); b.add(S).multiplyScalar(s).applyQuaternion(Q).add(X); f.p.copy(b); const y = this.haut(f.p), r = .05 * s + .02; if (y < r) { f.p.addScaledVector(N, r - y); f.sol = 1; } else f.sol = 0;
      }
      f.v.copy(f.p).sub(a).multiplyScalar(1 / h); if (f.sol) { const vn = Math.max(0, f.v.dot(N)); f.v.addScaledVector(N, -f.v.dot(N)).multiplyScalar(Math.exp(-h * 14)).addScaledVector(N, Math.min(vn, .3)); } const vl = f.v.length(); if (vl > 16) f.v.multiplyScalar(16 / vl);
    }
    // tête
    const J = this.cr.J, z = this.nez, [, , ac] = this.dos(); u.set(J.neck1[0] - J.chest[0], J.neck1[1] - J.chest[1], 0); turn(u, ac).add(c.set(J.chest[0] - this.cm.x, J.chest[1] - this.cm.y, 0)); this.cou = (this.cou || new V3()).copy(u); z.v.y -= G * h; z.v.multiplyScalar(Math.exp(-h * 1.5)); a.copy(z.p); z.p.addScaledVector(z.v, h); const R = this.w * .62 * this.lourd, court = this.cr.kind === 'boar' || this.cr.spec.cou > 0, mx = court ? .38 : 1.45;
    for (let it = 0; it < 2; it++) { b.copy(z.p).sub(X).applyQuaternion(qi).multiplyScalar(1 / s).sub(this.cou).normalize(); const w0 = turn(d.copy(this.nd), ac - this.curl * (court ? .25 : .75)); b.lerp(w0, court ? .05 : .012).normalize(); const an = Math.acos(clamp(b.dot(w0), -1, 1)); if (an > mx) b.lerp(w0, 1 - mx / an).normalize(); b.multiplyScalar(this.nl).add(this.cou).multiplyScalar(s).applyQuaternion(Q).add(X); z.p.copy(b); const y = this.haut(z.p); if (y < R) z.p.addScaledVector(N, R - y); }
    z.v.copy(z.p).sub(a).multiplyScalar(1 / h); if (this.haut(z.p) < R * 1.1) z.v.multiplyScalar(Math.exp(-h * 9)); const vl = z.v.length(); if (vl > 16) z.v.multiplyScalar(16 / vl);
  }
  /** Reporte la physique sur le squelette. */
  lie(dt) {
    const cr = this.cr, B = cr.bones, J = cr.J, { X, Q, s } = this, r = cr.root; r.position.set(X.x, this.h0, X.z); r.rotation.set(0, this.yaw, 0); r.quaternion.setFromAxisAngle(UP, this.yaw); q0.copy(r.quaternion).invert(); const R = cr.roll; q1.copy(q0).multiply(Q); R.quaternion.copy(q1); a.copy(X).sub(r.position).applyQuaternion(q0).multiplyScalar(1 / s); R.position.copy(a).sub(b.copy(this.cm).applyQuaternion(q1)); cr.tilt.position.set(0, 0, 0); cr.tilt.rotation.set(0, 0, 0);
    const [ap, al, ac] = this.dos(); a.set(J.pelvis[0] - J.loin[0], J.pelvis[1] - J.loin[1], 0); turn(a, ap); B.pelvis.position.set(J.loin[0] + a.x, J.loin[1] + a.y, 0); B.pelvis.rotation.set(0, 0, ap); B.loin.rotation.set(0, 0, al - ap); B.chest.rotation.set(0, 0, ac - al); B.loin.scale.setScalar(1);
    qi.copy(Q).invert(); const mou = smooth(0, .5, this.t);
    for (const f of this.pied) {
      const S = this.hanche(f, u); b.copy(f.p).sub(X).applyQuaternion(qi).multiplyScalar(1 / s).sub(S); const l = b.length() || 1e-3, z = Math.asin(clamp(b.z / l, -1, 1)), pl = Math.hypot(b.x, b.y), ang = Math.atan2(b.x, -b.y), F = [S.x + Math.sin(ang) * l, S.y - Math.cos(ang) * l], fold = clamp(1 - l / f.len);
      const can = (ang - f.ang0) + (f.hind ? -1.5 : -2.7) * Math.pow(fold, .8), ch = can * .8 - (.35 + fold) * mou, bz = f.hind ? ap : ac; cr.legIK(f.hind, f.s, bz, S.x, S.y, F[0], F[1], can, ch); q2.setFromAxisAngle(a.set(Math.cos(bz), -Math.sin(bz), 0), -z); B[(f.hind ? 'HU' : 'FU') + f.s].quaternion.premultiply(q2);
    }
    // encolure : la moitié de l'angle à chaque vertèbre
    b.copy(this.nez.p).sub(X).applyQuaternion(qi).multiplyScalar(1 / s).sub(this.cou || b).normalize(); turn(b, -ac); q0.setFromUnitVectors(this.nd, b); q1.identity().slerp(q0, .62); B.neck1.quaternion.copy(q1); B.neck2.quaternion.copy(q1); B.head.quaternion.identity().slerp(q0, -.18); B.jaw.rotation.set(0, 0, -.12 * mou); const t = this.t;
    const mv = clamp(this.W.length() / 8); for (const n of ['tail1', 'tail2']) B[n].rotation.set(0, .5 * mv * Math.sin(t * 13 + (n === 'tail2' ? 1 : 0)), (cr.kind === 'fox' ? .1 : 0) + .6 * mv * Math.sin(t * 11)); for (const [n, k] of [['earL', 1], ['earR', -1]]) B[n].rotation.set(0, .3 * k, .3 + .4 * mv * Math.sin(t * 15 + k));
    const m = 1 - smooth(0, .13, t); if (m > 0) { for (const n in this.avant) { if (n === 'pelvis' || n === 'loin' || n === 'chest') continue; B[n].quaternion.slerp(this.avant[n], m); } }
  }
}
