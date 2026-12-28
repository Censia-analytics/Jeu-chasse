// Le Tir de légende : en montagne, huit occasions, de plus en plus loin. Distance, vent et souffle décident de tout.
import * as THREE from 'three';
import { clamp, lerp } from './fx.js';
import { height, slope } from './world.js';
import { SPECIES } from './data-game.js';
import { audio } from './audio.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const NIV = { facile: { v: .55, t: 1.5, sway: .42 }, normal: { v: .85, t: 1.15, sway: .60 }, difficile: { v: 1.15, t: .9, sway: .85 } };
// d : distance ; k : animaux ; a : allure ; t : secondes avant qu'ils ne partent ; v : force du vent
const OCC = [
  { d: 190, k: ['chamois'], a: 'broute', t: 34, v: 0, dit: 'Il broute, prenez votre temps' },
  { d: 235, k: ['belier'], a: 'broute', t: 30, v: 1, dit: 'Un mouflon sur sa vire' },
  { d: 270, k: ['chamois', 'chamois', 'chamois'], a: 'marche', t: 32, v: 2, dit: 'Une petite harde qui se déplace' },
  { d: 310, k: ['bouc'], a: 'crete', t: 28, v: 2, dit: 'Un vieux bouc, sur la crête' },
  { d: 335, k: ['cerf', 'biche'], a: 'marche', t: 30, v: 3, dit: 'Un cerf traverse les éboulis' },
  { d: 365, k: ['chamois'], a: 'fuite', t: 34, v: 3, dit: 'Il court et s’arrête, tirez à l’arrêt' },
  { d: 400, k: ['belier', 'belier'], a: 'marche', t: 30, v: 4, dit: 'Deux béliers, très haut' },
  { d: 455, k: ['fantome'], a: 'crete', t: 36, v: 5, dit: 'Le Fantôme des cimes' },
];

