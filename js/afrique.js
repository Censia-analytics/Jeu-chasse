// L'Afrique : la Grande Charge, le Troupeau, le Safari et la Balle juste sur les animaux de la savane.
// Ce fichier s'inscrit lui-même dans MODES ; il suffit de l'importer (main.js).
import * as THREE from 'three';
import { clamp, lerp, smooth } from './fx.js';
import { height, inPond } from './world.js';
import { ZONES } from './data-game.js';
import { audio } from './audio.js';
import { MODES, Guide, Poursuite, piste, faucher, renverser, noter } from './modes.js';
import { Juste, REAC } from './juste.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0], vif = (a) => a.state === 'run' && !a.S.interdit;

// ------------------------------------------------------------ La Grande Charge
const B = 'buffle', E = 'elephant', D = 'dagga';
const ASSAUTS = [[B], [B, B], [E], [B, B, B], [E, B], [D], [E, E], [B, B, E, B]];
/** À pied, face à ce qui charge. L'éléphant peut bluffer : oreilles ouvertes et tête haute, on le laisse s'arrêter. */
export class Charge {
  constructor(G) { this.G = G; this.vies = 3; this.n = 0; this.att = .8; this.pris = 0; this.calmes = 0; this.apresfin = 3.4; this.file = null; this.dx = 0; }
  debut() { const G = this.G; G.hunt.duree = 1e9; G.world.mirador.visible = false; this.o = G.poste; this.o.x = 40; this.o.z = -13; G.cap = Math.PI / 2; G.limite = 1.05; G.pitch = -.04; G.mod.glisse = 0; this.sol(); }
  sol() { this.o.y = height(this.o.x, this.o.z) + 1.66 + (this.bob || 0); }
  vague() {
    const n = ++this.n, G = this.G; let L = ASSAUTS[n - 1]; if (!L) L = Array.from({ length: Math.min(8, 2 + (n >> 1)) }, (_, i) => (i === 0 && n % 4 === 0 ? D : Math.random() < .3 ? E : B));
    this.file = L.map((k, i) => ({ k, t: i * Math.max(.7, 2.6 - n * .12) + rnd(0, .4) })); this.t = 0; G.ui.combo(`Charge ${n}`, 1, n === 1 ? 'Un vieux mâle vous a vu' : n === 3 ? 'Oreilles ouvertes, il bluffe : ne tirez pas' : n === 5 ? 'Tête basse et oreilles plaquées : tirez' : n === 6 ? 'Le Vieux Dagga, il encaisse' : ''); audio.rumble(0, 45);
  }
  lache(k) {
    const G = this.G, o = this.o, el = k === E, d = el ? rnd(46, 54) : rnd(46, 58); let z = 0; for (let i = 0; i < 12; i++) { z = rnd(-32, 6); if (this.dz == null || Math.abs(z - this.dz) > 9) break; } this.dz = z; const x = o.x - Math.sqrt(Math.max(400, d * d - (z - o.z) ** 2)), g = new Guide(x, z), [a] = G.spawn({ g: [k], chemin: g, bande: 'x', muet: 1 });
    a.gd = g; a.s = 1; a.file = 1; g.tourne(o.x, o.z, 9, 9); a.base = a.v = 0; a.etape = 'guet'; a.te = el ? 1.7 : rnd(.9, 1.5); a.pv = k === D ? 5 : el ? 3.4 : 2; a.vs = (el ? 8.2 : 10.8) * G.hunt.speed ** .7 * (1 + Math.min(.35, .025 * this.n)); a.bluff = el && (this.n === 3 || (this.n !== 5 && Math.random() < .5)); a.c.rx = {}; a.ro = el ? 1 : 0; const P = a.constructor.prototype; a.update = (dt) => { a.fear = 0; P.update.call(a, dt); if (a.state === 'run') this.allure(a, dt); };
  }
  /** la posture dit l'intention, avant même qu'il parte */
  allure(a, dt) {
    const c = a.c, x = c.rx, e = 1 - Math.exp(-dt * 5), vrai = a.etape === 'charge' && !a.bluff; x.tete = lerp(x.tete || 0, vrai ? (a.S.kind === 'elephant' ? .55 : .42) : 0, e); x.secoue = lerp(x.secoue || 0, a.etape === 'stop' ? .8 : 0, e);
    if (a.S.kind !== 'elephant') return; a.ro = lerp(a.ro, vrai ? 0 : 1, e); c.alert = vrai ? 0 : .9; const B = c.bones, f = Math.sin(c.t * 3.2) * .12 * a.ro; B.earL.rotation.set(0, lerp(.42, -1.15, a.ro) + f, 0); B.earR.rotation.set(0, lerp(-.42, 1.15, a.ro) - f, 0); if (vrai) B.jaw.rotation.z = -1.0 * (1 - a.ro);
  }
  tick(dt) {
    const G = this.G, o = this.o; if (!this.file) { if ((this.att -= dt) < 0) this.vague(); } else { this.t += dt; while (this.file.length && this.file[0].t < this.t) this.lache(this.file.shift().k); }
    let reste = 0, pres = null; for (const a of G.animals) {
      if (!a.gd || a.state !== 'run') continue; const g = a.gd, d = Math.hypot(g.p.x - o.x, g.p.z - o.z); a.dd = d; a.te -= dt;
      if (a.etape === 'guet') { a.base = 0; g.tourne(o.x, o.z, dt, 3); if (a.te < 0) { a.etape = 'charge'; if (!this.dit) { this.dit = 1; G.ui.toast('Il charge !', 'warn'); } } }
      else if (a.etape === 'charge') { g.va(o.x, o.z); a.base = a.vs * (a.frein || 1); a.v = Math.max(a.v, 1); g.avance(a, dt, 2.5); if ((a.tp = (a.tp || 0) - dt) < 0 && a.c.root.visible) { a.tp = .09; G.fx.add({ x: g.p.x - g.t.x, y: a.pos.y + .2, z: g.p.z - g.t.z, vx: rnd(-.6, .6), vy: rnd(.5, 1.5), vz: rnd(-.6, .6), drag: 1.4, life: rnd(1, 1.9), s0: .5, s1: rnd(1.8, 3), r: .72, gr: .54, b: .36, a: .2 }); } if (a.bluff && d < 14) { a.etape = 'stop'; a.te = 1.7; } else if (d < (a.S.kind === 'elephant' ? 3.2 : 2)) { this.renverse(a); if (G.over) return; } }
      else if (a.etape === 'stop') { a.base = 0; g.tourne(o.x, o.z, dt, 3); if (a.te < 0) { a.etape = 'part'; if (!a.touche) this.sangfroid(a); } }
      else { const s = a.cp ||= g.p.z < o.z ? -1 : 1; g.va(g.p.x - 30, g.p.z + s * 22); a.base = a.vs * .7; g.avance(a, dt, 1.5); if (d > 62) { a.state = 'gone'; a.dispose(); continue; } }
      if (a.etape !== 'part') { reste++; if (a.etape === 'charge' && (!pres || d < pres.dd)) pres = a; }
    }
    this.pres = pres; if (pres && pres.dd < 32 && (this.ht = (this.ht || 0) - dt) < 0) { this.ht = clamp(pres.dd / 40, .28, .8); audio.thud(G.rel(pres.pos)[0], pres.dd, .5, true); G.shake = Math.max(G.shake, clamp(1.1 - pres.dd / 30) * .7); }
    if (this.file && !this.file.length && !reste) { this.file = null; this.att = 1.9; } this.sol();
  }
  sangfroid(a) { const G = this.G, p = Math.round(600 * G.lv.pts); this.calmes++; G.score += p; G.ui.score(G); G.ui.combo('Sang-froid', 4, `Il bluffait, +${p}`); audio.chain(2); }
  renverse(a) { const G = this.G; this.vies--; a.etape = 'part'; G.shake = 9; G.toggleScope(false); audio.thud(0, 1, 1, true); audio.impact('flesh', 0, 1); navigator.vibrate?.([120, 50, 80]); this.culb = 1; G.ui.toast(a.S.kind === 'elephant' ? 'Il vous a balayé' : 'Il vous a renversé', 'bad', '', this.vies > 0 ? `encore ${this.vies} vie${this.vies > 1 ? 's' : ''}` : ''); G.ui.score(G); for (const b of G.animals) if (b !== a && b.gd && b.state === 'run' && b.etape === 'charge' && b.dd < 24) b.etape = 'part'; if (this.vies <= 0) G.finish(); } // les suivants passent, on a le temps de se relever
  touche(a, zone, P, s, w) {
    if (!a.gd) return false; const G = this.G, el = a.S.kind === 'elephant', dir = s.v.clone().normalize(), [az, d] = G.rel(P), net = zone === 'tete' || zone === 'cou' || (zone === 'coeur' && !el) || (zone === 'colonne' && !el), dg = net ? 9 : { coeur: 2.4, colonne: 1.8, epaule: 1.2, corps: .9, patte: .9, arriere: .6 }[zone];
    a.touche = 1; a.hitDir = dir; a.power = 1.5; a.qual = zone === 'tete' || zone === 'cou' || (zone === 'coeur' && (w?.d ?? 1) < .55) ? 2 : net || zone === 'coeur' ? 1 : 0; a.pv -= a.key === D ? Math.min(dg, 2.6) : dg; audio.smack(az, d, zone, a.qual, G.cal.p); this.poussiere(P, dir); G.puff(P, dir, a, 1.3); G.shake = Math.max(G.shake, 1); navigator.vibrate?.([25, 30, 45]); G.ui.mark(a.qual > 1 ? 'parti or' : a.qual ? 'parti bel' : 'blesse'); a.shot = { zone, d, was: !a.qual, t: G.time, v: a.v, w: { ...w }, multi: 1 };
    if (a.pv <= 0) { a.dead0 = a.dd; if (a.dd < 8) a.v = Math.min(a.v, 2.1); a.fell(a.dd < 8 ? 'pose' : 'culbute', zone); G.killed(a); G.worth = true; return true; }
    a.c.stag = .001; a.v *= el ? .55 : .3; a.frein = Math.max(.62, (a.frein || 1) * .88); if (a.etape === 'guet') a.te = Math.min(a.te, .2); G.ui.toast(a.bluff ? 'Il bluffait, et vous l’avez piqué' : `${ZONES[zone]}, il encaisse`, 'warn', '', a.bluff ? 'maintenant il charge' : 'Doublez !'); a.bluff = false; if (a.etape !== 'guet') a.etape = 'charge'; return true;
  }
  /** la grosse balle soulève la poussière du cuir */
  poussiere(P, d) { const G = this.G; for (let i = 0; i < 12; i++) G.fx.add({ x: P.x, y: P.y, z: P.z, vx: -d.x * rnd(.5, 4) + rnd(-1.6, 1.6), vy: rnd(-.2, 2.2), vz: -d.z * rnd(.5, 4) + rnd(-1.6, 1.6), drag: 2.6, life: rnd(.5, 1.2), s0: .12, s1: rnd(.5, 1.2), r: .72, gr: .54, b: .38, a: .34 }); }
  tue(a) {
    const G = this.G, d = a.dead0 ?? 30; this.pris++; if (a.bluff) { const p = Math.round(900 * G.lv.pts); G.score -= p; G.log.push({ faute: 'Il ne faisait que bluffer', pts: -p }); G.fautes++; G.ui.score(G); setTimeout(() => G.ui.toast('Il bluffait', 'bad', `−${p}`), 300); return; }
    const pr = Math.round((d < 5 ? 1400 : d < 9 ? 900 : d < 15 ? 500 : 150) * (a.S.kind === 'elephant' ? 1.4 : 1) * Math.min(2.2, 1 + .08 * (this.n - 1)) * (a.qual ? 1 : .6) * G.lv.pts); G.score += pr; G.ui.score(G); if (d < 15) setTimeout(() => G.ui.combo(d < 5 ? 'À vos pieds !' : d < 9 ? 'Arrêté net !' : 'Stoppé', d < 9 ? 5 : 3, `+${pr}`), 300);
  }
  apres_(dt) { this.bascule(dt); }
  bascule(dt) { const G = this.G; if (this.culb > 0) { this.culb -= dt * (this.vies > 0 ? .6 : .12); const k = smooth(0, .25, 1 - this.culb) * smooth(0, .5, this.culb); G.roul = k * 1.15; G.tang = k * .35; this.bob = -k * 1.25; this.sol(); } else if (G.roul) { G.roul = G.tang = 0; this.bob = 0; } }
  temps() { return `Charge ${Math.max(1, this.n)}`; }
  jauge() { const a = this.pres; return a ? [`${a.S.nom} à ${Math.round(a.dd)} m`, clamp(1 - a.dd / 65), a.dd < 24 ? 'ch' : ''] : ['Scrutez la savane', 0]; }
  detail() { return `Charge ${this.n}`; }
  fini() { return ['La brousse a gagné', `Vous avez tenu ${Math.max(0, this.n - 1)} charge${this.n > 2 ? 's' : ''}`]; }
  sortie() { this.G.world.mirador.visible = true; }
}

