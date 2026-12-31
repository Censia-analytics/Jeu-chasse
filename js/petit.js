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

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
/** traversée : le vol arrive par l'azimut az, passe à ec mètres du poste à la hauteur y, et ressort de l'autre côté */
const traverse = (o, az, { d = 92, y0 = 27, y = 14, ec = 11, dev = .5, y2 = y + 9 }) => {
  const X = Math.sin(az), Z = -Math.cos(az), c = ec * sg(), mx = Math.cos(az) * c, mz = Math.sin(az) * c, b = az + Math.PI + rnd(-dev, dev), ex = Math.sin(b), ez = -Math.cos(b), g = height(o.x, o.z), p = (f, l, h) => [o.x + X * f + mx * l, g + h, o.z + Z * f + mz * l];
  return courbe([p(d, .35, y0), p(d * .62, .55, lerp(y0, y, .35)), p(d * .30, .85, lerp(y0, y, .8)), p(0, 1, y), [o.x + mx + ex * 26, g + lerp(y, y2, .3), o.z + mz + ez * 26], [o.x + mx + ex * 78, g + y2, o.z + mz + ez * 78]]);
};
/** départ du sol : il monte raide en (x, z), puis file vers l'azimut b */
const chandelle = (o, x, z, b, { h = 12, l = 80, y0 = .3 } = {}) => { const g = height(x, z), X = Math.sin(b), Z = -Math.cos(b), p = (f, y) => [x + X * f, g + y, z + Z * f]; return courbe([p(0, y0), p(1.4, h * .38), p(6, h * .85), p(17, h * 1.15), p(38, h * 1.35), p(l, h * 1.5)]); };
/** trois étages de vol : au ras des arbres, moyen, et très haut (il faut tirer loin devant). d'où part l'oiseau, hauteur, écart au poste */
const ETAGES = [{ y: [7, 13], ec: [7, 24], d: 90, m: 5 }, { y: [15, 25], ec: [3, 18], d: 98, m: 7 }, { y: [32, 44], ec: [10, 22], d: 122, m: 2, vit: 1.15, t: 'Très haut' }];
const passe = (o, az, E, x = {}) => { const y = rnd(...E.y); return traverse(o, az, { y, y0: E.t ? y + rnd(-1, 4) : y + rnd(3, 11), y2: y + E.m, d: E.d, ec: rnd(...E.ec), ...x }); };
const seul = { dx: 0, dy: 0, dz: 0 };
const autour = (o, az, d) => [o.x + Math.sin(az) * d, o.z - Math.cos(az) * d];

/* Chaque chasse rend des groupes : { t: secondes après le début du vol, nom, f(az, dis) => oiseaux }.
   az vient de Petit.cap() : jamais deux fois de suite le même coin du ciel. dis(az) l'annonce. */
