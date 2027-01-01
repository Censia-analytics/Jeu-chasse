// Oiseaux : corps en anneaux, ailes articulées par le nuanceur, une seule passe de dessin par espèce.
import * as THREE from 'three';
import { patch, clamp, lerp, smooth } from './fx.js';
import { height, inPond, POND } from './world.js';
import { SPECIES } from './data-game.js';
import { audio } from './audio.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), sg = () => (Math.random() < .5 ? -1 : 1), C = (h) => new THREE.Color(h), TAU = Math.PI * 2;
// B, R : corps (longueur, rayon) ; N, nr, ny : cou ; T : tête ; bec [longueur, largeur, pente] ; q : queue [longueur, largeur, effilée] ; a : aile [demi-envergure, corde, flèche, pointe]
// robe(z, h) : z de -1 (croupion) à 0 (poitrine), 1 (base du cou), 2 (tête) ; h : dessus 1, dessous -1. aile(s, v) : s le long de l'aile, v du bord d'attaque au bord de fuite. f : battements par seconde
const mel = (a, b, t) => a.clone().lerp(b, clamp(t));
const P = {
  colvert: { B: .34, R: .066, N: .115, nr: .026, ny: .016, T: .031, bec: [.055, .012, -.1], q: [.085, .045, 0], a: [.41, .135, .10, .30], f: 5.2, plume: 0xb9b3a8, bc: 0xb9a93a,
    robe: (z, h) => (z > 1.22 ? C(0x0f5a34) : z > 1.10 ? C(0xf2efe6) : z > .25 ? C(0x4c2314) : z < -.72 ? C(0x16181a) : h > .45 ? C(0x6f675d) : C(0xc9c4b8)), queue: (v) => (v < .3 ? C(0x15171a) : C(0xe8e3d6)), aile: (s, v) => (v > .62 && s > .12 && s < .46 ? (v > .9 || v < .68 ? C(0xf0ede4) : C(0x2b3f9e)) : s > .5 ? C(0x5d564e) : C(0x857c70)) },
  cane: { de: 'colvert', plume: 0xa98a60, bc: 0x9a6a2c, robe: (z, h) => (z > 1.2 ? (h > .4 ? C(0x4d3620) : C(0xb39467)) : h > .3 ? C(0x7a5a36) : C(0xa98756)), queue: () => C(0xa08458) },
  sarcelle: { B: .235, R: .049, N: .075, nr: .021, ny: .012, T: .025, bec: [.036, .008, -.1], q: [.06, .033, 0], a: [.295, .095, .08, .22], f: 7, plume: 0xb5aea4, bc: 0x2a2c30,
    robe: (z, h) => (z > 1.15 ? (h > -.2 && h < .45 && z > 1.55 ? C(0x156b48) : C(0x7a3314)) : z > .4 ? C(0xcdb48d) : z < -.75 ? C(0xd8c26a) : h > .4 ? C(0x7c7870) : C(0xb4b0a8)), queue: () => C(0x5d574e), aile: (s, v) => (v > .58 && s > .12 && s < .45 ? (v < .68 ? C(0xf0ede4) : C(0x1c9650)) : s > .5 ? C(0x575149) : C(0x7d776d)) },
  perdrix: { B: .22, R: .062, N: .045, nr: .030, ny: .020, T: .025, bec: [.015, .006, -.5], q: [.06, .042, 0], a: [.225, .115, .03, .55], f: 9, plume: 0xa39a8c, bc: 0x8c8a7c,
    robe: (z, h) => (z > 1.35 ? (h > .55 ? C(0x6b4d30) : C(0xb96426)) : z > .35 ? C(0x93918c) : h < -.45 && z > -.35 ? C(0x6d2f17) : h > .25 ? C(0x85684a) : z < -.5 ? C(0xb99e78) : C(0xa29a8c)), queue: () => C(0xa04d20), aile: (s, v) => (s > .5 ? C(0x7a6950) : C(0x957a57)) },
  faisan: { B: .33, R: .074, N: .105, nr: .025, ny: .035, T: .028, bec: [.022, .009, -.5], q: [.50, .040, 1], a: [.36, .165, .04, .50], f: 6.4, plume: 0xb0602a, bc: 0xc9c2a0,
    robe: (z, h) => (z > 1.62 && h > -.45 && h < .5 ? C(0xc81d12) : z > 1.22 ? C(0x0d4440) : z > 1.08 ? C(0xf2efe6) : z < -.55 ? C(0x74825a) : h > .4 ? C(0x9a5a26) : z > .3 ? C(0xb5501a) : h < -.6 ? C(0x2c1a14) : C(0xb4632a)), queue: (v) => (Math.sin(v * 62) > .35 ? C(0x3c2614) : C(0xb18a52)), aile: (s, v) => (s > .5 ? C(0x8e7c62) : v < .5 ? C(0x9c8a70) : C(0x8a5c34)) },
  poule: { de: 'faisan', plume: 0xb4966a, q: [.27, .036, 1], robe: (z, h) => (h > .3 ? C(0x86683f) : C(0xb79a6c)), queue: (v) => (Math.sin(v * 50) > .4 ? C(0x5a4024) : C(0xa98a58)), aile: (s) => (s > .5 ? C(0x8f7a58) : C(0xa1845a)) },
  becasse: { B: .22, R: .058, N: .045, nr: .031, ny: .010, T: .028, bec: [.078, .0042, -.42], q: [.05, .036, 0], a: [.30, .135, .02, .58], f: 5.2, plume: 0x9c6a3c, bc: 0x8a705c,
    robe: (z, h) => (h > .2 ? (Math.sin(z * 17) > .3 ? C(0x33200f) : C(0x8a5328)) : Math.sin(z * 34) > .4 ? C(0x8c6a44) : C(0xc6a274)), queue: (v) => (v > .85 ? C(0xe9e4d6) : C(0x2e1c10)), aile: (s, v) => (Math.sin(v * 24 + s * 6) > .45 ? C(0x3c2513) : C(0x8d5a30)) },
  palombe: { B: .265, R: .060, N: .062, nr: .025, ny: .014, T: .024, bec: [.018, .006, -.4], q: [.135, .052, 0], a: [.37, .130, .10, .26], f: 5.4, plume: 0xb7bfca, bc: 0xc8743a,
    robe: (z, h) => (z > 1.45 ? C(0x7d8b9d) : z > 1.0 ? (Math.abs(h) < .55 ? C(0xf2f2ee) : C(0x4f7d6c)) : h < .1 && z > -.2 ? C(0xb58d92) : h < 0 ? C(0xb9bdc4) : C(0x7b8797)), queue: (v) => (v > .68 ? C(0x24272d) : C(0x8a94a2)), aile: (s, v) => (s > .40 && s < .47 && v < .86 ? C(0xf4f4f0) : s >= .47 ? C(0x363a42) : v > .8 ? C(0x565e6a) : C(0x7f8b9b)) },
};
const esp = (k) => { const d = P[k]; return d.de ? { ...P[d.de], ...d } : d; };
function geometrie(k) {
  const o = esp(k), pos = [], col = [], aw = [], idx = [], push = (x, y, z, c, a = [0, 0, 0]) => { pos.push(x, y, z); col.push(c.r, c.g, c.b); aw.push(...a); return pos.length / 3 - 1; };
  const x1 = o.B * .40, xh = x1 + o.N, st = [[-o.B * .60, .004, .10 * o.R], [-o.B * .48, .004, .42 * o.R], [-o.B * .26, 0, .86 * o.R], [-o.B * .02, -.002, o.R], [o.B * .20, 0, .92 * o.R], [o.B * .34, .004 + o.ny * .15, Math.max(.62 * o.R, o.nr)], [x1 + o.N * .25, o.ny * .5, o.nr * 1.06], [x1 + o.N * .65, o.ny * .85, o.nr], [xh, o.ny, o.T], [xh + o.T * .75, o.ny * .98, o.T * .72], [xh + o.T * 1.15, o.ny * .92, o.T * .30]];
  const cv = new THREE.CatmullRomCurve3(st.map((s) => new V3(...s)), false, 'centripetal'), M = 30, S = 12; const zone = (x) => (x < 0 ? x / (o.B * .6) : x < x1 ? x / x1 : 1 + (x - x1) / o.N);
  for (let i = 0; i <= M; i++) { const p = cv.getPointAt(i / M); for (let j = 0; j <= S; j++) { const a = j / S * TAU, c = Math.cos(a), s = Math.sin(a); push(p.x, p.y + s * p.z * .94, c * p.z, o.robe(zone(p.x), s)); if (i && j) { const q = pos.length / 3 - 1, w = S + 1; idx.push(q - w - 1, q - w, q - 1, q - w, q, q - 1); } } }
  // bec et yeux
  const bc = C(o.bc), bx = xh + o.T * .95, by = o.ny * .93, e = push(bx + o.bec[0], by + o.bec[0] * o.bec[2], 0, bc), b0 = [[0, 1], [1, 0], [0, -1], [-1, 0]].map(([h, z]) => push(bx, by + h * Math.max(.005, o.bec[1] * .7), z * o.bec[1], bc)); for (let i = 0; i < 4; i++) idx.push(b0[i], b0[(i + 1) % 4], e);
  for (const z of [-1, 1]) { const ex = xh + o.T * .30, ey = o.ny + o.T * .22, r = o.T * .20, n = C(0x050505), t = push(ex, ey, z * o.T * 1.02, n), L = [0, 1, 2, 3, 4, 5].map((i) => push(ex + Math.cos(i * 1.047) * r, ey + Math.sin(i * 1.047) * r, z * o.T * .92, n)); for (let i = 0; i < 6; i++) z > 0 ? idx.push(t, L[i], L[(i + 1) % 6]) : idx.push(t, L[(i + 1) % 6], L[i]); }
  // queue
  const [ql, qw, ef] = o.q, nq = 16; for (let i = 0; i <= nq; i++) { const v = i / nq, w = ef ? qw * (1 - .88 * Math.pow(v, .8)) : qw * (.55 + .55 * v) * (v > .93 ? .82 : 1); for (let j = -1; j <= 1; j++) { push(-o.B * .46 - v * ql, .012 + (ef ? -.05 * v * v : -.006 * v) - Math.abs(j) * w * .16, j * w, o.queue(v)); if (i && j > -1) { const q = pos.length / 3 - 1; idx.push(q - 4, q - 3, q - 1, q - 3, q, q - 1); } } }
  // ailes
  const [L, ch, fl, pt] = o.a, ns = 22, nv = 5, r0 = o.R * .72, ya = o.R * .52;
  for (const z of [-1, 1]) for (let i = 0; i <= ns; i++) { const s = i / ns, lead = o.B * .16 + (s < .42 ? .10 * L * smooth(0, .42, s) : .10 * L - fl * Math.pow((s - .42) / .58, 1.7)), c = ch * (1 - (1 - pt) * Math.pow(s, 2.2)) * (s > .97 ? .55 : 1) * (s > .5 ? 1 - .20 * ((s * 15) % 1) : 1 - .04 * ((s * 11) % 1)); for (let j = 0; j <= nv; j++) { const v = j / nv; push(lead - c * v, ya + Math.sin(v * 2.6) * c * .10 * (1 - s * .6), z * (r0 + s * L), o.aile(s, v), [z, s * L, r0]); if (i && j) { const q = pos.length / 3 - 1, w = nv + 1; z < 0 ? idx.push(q - w - 1, q - 1, q - w, q - w, q - 1, q) : idx.push(q - w - 1, q - w, q - 1, q - w, q, q - 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('aw', new THREE.Float32BufferAttribute(aw, 3)); g.setIndex(idx); g.computeVertexNormals(); g.userData = { L }; return g;
}
const geos = {}; const geoDe = (k) => geos[k] ||= geometrie(k);
const VERT = `if(abs(aw.x)>.5){float wl=uL*.42,zi=min(aw.y,wl),zo=max(aw.y-wl,0.),k=1.-.80*iv.z;float a=iv.x*(1.-iv.z)-iv.z*.9,b=iv.y*(1.-iv.z)-iv.z*.4;transformed.z=aw.x*(aw.z+(zi*cos(a)+zo*cos(a+b))*k);transformed.y+=(zi*sin(a)+zo*sin(a+b))*k;transformed.x-=iv.z*aw.y*.62;}`;
const materiau = (L, seul) => patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: THREE.DoubleSide }), { key: 'oiseau' + (seul ? 's' : ''), uniforms: { uL: { value: L }, ...(seul ? { iv: { value: seul } } : {}) }, vpars: `uniform float uL;attribute vec3 aw;${seul ? 'uniform vec4 iv;' : 'attribute vec4 iv;'}varying vec3 vR;varying float vA;`, vnormal: `if(abs(aw.x)>.5){float aa=(iv.x+iv.y*step(uL*.42,aw.y))*(1.-iv.z);objectNormal=vec3(objectNormal.x,objectNormal.y*cos(aa)-objectNormal.z*sin(aa)*aw.x,objectNormal.y*-sin(aa)*aw.x+objectNormal.z*cos(aa));}`, vert: `vR=position;vA=abs(aw.x);${VERT}`,
  fpars: 'varying vec3 vR;varying float vA;', color: 'diffuseColor.rgb*=.74+.5*vn(vR.xz*vec2(120.,70.)+vR.y*90.);if(vA>.5&&!gl_FrontFacing)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.40,.36),.55);', shade: false,
  out: '{vec3 vd=normalize(vWP-cameraPosition);float bk=pow(max(dot(vd,uSun),0.),3.);outgoingLight+=diffuseColor.rgb*(uFogCol*.30+uFogSun*bk*(.5+vA));}' });

/** Un battement : l'aile descend tendue, poussée par l'air, et remonte repliée au poignet, plus vite. Rend [bras, main, repli, corps qui monte]. */
export function battement(k, ph, amp = 1) {
  const u = ((ph / TAU) % 1 + 1) % 1, d = u < .57 ? u / .57 * .5 : .5 + (u - .57) / .43 * .5, c = Math.cos(d * TAU), s = Math.sin(d * TAU), large = /perdrix|faisan|poule|becasse/.test(k);
  return [(.16 + (large ? .74 : .80) * c) * amp - .12 * (1 - amp), (s > 0 ? .20 * s : .62 * s) * amp - .06, (s < 0 ? -s * (large ? .26 : .34) : 0) * amp + .05 * (1 - amp), -.045 * Math.cos(d * TAU - 1.1) * amp];
}
/** Tous les oiseaux d'une scène : un maillage instancié par espèce. */
export class Nuee {
  constructor(scene, cap = 60) { this.s = scene; this.cap = cap; this.m = {}; }
  de(k) {
    if (this.m[k]) return this.m[k]; const g0 = geoDe(k), g = new THREE.BufferGeometry(); for (const n of ['position', 'normal', 'color', 'aw']) g.setAttribute(n, g0.attributes[n]); g.setIndex(g0.index); const iv = new THREE.InstancedBufferAttribute(new Float32Array(this.cap * 4), 4); g.setAttribute('iv', iv);
    const im = new THREE.InstancedMesh(g, materiau(g0.userData.L), this.cap); im.frustumCulled = false; im.castShadow = false; const Z = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < this.cap; i++) im.setMatrixAt(i, Z); this.s.add(im); return this.m[k] = { im, iv, libre: Array.from({ length: this.cap }, (_, i) => this.cap - 1 - i) };
  }
  prend(k) { return this.de(k).libre.pop() ?? -1; }
  rend(k, i) { const m = this.m[k]; if (i < 0 || !m) return; m.im.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); m.im.instanceMatrix.needsUpdate = true; m.libre.push(i); }
  pose(k, i, M, a, b, f) { if (i < 0) return; const m = this.m[k]; m.im.setMatrixAt(i, M); m.im.instanceMatrix.needsUpdate = true; m.iv.setXYZW(i, a, b, f, 0); m.iv.needsUpdate = true; }
  dispose() { for (const k in this.m) { const { im } = this.m[k]; this.s.remove(im); im.geometry.dispose(); im.material.dispose(); im.dispose(); } this.m = {}; }
}
/** un oiseau seul, ailes ouvertes, pour les silhouettes du menu */
export function silhouette(k, mat) { const g = geoDe(k), m = new THREE.Mesh(g, mat || materiau(g.userData.L, new THREE.Vector4(.5, .1, 0, 0))); return m; }