// ------------------------------------------------------------ Le Troupeau
const courbe = (P) => { const c = new THREE.CatmullRomCurve3(P.map(([x, z]) => new V3(x, 0, z)), false, 'centripetal'); c.arcLengthDivisions = 240; return c; };
/** Un .600 et des buffles en rangs serrés : la balle traverse, les corps fauchent ceux qui suivent. */
export class Troupeau {
  constructor(G) { this.G = G; this.duree = 90; this.att = .3; this.best = 0; this.cote = 1; this.nb = 0; this.poudre = 1.6; }
  debut() { const G = this.G; G.hunt.duree = 1e9; G.world.mirador.visible = false; G.poste.x = -6; G.poste.z = -3; G.poste.y = height(-6, -3) + 2.15; G.limite = 1.35; G.pitch = -.03; G.mod.perce = 6; G.mod.glisse = .5; G.hunt.speed = .55 + .45 * G.hunt.speed; }
  get reste() { return this.duree - Math.max(0, this.G.t); }
  lache() {
    const G = this.G, s = this.cote *= -1, k = ++this.nb, z = rnd(-22, -15), P = [[-104, z - 6], [-60, z - 3], [-24, z + rnd(-2, 2)], [18, z + rnd(-2, 2)], [58, z - 2], [104, z - 5]]; if (s < 0) P.reverse(); const n = Math.min(12, 7 + k), L = G.spawn({ g: Array.from({ length: n }, (_, i) => (k === 5 && i === 2 ? D : B)), chemin: courbe(P), bande: k === 1 ? 'Le troupeau !' : k === 5 ? 'Le Vieux Dagga est avec eux' : 'x', sous: k === 1 ? 'Attendez qu’ils s’alignent' : 'Le plus gros, le plus sombre', muet: k !== 1 && k !== 5 });
    // trois de front : vus du tireur, ils se masquent, et c'est le moment de tirer
    L.forEach((a, i) => { a.s = 52 - (i / 3 | 0) * rnd(3.1, 3.7) - rnd(0, .5); a.lat = (i % 3 - 1) * 2.5 + rnd(-.3, .3); a.file = 1; a.base = a.v = L[0].base * rnd(.995, 1.005); }); audio.rumble(s > 0 ? -1 : 1, 40);
  }
  tick(dt) {
    const G = this.G, V = G.animals.filter(vif); if ((this.att -= dt) < 0 && this.reste > 5 && V.length < 6) { this.att = 2.2; this.lache(); }
    const F = G.animals.filter((a) => a.pose); if (F.length > 9) { const a = F.find((q) => Math.abs(G.rel(q.pos)[0]) > .5) || F[0]; a.state = 'gone'; a.dispose(); } // le terrain reste léger
    for (const c of G.animals) if (c.state === 'dead' && !c.pose) for (const a of faucher(G, c, 1.25, dt)) { if (Math.random() > .5) { a.doomed = false; c.roule += .3; continue; } const d = renverser(G, a, c, .8); a.chef = c.chef || c; this.compte(a, d); }
    if ((this.tr = (this.tr || 0) - dt) < 0 && V.length) { const d = Math.min(...V.map((a) => a.d || 99)); this.tr = .3; if (d < 45) { G.shake = Math.max(G.shake, .35 * clamp(1.3 - d / 45)); audio.thud(G.rel(pick(V).pos)[0], d, .35, true); } }
    if (this.reste < 6 && Math.ceil(this.reste) !== this.bip) { this.bip = Math.ceil(this.reste); audio.tick(); } if (this.reste <= 0) G.finish();
  }
  /** un buffle fauché par un autre compte pour la balle qui a couché le premier */
  compte(a, d) { const G = this.G, c = a.chef, n = c.suite = (c.suite || 1) + 1, p = Math.round(a.S.pts * (.5 + .25 * n) * G.lv.pts); G.score += p; noter(G, a, d, p, n); this.serie(c.tir || { n: 0 }, 1, p); G.ui.score(G); }
  serie(t, k) { t.n += k; if (t.n < 2) return; this.best = Math.max(this.best, t.n); const G = this.G, n = t.n; clearTimeout(this.ct); this.ct = setTimeout(() => { const p = Math.round(120 * n * n * G.lv.pts); if (G.M !== this || G.over) return; G.score += p; G.ui.score(G); G.ui.combo(`${n} d’une balle !`, Math.min(5, n), `+${p}`); audio.chain(Math.min(6, n)); }, 520); }
  tue(a) { const m = a.shot?.multi || 1; if (m === 1 || !this.tir) this.tir = { n: 0 }; a.tir = this.tir; this.serie(this.tir, 1); }
  temps() { const t = Math.max(0, Math.ceil(this.reste)); return `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`; }
  jauge() { return [this.best > 1 ? `Record : ${this.best} d’une balle` : 'La balle traverse', this.reste / this.duree, this.reste < 10 ? 'ch' : '']; }
  detail() { return this.best > 1 ? `${this.best} d’une balle` : ''; }
  fini() { return ['Le troupeau est passé', this.best > 1 ? `Jusqu’à ${this.best} d’une seule balle` : '']; }
  sortie() { clearTimeout(this.ct); this.G.world.mirador.visible = true; }
}