const CHASSES = {
  etang: { mot: 'Levée', clair: 33, poste: (o) => { o.y = EYE; },
    vol(n, M) {
      const o = M.G.poste, sar = n % 4 === 3, L = [], canard = (i) => (sar ? 'sarcelle' : i % 3 === 1 ? 'cane' : 'colvert');
      const levee = (k, serre) => () => { let cx, cz; do { cx = POND.x + rnd(-POND.rx, POND.rx) * .8; cz = POND.z + rnd(-POND.rz, POND.rz) * .8; } while (!inPond(cx, cz, .66)); const att = serre ? rnd(.2, .8) : rnd(1.2, 2.6), b0 = rnd(0, 6.283); M.leve = serre ? 0 : att; M.annonce(serre ? 'Un retardataire !' : sar ? 'Des sarcelles' : 'Sur l’eau', serre ? '' : 'Attendez l’envol');
        return Array.from({ length: k }, (_, i) => { let x, z, q = 0; do { x = cx + rnd(-8, 8); z = cz + rnd(-6, 6); } while (!inPond(x, z, .80) && ++q < 40); if (q >= 40) { x = cx; z = cz; } const vers = Math.random() < .5 ? Math.atan2(o.x - x, z - o.z) + rnd(-.5, .5) : b0 + rnd(-.6, .6), g = height(x, z); return { key: canard(i), vol: { P: chandelle(o, x, z, vers, { h: rnd(11, 16), l: 115, y0: POND.y + .06 - g }), ...seul, att: att + rnd(0, .8), eau: 1, depart: 1 } }; }); };
      const passage = (k) => (az) => { const E = M.etage(); M.dis(az, E.t || (sar ? 'Des sarcelles' : '')); const P = passe(o, az, E); return Array.from({ length: k }, (_, i) => ({ key: canard(i), vol: { P, ...enV(i), s: 14, vit: E.vit } })); };
      if (n % 2) L.push({ t: 0, f: levee(Math.min(7, 2 + Math.round(n * .5))) }); else L.push({ t: 0, az: 1, f: passage(Math.min(5, 1 + Math.round(n * .4))) });
      if (n > 1) L.push({ t: rnd(3.2, 5), az: 1, f: passage(1 + (n > 4) + (n > 7)) }); if (n > 3) L.push({ t: rnd(5.5, 7.5), f: levee(1 + (n > 6), 1) }); if (n === TOT) L.push({ t: 7.5, az: 1, f: passage(5) });
      return L;
    } },
  passee: { mot: 'Vol', clair: 33, poste: (o) => { o.y = EYE; },
    vol(n, M) {
      const o = M.G.poste, g = n === 1 ? 1 : n < 5 ? 2 : 3, L = []; for (let q = 0; q < g; q++) { const sar = (n + q) % 3 === 0, k = Math.max(1, Math.round((1 + n * .55) / (q ? 2 : 1.3))); L.push({ t: q * rnd(2.4, 3.6), az: 1, f: (az) => { const E = sar ? ETAGES[Math.random() * 2 | 0] : M.etage(); M.dis(az, sar ? 'Des sarcelles, très rapides' : E.t); const P = passe(o, az, E, { dev: sar ? .9 : .5 }); return Array.from({ length: Math.min(6, k) }, (_, i) => ({ key: sar ? 'sarcelle' : i % 3 === 1 ? 'cane' : 'colvert', vol: { P, ...enV(i), s: 10, vit: E.vit } })); } }); }
      return L;
    } },
  perdreaux: { mot: 'Vol', clair: 38, poste: (o) => { o.y = height(0, 0) + 1.68; },
    vol(n, M) {
      const o = M.G.poste, L = [];
      // au ras des chaumes, de n'importe quel bord de la plaine
      const compagnie = (k) => (az) => { M.dis(az, 'Perdreaux'); const P = traverse(o, az, { d: 88, y0: 2.6, y: rnd(3.2, 9), ec: rnd(5, 28), dev: .7, y2: 4 }); return Array.from({ length: k }, () => ({ key: 'perdrix', vol: { P, ...paquet(3.2, .7), s: 8 } })); };
      // ils se lèvent tout près et s'ouvrent en éventail
      const levee = (k) => (az) => { M.dis(az, 'Sous vos pieds'); const [x, z] = autour(o, az, rnd(13, 31)), b = az + rnd(-1.4, 1.4); return Array.from({ length: k }, (_, i) => ({ key: 'perdrix', vol: { P: chandelle(o, x + rnd(-2.5, 2.5), z + rnd(-2.5, 2.5), b + (i - (k - 1) / 2) * .30 + rnd(-.1, .1), { h: rnd(3.5, 9), l: 85 }), ...seul, depart: 1, att: .02 + rnd(0, .35) } })); };
      const coqs = (k) => (az) => { const E = M.etage(1); M.dis(az, E.t ? 'Faisans, très haut' : 'Faisans'); return Array.from({ length: k }, (_, i) => ({ key: i % 3 === 2 ? 'poule' : 'faisan', vol: { P: passe(o, az + rnd(-.35, .35), E), ...seul, s: 12 - i * 7, vit: E.vit } })); };
      const T = [compagnie, levee, coqs], k = [Math.min(9, 4 + Math.round(n * .5)), Math.min(7, 3 + Math.round(n * .4)), Math.min(4, 1 + Math.round(n * .3))], q = n === 1 ? 0 : (n + 1) % 3; L.push({ t: 0, az: 1, f: T[q](k[q]) }); if (n > 1) { const r = (q + 1 + (Math.random() * 2 | 0)) % 3; L.push({ t: rnd(3.4, 5), az: 1, f: T[r](Math.ceil(k[r] * .6)) }); } if (n === TOT) L.push({ t: 7, az: 1, f: compagnie(9) }); return L;
    } },
  faisans: { mot: 'Envol', clair: 24, poste: (o) => { o.x = 9; o.z = -34; o.y = height(9, -34) + 1.68; },
    vol(n, M) {
      const o = M.G.poste, L = [], bec = n % 3 === 2, k = Math.min(6, 1 + Math.floor(n * .6));
      const parti = (az, i) => { const [x, z] = autour(o, az, rnd(10, 24)), r = Math.random(), b = r < .45 ? az + Math.PI + rnd(-.5, .5) : az + sg() * rnd(1.0, 1.9); return { key: Math.random() < .28 ? 'poule' : 'faisan', vol: { P: chandelle(o, x, z, b, { h: rnd(8, 19), l: 90 }), ...seul, depart: 1, att: .02 + i * .1 } }; };
      const vire = (az) => { M.dis(az, 'Bécasse', 1); const [x, z] = autour(o, az, rnd(11, 17)), b = az + sg() * rnd(.9, 1.7); return [{ key: 'becasse', vol: { P: chandelle(o, x, z, b, { h: rnd(4.5, 6.5), l: 75 }), ...seul, zig: 1.15, depart: 1, serre: 1 } }]; };
      const cimes = (k) => (az) => { const E = ETAGES[2]; M.dis(az, 'Au-dessus des cimes'); return Array.from({ length: k }, (_, i) => ({ key: i % 2 ? 'poule' : 'faisan', vol: { P: passe(o, az + rnd(-.2, .2), E, { y: rnd(27, 40), ec: rnd(6, 15) }), ...seul, s: 30 - i * 6, vit: E.vit } })); };
      if (n > 1 && n % 2 === 0) L.push({ t: rnd(3, 5), az: 1, f: cimes(1 + (n > 5)) });
      if (bec) L.push({ t: 0, az: 1, f: vire }); for (let i = 0; i < (bec ? Math.min(3, n / 3 | 0) : k); i++) { const deux = !bec && n > 4 && i % 3 === 1; L.push({ t: (bec ? 2.2 : 0) + i * rnd(1.0, 1.7), az: 1, f: (az) => { M.dis(az, deux ? 'Deux coqs' : 'Coq'); return deux ? [parti(az, 0), parti(az + rnd(-.35, .35), 4)] : [parti(az, 0)]; } }); }
      return L;
    } },
  palombes: { mot: 'Vol', clair: 19, poste: (o) => { o.x = 0; o.z = -4; o.y = 15.2; }, cabane: 1,
    vol(n, M) {
      const o = M.G.poste, L = [], yo = o.y - height(o.x, o.z), k = Math.min(8, 3 + Math.round(n * .5));
      const vol = (k) => (az) => { const E = M.etage(), y = yo + (E.t ? rnd(20, 32) : E.y[0] > 10 ? rnd(6, 14) : rnd(-1, 4)); M.dis(az, E.t || (n === 1 ? 'À votre hauteur' : 'Un vol')); const P = traverse(o, az, { d: E.d, y0: y + (E.t ? 2 : 5), y, ec: E.t ? rnd(8, 18) : rnd(6, 27), y2: y + 4 }); return Array.from({ length: k }, () => ({ key: 'palombe', vol: { P, ...paquet(3.4, 1.2), s: 8, vit: E.vit } })); };
      const pose = (k) => (az) => { const T = M.cimes.slice().sort((a, b) => Math.abs(wrap(a[3] - az)) - Math.abs(wrap(b[3] - az))), t = T[Math.random() * Math.min(3, T.length) | 0]; M.dis(t[3], 'Elles vont se poser'); return Array.from({ length: k }, (_, i) => { const y = t[1] + .25, dx = rnd(-1, 1), dz = rnd(-1, 1), a = t[3] + sg() * rnd(.7, 1.6), X = Math.sin(a), Z = -Math.cos(a), b = rnd(0, 6.283), sort = { P: courbe([[t[0] + dx, y, t[2] + dz], [t[0] + dx + Math.sin(b) * 3, y + 1.6, t[2] + dz - Math.cos(b) * 3], [t[0] + Math.sin(b) * 24, y + 5, t[2] - Math.cos(b) * 24], [t[0] + Math.sin(b) * 85, y + 9, t[2] - Math.cos(b) * 85]]), ...seul, att: rnd(2.0, 4.0), depart: 1 }; return { key: 'palombe', vol: { P: courbe([[t[0] + X * 60, y + 8, t[2] + Z * 60], [t[0] + X * 28, y + 5, t[2] + Z * 28], [t[0] + X * 7, y + 2.4, t[2] + Z * 7], [t[0] + dx, y, t[2] + dz]]), ...seul, s: -i * 3, suite: sort } }; }); };
      if (n % 3 === 2) L.push({ t: 0, az: 1, f: pose(Math.ceil(k * .6)) }, { t: rnd(3, 4.5), az: 1, f: vol(Math.ceil(k * .5)) }); else { L.push({ t: 0, az: 1, f: vol(k) }); if (n > 1) L.push({ t: rnd(3, 4.6), az: 1, f: vol(Math.ceil(k * .5)) }); } if (n > 6) L.push({ t: rnd(6, 7.5), az: 1, f: n % 3 === 2 ? vol(3) : pose(2) });
      return L;
    } },
};

