// La Dégringolade : des hardes de mouflons traversent le versant au galop, au loin. On tient la hausse, on compte le temps de vol, et ils boulent jusqu'en bas.
import { clamp, lerp } from './fx.js';
import { height } from './world.js';
import { SPECIES } from './data-game.js';
import { audio } from './audio.js';
import { Sniper } from './sniper.js';

const rnd = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const NIV = { facile: { v: .47, sway: .10 }, normal: { v: .66, sway: .15 }, difficile: { v: .88, sway: .22 } };
// d : distance ; b, m : béliers et mouflonnes ; c : chamois ; v : allure en m/s
const HARDES = [
  { d: 150, b: 1, m: 4, v: 6.0, dit: 'Ils sortent de la barre' },
  { d: 170, b: 2, m: 5, v: 6.4, dit: '' },
  { d: 195, b: 3, m: 5, v: 6.8, dit: 'Tenez la hausse' },
  { d: 180, c: 8, v: 7.6, dit: 'Des chamois, plus rapides' },
  { d: 220, b: 3, m: 6, v: 7.0, dit: '' },
  { d: 250, b: 8, v: 7.2, dit: 'Rien que des béliers' },
  { d: 200, b: 5, m: 8, v: 7.6, dit: 'La grande harde' },
  { d: 240, b: 5, m: 7, f: 1, v: 7.6, dit: 'Le bélier d’or est avec eux' },
];

