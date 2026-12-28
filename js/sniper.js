// Le Tir de légende : en montagne, huit occasions, de plus en plus loin. Tout se joue sur la distance : la balle tombe, on voit où elle frappe, on corrige.
import * as THREE from 'three';
import { clamp, lerp } from './fx.js';
import { height, slope } from './world.js';
import { SPECIES } from './data-game.js';
import { audio } from './audio.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const NIV = { facile: { v: .8, t: 1.5, sway: .13 }, normal: { v: 1, t: 1.2, sway: .20 }, difficile: { v: 1.3, t: 1, sway: .32 } };
// d : distance ; k : animaux ; a : allure ; t : secondes avant qu'ils ne partent 
const OCC = [
  { d: 190, k: ['chamois'], a: 'broute', t: 34, dit: 'Il broute, prenez votre temps' },
  { d: 235, k: ['belier'], a: 'broute', t: 30, dit: 'Un mouflon sur sa vire' },
  { d: 270, k: ['chamois', 'chamois', 'chamois'], a: 'marche', t: 32, dit: 'Une petite harde qui se déplace' },
  { d: 310, k: ['bouc'], a: 'crete', t: 28, dit: 'Un vieux bouc, sur la crête' },
  { d: 335, k: ['cerf', 'biche'], a: 'marche', t: 30, dit: 'Un cerf traverse les éboulis' },
  { d: 365, k: ['chamois'], a: 'fuite', t: 34, dit: 'Il court et s’arrête, tirez à l’arrêt' },
  { d: 400, k: ['belier', 'belier'], a: 'marche', t: 30, dit: 'Deux béliers, très haut' },
  { d: 455, k: ['fantome'], a: 'crete', t: 36, dit: 'Le Fantôme des cimes' },
];

