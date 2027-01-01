// La Balle au galop : les zones, le ralenti et la fiche de La Balle juste, sur des animaux lancés à travers la sierra.
import * as THREE from 'three';
import { clamp, smooth } from './fx.js';
import { openness } from './world.js';
import { SPECIES } from './data-game.js';
import { Juste, REAC, ZJ } from './juste.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// p : trajet ; les animaux d'un même passage se suivent à quelques mètres
const PAS = [
  { g: ['solitaire'], dit: 'Il coupe le versant' },
  { g: ['cerf'], dit: 'Au grand galop' },
  { g: ['sanglier', 'sanglier'], dit: 'Ils se suivent' },
  { g: ['belier'], dit: 'À flanc de sierra' },
  { g: ['solitaire', 'sanglier', 'sanglier'], p: 'large', dit: 'Ils dévalent' },
  { g: ['biche', 'cerf'], t: 'Une biche et un cerf', dit: 'La biche devant' },
  { g: ['belier', 'mouflonne', 'belier'], dit: 'Une petite harde' },
  { g: ['solitaire'], p: 'large', dit: 'Droit dans la pente' },
  { g: ['solitaire', 'sanglier', 'sanglier', 'sanglier', 'sanglier'], dit: 'Toute la compagnie' },
  { g: ['dixhuit'], dit: 'Le Dix-huit cors' },
];
const VIT = { facile: 1.18, normal: 1.06, difficile: .94 }; // corrige l'écart entre les niveaux : ils doivent vraiment courir
// lancés, certains coups ne donnent pas la même chute : l'élan l'emporte
const COURSE = {
  foudre: (a) => (a.v0 > 3.5 ? 'vrille' : 'foudre'),
  plongeon(a, t, M) { M.corps(a, { av: smooth(0, .16, t), tete: .6 }, 22); a.vc = a.v0; return a.v0 > 3.5 ? t > .17 && 'culbute' : REAC.plongeon(a, t, M); },
  chancelle(a, t, M) { M.corps(a, { av: smooth(.5, 1.3, t) * .7, ar: smooth(.9, 1.5, t) * .5, tete: .7, roule: .22 * Math.sin(t * 8) * smooth(0, .4, t) }, 8); a.vc = a.v0 * (1 - .45 * smooth(.3, 1.4, t)); return t > 1.45 && 'roule'; },
  poumons: (a, t, M) => REAC.poumons(a, t * 1.5, M),
  tourne(a, t, M) { M.corps(a, { tete: .8 * smooth(0, .6, t), roule: .2 * Math.sin(t * 7) }, 7); a.vc = a.v0 * (1 - .4 * smooth(0, 1.8, t)); return t > 1.9 && 'vrille'; },
};