export class Oiseau {
  /** v : { P: courbe, dx, dy, dz: place dans le vol, att: secondes posé avant l'envol, eau, zig } */
  constructor(G, N, key, v, vit) {
    this.G = G; this.N = N; this.key = key; this.S = SPECIES[key]; this.o = esp(key); this.vol = v; this.L = v.P.getLength(); this.s = v.s || 0; this.vs = this.v = vit; this.state = 'run'; this.slot = N.prend(key); this.att = v.att || 0; this.pose_ = this.att > 0;
    const root = new THREE.Object3D(); root.rotation.order = 'YZX'; root.scale.setScalar(this.t0 = this.S.scale * rnd(.95, 1.05)); this.c = { root, fur: {}, mesh: {}, scale: root.scale.x, spec: { vit: [0, 0] }, dead: 0 }; this.pos = new V3(); this.vel = new V3(); this.ph = rnd(0, 6); this.amp = 1; this.pl = rnd(0, 9); this.bank = 0; this.fear = 0; this.fold = this.pose_ ? 1 : 0; this.place(0); this.pos.copy(root.position); root.visible = true;
  }
  test() { return null; }
  place(dt) {
    const v = this.vol, r = this.c.root, u = clamp(this.s / this.L), p = v.P.getPointAt(u), t = v.P.getTangentAt(u), h = Math.hypot(t.x, t.z) || 1, k = this.pose_ ? 1 : 1, e = smooth(0, 5, this.s + (v.serre ? 0 : 9)); const T = this.G.time;
    let x = p.x + (-t.z / h * v.dz - t.x / h * v.dx) * k, z = p.z + (t.x / h * v.dz - t.z / h * v.dx) * k, y = p.y + v.dy + Math.sin(T * 1.7 + this.pl) * .12 * e; if (v.zig) { const w = Math.sin(this.s * .75 + this.pl) + .6 * Math.sin(this.s * 1.7 + this.pl * 2); x += -t.z / h * w * v.zig; z += t.x / h * w * v.zig; y += Math.sin(this.s * .9 + this.pl) * v.zig * .5; }
    if (v.eclat) { const q = v.eclat * Math.max(0, T - v.te); x += -t.z / h * q; z += t.x / h * q; y += Math.min(3, Math.abs(q) * .3); }
    if (!v.eau || !this.pose_) y = Math.max(y, height(x, z) + .35); if (dt > 1e-6) this.vel.set((x - r.position.x) / dt, (y - r.position.y) / dt, (z - r.position.z) / dt); r.position.set(x, y, z);
  }
  update(dt) {
    const G = this.G, r = this.c.root; if (this.state === 'gone') return; if (this.state === 'dead') return this.tombe(dt);
    if (this.att > 0) { // posé, sur l'eau ou à la cime
      this.att -= dt; const T = G.time; this.place(0); r.position.y += this.vol.eau ? Math.sin(T * 1.6 + this.pl) * .03 : 0; r.rotation.set(0, this.pl + Math.sin(T * .3 + this.pl) * .8, this.vol.eau ? .06 : .35); this.fold = 1; if (this.att <= 0) this.envol(); this.fin(0, 0); return;
    }
    this.s += this.v * dt; const acc = this.vol.depart ? smooth(0, .9, this.s / 9) : 1; this.v = this.vs * (.42 + .58 * acc); if (this.s >= this.L) { if (this.vol.suite) { const s = this.vol.suite; this.vol = s; this.L = s.P.getLength(); this.s = 0; this.att = s.att || 0; this.pose_ = this.att > 0; } else { this.state = 'gone'; this.escaped = true; this.dispose(); return; } }
    this.place(dt); if (this.pose_) return; const V = this.vel, hv = Math.hypot(V.x, V.z), yaw = Math.atan2(-V.z, V.x), d = Math.atan2(Math.sin(yaw - r.rotation.y), Math.cos(yaw - r.rotation.y)); this.bank = lerp(this.bank, clamp(-d / Math.max(dt, .005) * .55, -1.1, 1.1), 1 - Math.exp(-dt * 6)); r.rotation.y += d * (1 - Math.exp(-dt * 14)); r.rotation.z = lerp(r.rotation.z, clamp(Math.atan2(V.y, hv), -1, 1.25), 1 - Math.exp(-dt * 9)); r.rotation.x = this.bank;
    // battements : pleins à l'envol, entrecoupés de planés pour la plume de plaine
    const plane = /perdrix|faisan|poule/.test(this.key) && this.s > 16 ? smooth(.2, .7, Math.sin(G.time * 1.9 + this.pl)) : 0; this.amp = lerp(this.amp, 1 - .92 * plane, 1 - Math.exp(-dt * 6)); this.ph += dt * TAU * this.o.f * (1 + .35 * (1 - acc)); this.fold = lerp(this.fold, 0, 1 - Math.exp(-dt * 14)); const [a, b, f, h] = battement(this.key, this.ph, this.amp); this.fin(a, b, Math.max(this.fold, f), h);
    const [az, dd] = G.rel(r.position); this.az2 = az; this.d = Math.hypot(dd, r.position.y - G.poste.y); this.pos.copy(r.position);
  }
  envol() { this.att = 0; this.pose_ = false; const G = this.G, P = this.c.root.position; if (this.vol.eau) { G.ripple(P.x, P.z); G.fx.burst(P, 'water', 12); const [a, d] = G.rel(P); audio.splash(a, d); } }
  fin(a, b, f = this.fold, h = 0) { const r = this.c.root; r.scale.setScalar(this.t0 * (1 + .95 * clamp(((this.d || 0) - 18) / 42))); r.updateMatrix(); r.matrix.elements[13] += h * r.scale.x; // de loin, un peu plus gros que nature : on doit le voir au téléphone
     const [az, dd] = this.G.rel(r.position); this.az2 = az; this.d = Math.hypot(dd, r.position.y - this.G.poste.y); this.pos.copy(r.position); this.N.pose(this.key, this.slot, r.matrix, a, b, f); }
  plumes(n, dir, k = 1) { const c = C(this.o.plume), P = this.c.root.position; for (let i = 0; i < n; i++) { const b = rnd(.7, 1.3); this.G.fx.add({ x: P.x + rnd(-.2, .2), y: P.y + rnd(-.2, .2), z: P.z + rnd(-.2, .2), vx: dir.x * rnd(1, 9) * k + rnd(-1.6, 1.6) + this.vel.x * .3, vy: dir.y * rnd(0, 5) * k + rnd(-.8, 1.8), vz: dir.z * rnd(1, 9) * k + rnd(-1.6, 1.6) + this.vel.z * .3, g: .75, drag: 2.6, life: rnd(1.3, 3.2), s0: .10, s1: .10, k: 1, r: c.r * b, gr: c.g * b, b: c.b * b, vr: rnd(-6, 6) }); } for (let i = 0; i < 4; i++) this.G.fx.add({ x: P.x, y: P.y, z: P.z, vx: dir.x * rnd(1, 4), vy: rnd(-.2, .6), vz: dir.z * rnd(1, 4), drag: 2.4, life: rnd(.4, .9), s0: .25, s1: 1.1, r: c.r, gr: c.g, b: c.b, a: .34 }); }
  /** mort : 'raide' il tombe comme une pierre, 'chandelle' il monte puis tombe, 'desaile' il descend en vrille */
  tue(sty, dir) { this.state = 'dead'; this.sty = sty; this.dir = dir; this.tm = 0; this.sp = new V3(sg() * rnd(5, 11), rnd(-4, 4), sg() * rnd(7, 13)); if (sty === 'chandelle') this.vel.multiplyScalar(.25); else { this.vel.multiplyScalar(.72); this.vel.addScaledVector(dir, 5.5); this.vel.y += 1.6; } this.nb = 0; this.plumes(sty === 'desaile' ? 16 : 42, dir); }
  tombe(dt) {
    if (this.pose) return; const r = this.c.root, V = this.vel, G = this.G; this.tm += dt; let a = .5, b = .3, f = .35;
    if (!this.sol) {
      if (this.sty === 'chandelle' && this.tm < 1.0) { V.y = lerp(V.y, 9, dt * 5); r.rotation.z = lerp(r.rotation.z, 1.5, dt * 6); r.rotation.x *= .9; this.ph += dt * 60; a = .8 * Math.sin(this.ph); f = 0; if (this.tm + dt >= 1.0) { this.plumes(8, this.dir, .3); this.sty = 'raide'; } }
      else if (this.sty === 'desaile') { V.y = Math.max(-7.5, V.y - 7 * dt); V.x *= Math.exp(-.5 * dt); V.z *= Math.exp(-.5 * dt); r.rotation.y += dt * 7; r.rotation.x = .9; r.rotation.z = -.5; this.ph += dt * 40; a = .7 + .3 * Math.sin(this.ph); b = -.5; f = .1; }
      else { V.y -= 12 * dt; V.x *= Math.exp(-.35 * dt); V.z *= Math.exp(-.35 * dt); r.rotation.x += this.sp.x * dt; r.rotation.y += this.sp.y * dt; r.rotation.z += this.sp.z * dt; a = .9 + .25 * Math.sin(this.tm * 23); b = .5 + .3 * Math.sin(this.tm * 31); f = .30; if (Math.random() < dt * 14) this.plumes(1, new V3(), 0); }
    }
    r.position.addScaledVector(V, dt); const P = r.position, eau = inPond(P.x, P.z, .98), y0 = (eau ? POND.y : height(P.x, P.z)) + .10;
    if (P.y < y0 && V.y < 0) { // il touche : rebond, gerbe d'eau ou de feuilles, dernières plumes
      const f0 = clamp(-V.y / 13), [az, d] = G.rel(P); P.y = y0; if (!this.nb) { G.shake = Math.max(G.shake, .25 * f0); navigator.vibrate?.(14); this.plumes(14, new V3(0, .8, 0), .6); } if (eau) { audio.splash(az, d); G.ripple(P.x, P.z); G.fx.burst(P, 'water', 16); V.set(V.x * .12, 0, V.z * .12); this.sol = 1; this.nage = 1; } else { audio.thud(az, d, .25 + .5 * f0); G.fx.burst(P, 'dirt', 6); G.fx.burst(P, 'leaf', 8); V.y = this.nb < 2 ? -V.y * .42 : 0; V.x *= .62; V.z *= .62; if (++this.nb > 2 || V.y < .8) this.sol = 1; }
    }
    if (this.sol) { V.multiplyScalar(Math.exp(-4 * dt)); V.y = 0; P.y = lerp(P.y, y0 - .02 + (this.nage ? Math.sin(G.time * 1.5 + this.pl) * .02 : 0), dt * 10); r.rotation.z = lerp(r.rotation.z, 0, dt * 9); r.rotation.x = lerp(r.rotation.x, Math.round(r.rotation.x / Math.PI) * Math.PI + .5, dt * 9); a = .15; b = .1; f = .45; this.repos = (this.repos || 0) + dt; if (this.repos > 1.4 && !this.nage) this.pose = true; }
    this.fold = lerp(this.fold, f, 1 - Math.exp(-dt * 10)); this.fin(a, b);
  }
  dispose() { this.N.rend(this.key, this.slot); this.slot = -1; }
}
