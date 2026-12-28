// Le petit gibier, au fusil et à visée libre : levée d'étang, passée, plaine, sous-bois, affût aux palombes.
import * as THREE from 'three';
import { clamp, lerp, patch, rng } from './fx.js';
import { EYE, height, inPond, openness, POND, getTex } from './world.js';
import { audio } from './audio.js';
import { Nuee, Oiseau } from './oiseaux.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0], sg = () => (Math.random() < .5 ? -1 : 1);
const courbe = (L) => { const c = new THREE.CatmullRomCurve3(L.map((p) => new V3(...p)), false, 'centripetal'); c.arcLengthDivisions = 160; return c; };
// gerbe : largeur ; plomb : vitesse des plombs ; v : vitesse des oiseaux
const NIV = { facile: { gerbe: 1.30, plomb: 640, v: .60 }, normal: { gerbe: 1.08, plomb: 470, v: .80 }, difficile: { gerbe: .92, plomb: 370, v: 1.0 } };
const CORPS = { colvert: 1.1, cane: 1.1, sarcelle: .85, perdrix: .9, faisan: 1.15, poule: 1.1, becasse: .9, palombe: .95 };
const TOT = 10;
/** formation en V ou paquet serré */
const enV = (i) => { const r = Math.ceil(i / 2); return { dx: r * 1.9 + rnd(-.3, .3), dz: (i % 2 ? 1 : -1) * r * 1.6, dy: rnd(-.4, .4) }; };
const paquet = (l, h) => ({ dx: rnd(-l, l) * 1.2, dz: rnd(-l, l), dy: rnd(-h, h) });