export class Sniper {
  constructor(G) { this.G = G; this.n = 0; this.tot = OCC.length; this.att = .6; this.pris = 0; this.prem = 0; this.max = 0; this.apresfin = 4; this.mire = null; this.trace = 1; this.imp = null; }
  debut() {
    const G = this.G; this.nv = NIV[G.level]; G.hunt.duree = 1e9; G.limite = 1.0; G.loin = 900; G.portee = 760; G.VB = 440 * G.cal.v; G.H.zoom = Math.min(G.H.zoom, 20); G.H.sway *= this.nv.sway / G.lv.sway; G.H.breath += 2; G.zero = 200; G.finesse = .5; G.pitch = -.11; G.fx.terre = [.42, .40, .36]; if (this.constructor === Sniper) this.prepare(OCC[0]);
  }
  /** vire dégagée, à la bonne distance, bien visible du poste */
  *cherche(o) {
    const G = this.G, e = G.poste, C = []; const vu = (x, y, z) => { for (let i = 2; i < 40; i++) { const u = i / 40; if (height(e.x + (x - e.x) * u, e.z + (z - e.z) * u) > lerp(e.y, y, u) - .15) return false; } return true; };
    for (let i = 0; i < 700; i++) {
      const a = rnd(-.36, .36), d = o.d * rnd(.95, 1.05), x = Math.sin(a) * d, z = -Math.cos(a) * d; if (Math.abs(x) > 185) continue; const [gx, gz] = slope(x, z), p = Math.hypot(gx, gz); if (p > .62) continue; const y = height(x, z); if (!vu(x, y + .3, z)) continue;
      let s = -p * 2 - Math.abs(a) * 1.2 + Math.random() * 1.2 + (this.note?.(x, z, a) || 0); if (o.a === 'crete') { const k = 1.25, h = height(x * k, z * k) - (e.y + (y - e.y) * k); s += h < 0 ? 5 : 0; s += y * .012; } if (this.der != null && Math.abs(a - this.der) < .12) s -= 1.5; C.push([s, x, z, a]);
    }
    C.sort((a, b) => b[0] - a[0]); let M = null, N = 0; for (let i = 0, t = 0; i < C.length && t < 26; i++) {
      const [, x, z, a] = C[i]; yield; if (!this.voit(x, z)) continue; t++; const bout = (sg) => { const P = []; let cx = x, cz = z, a = sg > 0 ? 0 : Math.PI; for (let i = 0; i < 26; i++) { let m = 1e9, q = null; const h = height(cx, cz); for (let k = -5; k <= 5; k++) { const b = a + k * .17, nx = cx + Math.cos(b) * 3, nz = cz + Math.sin(b) * 3, y = height(nx, nz), [gx, gz] = slope(nx, nz), c = Math.abs(y - h) * 2.2 + Math.abs(k) * .16 + Math.hypot(gx, gz) * 1.2 + (vu(nx, y + .3, nz) ? 0 : 4) + (Math.abs(wrap(b - (sg > 0 ? 0 : Math.PI))) > 1.1 ? 3 : 0); if (c < m) { m = c; q = [nx, nz, b]; } } [cx, cz, a] = q; P.push(new V3(cx, 0, cz)); } return P; };
      const c = new THREE.CatmullRomCurve3([...bout(-1).reverse(), new V3(x, 0, z), ...bout(1)], false, 'centripetal'); c.arcLengthDivisions = 260; const L = c.getLength(), ok = (s) => { const p = c.getPointAt(clamp(s / L)); return this.voit(p.x, p.z); }; let s0 = L / 2, s1 = L / 2; while (s0 > 2 && ok(s0 - 1)) s0--; while (s1 < L - 2 && ok(s1 + 1)) s1++; if (s1 - s0 > N) { N = s1 - s0; M = { c, s0, s1, a }; } if (N >= (this.long || 44)) break;
    }
    if (!M || N < 8 + (o.k?.length || 4) * 4) return null; this.der = M.a; M.r = new THREE.CatmullRomCurve3([...M.c.points].reverse(), false, 'centripetal'); M.r.arcLengthDivisions = 260; return M;
  }
  /** la vire suivante se cherche pendant qu'on joue, quelques millisecondes par image */
  prepare(o) { this.gen = this.cherche(o); this.gen.o = o; this.pret = null; }
  cherchons(ms) { if (!this.gen) return; const t = performance.now(); do { const q = this.gen.next(); if (q.done) { this.pret = q.value; this.gen = null; return; } } while (performance.now() - t < ms); }
  trouve(o) { if (this.gen?.o === o) this.cherchons(1e9); let P = this.pret; this.pret = null; for (const q of [o, { ...o, a: '' }, { ...o, a: '', d: o.d * .9 }]) { if (P) break; this.prepare(q); this.cherchons(1e9); P = this.pret; this.pret = null; } return P; }
  /** l'animal posé là est-il vraiment visible du poste ? ni relief, ni arbre devant ses pattes, son corps ou sa tête */
  voit(x, z) {
    const G = this.G, e = G.poste, y = height(x, z), d = Math.hypot(x - e.x, z - e.z); for (const h of [.22, .85]) for (let i = 3, n = Math.ceil(d / 3.5); i < n; i++) { const u = i / n; if (height(e.x + (x - e.x) * u, e.z + (z - e.z) * u) > lerp(e.y, y + h, u) - .04) return false; }
    const ux = (x - e.x) / d, uz = (z - e.z) / d; for (const q of G.world.allTrees) { const dx = q.x - e.x, dz = q.z - e.z, k = dx * ux + dz * uz; if (k < 3 || k > d + 1.2) continue; const g = G.world.geo[q.k], r = (g?.r || 2) * q.s * .85 + .5; if (Math.abs(dx * uz - dz * ux) < r && lerp(e.y, y + .6, k / d) < height(q.x, q.z) + (g?.h || 8) * q.s) return false; } return true;
  }
  /** il repart du côté où il reste de la place à découvert */
  place(a, S) { a.lo = a.path === S.c ? S.s0 : a.L - S.s1; a.hi = a.path === S.c ? S.s1 : a.L - S.s0; }
  tourne(a) { const S = this.S; if (a.hi - a.s < 17 && a.s - a.lo > a.hi - a.s) { a.path = a.path === S.c ? S.r : S.c; a.s = a.L - a.s; this.place(a, S); } }
  suite() {
    const G = this.G, o = this.o = OCC[this.n++], P = this.S = this.trouve(o); if (!P) { this.att = .1; return; } if (OCC[this.n]) this.prepare(OCC[this.n]);
    this.imp = null;
    for (const a of G.animals) if (a.pose) { a.dispose(); a.state = 'gone'; }
    this.L = G.spawn({ g: o.k, chemin: P.c, bande: 'x', muet: 1 }); this.L.forEach((a, i) => { const n = this.L.length, l = P.s1 - P.s0; a.s = clamp(P.s0 + l * (o.a === 'broute' || o.a === 'crete' ? .5 : .3) + (n - 1) * 1.7, P.s0 + 1 + (n - 1) * 3.4, P.s1 - 1) - i * 3.4; this.place(a, P); a.lat = 0; a.base = a.v = 0; a.etat = o.a; a.th = rnd(1, 3); a.halte = o.a !== 'fuite'; a.c.graze = o.a === 'broute' ? 1 : 0; });
    this.t = this.t0 = o.t * this.nv.t; this.tirs = 0; this.f0 = G.fired; this.fini1 = 0; this.alerte = 0; const b = this.L[0], nom = SPECIES[o.k[0]].nom; G.ui.combo(this.n === this.tot ? 'La dernière' : `Occasion ${this.n}`, this.n === this.tot ? 5 : 1, o.dit); if (b.S.legende) audio.signal('vue', true); this.d = o.d; this.nom = nom;
  }
  cible() { const L = this.L?.filter((a) => a.state === 'run' && !a.doomed) || []; const G = this.G; return L.sort((a, b) => Math.abs(wrap((a.az2 ?? 0))) - Math.abs(wrap((b.az2 ?? 0))))[0] || null; }
  tick(dt, rdt) {
    const G = this.G; this.cherchons(3); if (!this.L || this.fini1) { if ((this.att -= rdt) < 0 && !G.kc) { if (this.n >= this.tot) return G.finish(); this.fini1 = 0; this.att = 1; this.suite(); } this.mire = null; return; }
    const c = this.cible(); if (!c) { this.fini1 = 1; this.att = this.eu ? 3.1 : 1.3; this.eu = 0; this.mire = null; return; }
    this.mire = c.c.root.position; this.d = Math.hypot(this.mire.x - G.poste.x, this.mire.y - G.poste.y, this.mire.z - G.poste.z); if (this.imp && (this.imp.t -= rdt) < 0) this.imp = null;
    if (G.fired > this.f0) { this.tirs += G.fired - this.f0; this.f0 = G.fired; } const vol = G.shots.some((s) => !s.done);
    if (!vol) this.t -= dt; const parti = this.t <= 0;
    for (const a of this.L) {
      if (a.state !== 'run') continue; if (a.doomed) { a.base = a.s > a.hi - 1 ? 0 : 5.5; continue; } if (a.hit !== (a.vuH || 0)) { a.vuH = a.hit; this.inquiete(); } a.th -= dt; a.fear = 0; a.latV = 0; if (parti && a.etat !== 'part') { a.etat = 'part'; a.th = 9; }
      // un coup manqué : il détale sur quelques mètres, à découvert, puis s'arrête et regarde
      if (a.etat === 'part') { a.base = a.s > a.hi + 3 ? 14 : 4.6; a.c.graze = lerp(a.c.graze, 0, dt * 3); }
      else if (a.etat === 'guet') { a.base = 0; a.c.alert = 1; a.c.graze = lerp(a.c.graze, 0, dt * 4); if (a.th < 0 && this.t < this.t0 * .55) { a.etat = 'va'; a.th = rnd(1.8, 2.8); this.tourne(a); } }
      else if (a.etat === 'va') { a.base = 5.2 * this.nv.v * (a.wound ? 1.15 : 1); a.c.graze = lerp(a.c.graze, 0, dt * 6); if (a.th < 0 || a.s > a.hi - 1.2 - a.v * .55) { a.etat = 'guet'; a.th = rnd(6, 8) * this.nv.t; } }
      else if (a.etat === 'marche' || a.etat === 'fuite') { const f = a.etat === 'fuite'; if (a.th < 0 || (!a.halte && a.s > a.hi - 1.2 - a.v * .55)) { a.halte = !a.halte; a.th = a.halte ? rnd(4.5, 6) * this.nv.t : f ? rnd(1.5, 2.4) : rnd(2.4, 3.6); if (!a.halte) this.tourne(a); } a.base = a.halte ? 0 : f ? 4.4 * this.nv.v : .9; if (a.halte && f) a.c.alert = 1; }
      else { a.base = 0; const lv = this.t < this.t0 * .3 || a.etat === 'crete'; a.c.graze = lerp(a.c.graze, lv || Math.sin(this.t * .55) > .72 ? 0 : 1, dt * 2.5); if (lv) a.c.alert = 1; }
    }
  }
  inquiete(fort = true) { for (const a of this.L || []) if (a.state === 'run' && !a.doomed && a.etat !== 'part') { a.etat = fort ? 'va' : 'guet'; a.th = fort ? rnd(2.1, 3.1) : rnd(5, 7) * this.nv.t; if (fort) this.tourne(a); } if (this.t > 0 && this.tirs < 9) this.t = Math.max(this.t, Math.min(this.t0, 15 * this.nv.t)); }
  /** balle manquée : poussière, écart écrit à l'endroit de l'impact, et repère dans la lunette pour corriger */
  rate(s) {
    if (!this.L) return true; const G = this.G, sol = s.d < G.portee, P = (sol ? s.p : s.near?.p || s.p).clone(), N = s.near; this.inquiete(!!N && N.n < 9);
    if (sol) { const k = .5 + s.d * .0042; for (let i = 0; i < 16; i++) G.fx.add({ x: P.x + rnd(-.2, .2), y: P.y + .1, z: P.z + rnd(-.2, .2), vx: rnd(-.8, .8), vy: rnd(.6, 2.6) * k, vz: rnd(-.6, .6), g: .5, drag: 1.5, life: rnd(1.8, 3.6), s0: .22 * k, s1: rnd(.7, 1.5) * k, r: 1.5, gr: 1.4, b: 1.2, a: .55 }); for (let i = 0; i < 14; i++) G.fx.add({ x: P.x, y: P.y + .1, z: P.z, vx: rnd(-2.5, 2.5), vy: rnd(2, 6), vz: rnd(-1, 2.5), g: 9, drag: .3, life: rnd(.7, 1.4), s0: .10 * k, s1: .06 * k, r: .32, gr: .28, b: .22 }); }
    const e = G.poste, A = N ? Math.atan2(N.p.x - e.x, -(N.p.z - e.z)) : 0;
    let t = 'Loin de l’animal', u = ''; if (N && this.ecart) [t, u] = this.ecart(N); else if (N) { const m = (v) => (Math.abs(v) < 1 ? `${Math.max(1, Math.round(Math.abs(v) * 10)) * 10} cm` : `${Math.abs(v).toFixed(1).replace('.', ',')} m`), h = N.o.x * Math.cos(A) + N.o.z * Math.sin(A), y = N.o.y, vy = `${m(y)} trop ${y > 0 ? 'haut' : 'bas'}`, vx = `${m(h)} trop à ${h > 0 ? 'droite' : 'gauche'}`; [t, u] = Math.abs(y) >= Math.abs(h) ? [vy, Math.abs(h) > .25 ? vx : ''] : [vx, Math.abs(y) > .25 ? vy : '']; }
    this.imp = { P, t: 7, txt: t, sous: u, n: (this.imp?.n || 0) + 1 }; return true;
  }
  evade() { if (this.L?.every((a) => a.state !== 'run')) { if (!this.eu) this.G.ui.toast('Parti derrière la crête', 'miss', '', this.n < this.tot ? 'La suivante sera plus loin' : ''); } }
  tue(a, { Q, d }) {
    const G = this.G; this.eu = 1; this.pris++; this.max = Math.max(this.max, Math.round(d)); const un = this.tirs + (G.fired - this.f0) <= 1; this.inquiete(); this.imp = null;
    const k = (Q > 1 ? 1.3 : Q ? 1 : .4), p = Math.round(d * d * (un ? .010 : .003) * k * G.lv.pts); G.score += p; if (un) this.prem++; G.worth = true; G.ui.score(G); setTimeout(() => G.ui.combo(un ? 'Du premier coup !' : 'Il est pour vous', un ? 5 : 3, `${Math.round(d)} m · +${p}`), 500);
  }
  /** à la mise en joue, la lunette tombe tout près de l'animal, jamais dessus */
  epaule() {
    const G = this.G, a = this.cible(); if (!a) return; const P = a.c.root.position, o = G.poste, y = wrap(Math.atan2(-(P.x - o.x), -(P.z - o.z)) - G.cap), p = Math.atan2(P.y + .6 - o.y, Math.hypot(P.x - o.x, P.z - o.z)); if (Math.hypot(wrap(y - G.yaw), p - G.pitch) > .30) return; const f = G.cam.aspect < 1 ? .0052 : .009; G.yaw = y + (Math.random() < .5 ? 1 : -1) * f; G.pitch = p + rnd(-.5, .8) * f;
  }
  /** chute de balle à la distance z, réglage compris, en milliradians */
  chute(z) { const v = this.G.VB; return 9.81 * (z - this.G.zero) / (2 * v * v) * 1000; }
  temps() { return `${Math.max(1, this.n)} sur ${this.tot}`; }
  jauge() {
    if (!this.mire) return ['On scrute le versant', 0]; const d = this.lue(); return [`${this.G.level === 'difficile' ? 'Environ ' : ''}${d} m`, clamp(this.t / this.t0), this.t < this.t0 * .3 ? 'ch' : ''];
  }
  /** distance annoncée : exacte, ou arrondie à 50 m en Difficile */
  lue() { return this.G.level === 'difficile' ? Math.round(this.d / 50) * 50 : Math.round(this.d); }
  detail() { return `${this.pris} sur ${this.tot}${this.max ? `, ${this.max} m` : ''}`; }
  fini() { return [this.pris === this.tot ? 'Sans faute !' : `${this.pris} sur ${this.tot}`, this.prem ? `${this.prem} du premier coup` : 'La montagne gagne aujourd’hui']; }
  sortie() { const G = this.G; G.cam.near = .06; G.cam.updateProjectionMatrix(); }
}
