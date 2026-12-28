// Le Tir de légende : en montagne, huit occasions, de plus en plus loin. Tout se joue sur la distance : la balle tombe, on voit où elle frappe, on corrige.
import * as THREE from 'three';
import { clamp, lerp } from './fx.js';
import { height, slope } from './world.js';
import { SPECIES } from './data-game.js';
import { audio } from './audio.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const NIV = { facile: { v: .8, t: 1.5, sway: .36 }, normal: { v: 1, t: 1.2, sway: .52 }, difficile: { v: 1.3, t: 1, sway: .75 } };
// d : distance ; k : animaux ; a : allure ; t : secondes avant qu'ils ne partent 
const OCC = [
  { d: 190, k: ['chamois'], a: 'broute', t: 34, dit: 'Il broute, prenez votre temps' },
  { d: 235, k: ['belier'], a: 'broute', t: 30, dit: 'Un mouflon sur sa vire' },
  { d: 270, k: ['chamois', 'chamois', 'chamois'], a: 'marche', t: 32, dit: 'Une petite harde qui se déplace' },
  { d: 310, k: ['bouc'], a: 'crete', t: 28, dit: 'Un vieux bouc, sur la crête' },
  { d: 335, k: ['cerf', 'biche'], a: 'marche', t: 30, dit: 'Un cerf traverse les éboulis' },
  { d: 365, k: ['chamois'], a: 'fuite', t: 34, dit: 'Il avance et s’arrête, tirez à l’arrêt' },
  { d: 400, k: ['belier', 'belier'], a: 'marche', t: 30, dit: 'Deux béliers, très haut' },
  { d: 455, k: ['fantome'], a: 'crete', t: 36, dit: 'Le Fantôme des cimes' },
];