const CHASSES = {
  etang: { mot: 'Levée', poste: (o) => { o.y = EYE; },
    vol(n, M) {
      const k = Math.min(9, 2 + Math.round(n * .7)), cx = rnd(-15, 15), cz = rnd(-46, -30), att = rnd(2.0, 3.6), sar = n % 4 === 3, cote = sg(); M.annonce(sar ? 'Des sarcelles' : n === 1 ? 'Sur l’eau, là-bas' : n === TOT ? 'La grande levée' : `Levée ${n}`, 'Attendez l’envol'); M.leve = att;
      return Array.from({ length: k }, (_, i) => { let x, z; do { x = cx + rnd(-8, 8); z = cz + rnd(-6, 6); } while (!inPond(x, z, .82)); const sur = Math.random() < .34, a = sur ? rnd(-.35, .35) : cote * rnd(.9, 1.7), sx = Math.sin(a), sz = Math.cos(a) * (sur ? 1 : .35) - (sur ? 0 : rnd(-.1, .5)), y = POND.y + .06; return { key: sar ? 'sarcelle' : i % 3 === 1 ? 'cane' : 'colvert', vol: { P: courbe([[x, y, z], [x + sx * 2.2, y + 3.4, z + sz * 2.2], [x + sx * 9, y + 10.5, z + sz * 9], [x + sx * 26, y + 16, z + sz * 26], [x + sx * 60, y + 21, z + sz * 55 - (sur ? 0 : 10)], [x + sx * 110, y + 27, z + sz * 100 - (sur ? 0 : 30)]]), dx: 0, dy: 0, dz: 0, att: att + rnd(0, .55), eau: 1, depart: 1 } }; });
    } },
  passee: { mot: 'Vol', poste: (o) => { o.y = EYE; },
    vol(n, M) {
      const k = Math.min(8, 1 + Math.round(n * .75)), sar = n % 3 === 0; M.annonce(n === 1 ? 'Ils arrivent' : n === TOT ? 'Le dernier vol' : `Vol ${n}`, sar ? 'Des sarcelles, très rapides' : ''); const L = [], vols = n > 4 ? 2 : 1;
      for (let q = 0; q < vols; q++) { const a = rnd(-1.0, 1.0), X = Math.sin(a), Z = -Math.cos(a), b = a + Math.PI + rnd(-.5, .5), ex = Math.sin(b), ez = -Math.cos(b), mx = rnd(-13, 13), mz = rnd(-19, -10), my = rnd(11, 18), P = courbe([[X * 125, 36, Z * 125], [X * 78, 29, Z * 78], [lerp(X * 78, mx, .6), my + 6, lerp(Z * 78, mz, .6)], [mx, my, mz], [mx + ex * 26, my + 3, mz + ez * 26], [mx + ex * 75, my + 14, mz + ez * 75]]); const m = Math.ceil(k / vols); for (let i = 0; i < m; i++) L.push({ key: sar ? 'sarcelle' : i % 3 === 1 ? 'cane' : 'colvert', vol: { P, ...enV(i), s: 34 - q * 14 } }); }
      return L;
    } },
  perdreaux: { mot: 'Vol', poste: (o) => { o.y = height(0, 0) + 1.68; },
    vol(n, M) {
      const f = n % 3 === 0; M.annonce(f ? 'Faisans !' : n === TOT ? 'La grosse compagnie' : 'Perdreaux !', f ? 'Haut, et de plus en plus vite' : n === 1 ? 'Ils viennent sur vous' : '');
      if (f) return Array.from({ length: Math.min(6, 1 + Math.ceil(n * .5)) }, (_, i) => { const x = rnd(-34, 34), x1 = rnd(-17, 17), y = rnd(11, 17); return { key: i % 3 === 2 ? 'poule' : 'faisan', vol: { P: courbe([[x, .5, -70 - i * 6], [x * .94, 6, -58 - i * 6], [lerp(x, x1, .4), y - 1, -38], [x1, y, -13], [x1 * 1.4, y + 1, 12], [x1 * 2.2, y - 1, 48]]), dx: 0, dy: 0, dz: 0, depart: 1 } }; });
      const k = Math.min(13, 4 + n), x0 = rnd(-42, 42), x1 = (x0 > 0 ? 1 : -1) * rnd(3, 13), y1 = rnd(3.4, 6.2), P = courbe([[x0, 1.2, -112], [x0 * .95, 2.6, -86], [lerp(x0, x1, .55), 2.8, -46], [x1, y1, -15], [x1 * 1.5, y1 + .8, 6], [x1 * 2.4, 3, 42]].map(([x, y, z]) => [x, y + height(x, z), z])); return Array.from({ length: k }, () => ({ key: 'perdrix', vol: { P, ...paquet(3.2, .7), s: 24 } }));
    } },
  faisans: { mot: 'Envol', poste: (o) => { o.x = 9; o.z = -34; o.y = height(9, -34) + 1.68; },
    vol(n, M) {
      const o = M.G.poste, bec = n % 3 === 2, k = Math.min(6, 1 + Math.floor(n * .55)), L = []; M.annonce(bec ? 'Bécasse !' : k > 2 ? 'Un bouquet !' : 'Coq !', bec && n < 3 ? 'Elle vaut très cher' : '');
      const parti = (i) => { const x = o.x + rnd(-15, 15), z = o.z - rnd(17, 25), sur = Math.random() < .5, c = sur ? 0 : sg(), y0 = height(x, z) + .3, ex = sur ? rnd(-7, 7) : c * rnd(26, 34), ez = sur ? rnd(1, 9) : -8; return { key: Math.random() < .28 ? 'poule' : 'faisan', vol: { P: courbe([[x, y0, z], [x + ex * .06, y0 + 5.5, z + 1], [x + ex * .20, y0 + 12.5, z + 3.5 + (sur ? 2 : 0)], [x + ex * .6, y0 + 16, z + ez * .4 + (sur ? 9 : 0)], [sur ? o.x + ex : x + ex, y0 + 16.5, sur ? o.z + ez : z + ez], [sur ? o.x + ex * 1.8 : x + ex * 2.4, y0 + 15, sur ? o.z + 45 : z + ez * 2]]), dx: 0, dy: 0, dz: 0, depart: 1, att: .02 + i * .55 } }; };
      if (bec) { const c = sg(), z = o.z - rnd(13, 20), x = o.x - c * rnd(9, 15), y = height(x, z); L.push({ key: 'becasse', vol: { P: courbe([[x, y + .3, z], [x + c * 2, y + 3.2, z - .5], [x + c * 10, y + 5, z - 2 + rnd(-3, 3)], [x + c * 20, y + 6.5, z + rnd(-4, 4)], [x + c * 34, y + 8, z - 6], [x + c * 60, y + 11, z - 14]]), dx: 0, dy: 0, dz: 0, zig: 1.15, depart: 1, serre: 1 } }); if (n > 4) L.push(parti(1)); return L; }
      return Array.from({ length: k }, (_, i) => parti(i));
    } },
  palombes: { mot: 'Vol', poste: (o) => { o.x = 0; o.z = -4; o.y = 15.2; }, cabane: 1,
    vol(n, M) {
      const o = M.G.poste, k = Math.min(11, 3 + Math.round(n * .8)), se = n % 3 === 2; M.annonce(se ? 'Elles vont se poser' : n === TOT ? 'Le grand vol' : `Vol ${n}`, n === 1 ? 'À votre hauteur' : '');
      if (se) { const T = M.cimes.slice().sort(() => Math.random() - .5).slice(0, 2 + (n > 5)), c = sg(); return T.flatMap((t, q) => Array.from({ length: Math.ceil(k / T.length / 1.5) }, (_, i) => { const y = t[1] + .25, dx = rnd(-1, 1), dz = rnd(-1, 1), sort = { P: courbe([[t[0] + dx, y, t[2] + dz], [t[0] + dx - c * 3, y + 1.5, t[2] - 1], [t[0] - c * 24, y + 5, t[2] + rnd(-12, 12)], [t[0] - c * 80, y + 9, t[2] - 20]]), dx: 0, dy: 0, dz: 0, att: rnd(3.0, 5.0), depart: 1 }; return { key: 'palombe', vol: { P: courbe([[c * 95, y + 9, t[2] - 40], [lerp(c * 95, t[0], .5), y + 6, t[2] - 16], [t[0] + c * 8, y + 2.4, t[2] - 1], [t[0] + dx, y, t[2] + dz]]), dx: 0, dy: 0, dz: 0, s: -q * 6 - i * 3, suite: sort } }; })); }
      const face = Math.random() < .4, c = sg(), y = rnd(14, 21), z = o.z - rnd(15, 25), P = face ? courbe([[rnd(-40, 40), y + 6, -125], [rnd(-22, 22), y + 2, -66], [rnd(-9, 9), y + 1.5, -26], [rnd(-9, 9), y + 4, 8], [rnd(-20, 20), y + 8, 55]]) : courbe([[c * 105, y + 3, z - 30], [c * 55, y + 1, z - 8], [c * 14, y, z], [-c * 26, y + 1, z + 2], [-c * 95, y + 6, z - 16]]); return Array.from({ length: k }, () => ({ key: 'palombe', vol: { P, ...paquet(3.4, 1.2) } }));
    } },
};