export class Sniper {
  constructor(G) { this.G = G; this.n = 0; this.tot = OCC.length; this.att = .6; this.pris = 0; this.prem = 0; this.max = 0; this.apresfin = 4; this.mire = null; this.trace = 1; this.W = 0; }
  debut() {
    const G = this.G; this.nv = NIV[G.level]; G.hunt.duree = 1e9; G.limite = 1.0; G.loin = 900; G.portee = 760; G.VB = 640 * G.cal.v; G.H.sway *= this.nv.sway / G.lv.sway; G.H.breath += 2; G.zero = 200; G.vent = new V3(); G.finesse = .5; G.pitch = -.11; G.fx.terre = [.42, .40, .36];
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
    const w = o.v * this.nv.v; this.W = o.v ? (Math.random() < .5 ? -1 : 1) * Math.round(w * rnd(.85, 1.2) * 2) / 2 : 0; G.vent.set(this.W * 1.6, 0, 0); G.world.vent?.(this.W);
    for (const a of G.animals) if (a.pose) { a.dispose(); a.state = 'gone'; }
    this.L = G.spawn({ g: o.k, chemin: P, bande: 'x', muet: 1 }); const S = P.getLength(); this.L.forEach((a, i) => { a.s = S * (o.a === 'broute' || o.a === 'crete' ? .5 : .36) - i * 3.4; a.lat = 0; a.base = a.v = 0; a.etat = o.a; a.th = rnd(1, 3); a.halte = o.a !== 'fuite'; a.c.graze = o.a === 'broute' ? 1 : 0; });
    this.t = this.t0 = o.t * this.nv.t; this.tirs = 0; this.f0 = G.fired; this.fini1 = 0; this.alerte = 0; const b = this.L[0], nom = SPECIES[o.k[0]].nom; G.ui.combo(this.n === this.tot ? 'La dernière' : `Occasion ${this.n}`, this.n === this.tot ? 5 : 1, o.dit); if (b.S.legende) audio.signal('vue', true); this.d = o.d; this.nom = nom;
  }
  cible() { const L = this.L?.filter((a) => a.state === 'run' && !a.doomed) || []; const G = this.G; return L.sort((a, b) => Math.abs(wrap((a.az2 ?? 0))) - Math.abs(wrap((b.az2 ?? 0))))[0] || null; }
  tick(dt, rdt) {
    const G = this.G; if (!this.L || this.fini1) { if ((this.att -= rdt) < 0 && !G.kc) { if (this.n >= this.tot) return G.finish(); this.fini1 = 0; this.att = 1; this.suite(); } this.mire = null; return; }
    const c = this.cible(); if (!c) { this.fini1 = 1; this.att = this.eu ? 3.1 : 1.3; this.eu = 0; this.mire = null; return; }
    this.mire = c.c.root.position; this.d = Math.hypot(this.mire.x - G.poste.x, this.mire.y - G.poste.y, this.mire.z - G.poste.z); if (G.level === 'facile') G.zero = this.d;
    if (G.fired > this.f0) { this.tirs += G.fired - this.f0; this.f0 = G.fired; } const vol = G.shots.some((s) => !s.done);
    if (!vol) this.t -= dt; const parti = this.t <= 0;
    for (const a of this.L) {
      if (a.state !== 'run' || a.doomed) continue; a.th -= dt; if (a.fear > .9 && a.etat !== 'file' && !vol) this.effraie(a); if (parti && a.etat !== 'file') { a.etat = 'file'; a.th = 99; a.halte = false; }
      if (a.etat === 'file') { a.base = a.wound ? 4.2 : 7.5; a.c.graze = lerp(a.c.graze, 0, dt * 6); if (!parti && a.th < 0) { a.etat = 'guet'; a.th = rnd(5, 6.5) * this.nv.t; } }
      else if (a.etat === 'guet') { a.base = 0; a.c.alert = 1; if (a.th < 0) { a.etat = 'file'; a.th = parti ? 99 : rnd(2, 3.4); } }
      else if (a.etat === 'marche') { if (a.th < 0) { a.halte = !a.halte; a.th = a.halte ? rnd(3.5, 5.5) : rnd(4, 7); } a.base = a.halte ? 0 : 1.05; }
      else if (a.etat === 'fuite') { if (a.th < 0) { a.halte = !a.halte; a.th = a.halte ? rnd(4, 5) * this.nv.t : rnd(1.8, 2.8); } a.base = a.halte ? 0 : 5.5; if (a.halte) a.c.alert = 1; }
      else { a.base = 0; const lv = this.t < this.t0 * .3 || a.etat === 'crete'; a.c.graze = lerp(a.c.graze, lv || Math.sin(this.t * .55) > .72 ? 0 : 1, dt * 2.5); if (lv) a.c.alert = 1; }
    }
  }
  effraie(a) { a.fear = 0; a.etat = 'file'; a.th = rnd(2.4, 3.6); a.halte = false; this.t = Math.max(this.t, 9 * this.nv.t); }
  rate() { if (!this.L) return; for (const a of this.L) if (a.state === 'run' && !a.doomed) a.fear = 1; }
  evade() { if (this.L?.every((a) => a.state !== 'run')) { if (!this.eu) this.G.ui.toast('Parti derrière la crête', 'miss', '', this.n < this.tot ? 'La suivante sera plus loin' : ''); } }
  tue(a, { Q, d }) {
    const G = this.G; this.eu = 1; this.pris++; this.max = Math.max(this.max, Math.round(d)); const un = this.tirs + (G.fired - this.f0) <= 1; for (const b of this.L) if (b !== a && b.state === 'run') b.fear = 1;
    const k = (1 + Math.abs(this.W) * .08) * (Q > 1 ? 1.3 : Q ? 1 : .4), p = Math.round(d * d * (un ? .010 : .003) * k * G.lv.pts); G.score += p; if (un) this.prem++; G.worth = true; G.ui.score(G); setTimeout(() => G.ui.combo(un ? 'Du premier coup !' : 'Il est pour vous', un ? 5 : 3, `${Math.round(d)} m · +${p}`), 500);
  }
  /** à la mise en joue, la lunette tombe tout près de l'animal, jamais dessus */
  epaule() {
    const G = this.G, a = this.cible(); if (!a) return; const P = a.c.root.position, o = G.poste, y = wrap(Math.atan2(-(P.x - o.x), -(P.z - o.z)) - G.cap), p = Math.atan2(P.y + .6 - o.y, Math.hypot(P.x - o.x, P.z - o.z)); if (Math.hypot(wrap(y - G.yaw), p - G.pitch) > .30) return; const f = G.cam.aspect < 1 ? .0052 : .009; G.yaw = y + (Math.random() < .5 ? 1 : -1) * f; G.pitch = p + rnd(-.5, .8) * f;
  }
  /** correction de vent à la distance de l'animal, en milliradians (positif : tenir à droite) */
  tenir() { const t = this.d / this.G.VB; return -.5 * this.W * 1.6 * t * t / this.d * 1000; }
  /** chute de balle à la distance z, réglage compris, en milliradians */
  chute(z) { const v = this.G.VB; return 9.81 * (z - this.G.zero) / (2 * v * v) * 1000; }
  temps() { return `${Math.max(1, this.n)} sur ${this.tot}`; }
  jauge() {
    if (!this.mire) return ['On scrute le versant', 0]; const m = this.tenir(), q = Math.round(Math.abs(m) * 2) / 2, W = this.W, tr = q < .5 ? '' : `${q | 0 || ''}${q % 1 ? '½' : ''} trait${q >= 2 ? 's' : ''} à ${m > 0 ? 'droite' : 'gauche'}`;
    return [`${Math.round(this.d)} m · ${W ? `vent ${W > 0 ? '→' : '←'} ${String(Math.abs(W)).replace('.', ',')}` : 'pas de vent'}${W && tr && this.G.level === 'normal' ? ` · visez ${tr}` : ''}`, clamp(this.t / this.t0), this.t < this.t0 * .3 ? 'ch' : ''];
  }
  detail() { return `${this.pris} sur ${this.tot}${this.max ? `, ${this.max} m` : ''}`; }
  fini() { return [this.pris === this.tot ? 'Sans faute !' : `${this.pris} sur ${this.tot}`, this.prem ? `${this.prem} du premier coup` : 'La montagne gagne aujourd’hui']; }
  sortie() { const G = this.G; G.vent = null; G.cam.near = .06; G.cam.updateProjectionMatrix(); }
}