// ------------------------------------------------------------ Le Safari
/** La Poursuite en brousse : tout ce qui galope, et le buffle qui vient cogner. */
export class Safari extends Poursuite {
  constructor(G) { super(G); this.seul = true; }
  troupe(tour) {
    const G = this.G, cote = Math.random() < .5 ? 1 : -1, t = Math.random(), gros = tour > .25 && t < .30, L = gros ? [B] : t < .58 ? Array(2 + (Math.random() * 3 | 0)).fill('phaco') : t < .80 ? Array(2 + (Math.random() * 2 | 0)).fill('oryx') : ['koudou', 'koudoue'].slice(0, 1 + (Math.random() * 2 | 0)), ap = cote * rnd(8, 16);
    const S = G.spawn({ g: L, chemin: piste, bande: this.dit ? 'x' : 'Ça galope derrière !', sous: 'Le 4x4 ne ralentit pas', muet: this.dit, ecart: rnd(3, 4) }); this.dit = 1;
    S.forEach((a, i) => { a.s = this.s - 40 - i * rnd(2.5, 4); a.latM = 90; a.lat = cote * rnd(18, 28); a.file = 1; a.px = { but: rnd(-18, 2) - i * 1.8, lat: ap + rnd(-2.5, 2.5) + cote * i * .7, t: gros ? rnd(4, 7) : rnd(9, 15) - Math.min(4, tour), ph: 0, cote, charge: gros ? 1 : 0 }; a.v = a.base = this.vt * 1.3; });
  }
  fini() { return ['Retour au camp', 'Le 4x4 s’arrête']; }
}