export class Petit {
  constructor(G) { this.G = G; this.n = 0; this.att = .5; this.pris = 0; this.gerbes = []; this.apresfin = 3.6; this.L = []; this.vus = 0; this.leve = 0; this.pleins = 0; this.file = []; this.azs = []; this.tours = 0; }
  debut() {
    const G = this.G; this.id = G.hunt.id; this.h = CHASSES[this.id]; this.nv = NIV[G.level]; G.hunt.duree = 1e9; G.limite = 0; G.tour = true; G.haut = 1.32; G.loin = 75; G.H.sway *= .25; G.scoped = false; G.sk = 0; G.pitch = this.h.cabane ? .02 : .10; G.ui.scope(false); if (G.world.mirador) G.world.mirador.visible = false; for (const s of G.world.stakes || []) s.visible = false; if (G.world.birds) G.world.birds.visible = false; this.h.poste(G.poste); this.N = new Nuee(G.eng.scene); G.world.clairiere(G.poste, this.h.clair); const u = G.world.mood?.az ?? 180; this.azS = u * Math.PI / 180;
    if (this.h.cabane) { this.cimes = G.world.allTrees.filter((t) => { const d = Math.hypot(t.x - G.poste.x, t.z - G.poste.z); return d > 23 && d < 42 && t.s > .7; }).map((t) => [t.x, height(t.x, t.z) + G.world.geo[t.k].h * t.s * .985, t.z, Math.atan2(t.x - G.poste.x, -(t.z - G.poste.z))]).filter((t) => t[1] > 9.5); if (this.cimes.length < 2) this.cimes.push([-14, 13, -46, -.32], [12, 13, -44, .29]); this.cabane(); }
  }
  /** la cabane perchée : un garde-corps de branches et de feuillage */
  cabane() {
    const G = this.G, o = G.poste, g = new THREE.Group(), w = G.world.woodM, b = (A, B, r) => { const a = new V3(...A), d = new V3(...B).sub(a), m = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.15, d.length(), 9), w); m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); g.add(m); }; for (const [x, z] of [[-1.5, -1], [1.5, -1], [-1.6, .9], [1.6, .9]]) b([x, -14.5, z * 1.2], [x, -.45, z], .07); b([-1.7, -.52, -1.02], [1.7, -.50, -1.02], .045); b([-1.7, -.95, -1.02], [1.7, -.97, -1.02], .035); for (const s of [-1, 1]) { b([s * 1.5, -.52, -1.1], [s * 1.6, -.50, 1], .04); } b([-1.7, -1.55, -1.05], [1.7, -1.55, -1.05], .06);
    const R = rng(6), n = 90, im = new THREE.InstancedMesh(new THREE.PlaneGeometry(.55, .55), patch(new THREE.MeshLambertMaterial({ map: getTex('leaf_oak'), alphaTest: .42, side: THREE.DoubleSide }), { key: 'cab', shade: false }), n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(); for (let i = 0; i < n; i++) { const s = i % 3; const p = s ? new V3((R() - .5) * 3.3, -.95 + R() * .38, -1.1 - R() * .1) : new V3((R() < .5 ? -1 : 1) * 1.62, -1 + R() * .45, R() * 2 - 1); M.compose(p, q.setFromEuler(E.set((R() - .5) * 1.2, (R() - .5) * 1.4 + (s ? 0 : 1.57), R() * 6.3)), new V3(1, 1, 1).multiplyScalar(.7 + R() * .5)); im.setMatrixAt(i, M); const k = .7 + R() * .5; im.setColorAt(i, new THREE.Color(.85 * k, .50 * k, .18 * k)); } im.frustumCulled = false; g.add(im); g.position.set(o.x, o.y, o.z); G.eng.scene.add(g); G.extra.push(g);
  }
  /** l'étage du prochain vol, tiré d'un sac : chacun revient, dans le désordre. haut = 1 : sans l'étage bas */
  etage(haut) { if (!this.sac?.length) { this.sac = [0, 1, 2, haut ? 1 : 0, 2, 1].sort(() => Math.random() - .5); if (this.n < 2) this.sac.push(1); } const i = this.sac.pop(); return ETAGES[haut ? Math.max(1, i) : i]; }
  /** le fusil se porte bas : il monte à l'épaule pour tirer, et redescend quand plus rien ne vole devant */
  epaule() { this.tient = 2.6; }
  porte(dt) {
    const G = this.G; if (!G.scoped || G.over) return; if (G.reloading) { G.toggleScope(false); return; }
    const vu = this.L.some((a) => a.state === 'run' && !(a.att > 0) && a.d < 62 && Math.abs(wrap(a.az2 - G.yaw)) < .8); this.tient = vu || G.busy > 0 ? Math.max(this.tient, .8) : this.tient - dt; if (this.tient <= 0) G.toggleScope(false);
  }
  annonce(t, s = '') { this.G.ui.combo(t, 1, s); }
  /** d'où vient le prochain groupe : jamais du coin des trois derniers, ni du soleil ; d'autant plus loin du regard que le niveau est dur */
  cap() { const G = this.G, face = -G.yaw, lim = this.n === 1 ? .9 : { facile: 2.1, normal: 2.7, difficile: 3.15 }[G.level] || 2.1; let a, q = 0; do a = wrap(face + rnd(-lim, lim)); while (++q < 60 && (Math.abs(wrap(a - this.azS)) < .42 || this.azs.some((b, i) => Math.abs(wrap(a - b)) < (q < 30 ? .75 : .4)))); this.azs = [a, ...this.azs].slice(0, 3); return a; }
  dis(az, t = '', or) { const d = wrap(az + this.G.yaw), m = Math.abs(d); this.G.ui.ou(m < .5 ? 'Devant !' : m > 2.35 ? 'Derrière !' : d > 0 ? 'À droite !' : 'À gauche !', m < .5 || m > 2.35 ? 0 : Math.sign(d), t); }
  suite() { this.n++; this.L = this.L.filter((a) => a.state === 'run'); this.volL = []; this.prisV = 0; this.tw = 0; this.file = this.h.vol(this.n, this).sort((a, b) => a.t - b.t); }
  lance(g) { const G = this.G, v = this.nv.v * (1 + .025 * (this.n - 1)); for (const { key, vol } of g.f(g.az ? this.cap() : 0)) { const a = new Oiseau(G, this.N, key, vol, 1); a.vs = a.v = a.S.v * v * (vol.vit || 1) * rnd(.96, 1.04); a.n = this.n; G.animals.push(a); this.L.push(a); this.volL.push(a); this.vus++; } }
  tick(dt, rdt) {
    const G = this.G; this.tw += dt; const viv = this.L.filter((a) => a.state === 'run'); if (this.leve > 0 && (this.leve -= dt) <= 0) { this.annonce('Envol !'); audio.rumble?.(0, 30); }
    if (this.file.length && !viv.length && this.file[0].t - this.tw > .8) this.tw = this.file[0].t - .8; while (this.file.length && this.file[0].t <= this.tw) this.lance(this.file.shift());
    if (!this.file.length && (!viv.length || (this.tw > 8 && viv.length < 4 && this.n < TOT))) { if ((this.att -= rdt) < 0 && !this.gerbes.length) { this.att = .8; if (this.n >= TOT) { if (!viv.length) G.finish(); } else this.suite(); } }
    if (G.animals.length > 56) { const x = G.animals.find((a) => a.pose || a.nage); if (x) { x.dispose(); x.state = 'gone'; } }
    this.porte(rdt); this.plombs(dt);
  }
  /** temps des plombs jusqu'à k mètres : ils ralentissent, donc plus c'est haut, plus il faut tirer devant */
  trajet(k) { return k / this.nv.plomb * (1 + k / 18); }
  /** où viser : le point que l'oiseau aura atteint quand les plombs arriveront */
  avance(a) { const o = this.G.cam.position, P = a.c.root.position, q = P.clone(); if (a.att > 0) return q; for (let i = 0; i < 2; i++) q.copy(P).addScaledVector(a.vel, this.trajet(q.distanceTo(o)) + .012); return q; }
  rayon(k) { return (.46 + .017 * k) * this.G.rf.serre * this.nv.gerbe; }
  /** le coup part : une gerbe qui s'ouvre et avance, elle n'arrive pas tout de suite */
  gerbe(p, dir) { const G = this.G; let kz = 28, mz = .16; for (const a of this.L) if (a.state === 'run') { const v = this.avance(a).sub(p), d = v.length(), w = v.angleTo(dir); if (w < mz && d < 70) { mz = w; kz = d; } } this.gerbes.push({ p, dir, r: 0, t: 0, n: 0, best: null, res: 0, kz }); for (let i = 0; i < 9; i++) { const v = dir.clone().add(new V3(rnd(-.02, .02), rnd(-.02, .02), rnd(-.02, .02))).multiplyScalar(rnd(60, 90)); G.fx.add({ x: p.x + dir.x * 1.6, y: p.y + dir.y * 1.6 - .06, z: p.z + dir.z * 1.6, vx: v.x, vy: v.y, vz: v.z, drag: .4, life: .28, s0: .02, s1: .05, k: 2, r: 1.6, gr: 1.3, b: .8 }); } if (this.L.some((a) => a.att > 0 && a.vol.eau)) { for (const a of this.L) if (a.att > 0 && a.vol.eau) a.att = rnd(.02, .4); if (this.leve > 0) { this.leve = 0; this.annonce('Envol !', 'On ne tire pas un canard posé'); } } }
  plombs(dt) {
    const G = this.G, F = G.rf, A = G.cal; for (const s of this.gerbes) {
      const r0 = s.r, r1 = s.r = -9 + Math.sqrt(81 + 18 * this.nv.plomb * (s.t += dt)); if (r0 < s.kz && r1 >= s.kz) this.nuage(s); for (const a of this.L) {
        if (a.state !== 'run') continue; const e = a.c.root.position.clone().sub(s.p), k = e.dot(s.dir); if (k < r0 || k >= r1 || k > 78) continue; if (a.att > 0 && a.vol.eau) continue; e.addScaledVector(s.dir, -k); const R = this.rayon(k), q = e.length(), g = 2.7 * A.n * CORPS[a.key] * Math.exp(-1.9 * q * q / (R * R)) * clamp(1.25 - (k - 18) * .021, .42, 1.25) * rnd(.85, 1.15);
        
        if (g >= .85) { s.n++; this.prise(a, k, g > 1.55 && q < R * .5 ? 2 : 1, s); } else if (g >= .40) { s.res = 1; a.plumes(9, s.dir, .6); a.touche = (a.touche || 0) + g; const [az, d] = G.rel(a.c.root.position); audio.smack(az, d, 'corps', 0, .4); if (a.touche > .8) { s.n++; this.prise(a, k, 0, s); } else { a.vs *= .8; G.ui.mark?.('blesse'); G.ui.toast('Quelques plumes', 'warn', '', 'il vole encore'); } }
      }
      if (r1 > 80) { s.fini = 1; if (s.n) G.hits++; else if (!s.res) G.belles = 0; }
    } this.gerbes = this.gerbes.filter((s) => !s.fini);
  }
  /** la gerbe se voit : un nuage de plombs, à la distance de l'oiseau visé */
  nuage(s) {
    const G = this.G, P = s.p.clone().addScaledVector(s.dir, s.kz), R = this.rayon(s.kz), X = new V3(s.dir.z, 0, -s.dir.x).normalize().negate(), Y = new V3().crossVectors(X, s.dir), v = s.dir.clone().multiplyScalar(14); if (Y.y < 0) Y.negate();
    for (let i = 0; i < 70; i++) { const a = Math.random() * 6.283, q = R * 1.05 * Math.sqrt(-Math.log(1 - Math.random() * .92)) * .62, x = Math.cos(a) * q, y = Math.sin(a) * q; G.fx.add({ x: P.x + X.x * x + Y.x * y, y: P.y + X.y * x + Y.y * y, z: P.z + X.z * x + Y.z * y, vx: v.x + X.x * x, vy: v.y + y, vz: v.z + X.z * x, drag: 2, life: rnd(.35, .6), s0: .05 + s.kz * .0022, s1: .04 + s.kz * .0018, k: 1, r: .10, gr: .07, b: .05 }); }
  }
  prise(a, d, Q, s) {
    const G = this.G, S = a.S, el = Math.asin(clamp(s.dir.y, -1, 1)), roi = el > 1.0, posee = a.att > 0, vite = G.time - (this.tk ?? -9) < 2.4; G.combo = vite ? G.combo + 1 : 1; this.tk = G.time; const n = G.combo; this.pris++; if (a.n === this.n) this.prisV++; const azp = Math.atan2(s.dir.x, -s.dir.z), volte = vite && this.azk != null && Math.abs(wrap(azp - this.azk)) > 1.5; this.azk = azp; if (volte) this.tours++; const haut = d > 34 && !roi;
    { const P = a.c.root.position, z = clamp(.22 + d * .026, .3, 1.3); for (let i = 0; i < 12; i++) { const an = i * .52, X = Math.cos(an), Y = Math.sin(an); G.fx.add({ x: P.x, y: P.y, z: P.z, vx: s.dir.x * 5 - s.dir.z * X * 3.4 * z, vy: Y * 3.4 * z + 1, vz: s.dir.z * 5 + s.dir.x * X * 3.4 * z, drag: 4.5, life: rnd(.35, .6), s0: .12 * z, s1: .75 * z, r: 1.05, gr: 1, b: .92, a: .42 }); } }
    a.tue(Q === 0 ? 'desaile' : Q > 1 && !posee && Math.random() < .13 ? 'chandelle' : 'raide', s.dir); const [az, dd] = G.rel(a.c.root.position); audio.smack(az, dd, 'epaule', Q, .55); navigator.vibrate?.([14, 24, 34]); G.last = a; G.hitT = 0; G.arret = Q > 1 ? .07 : .04; G.shake = Math.max(G.shake, .5); G.best = Math.max(G.best, n); if (Q > 1) { G.belles++; G.bellesMax = Math.max(G.bellesMax, G.belles); }
    const p = Math.round(S.pts * (posee ? .5 : 1) * (1 + Math.max(0, d - 20) * .035) * (Q > 1 ? 1.35 : Q ? 1 : .6) * (1 + .35 * Math.min(5, n - 1)) * (roi || d > 34 ? 1.6 : 1) * (volte ? 1.4 : 1) * G.cal.bonus * G.lv.pts); G.score += p; G.log.push({ key: a.key, nom: S.nom, zone: roi ? 'roi' : Q ? 'plomb' : 'desaile', d: Math.round(d), pts: p, kind: 'oiseau', n, belle: Q > 1, multi: s.n, dot: null });
    G.ui.mark?.(Q > 1 ? 'mort or' : 'mort'); G.ui.toast(`${S.nom} · ${roi ? 'Coup du roi' : haut ? 'Haut vol' : Q > 1 ? 'Plein centre' : Q ? 'Touché' : 'Désailé'}`, Q > 1 ? 'ok or' : 'ok', `+${p}`, `${Math.round(d)} m`); audio.chain(n); G.worth = n >= 3 || roi;
    if (s.n > 1) G.ui.combo(s.n > 2 ? `${s.n} d’un coup !` : 'Deux d’un coup !', 5); else if (n > 1) G.ui.combo(['Coup double !', 'Triplé !', 'Quadruplé !', 'Quintuplé !'][n - 2] || `${n} d’affilée`, n); else if (roi) G.ui.combo('Coup du roi !', 4, 'À la verticale'); else if (haut) G.ui.combo('Haut vol !', 4, `${Math.round(d)} m`); if (volte && s.n < 2) G.ui.combo('Volte-face !', 4, n > 1 ? `${n} d’affilée` : ''); G.ui.score(G); G.ui.prise?.(G);
    if (a.n === this.n && !this.file.length && this.prisV === this.volL.length && this.volL.length > 1) { const b = Math.round(60 * this.volL.length * G.lv.pts); this.pleins++; G.score += b; G.log.push({ key: null, nom: 'Vol entier', zone: 'plomb', d: 0, pts: b, kind: 'bonus', n: 1 }); setTimeout(() => G.ui.combo('Tout le vol !', 5, `+${b}`), 700); }
  }
  temps() { return `${this.h?.mot || 'Vol'} ${Math.max(1, this.n)}/${TOT}`; }
  jauge() { return [this.pris ? `${this.pris} oiseau${this.pris > 1 ? 'x' : ''}` : 'Fusil chargé', this.n / TOT]; }
  detail() { return `${this.pris} oiseau${this.pris > 1 ? 'x' : ''}`; }
  fini() { return [`${this.pris} oiseau${this.pris > 1 ? 'x' : ''}`, this.vus ? `sur ${this.vus} passés` : '']; }
  sortie() { const G = this.G; this.N?.dispose(); this.N = null; G.world.clairiere?.(); if (G.world.birds) G.world.birds.visible = true; if (G.world.mirador) G.world.mirador.visible = true; for (const s of G.world.stakes || []) s.visible = true; document.body.classList.remove('plomb'); }
}