export class Galop extends Juste {
  constructor(G) { super(G); this.tot = PAS.length; this.bande = []; this.reac = COURSE; this.patience = 22; this.total = PAS.reduce((n, p) => n + p.g.length, 0); this.att = .6; }
  debut() { super.debut(); const G = this.G; G.H.zoom = 4.6; G.finesse = .85; G.limite = 1.5; G.zero = 60; G.hunt.speed *= VIT[G.level]; }
  suite() {
    const G = this.G, o = this.o = { c: 0, ...PAS[this.n++] }; for (const a of G.animals) if (a.state !== 'gone') { a.dispose(); a.state = 'gone'; } this.efface();
    const L = this.bande = G.spawn({ g: o.g, p: o.p || 'travers', ecart: 7, muet: 1 }), P = L[0].path, e = G.poste; let s0 = 0; // inutile de l'attendre derrière la crête : il part juste avant d'entrer dans le champ
    for (let i = 0; i < 100; i++) { const p = P.getPointAt(i / 100); if (Math.abs(wrap(Math.atan2(p.x - e.x, -(p.z - e.z)))) < .78 && openness(p.x, p.z) > 3) { s0 = i / 100 * P.getLength(); break; } } s0 = Math.max(0, s0 - 9);
    for (const a of L) { a.s += s0; a.e = 'court'; a.r = null; a.tirs = 0; a.peur = a.te = a.vc = 0; a.sens = 1; a.hit = 0; a.H = a.S.scale * { boar: .85, stag: 1.25, roe: .68, mouflon: 1.12 }[a.S.kind]; a.c.rx = {}; a.update = (dt) => this.vit(a, dt); a.test = (p, q) => this.touchee(a, p, q); }
    this.a = L[0]; this.f0 = G.fired; this.fiche = this.prevu = null; this.suivant = 0; const k = o.g[0]; G.ui.combo(this.n === this.tot ? 'Le dernier' : o.t ? o.t : o.g.length > 1 ? `${o.g.length} ${{ boar: 'sangliers', mouflon: 'mouflons' }[SPECIES[k].kind]}` : SPECIES[k].nom, this.n === this.tot ? 5 : 1, o.dit);
  }
  vit(a, dt) {
    const k = this.G.kc; if (k && a.state === 'run') dt *= k.pr.a !== a ? (k.ph === 2 ? .10 : 1) : k.ph === 1 ? .2 : 1; // pendant le ralenti, les autres l'attendent
    if (a.r || a.e !== 'court' || a.state !== 'run') { if (a.state === 'run') a.s += a.v * dt; return super.vit(a, dt); }
    a.constructor.prototype.update.call(a, dt); if (a.state !== 'run') return; a.cv = a.cap = a.head ?? 0; a.vb = a.base;
  }
  /** blessé, il garde sa trajectoire : toujours sur le versant, toujours visible */
  guide(a, dt) { const P = a.path, u = clamp((a.s + 5) / a.L, 0, 1), p = P.getPointAt(u), t = P.getTangentAt(u); a.cap = Math.atan2(-(p.z + t.x * a.lat - a.pos.z), p.x - t.z * a.lat - a.pos.x); if (a.e === 'part' && !a.r) a.vc = a.vb * 1.15; }
  hors(a) { return a.s >= a.L - 6; }
  fuis() {}
  calme(a) { a.r = null; a.e = 'part'; a.cp = 1; a.te = 1e9; a.c.rx.cabre = a.c.rx.saut = 0; }
  touche(a, zone, P, s, w) { if (!a.r) a.v0 = a.v; a.vc = a.v; this.a = a; const r = super.touche(a, zone, P, s, w); a.duree = rnd(1.5, 2.3); return r; }
  /** secondes de ralenti avant de rendre la main : assez pour le voir bouler, pas plus */
  suivi(a) { return a.mortel && ZJ[a.zone].q > 1 ? (this.bande.some((b) => b !== a && b.state === 'run') ? 6.5 : 8.5) : 0; }
  compte(a) { super.compte(a); this.f0 = this.G.fired; }
  rate() { return false; }
  evade(a) { const G = this.G; G.log.push({ faute: `${a.S.nom} passé`, perdu: 1, pts: 0 }); G.belles = 0; this.att = 1.6; if (!this.bande.some((b) => b.state === 'run')) G.ui.toast('Passé', 'miss', '', 'au suivant'); }
  tick(dt, rdt) {
    this.fini1 = 0; const G = this.G, V = this.bande.filter((a) => a.state === 'run'); if (!G.kc) { let m = 9; const L = V.filter((a) => a.c.root.visible && !a.mortel); for (const a of L) { const e = Math.abs(a.az2 ?? 9); if (e < m) { m = e; this.a = a; } } if (!L.length && V.length) this.a = V[0]; }
    if (!V.length) this.a = null; super.tick(dt, rdt);
  }
  kts(k) { return k.ph === 2 ? super.kts(k) * (this.bande.some((a) => a !== k.pr.a && a.state === 'run') ? 1.15 : 1) : super.kts(k); }
  rends() { const a = this.a; if (a && (a.state !== 'run' || a.mortel)) { const b = this.bande.find((q) => q.state === 'run' && !q.mortel && q.c.root.visible); if (b) this.a = b; } super.rends(); }
  vise(f) { super.vise(f < .01 ? f * 2 : f); }
  get mire() { return null; }
  temps() { return `${Math.max(1, this.n)} sur ${this.tot}`; }
  jauge() { const a = this.bande.find((q) => q.state === 'run' && q.r && !q.mortel); return a ? ['Blessé, doublez', clamp(1 - a.rt / this.patience), 'ch'] : null; }
  fini() { return [`${this.pris} sur ${this.total}`, `${this.nets} d’une seule balle bien placée`]; }
}