export class Hardes extends Sniper {
  constructor(G) { super(G); this.tot = HARDES.length; this.vus = 0; this.att = 1.2; this.apresfin = 5; this.pente = 1; this.poudre = 3; this.echelle = [100, 150, 200, 250, 300]; this.pleines = 0; this.long = 60; }
  debut() { const G = this.G; G.poste.z = -9; G.poste.y = height(0, -9) + 1.75; super.debut(); G.pitch = -.16; // au bord du replat : on voit la pente jusqu'au fond
    this.nh = NIV[G.level]; G.noKc = true; G.zero = 100; G.VB = 340 * G.cal.v; G.H.zoom = 12; G.finesse = 1.15; G.H.sway *= this.nh.sway / this.nv.sway; G.mod.cadence = .62; this.prepare(HARDES[0]); }
  /** la harde longe une vire au-dessus d'une bonne pente : de quoi dégringoler */
  note(x, z, a) {
    const e = this.G.poste, d = Math.hypot(x, z), y = height(x, z), P = (k) => height(x * (1 - k / d), z * (1 - k / d)), ux = x / d, uz = z / d; let hz = -9; for (let r = 3; r < 60; r += 4) hz = Math.max(hz, (height(e.x + ux * r, e.z + uz * r) + .5 - e.y) / r);
    let cache = 0; for (const k of [14, 28, 42]) if ((P(k) - e.y) / (d - k) < hz + .012) cache++; // le bas de la pente doit se voir par-dessus notre alpage
    return clamp(y - P(12), 0, 9) * .35 + clamp(y - P(26), 0, 18) * .18 - Math.abs(a) * 5 - cache * 3;
  }
  suite() {
    const G = this.G, o = this.o = HARDES[this.n++], P = this.S = this.trouve(o); if (!P) { this.att = .1; return; } if (HARDES[this.n]) this.prepare(HARDES[this.n]); this.imp = null;
    for (const a of G.animals) if (a.pose || a.state === 'gone') { if (a.state !== 'gone') a.dispose(); a.state = 'gone'; }
    const g = []; for (let i = 0; i < (o.b || 0); i++) g.push('belier'); for (let i = 0; i < (o.m || 0); i++) g.splice(1 + (Math.random() * g.length | 0), 0, 'mouflonne'); for (let i = 0; i < (o.c || 0); i++) g.push('chamois'); if (o.f) g.splice(3, 0, 'fantome');
    const v = o.v * this.nh.v; this.L = G.spawn({ g, chemin: P.c, bande: 'x', muet: 1 }); let k = 0; for (const a of this.L) { this.place(a, P); a.s = P.s0 + 3 - k; k += rnd(2.4, 5.2) * (.6 + .6 * this.nh.v); a.lat = rnd(-.9, .9); a.vb = v * rnd(.95, 1.06); a.base = a.v = a.vb; }
    this.vus += g.length; this.prisH = 0; this.fini1 = 0; this.t = this.t0 = 1; const c = this.L[0].path.getPointAt(clamp(P.s0 / this.L[0].L)); this.d = Math.hypot(c.x, height(c.x, c.z) - G.poste.y, c.z); G.ui.combo(this.n === this.tot ? 'La dernière harde' : `Harde ${this.n}`, this.n === this.tot ? 5 : 1, o.dit); audio.rumble(this.rel0(c), 60);
  }
  rel0(c) { return wrap(Math.atan2(-c.x, -c.z) - this.G.yaw) * -1; }
  /** celui que la flèche désigne : le plus proche de la visée, sinon la tête de la harde */
  tick(dt, rdt) {
    const G = this.G; this.cherchons(3); if (this.imp && (this.imp.t -= rdt) < 0) this.imp = null;
    if (!this.L || this.fini1) { this.mire = null; if ((this.att -= rdt) < 0) { if (this.n >= this.tot) return G.finish(); this.att = 2.4; this.suite(); } return; }
    const c = this.cible(); if (!c) { this.fini1 = 1; this.att = this.n >= this.tot ? 3.4 : 2.4; this.mire = null; if (this.prisH === this.L.length) { const b = Math.round(150 * this.L.length * G.lv.pts); this.pleines++; G.score += b; G.ui.score(G); setTimeout(() => G.ui.combo('Toute la harde !', 5, `+${b}`), 900); } return; }
    this.mire = c.c.root.position; this.d = Math.hypot(this.mire.x - G.poste.x, this.mire.y - G.poste.y, this.mire.z - G.poste.z);
    for (const a of this.L) { if (a.state !== 'run') continue; a.fear = 0; a.latV = 0; const fuite = a.s > a.hi + 1; a.base = fuite && !a.doomed ? 16 : a.vb * (a.wound ? 1.25 : 1) * (this.alerteT > 0 ? 1.12 : 1); if (a.s > a.hi + 9) a.s = Math.max(a.s, a.L - .5); }
    if (G.shots.length) for (const a of this.L) if (a.state === 'run') a.c.root.updateMatrixWorld(); // la balle est jugée sur la position exacte
    this.alerteT = Math.max(0, (this.alerteT || 0) - dt);
  }
  cible() { const L = this.L?.filter((a) => a.state === 'run' && !a.doomed && a.s < a.hi && a.s > 0) || []; return L.sort((a, b) => Math.abs(wrap(a.az2 ?? 0)) - Math.abs(wrap(b.az2 ?? 0)))[0] || (this.L?.some((a) => a.state === 'run' && (a.s <= a.hi || a.doomed)) ? this.L.find((a) => a.state === 'run') : null); }
  inquiete() { this.alerteT = 3; }
  /** écart dans le sens de la course : derrière, devant, haut ou bas */
  ecart(N) { const o = N.o, V = N.a.vel, v = Math.hypot(V.x, V.z) || 1, h = (o.x * V.x + o.z * V.z) / v, m = (x) => (Math.abs(x) < 1 ? `${Math.max(1, Math.round(Math.abs(x) * 10)) * 10} cm` : `${Math.abs(x).toFixed(1).replace('.', ',')} m`), A = `${m(h)} ${h < 0 ? 'derrière' : 'devant'}`, B = `${m(o.y)} trop ${o.y > 0 ? 'haut' : 'bas'}`; return Math.abs(h) > Math.abs(o.y) ? [A, Math.abs(o.y) > .4 ? B : ''] : [B, Math.abs(h) > .5 ? A : '']; }
  rate(s) { super.rate(s); if (this.imp) this.imp.t = 2.2; return true; }
  evade() {}
  tue(a, { n, d }) { const G = this.G; this.pris++; this.prisH++; this.max = Math.max(this.max, Math.round(d)); const reste = this.L.some((b) => b.state === 'run' && !b.doomed && b.s < b.hi); G.worth = !reste || a.shot.multi > 1 || !!a.S.legende || (n > 2 && n % 3 === 0); this.alerteT = 3; }
  epaule() {
    const G = this.G, a = this.cible(); if (!a) return; const P = a.c.root.position, o = G.poste, y = wrap(Math.atan2(-(P.x - o.x), -(P.z - o.z)) - G.cap), p = Math.atan2(P.y + .6 - o.y, Math.hypot(P.x - o.x, P.z - o.z)); if (Math.hypot(wrap(y - G.yaw), p - G.pitch) > .45) return; G.yaw = y; G.pitch = p + .003;
  }
  temps() { return `Harde ${Math.max(1, this.n)}/${this.tot}`; }
  jauge() { return this.mire ? [`${this.lue()} m`, this.n / this.tot] : [this.pris ? `${this.pris} au tapis` : 'Ils arrivent', this.n / this.tot]; }
  detail() { return `${this.pris} sur ${this.vus}`; }
  fini() { return [`${this.pris} mouflon${this.pris > 1 ? 's' : ''}`.replace(/mouflon/, 'bête'), this.pleines ? `${this.pleines} harde${this.pleines > 1 ? 's' : ''} entière${this.pleines > 1 ? 's' : ''}` : `sur ${this.vus} passées`]; }
  sortie() { super.sortie(); this.G.noKc = false; }
}