export class Petit {
  constructor(G) { this.G = G; this.n = 0; this.att = .5; this.pris = 0; this.gerbes = []; this.apresfin = 3.6; this.L = []; this.vus = 0; this.leve = 0; this.pleins = 0; }
  debut() {
    const G = this.G; this.id = G.hunt.id; this.h = CHASSES[this.id]; this.nv = NIV[G.level]; G.hunt.duree = 1e9; G.limite = 1.7; G.haut = 1.32; G.loin = 75; G.H.sway *= .25; G.scoped = false; G.sk = 0; this.frein = 1; this.imp = this.mire = this.dev = null; G.pitch = this.h.cabane ? .02 : .10; G.ui.scope(false); if (G.world.mirador) G.world.mirador.visible = false; for (const s of G.world.stakes || []) s.visible = false; if (G.world.birds) G.world.birds.visible = false; this.h.poste(G.poste); this.N = new Nuee(G.eng.scene);
    if (this.h.cabane) { this.cimes = G.world.allTrees.filter((t) => { const d = Math.hypot(t.x - G.poste.x, t.z - G.poste.z); return d > 17 && d < 62 && t.z < -8 && Math.abs(t.x) < 45 && t.s > .7; }).map((t) => [t.x, height(t.x, t.z) + G.world.geo[t.k].h * t.s * .985, t.z]).filter((t) => t[1] > 9.5).slice(0, 14); if (this.cimes.length < 2) this.cimes.push([-14, 13, -46], [12, 13, -44]); this.cabane(); }
  }
  /** la cabane perchée : un garde-corps de branches et de feuillage */
  cabane() {
    const G = this.G, o = G.poste, g = new THREE.Group(), w = G.world.woodM, b = (A, B, r) => { const a = new V3(...A), d = new V3(...B).sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, d.length(), 9), w); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); g.add(m); }; for (const [x, z] of [[-1.5, -1], [1.5, -1], [-1.6, .9], [1.6, .9]]) b([x, -14.5, z * 1.2], [x, -.45, z], .07); b([-1.7, -.52, -1.02], [1.7, -.50, -1.02], .045); b([-1.7, -.95, -1.02], [1.7, -.97, -1.02], .035); for (const s of [-1, 1]) { b([s * 1.5, -.52, -1.1], [s * 1.6, -.50, 1], .04); } b([-1.7, -1.55, -1.05], [1.7, -1.55, -1.05], .06);
    const R = rng(6), n = 90, im = new THREE.InstancedMesh(new THREE.PlaneGeometry(.55, .55), patch(new THREE.MeshLambertMaterial({ map: getTex('leaf_oak'), alphaTest: .42, side: THREE.DoubleSide }), { key: 'cab', shade: false }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(); for (let i = 0; i < n; i++) { const s = i % 3; const p = s ? new V3((R() - .5) * 3.3, -.95 + R() * .38, -1.1 - R() * .1) : new V3((R() < .5 ? -1 : 1) * 1.62, -1 + R() * .45, R() * 2 - 1); M.compose(p, q.setFromEuler(E.set((R() - .5) * 1.2, (R() - .5) * 1.4 + (s ? 0 : 1.57), R() * 6.3)), new V3(1, 1, 1).multiplyScalar(.7 + R() * .5)); im.setMatrixAt(i, M); const k = .7 + R() * .5; im.setColorAt(i, new THREE.Color(.85 * k, .50 * k, .18 * k)); } im.frustumCulled = false; g.add(im); g.position.set(o.x, o.y, o.z); G.eng.scene.add(g); G.extra.push(g);
  }
  annonce(t, s = '') { this.G.ui.combo(t, 1, s); }
  suite() { const G = this.G, L = this.h.vol(++this.n, this), v = this.nv.v * (1 + .025 * (this.n - 1)); this.L = L.map(({ key, vol }) => { const a = new Oiseau(G, this.N, key, vol, 1); a.vs = a.v = a.S.v * v * rnd(.96, 1.04); a.s = (vol.s || 0); a.n = this.n; G.animals.push(a); return a; }); this.vus += L.length; this.tw = 0; this.prisV = 0; }
  tick(dt, rdt) {
    const G = this.G; this.tw += dt; const viv = this.L.filter((a) => a.state === 'run'); if (this.leve > 0 && (this.leve -= dt) <= 0) { this.annonce('Envol !'); audio.rumble?.(0, 30); }
    if (!viv.length || (this.tw > 11 && viv.length < 3 && this.n < TOT)) { if ((this.att -= rdt) < 0 && !this.gerbes.length) { this.att = 1.3; if (this.n >= TOT) { if (!viv.length) G.finish(); } else this.suite(); } }
    if (G.animals.length > 40) { const x = G.animals.find((a) => a.pose || a.nage); if (x) { x.dispose(); x.state = 'gone'; } }
    this.plombs(dt); this.guide(dt); if (this.imp && (this.imp.t -= rdt) < 0) this.imp = null;
  }
  /** où viser : le point que l'oiseau aura atteint quand les plombs arriveront */
  avance(a) { const o = this.G.cam.position, P = a.c.root.position, q = P.clone(); if (a.att > 0) return q; for (let i = 0; i < 2; i++) q.copy(P).addScaledVector(a.vel, q.distanceTo(o) / this.nv.plomb + .012); return q; }
  guide() {
    const G = this.G, o = G.cam.position, D = G.cam.getWorldDirection(new V3()); let B = null, m = 9, vu = null, mv = 9; for (const a of this.L) { if (a.state !== 'run' || a.d > 62) continue; const w = a.c.root.position.clone().sub(o).normalize().angleTo(D); if (w < mv) { mv = w; vu = a; } if (a.att > 0 && a.vol.eau) continue; if (w < m) { m = w; B = a; } }
    this.mire = vu ? vu.c.root.position : null; this.dev = null; this.frein = 1; if (!B || m > .42 || G.level === 'difficile') return; const q = this.avance(B); this.dev = { de: B.c.root.position, a: q }; const e = q.clone().sub(o).normalize().angleTo(D); if (e < .055 && G.scoped) this.frein = .55;
  }
  rayon(k) { return (.46 + .017 * k) * this.G.rf.serre * this.nv.gerbe; }
  /** le coup part : une gerbe qui s'ouvre et avance, elle n'arrive pas tout de suite */
  gerbe(p, dir) { const G = this.G; let kz = 28, mz = .16; for (const a of this.L) if (a.state === 'run') { const v = this.avance(a).sub(p), d = v.length(), w = v.angleTo(dir); if (w < mz && d < 70) { mz = w; kz = d; } } this.gerbes.push({ p, dir, r: 0, n: 0, best: null, res: 0, kz }); for (let i = 0; i < 9; i++) { const v = dir.clone().add(new V3(rnd(-.02, .02), rnd(-.02, .02), rnd(-.02, .02))).multiplyScalar(rnd(60, 90)); G.fx.add({ x: p.x + dir.x * 1.6, y: p.y + dir.y * 1.6 - .06, z: p.z + dir.z * 1.6, vx: v.x, vy: v.y, vz: v.z, drag: .4, life: .28, s0: .02, s1: .05, k: 2, r: 1.6, gr: 1.3, b: .8 }); } if (this.L.some((a) => a.att > 0 && a.vol.eau)) { for (const a of this.L) if (a.att > 0 && a.vol.eau) a.att = rnd(.02, .4); if (this.leve > 0) { this.leve = 0; this.annonce('Envol !', 'On ne tire pas un canard posé'); } } }
  plombs(dt) {
    const G = this.G, F = G.rf, A = G.cal; for (const s of this.gerbes) {
      const r0 = s.r, r1 = s.r += this.nv.plomb * dt; if (r0 < s.kz && r1 >= s.kz) this.nuage(s); for (const a of this.L) {
        if (a.state !== 'run') continue; const e = a.c.root.position.clone().sub(s.p), k = e.dot(s.dir); if (k < r0 || k >= r1 || k > 78) continue; if (a.att > 0 && a.vol.eau) continue; e.addScaledVector(s.dir, -k); const R = this.rayon(k), q = e.length(), g = 2.7 * A.n * CORPS[a.key] * Math.exp(-1.9 * q * q / (R * R)) * clamp(1.25 - (k - 18) * .021, .25, 1.25) * rnd(.85, 1.15);
        if (!s.best || q < s.best.q) { s.best = { q, a, e }; }
        if (g >= .85) { s.n++; this.prise(a, k, g > 1.55 && q < R * .5 ? 2 : 1, s); } else if (g >= .40) { s.res = 1; a.plumes(9, s.dir, .6); a.touche = (a.touche || 0) + g; const [az, d] = G.rel(a.c.root.position); audio.smack(az, d, 'corps', 0, .4); if (a.touche > .8) { s.n++; this.prise(a, k, 0, s); } else { a.vs *= .8; G.ui.mark?.('blesse'); G.ui.toast('Quelques plumes', 'warn', '', 'il vole encore'); } }
      }
      if (r1 > 80) { s.fini = 1; if (s.n) G.hits++; else if (!s.res && s.best && !G.over) { const { q, a, e } = s.best; if (this.imp && q < 14) { // écart vu par le tireur : d'abord devant ou derrière dans le sens du vol, sinon de côté
        const X = new V3(-s.dir.z, 0, s.dir.x).normalize(), Y = new V3().crossVectors(X, s.dir), x = -e.dot(X), y = -e.dot(Y), vx = a.vel.dot(X), vy = a.vel.dot(Y), v = Math.hypot(vx, vy), av = v > 2.5 ? (x * vx + y * vy) / v : 0, m = Math.max(Math.abs(x), Math.abs(y)); this.imp.txt = `${q.toFixed(1).replace('.', ',')} m ${Math.abs(av) > q * .65 ? (av < 0 ? 'derrière' : 'trop devant') : m === Math.abs(x) ? (x > 0 ? 'à droite' : 'à gauche') : y > 0 ? 'trop haut' : 'trop bas'}`; this.imp.t = 1.5; } G.belles = 0; } }
    } this.gerbes = this.gerbes.filter((s) => !s.fini);
  }
  /** la gerbe se voit : un nuage de plombs et son cercle, à la distance de l'oiseau visé */
  nuage(s) {
    const G = this.G, P = s.p.clone().addScaledVector(s.dir, s.kz), R = this.rayon(s.kz), X = new V3(s.dir.z, 0, -s.dir.x).normalize().negate(), Y = new V3().crossVectors(X, s.dir), v = s.dir.clone().multiplyScalar(14); if (Y.y < 0) Y.negate();
    for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, q = R * 1.05 * Math.sqrt(-Math.log(1 - Math.random() * .92)) * .62, x = Math.cos(a) * q, y = Math.sin(a) * q; G.fx.add({ x: P.x + X.x * x + Y.x * y, y: P.y + X.y * x + Y.y * y, z: P.z + X.z * x + Y.z * y, vx: v.x + X.x * x, vy: v.y + y, vz: v.z + X.z * x, drag: 2, life: rnd(.35, .6), s0: .05 + s.kz * .0022, s1: .04 + s.kz * .0018, k: 1, r: .10, gr: .07, b: .05 }); }
    this.imp = { P, t: .55, txt: '', sous: '', R };
  }
  prise(a, d, Q, s) {
    const G = this.G, S = a.S, el = Math.asin(clamp(s.dir.y, -1, 1)), roi = el > 1.0, posee = a.att > 0, vite = G.time - (this.tk ?? -9) < 2.4; G.combo = vite ? G.combo + 1 : 1; this.tk = G.time; const n = G.combo; this.pris++; this.prisV++;
    a.tue(Q === 0 ? 'desaile' : Q > 1 && !posee && Math.random() < .13 ? 'chandelle' : 'raide', s.dir); const [az, dd] = G.rel(a.c.root.position); audio.smack(az, dd, 'epaule', Q, .55); navigator.vibrate?.([14, 24, 34]); G.last = a; G.hitT = 0; G.arret = Q > 1 ? .07 : .04; G.shake = Math.max(G.shake, .5); G.best = Math.max(G.best, n); if (Q > 1) { G.belles++; G.bellesMax = Math.max(G.bellesMax, G.belles); }
    const p = Math.round(S.pts * (posee ? .5 : 1) * (1 + Math.max(0, d - 20) * .035) * (Q > 1 ? 1.35 : Q ? 1 : .6) * (1 + .35 * Math.min(5, n - 1)) * (roi ? 1.6 : 1) * G.cal.bonus * G.lv.pts); G.score += p; G.log.push({ key: a.key, nom: S.nom, zone: roi ? 'roi' : Q ? 'plomb' : 'desaile', d: Math.round(d), pts: p, kind: 'oiseau', n, belle: Q > 1, multi: s.n, dot: null });
    G.ui.mark?.(Q > 1 ? 'mort or' : 'mort'); G.ui.toast(`${S.nom} · ${roi ? 'Coup du roi' : Q > 1 ? 'Plein centre' : Q ? 'Touché' : 'Désailé'}`, Q > 1 ? 'ok or' : 'ok', `+${p}`, `${Math.round(d)} m`); audio.chain(n); G.worth = n >= 3 || roi;
    if (s.n > 1) G.ui.combo(s.n > 2 ? `${s.n} d’un coup !` : 'Deux d’un coup !', 5); else if (n > 1) G.ui.combo(['Coup double !', 'Triplé !', 'Quadruplé !', 'Quintuplé !'][n - 2] || `${n} d’affilée`, n); else if (roi) G.ui.combo('Coup du roi !', 4, 'À la verticale'); G.ui.score(G); G.ui.prise?.(G);
    if (this.prisV === this.L.length && this.L.length > 1) { const b = Math.round(60 * this.L.length * G.lv.pts); this.pleins++; G.score += b; G.log.push({ key: null, nom: 'Vol entier', zone: 'plomb', d: 0, pts: b, kind: 'bonus', n: 1 }); setTimeout(() => G.ui.combo('Tout le vol !', 5, `+${b}`), 700); }
  }
  temps() { return `${this.h?.mot || 'Vol'} ${Math.max(1, this.n)}/${TOT}`; }
  jauge() { return [this.pris ? `${this.pris} oiseau${this.pris > 1 ? 'x' : ''}` : 'Fusil chargé', this.n / TOT]; }
  detail() { return `${this.pris} oiseau${this.pris > 1 ? 'x' : ''}`; }
  fini() { return [`${this.pris} oiseau${this.pris > 1 ? 'x' : ''}`, this.vus ? `sur ${this.vus} passés` : '']; }
  sortie() { const G = this.G; this.N?.dispose(); this.N = null; if (G.world.birds) G.world.birds.visible = true; if (G.world.mirador) G.world.mirador.visible = true; for (const s of G.world.stakes || []) s.visible = true; document.body.classList.remove('plomb'); }
}