export class Sniper {
  constructor(G) { this.G = G; this.n = 0; this.tot = OCC.length; this.att = .6; this.pris = 0; this.prem = 0; this.max = 0; this.apresfin = 4; this.mire = null; this.trace = 1; this.imp = null; }
  debut() {
    const G = this.G; this.nv = NIV[G.level]; G.hunt.duree = 1e9; G.limite = 1.0; G.loin = 900; G.portee = 760; G.VB = 440 * G.cal.v; G.H.zoom = Math.min(G.H.zoom, 20); G.H.sway *= this.nv.sway / G.lv.sway; G.H.breath += 2; G.zero = 200; G.finesse = .5; G.pitch = -.11; G.fx.terre = [.42, .40, .36];
  }
  /** vire dégagée, à la bonne distance, bien visible du poste */
  cherche(o) {
    const G = this.G, e = G.poste; let B = null, bs = -1e9; const vu = (x, y, z) => { for (let i = 2; i < 40; i++) { const u = i / 40; if (height(e.x + (x - e.x) * u, e.z + (z - e.z) * u) > lerp(e.y, y, u) - .15) return false; } return true; };
    for (let i = 0; i < 700; i++) {
      const a = rnd(-.36, .36), d = o.d * rnd(.95, 1.05), x = Math.sin(a) * d, z = -Math.cos(a) * d; if (Math.abs(x) > 185) continue; const [gx, gz] = slope(x, z), p = Math.hypot(gx, gz); if (p > .62) continue; const y = height(x, z); if (!vu(x, y + .45, z)) continue;
      let s = -p * 2 - Math.abs(a) * 1.2 + Math.random() * 1.2; if (o.a === 'crete') { const k = 1.25, h = height(x * k, z * k) - (e.y + (y - e.y) * k); s += h < 0 ? 5 : 0; s += y * .012; } if (this.der != null && Math.abs(a - this.der) < .12) s -= 1.5; for (const q of G.world.trunks) if (Math.abs(q[0] - x) < 3 && Math.abs(q[1] - z) < 3) s -= 4; if (s > bs) { bs = s; B = [x, z, a]; }
    }
    if (!B) return null; this.der = B[2]; const [x, z] = B, bout = (sg) => { const P = []; let cx = x, cz = z, a = sg > 0 ? 0 : Math.PI; for (let i = 0; i < 26; i++) { let m = 1e9, q = null; const h = height(cx, cz); for (let k = -5; k <= 5; k++) { const b = a + k * .17, nx = cx + Math.cos(b) * 3, nz = cz + Math.sin(b) * 3, y = height(nx, nz), [gx, gz] = slope(nx, nz), c = Math.abs(y - h) * 2.2 + Math.abs(k) * .16 + Math.hypot(gx, gz) * 1.2 + (vu(nx, y + .5, nz) ? 0 : 1.6) + (Math.abs(wrap(b - (sg > 0 ? 0 : Math.PI))) > 1.1 ? 3 : 0); if (c < m) { m = c; q = [nx, nz, b]; } } [cx, cz, a] = q; P.push(new V3(cx, 0, cz)); } return P; };
    const L = [...bout(-1).reverse(), new V3(x, 0, z), ...bout(1)]; if (Math.random() < .5) L.reverse(); const c = new THREE.CatmullRomCurve3(L, false, 'centripetal'); c.arcLengthDivisions = 260; return c;
  }
  suite() {
    const G = this.G, o = this.o = OCC[this.n++], P = this.cherche(o) || this.cherche({ ...o, a: '', d: o.d * .9 }); if (!P) { this.att = .1; return; }
    this.imp = this.rep = null;
    for (const a of G.animals) if (a.pose) { a.dispose(); a.state = 'gone'; }
    this.L = G.spawn({ g: o.k, chemin: P, bande: 'x', muet: 1 }); const S = P.getLength(); this.L.forEach((a, i) => { a.s = S * (o.a === 'broute' || o.a === 'crete' ? .5 : .36) - i * 3.4; a.lat = 0; a.base = a.v = 0; a.etat = o.a; a.th = rnd(1, 3); a.halte = o.a !== 'fuite'; a.c.graze = o.a === 'broute' ? 1 : 0; });
    this.t = this.t0 = o.t * this.nv.t; this.tirs = 0; this.f0 = G.fired; this.fini1 = 0; this.alerte = 0; const b = this.L[0], nom = SPECIES[o.k[0]].nom; G.ui.combo(this.n === this.tot ? 'La dernière' : `Occasion ${this.n}`, this.n === this.tot ? 5 : 1, o.dit); if (b.S.legende) audio.signal('vue', true); this.d = o.d; this.nom = nom;
  }
  cible() { const L = this.L?.filter((a) => a.state === 'run' && !a.doomed) || []; const G = this.G; return L.sort((a, b) => Math.abs(wrap((a.az2 ?? 0))) - Math.abs(wrap((b.az2 ?? 0))))[0] || null; }
  tick(dt, rdt) {
    const G = this.G; if (!this.L || this.fini1) { if ((this.att -= rdt) < 0 && !G.kc) { if (this.n >= this.tot) return G.finish(); this.fini1 = 0; this.att = 1; this.suite(); } this.mire = null; return; }
    const c = this.cible(); if (!c) { this.fini1 = 1; this.att = this.eu ? 3.1 : 1.3; this.eu = 0; this.mire = null; return; }
    this.mire = c.c.root.position; this.d = Math.hypot(this.mire.x - G.poste.x, this.mire.y - G.poste.y, this.mire.z - G.poste.z); if (this.imp && (this.imp.t -= rdt) < 0) this.imp = null;
    if (G.fired > this.f0) { this.tirs += G.fired - this.f0; this.f0 = G.fired; } const vol = G.shots.some((s) => !s.done);
    if (!vol) this.t -= dt; const parti = this.t <= 0;
    for (const a of this.L) {
      if (a.state !== 'run' || a.doomed) continue; a.th -= dt; a.fear = 0; a.latV = 0; if (parti && a.etat !== 'part') { a.etat = 'part'; a.th = 9; }
      // très loin du bruit : après un coup manqué, il lève la tête, fait trois pas, s'arrête encore
      if (a.etat === 'part') { a.base = a.th > 0 ? .9 : 2.6; a.c.graze = lerp(a.c.graze, 0, dt * 3); }
      else if (a.etat === 'guet') { a.base = 0; a.c.alert = 1; a.c.graze = lerp(a.c.graze, 0, dt * 4); if (a.th < 0) { a.etat = 'va'; a.th = rnd(2, 3.4); } }
      else if (a.etat === 'va') { a.base = .5 * this.nv.v; if (a.th < 0) { a.etat = 'guet'; a.th = rnd(6, 8) * this.nv.t; } }
      else if (a.etat === 'marche' || a.etat === 'fuite') { const f = a.etat === 'fuite'; if (a.th < 0) { a.halte = !a.halte; a.th = a.halte ? rnd(5, 7) * this.nv.t : rnd(2.4, 3.6); } a.base = a.halte ? 0 : (f ? 1.5 : .65) * this.nv.v; if (a.halte && f) a.c.alert = 1; }
      else { a.base = 0; const lv = this.t < this.t0 * .3 || a.etat === 'crete'; a.c.graze = lerp(a.c.graze, lv || Math.sin(this.t * .55) > .72 ? 0 : 1, dt * 2.5); if (lv) a.c.alert = 1; }
    }
  }
  inquiete() { for (const a of this.L || []) if (a.state === 'run' && !a.doomed && a.etat !== 'part') { a.etat = 'guet'; a.th = rnd(4.5, 6.5) * this.nv.t; } if (this.t > 0 && this.tirs < 9) this.t = Math.max(this.t, Math.min(this.t0, 15 * this.nv.t)); }
  /** balle manquée : poussière, écart écrit à l'endroit de l'impact, et repère dans la lunette pour corriger */
  rate(s) {
    if (!this.L) return true; const G = this.G, sol = s.d < G.portee, P = (sol ? s.p : s.near?.p || s.p).clone(), N = s.near; this.inquiete();
    if (sol) { const k = .5 + s.d * .0042; for (let i = 0; i < 16; i++) G.fx.add({ x: P.x + rnd(-.2, .2), y: P.y + .1, z: P.z + rnd(-.2, .2), vx: rnd(-.8, .8), vy: rnd(.6, 2.6) * k, vz: rnd(-.6, .6), g: .5, drag: 1.5, life: rnd(1.8, 3.6), s0: .22 * k, s1: rnd(.7, 1.5) * k, r: 1.5, gr: 1.4, b: 1.2, a: .55 }); for (let i = 0; i < 14; i++) G.fx.add({ x: P.x, y: P.y + .1, z: P.z, vx: rnd(-2.5, 2.5), vy: rnd(2, 6), vz: rnd(-1, 2.5), g: 9, drag: .3, life: rnd(.7, 1.4), s0: .10 * k, s1: .06 * k, r: .32, gr: .28, b: .22 }); }
    const e = G.poste, vise = s.vis, ang = (q) => [Math.atan2(q.x - e.x, -(q.z - e.z + .12)), Math.atan2(q.y - e.y, Math.hypot(q.x - e.x, q.z - e.z))], A = ang(N ? N.p : P), V = [Math.atan2(vise.x, -vise.z), Math.asin(vise.y)]; this.rep = [wrap(A[0] - V[0]) * 1000, (A[1] - V[1]) * 1000];
    let t = 'Loin de l’animal', u = ''; if (N) { const m = (v) => (Math.abs(v) < 1 ? `${Math.max(1, Math.round(Math.abs(v) * 10)) * 10} cm` : `${Math.abs(v).toFixed(1).replace('.', ',')} m`), h = N.o.x * Math.cos(A[0]) + N.o.z * Math.sin(A[0]), y = N.o.y, vy = `${m(y)} trop ${y > 0 ? 'haut' : 'bas'}`, vx = `${m(h)} trop à ${h > 0 ? 'droite' : 'gauche'}`; [t, u] = Math.abs(y) >= Math.abs(h) ? [vy, Math.abs(h) > .25 ? vx : ''] : [vx, Math.abs(y) > .25 ? vy : '']; }
    this.imp = { P, t: 7, txt: t, sous: u, n: (this.imp?.n || 0) + 1 }; if (!this.vuRep) { this.vuRep = 1; setTimeout(() => G.mode === 'hunt' && G.ui.combo('Corrigez', 1, 'Placez le point blanc sur l’animal'), 900); } return true;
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