// ------------------------------------------------------------ La Balle juste, Afrique
const OCC = [
  { d: 42, k: 'phaco', c: 0, z: 8, dit: 'De profil, il fouille' },
  { d: 52, k: 'koudou', c: 10, z: 7, dit: 'Les plus belles cornes de la brousse' },
  { d: 60, k: 'oryx', c: 40, z: 8, dit: 'De trois quarts arrière' },
  { d: 46, k: 'buffle', c: -28, z: 6, dit: 'Il vous fixe, de trois quarts' },
  { d: 50, k: 'leopard', c: 8, z: 9, dit: 'Petit et tacheté' },
  { d: 56, k: 'elephant', c: 4, z: 4.2, dit: 'Immense, mais le cœur est bas' },
  { d: 64, k: 'koudou', c: -45, z: 8, dit: 'De trois quarts avant' },
  { d: 60, k: 'tusker', c: -24, z: 4, dit: 'Le Grand Tusker' },
];
const LENT = { elephant: 5.2, buffle: 9 };
const LOURD = { // cinq tonnes ne bondissent pas
  bond(a, t, M) { if (a.S.kind !== 'elephant') return REAC.bond(a, t, M); M.corps(a, { av: .25 * smooth(.3, 0, t), tete: .3, roule: .05 * Math.sin(t * 4) * smooth(1, 3, t) }, 6); a.vc = t < .4 ? .5 : 5.2; if (t < .6) M.fuis(a, .6); return t > a.duree + 1 && 'assis'; },
  effleure(a, t, M) { if (a.S.kind !== 'elephant') return REAC.effleure(a, t, M); M.corps(a, { secoue: .5 * (1 - smooth(.6, 1.4, t)) }, 8); a.vc = 4.5; if (t < .5) M.fuis(a, .6); if (t > 3) M.calme(a); return 0; },
  panse(a, t, M) { const r = REAC.panse(a, t, M); if (a.S.kind === 'elephant') a.c.rx.saut = a.c.rx.cabre = 0; return r; },
};
export class Brousse extends Juste {
  constructor(G) { super(G, OCC); this.reac = LOURD; this.dits = { elephant: { coeur: 'Il part d’un trait, vacille, puis s’assoit de tout son poids.', sternum: 'Trop bas : le cuir est éraflé, il s’éloigne.', dos: 'Trop haut : éraflé, il s’éloigne.', ventre: 'Juste le cuir : il s’éloigne.' } }; }
  libre(x, z) { return !inPond(x, z, 1.3) && super.libre(x, z); }
  suite() { super.suite(); this.G.H.zoom = this.o.z; }
  guide(a) { const m = LENT[a.S.kind]; if (m) a.vc = Math.min(a.vc, m); }
}

Object.assign(MODES, { assaut: Charge, troupeau: Troupeau, safari: Safari, brousse: Brousse });
