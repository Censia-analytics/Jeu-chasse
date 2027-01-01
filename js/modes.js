// Les modes de sangliers. Chaque mode est une petite règle du jeu posée sur la battue (game.js) :
// debut() à l'ouverture, tick(dt) à chaque image, tue(a, tir) et evade(a) sur les animaux, touche(...) pour intercepter une balle,
// attend(vifs) et vague(sc, v) entre les vagues, temps() et jauge() pour l'affichage, fini() à la fin, sortie() pour tout ranger.
import * as THREE from 'three';
import { clamp, lerp, smooth, U } from './fx.js';
import { EYE, height, openness } from './world.js';
import { SPECIES, ZONES } from './data-game.js';
import { audio } from './audio.js';
import { Creature } from './creatures.js';
import { Sniper } from './sniper.js';
import { Hardes } from './hardes.js';
import { Petit } from './petit.js';
import { Juste } from './juste.js';
import { Galop } from './galop.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0], TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const mmss = (t) => { t = Math.max(0, Math.ceil(t)); return `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`; };
const vivant = (a) => a.state === 'run' && !a.S.interdit;
const courbe = (P) => { const c = new THREE.CatmullRomCurve3(P.map(([x, z]) => new V3(x, 0, z)), false, 'centripetal'); c.arcLengthDivisions = 240; return c; };

/** Ce qu'un bonus peut changer au tir et aux sangliers. */
export const MOD0 = { ricochet: 0, infini: 0, taille: 1, fauche: 0, lent: 1, coeur: 1, perce: 0, cadence: 1, pts: 1, belle: 1, glisse: 0, aimant: 0 };

/** Un sanglier qui roule fauche ceux qu'il rencontre. */
export function faucher(G, corps, R, dt) {
  const ch = corps.c.chute; if (!ch || corps.state !== 'dead') return []; corps.roule = (corps.roule || 0) + dt; const v = Math.hypot(ch.V.x, ch.V.z), L = []; if (corps.roule > 2.4 || (v < .8 && corps.roule > .5)) return L;
  const P = corps.c.root.position; for (const a of G.animals) if (vivant(a) && !a.doomed && a !== corps && a.s > 0) { const Q = a.c.root.position; if (Math.min(Math.hypot(Q.x - ch.X.x, Q.z - ch.X.z), Math.hypot(Q.x - P.x, Q.z - P.z)) < R * (a.S.scale + corps.S.scale) * .5) L.push(a); }
  return L;
}
export function renverser(G, a, corps, dur = 1) {
  const V = corps.c.chute.V, d = new V3(V.x, 0, V.z); if (d.lengthSq() < .01) d.copy(a.vel).setY(0); a.hitDir = d.normalize(); a.power = .9 + .25 * dur; a.qual = 1; a.fear = 1; a.v = Math.max(a.v, 4.5); a.fell(pick(['culbute', 'roule', 'vrille', 'culbute']), 'epaule');
  const [az, dd] = G.rel(a.c.root.position); audio.smack(az, dd, 'corps', 1, .8); G.shake = Math.max(G.shake, .55); G.fx.burst(a.c.root.position, G.snow ? 'snow' : 'dirt', 12); return Math.round(dd);
}
export const noter = (G, a, d, pts, n) => G.log.push({ key: a.key, nom: a.S.nom, zone: 'domino', d, pts, kind: a.S.kind, n, belle: false });

// ------------------------------------------------------------ La Partie folle
const I = (d) => `<svg viewBox="0 0 24 24">${d}</svg>`;
export const BONUS = {
  ricochet: { nom: 'Ricochet', txt: 'La balle rebondit sur le sanglier suivant', max: 3, ic: I('<path d="M3 5l7 8 4-7 3 12"/><path d="M13.500 15.500L17 18l2.500-3.500"/>'), f: (m) => { m.ricochet++; } },
  infini: { nom: 'Chargeur sans fond', txt: 'Plus jamais besoin de recharger', max: 1, ic: I('<path d="M12 12c-2-3-3.500-4-5.500-4a4 4 0 000 8c2 0 3.500-1 5.500-4s3.500-4 5.500-4a4 4 0 010 8c-2 0-3.500-1-5.500-4z"/>'), f: (m, G) => { m.infini = 1; G.ammo = G.H.mag; } },
  geants: { nom: 'Géants', txt: 'Énormes, faciles à toucher, points x1,5', max: 1, sans: 'nains', ic: I('<path d="M4 20V9l4-5h8l4 5v11M9 20v-5h6v5M9 9h.1M15 9h.1"/>'), f: (m) => { m.taille = 1.65; m.pts *= 1.5; } },
  nains: { nom: 'Miniatures', txt: 'Tout petits, mais points x2', max: 1, sans: 'geants', ic: I('<path d="M4 4l6 6M10 5v5H5M20 20l-6-6M14 19v-5h5"/>'), f: (m) => { m.taille = .62; m.pts *= 2; } },
  fauche: { nom: 'Boule de quilles', txt: 'Un sanglier qui boule renverse les autres', max: 1, ic: I('<circle cx="8" cy="15" r="5"/><path d="M17 20c-2-4 0-6 0-9a1.800 1.800 0 113 0c0 3 2 5 0 9z"/>'), f: (m) => { m.fauche = 1; m.glisse++; } },
  glisse: { nom: 'Savonnette', txt: 'Ils roulent deux fois plus loin', max: 2, ic: I('<path d="M3 17c4 0 4-3 8-3s4 3 10 3M5 9h9M8 5h11"/>'), f: (m) => { m.glisse++; m.pts *= 1.15; } },
  aimant: { nom: 'Balles aimantées', txt: 'Le tir se corrige tout seul', max: 2, ic: I('<path d="M6 4v8a6 6 0 0012 0V4h-4v8a2 2 0 01-4 0V4zM6 8h4M14 8h4"/>'), f: (m) => { m.aimant++; } },
  coeur: { nom: 'Gros cœur', txt: 'La zone parfaite est plus grande', max: 2, ic: I('<path d="M12 20S4 14.500 4 9.300A4.300 4.300 0 0112 7a4.300 4.300 0 018 2.300C20 14.500 12 20 12 20z"/>'), f: (m) => { m.coeur *= 1.4; } },
  perce: { nom: 'Perce-tout', txt: 'La balle traverse et continue', max: 2, ic: I('<path d="M2 12h20M17 7l5 5-5 5M8 5v4M8 15v4"/>'), f: (m) => { m.perce++; } },
  cadence: { nom: 'Gâchette folle', txt: 'La carabine tire bien plus vite', max: 2, ic: I('<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>'), f: (m) => { m.cadence *= .55; } },
  belle: { nom: 'Prime de précision', txt: 'Les belles balles valent moitié plus', max: 2, ic: I('<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M1 12h4M19 12h4"/>'), f: (m) => { m.belle *= 1.5; } },
  lent: { nom: 'Boue épaisse', txt: 'Les sangliers courent moins vite', max: 2, ic: I('<path d="M3 18h18M5 14c2-3 4 1 7-1s4-2 7 0M12 4v5M9 7l3 3 3-3"/>'), f: (m) => { m.lent *= .82; } },
  pardon: { nom: 'Pardon', txt: 'Deux évadés effacés', max: 3, si: (G) => G.evades >= 2, ic: I('<path d="M4 12a8 8 0 108-8H7M10 1L7 4l3 3"/>'), f: (m, G) => { G.evades = Math.max(0, G.evades - 2); G.ev0 = -1; } },
};
const FOLIES = [
  { nom: 'Vague éclair', txt: 'Peu nombreux, mais à toute vitesse', f: (sc) => { sc.g.length = Math.max(3, Math.ceil(sc.g.length * .5)); sc.v = 1.75; } },
  { nom: 'Vague naine', txt: 'Rien que des petits', f: (sc, m) => { sc.taille = m.taille * .6; } },
  { nom: 'Vague des colosses', txt: 'Rien que des gros', f: (sc, m) => { sc.taille = m.taille * 1.7; sc.g.length = Math.max(3, Math.ceil(sc.g.length * .7)); } },
  { nom: 'Marée noire', txt: 'Serrés comme jamais', f: (sc) => { sc.g = sc.g.concat(sc.g.slice(0, 5)).slice(0, 15); sc.ecart = 1.7; } },
];
export class Folie {
  constructor(G) { this.G = G; this.pris = {}; this.fait = 0; this.nb = 0; }
  attend(vifs) {
    const G = this.G; if (vifs) return true; if (this.fait >= G.vague) return !!this.ouvert; if (this.ouvert) return true; if ((this.pause = (this.pause ?? .9) - 1 / 60) > 0) return true; this.pause = null;
    const L = Object.keys(BONUS).filter((k) => { const b = BONUS[k]; return (this.pris[k] || 0) < b.max && !this.pris[b.sans] && (!b.si || b.si(G)); }), ch = []; while (ch.length < 3 && L.length) ch.push(L.splice(Math.random() * L.length | 0, 1)[0]);
    if (!ch.length) { this.fait = G.vague; return false; }
    this.ouvert = ch; G.toggleScope(false); G.ui.choix(ch.map((k) => ({ ...BONUS[k], n: this.pris[k] || 0 })), (i) => this.prend(ch[i])); return true;
  }
  prend(k) { if (!this.ouvert) return; const G = this.G; this.ouvert = null; this.fait = G.vague; this.pris[k] = (this.pris[k] || 0) + 1; this.nb++; BONUS[k].f(G.mod, G); G.ui.combo(BONUS[k].nom, 3); G.ui.score(G); G.ui.ammo(G); audio.chain(2); }
  vague(sc, v) { // les bonus s'additionnent, les vagues doivent suivre
    const G = this.G; sc.bande = `Vague ${v}`; sc.g = Array.from({ length: Math.min(16, 1 + Math.ceil(v * .95)) }, (_, i) => (v > 1 && i % 5 === 0 ? 'solitaire' : 'sanglier')); G.hunt.speed *= 1 + .07 * Math.max(0, v - 5); if (v > 2 && v % 3 === 0) { const f = pick(FOLIES.filter((x) => x !== this.der)); this.der = f; f.f(sc, this.G.mod); sc.bande = f.nom; sc.sous = f.txt; } else if (v > 1 && sc.sous === ' ') sc.sous = `${this.nb} bonus en poche`; }
  tue(a) { a.meneur = 1; }
  tick(dt) { const G = this.G; if (!G.mod.fauche) return; for (const c of G.animals.slice()) if (c.state === 'dead' && !c.pose && !c.S.interdit) for (const a of faucher(G, c, 1.7, dt)) { const d = renverser(G, a, c), p = Math.round(90 * G.mod.pts * G.lv.pts); G.score += p; noter(G, a, d, p, 1); G.hitT = 0; G.ui.combo('Strike !', 3, `+${p}`); G.ui.score(G); } }
  fini() { return [`Vague ${this.G.vague}`, 'Cinq évadés, c’est fini']; }
  sortie() { this.G.ui.choix?.(null); }
}

// ------------------------------------------------------------ Le Domino
export class Domino {
  constructor(G) { this.G = G; this.n = 0; this.tot = 8; this.max = 0; this.ch = 0; this.chT = -9; this.att = .4; this.pleins = 0; }
  debut() { const G = this.G; G.hunt.duree = 1e9; this.v0 = G.hunt.speed; }
  file() {
    const G = this.G, n = ++this.n, len = Math.min(16, Math.round(4.6 + 1.45 * n)); this.len = len;
    const P = G.animals.filter((a) => a.pose), garde = this.f || []; for (const a of P) if (P.length > 12 && !garde.includes(a) && (Math.abs(G.rel(a.c.root.position)[0]) > .5 || P.length > 26)) { a.dispose(); a.state = 'gone'; } // allège le terrain d'une file à l'autre
    G.hunt.speed = this.v0 * (1 + .035 * (n - 1)); const g = Array.from({ length: len }, (_, i) => (i === 0 || i % 6 === 0 ? 'solitaire' : 'sanglier')); this.f = G.spawn({ g, p: n < 3 ? 'travers' : pick(['travers', 'travers', 'large', 'lisiere']), file: 1, ecart: 1.95, bande: `File de ${len}`, sous: n === 1 ? 'Faites bouler le premier, les autres suivent' : n === this.tot ? 'La dernière, la plus longue' : `File ${n} sur ${this.tot}` }); this.tombes = 0;
  }
  tue(a, { Q }) { a.elan = Q > 1 ? 9 : Q ? 5 : 2; this.ouvre(); this.ch++; this.compte(a); }
  ouvre() { if (this.G.time - this.chT > 1.8) this.ch = 0; this.chT = this.G.time; }
  compte() { this.tombes++; this.max = Math.max(this.max, this.ch); if (this.tombes === this.len) { const p = Math.round(80 * this.len * this.G.lv.pts); this.pleins++; this.G.score += p; this.G.log.push({ key: 'solitaire', nom: 'File entière', zone: 'domino', d: 0, pts: p, kind: 'boar', n: 1 }); setTimeout(() => this.G.ui.combo('File entière !', 5, `+${p}`), 500); this.G.ui.score(this.G); } }
  tick(dt) {
    const G = this.G; for (const c of G.animals.slice()) if (c.state === 'dead' && c.elan > 0 && !c.pose) for (const a of faucher(G, c, 1.45, dt)) {
      if (a.state !== 'run' || c.elan <= 0) continue; const d = renverser(G, a, c); a.elan = c.elan - 1; c.elan = Math.max(1, c.elan - .5); this.ouvre(); this.ch++; const p = Math.round(45 * this.ch * G.lv.pts); G.score += p; noter(G, a, d, p, this.ch); G.best = Math.max(G.best, this.ch); this.compte(); audio.chain(Math.min(6, this.ch)); G.ui.combo(`${this.ch} dominos`, Math.min(5, this.ch), `+${p}`); G.hitT = 0; G.arret = .03; navigator.vibrate?.(16); G.ui.score(G); G.ui.prise?.(G);
    }
    if (!G.animals.some((a) => vivant(a) && !a.doomed) && G.time - this.chT > 1.6 && (this.att -= dt) < 0) { this.att = 1.1; if (this.n >= this.tot) G.finish(); else this.file(); }
  }
  temps() { return `File ${Math.max(1, this.n)}/${this.tot}`; }
  jauge() { return [`Plus longue chaîne : ${this.max}`, this.max / 16]; }
  detail() { return `Chaîne de ${this.max}`; }
  fini() { return [`Chaîne de ${this.max}`, 'Toutes les files sont passées']; }
}

// ------------------------------------------------------------ La Poursuite
const PIST = (() => { const P = []; for (let i = 0; i < 28; i++) { const a = -i / 28 * TAU + Math.PI / 2, c = Math.cos(a), s = Math.sin(a), f = (v) => Math.sign(v) * Math.pow(Math.abs(v), .55); P.push(new V3(f(c) * 50, 0, -45 + f(s) * 35)); } const c = new THREE.CatmullRomCurve3(P, true, 'centripetal'); c.arcLengthDivisions = 500; return c; })(); let PL = 0;
/** la piste sans fin, tour après tour */
export const piste = { getLength: () => 1e5, getPointAt: (u) => PIST.getPointAt(((u * 1e5 % PL) + PL) % PL / PL), getTangentAt: (u) => PIST.getTangentAt(((u * 1e5 % PL) + PL) % PL / PL) };
function pickup(bois) {
  const g = new THREE.Group(), peint = new THREE.MeshStandardMaterial({ color: 0x4f5d3a, roughness: .42, metalness: .35 }), fonc = new THREE.MeshStandardMaterial({ color: 0x23261f, roughness: .8 }), noir = new THREE.MeshStandardMaterial({ color: 0x111210, roughness: .9 }), rouge = new THREE.MeshStandardMaterial({ color: 0x7a1208, emissive: 0xff2a10, emissiveIntensity: .5 }), acier = new THREE.MeshStandardMaterial({ color: 0x9a9c96, roughness: .35, metalness: .9 });
  const b = (w, h, l, m, x, y, z, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), m); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  // l'arrière est vers -z, là où regarde le tireur
  b(1.72, .06, 2.7, fonc, 0, .88, -.75); for (let i = 0; i < 7; i++) b(.12, .025, 2.6, noir, -.72 + i * .24, .92, -.75);
  for (const s of [-1, 1]) { b(.10, .52, 2.75, peint, s * .90, 1.12, -.75); b(.17, .05, 2.8, peint, s * .90, 1.40, -.75); b(.05, .16, .12, rouge, s * .93, 1.18, -2.15); const a = b(.24, .06, .95, peint, s * .98, .98, -1.05); a.position.y = 1.0; for (const z of [-1.05, 2.25]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.40, .40, .26, 22).rotateZ(Math.PI / 2), noir), j = new THREE.Mesh(new THREE.CylinderGeometry(.20, .20, .27, 14).rotateZ(Math.PI / 2), acier); w.position.set(s * .88, .40, z); j.position.copy(w.position); w.castShadow = true; g.add(w, j); } }
  b(1.74, .50, .07, peint, 0, 1.13, -2.12); b(1.80, .05, .13, peint, 0, 1.40, -2.12); b(.62, .10, .02, acier, 0, 1.22, -2.165); b(1.7, .12, .14, acier, 0, .62, -2.26);
  const tube = (A, B, r) => { const a = new V3(...A), d = new V3(...B).sub(a), o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d.length(), 12), noir); o.position.copy(a).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); o.castShadow = true; g.add(o); }; for (const s of [-1, 1]) tube([s * .80, .9, .50], [s * .72, 1.95, .50], .032); tube([-.72, 1.95, .50], [.72, 1.95, .50], .032);
  b(1.70, .62, 1.5, peint, 0, 1.12, 1.35); b(1.48, .55, 1.15, fonc, 0, 1.62, 1.25); b(1.52, .06, 1.2, peint, 0, 1.90, 1.25); b(1.66, .42, 1.1, peint, 0, .98, 2.6);
  if (bois) for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(new THREE.CylinderGeometry(.09, .1, .8, 10).rotateZ(Math.PI / 2), bois); o.position.set(-.45 + .1 * (i % 2), 1.0 + (i === 2 ? .16 : 0), .1 - (i === 1 ? .2 : i === 2 ? .1 : 0)); o.castShadow = true; g.add(o); }
  // bidon, sangle et plaque
  const jerr = new THREE.MeshStandardMaterial({ color: 0x8c1a10, roughness: .5, metalness: .2 }); b(.34, .46, .17, jerr, -.62, 1.17, -1.86); b(.20, .05, .04, jerr, -.62, 1.43, -1.86); b(1.62, .035, .15, noir, 0, 1.435, -2.12); b(.42, .11, .01, new THREE.MeshStandardMaterial({ color: 0xe9e6da, roughness: .6 }), 0, 1.02, -2.16);
  return g;
}
export class Poursuite {
  constructor(G) { this.G = G; this.s = 0; this.att = .5; this.chocs = 0; this.elan = new V3(); this.bosse = 0; this.vb = 0; }
  debut() {
    const G = this.G; PL = PIST.getLength(); this.vt = { facile: 6, normal: 7.2, difficile: 8.6 }[G.level] || 6; this.duree = 90; G.hunt.duree = 1e9; G.tour = true; G.limite = 2.2; G.bas = -.7; G.pitch = -.15; this.car = pickup(G.world.woodM); G.eng.scene.add(this.car); G.extra.push(this.car); if (!this.seul) { const d = this.chien = new Creature('hound', { scale: 1.05 }); d.root.position.set(.52, .94, -1.25); d.root.rotation.y = 1.25; this.car.add(d.root); } this.roule(0);
  }
  roule(dt) {
    const G = this.G; this.s += this.vt * dt; const u = this.s / 1e5, p = piste.getPointAt(u), t = piste.getTangentAt(u), cap = Math.atan2(t.x, t.z), c0 = this.cap0 ?? cap; this.cap0 = cap;
    // ressort de la caisse, secoué par les ornières
    this.vb += ((Math.sin(this.s * 2.1) * .7 + Math.sin(this.s * 3.7 + 1) * .6 + (Math.random() < dt * .7 ? rnd(-6, 6) : 0)) * .9 - this.bosse * 90 - this.vb * 7) * dt; this.bosse = clamp(this.bosse + this.vb * dt, -.12, .12);
    const f = height(p.x + t.x * 1.4, p.z + t.z * 1.4), r = height(p.x - t.x * 1.4, p.z - t.z * 1.4), y = (f + r) / 2, pe = Math.atan2(f - r, 2.8); this.vire = lerp(this.vire || 0, dt > 0 ? wrap(cap - c0) / dt : 0, .05);
    this.car.position.set(p.x, y + this.bosse * .7, p.z); this.car.rotation.set(-pe + this.bosse * .25, cap, this.vire * .05 + this.bosse * .15, 'YXZ'); this.car.updateMatrixWorld();
    const o = new V3(0, 2.42 + this.bosse * .5, -.12).applyMatrix4(this.car.matrixWorld); G.poste.x = o.x; G.poste.y = o.y; G.poste.z = o.z; G.cap = cap; G.tang = pe * .6 + this.bosse * .12; G.roul = -this.vire * .04 - this.bosse * .10; this.elan.set(t.x, 0, t.z).multiplyScalar(this.vt); this.t3 = t;
    if (dt > 0) { this.pou = (this.pou || 0) - dt; if (this.pou < 0) { this.pou = .06; for (const k of [-.9, .9]) { const q = new V3(k, .15, -1.3).applyMatrix4(this.car.matrixWorld); G.fx.add({ x: q.x, y: q.y, z: q.z, vx: -t.x * 1.2 + rnd(-.5, .5), vy: rnd(.4, 1), vz: -t.z * 1.2 + rnd(-.5, .5), drag: 1.5, life: rnd(.8, 1.5), s0: .25, s1: 1.4, r: .62, gr: .50, b: .36, a: .12 }); if (Math.random() < .5) G.fx.add({ x: q.x, y: q.y, z: q.z, vx: -t.x * rnd(1, 4), vy: rnd(1, 3.5), vz: -t.z * rnd(1, 4), g: 9, drag: .4, life: .7, s0: .05, s1: .04, k: 1, r: .34, gr: .24, b: .13, vr: 8 }); } } }
  }
  lache() {
    if (this.troupe) return this.troupe(this.s / PL); const G = this.G, tour = this.s / PL, n = 2 + (Math.random() * (2 + Math.min(3, tour * 1.6)) | 0), cote = Math.random() < .62 ? 1 : -1, g = Array.from({ length: n }, (_, i) => (i === 0 && tour > .5 && Math.random() < .6 ? 'solitaire' : 'sanglier')), ap = cote * rnd(7, 15);
    const L = G.spawn({ g, chemin: piste, bande: this.dit ? 'x' : 'Ils vous suivent !', muet: this.dit, sous: 'Le pick-up ne ralentit pas', lat: cote * rnd(16, 26), ecart: rnd(2.4, 3.4) }); this.dit = 1;
    L.forEach((a, i) => { a.s = this.s - 40 - i * rnd(2, 3.6); a.latM = 90; a.lat = cote * rnd(18, 28); a.file = 1; a.px = { but: rnd(-17, 2) - i * 1.4, lat: ap + rnd(-2.5, 2.5) + cote * i * .4, t: rnd(9, 15) - Math.min(4, tour), ph: 0, cote }; if (a.key === 'solitaire' && Math.random() < .75) a.px.charge = 1; a.v = a.base = this.vt * 1.3; });
  }
  tick(dt) {
    const G = this.G; this.roule(dt); if (this.chien) { this.chien.look = Math.sin(G.time * .8) * .6; this.chien.update(dt, 0); } const V = G.animals.filter(vivant); for (const a of V) {
      const q = a.px; if (!q) continue; const e = a.s - this.s; q.t -= dt; let b, l = q.lat;
      if (q.ph === 0) { b = this.vt + clamp((q.but - e) * .35, -2, this.vt * .55); if (Math.abs(q.but - e) < 3) q.ph = 1; }
      else if (q.ph === 1) { b = this.vt + clamp((q.but + Math.sin(G.time * .7 + a.i) * 2.5 - e) * .4, -2, 2.4); l += Math.sin(G.time * .5 + a.i * 2) * 1.6; if (q.t < 0) { q.ph = q.charge && !a.wound ? 2 : 3; if (q.ph === 2) { q.t = 7; G.ui.toast('Il charge le pick-up !', 'warn'); } } }
      else if (q.ph === 2) { l = q.cote * .5; b = this.vt + clamp((-2.7 - e) * .5, -1, 2.6); if (Math.abs(e + 2.7) < .8 && Math.abs(a.lat) < 1.4) { this.choc(a); q.ph = 3; } else if (q.t < 0) q.ph = 3; }
      else { l = q.cote * 95; b = this.vt * .72; if (Math.abs(a.lat) > 44) { this.part(a); continue; } }
      a.base = Math.max(1.5, b) / (1 + a.fear * G.lv.peur); const pas = (q.ph === 3 ? 5.5 : q.ph === 2 ? 4 : 2.4) * dt; a.lat += clamp(l - a.lat, -pas, pas); if (a.wound && e < -48) this.part(a);
    }
    this.att -= dt; const n = V.filter((a) => a.px && a.px.ph < 3).length, tour = this.s / PL; if (this.att < 0 && n < 3 + tour * 1.5 && this.reste > 5) { this.att = 2.2; this.lache(); }
    if (this.reste <= 0) G.finish();
    if (this.reste < 6 && Math.ceil(this.reste) !== this.bip) { this.bip = Math.ceil(this.reste); audio.tick(); }
  }
  part(a) { a.state = 'gone'; a.dispose(); }
  choc(a) { const G = this.G; this.chocs++; this.vb += 1.6; G.shake = Math.max(G.shake, 3); const p = Math.round(150 * G.lv.pts); G.score -= p; G.log.push({ faute: 'Coup de boutoir dans le pick-up', perdu: 1, pts: -p }); audio.impact('wood', 0, 3); audio.thud(0, 4, 1, true); G.ui.toast('Il a cogné le pick-up', 'bad', `−${p}`); G.ui.score(G); navigator.vibrate?.([60, 40, 60]); }
  get reste() { return this.duree - Math.max(0, this.G.t); }
  temps() { return mmss(this.reste); }
  jauge() { return [this.reste < 10 ? 'Dernière ligne droite' : 'La course', this.reste / this.duree, this.reste < 10 ? 'ch' : '']; }
  fini() { return ['Terminus', 'Le pick-up s’arrête']; }
  sortie() { this.chien?.dispose(); }
}

// ------------------------------------------------------------ Contre la montre
export class Chrono {
  constructor(G) { this.G = G; this.reste = 30; this.att = .2; this.dur = 0; this.gagne = 0; }
  debut() { this.G.hunt.duree = 1e9; this.v0 = this.G.hunt.speed; }
  tick(dt, rdt) {
    const G = this.G; if (!G.kc) { this.reste -= rdt; this.dur += rdt; } const vifs = G.animals.filter((a) => vivant(a) && !a.doomed).length, veut = Math.min(9, 3 + this.dur / 16);
    if ((this.att -= dt) < 0 && vifs < veut) { this.att = rnd(.6, 1.2); const n = Math.min(5, 1 + (Math.random() * (1.8 + this.dur / 30) | 0)); G.hunt.speed = this.v0 * Math.min(1.7, 1 + this.dur / 190); const L = G.spawn({ g: Array.from({ length: n }, (_, k) => (k === 0 && Math.random() < .2 ? 'solitaire' : 'sanglier')), p: pick(['travers', 'pres', 'travers', 'large']), bande: 'x', muet: 1, ecart: rnd(2.6, 4) }); const d = rnd(.12, .3) * L[0].L; for (const a of L) a.s += d; } // déjà en vue : pas de temps mort
    if (this.reste < 8 && Math.ceil(this.reste) !== this.bip) { this.bip = Math.ceil(this.reste); audio.tick(); } if (this.reste <= 0) { this.reste = 0; G.finish(); }
  }
  tue(a, { n, Q }) { const k = Math.max(.2, 1 - this.dur / 120), g = Math.round((Q > 1 ? 5 : Q ? 3.5 : 1.5) * k * 10 + Math.min(4, n - 1) * 4 * k) / 10; this.reste = Math.min(45, this.reste + g); this.gagne += g; this.bip = 0; this.G.ui.combo(`+${String(g).replace('.', ',')} s`, Q > 1 ? 4 : Q ? 3 : 1, n > 1 ? `${n} d’affilée` : Q > 1 ? 'Balle parfaite' : ''); }
  temps() { return `${Math.floor(this.dur / 60)}:${String(Math.floor(this.dur % 60)).padStart(2, '0')} tenus`; }
  jauge() { return [`${Math.ceil(this.reste)} s`, this.reste / 45, this.reste < 8 ? 'ch gros' : 'gros']; }
  detail() { return `${mmss(this.dur)} tenues`; }
  fini() { return ['Temps écoulé', `Vous avez tenu ${mmss(this.dur)}`]; }
}

// ------------------------------------------------------------ Le Siège du mirador
export class Siege {
  constructor(G) { this.G = G; this.max = 6; this.vie = 6; this.n = 0; this.att = 1; this.pen = 0; this.dir = 1; this.apresfin = 4.6; this.but = 0; }
  debut() { const G = this.G; G.hunt.duree = 1e9; G.tour = true; G.limite = 0; G.bas = -1.25; this.v0 = G.hunt.speed; this.mir = G.world.mirador; this.pose(); }
  vague() {
    const G = this.G, n = ++this.n; if (n > 1 && this.intact && this.vie < this.max) { this.vie++; G.ui.toast('Mirador réparé', 'ok', '', 'Vague sans un choc'); } this.intact = true; G.hunt.speed = this.v0 * (.80 + .035 * n); const nb = Math.min(15, 2 + Math.round(n * 1.3)), ouv = Math.min(Math.PI, .5 + n * .42);
    this.file = Array.from({ length: nb }, (_, i) => ({ t: i * Math.max(.5, 2.1 - n * .11) + rnd(0, .5), a: rnd(-ouv, ouv), k: n > 2 && i % 5 === 4 ? 'solitaire' : 'sanglier' })); this.t = 0; G.ui.combo(`Assaut ${n}`, 1, n === 1 ? 'Ils visent le pied du mirador' : n === 3 ? 'Regardez derrière vous' : n === 6 ? 'De tous les côtés' : ''); audio.rumble(0, 40);
  }
  lache({ a, k }) {
    const G = this.G, R = Math.cos(a) < -.2 ? 27 / Math.max(.45, -Math.cos(a)) : 62, r = Math.min(62, R), pt = (b, d) => [Math.sin(b) * d, -Math.cos(b) * d], s = Math.random() < .5 ? -1 : 1, b = a + s * .28;
    const P = [pt(a, r), pt(a + rnd(-.12, .12), r * .62), pt(a, r * .3), pt(b, 1.55), pt(a + Math.PI - s * .5, 9), pt(a + Math.PI - s * .7, 34), pt(a + Math.PI - s * .7, 66)], c = courbe(P); let m = 1e9, sc = 0; const L = c.getLength(); for (let i = 0; i <= 160; i++) { const p = c.getPointAt(i / 160), d = Math.hypot(p.x, p.z); if (d < m) { m = d; sc = i / 160 * L; } }
    const [q] = G.spawn({ g: [k], chemin: c, bande: 'x', muet: 1 }); q.choc = sc; q.file = 1;
  }
  tick(dt) {
    const G = this.G; if (!this.file) { if ((this.att -= dt) < 0) this.vague(); } else { this.t += dt; while (this.file.length && this.file[0].t < this.t) this.lache(this.file.shift()); }
    let reste = 0; for (const a of G.animals) if (vivant(a) && a.choc) { if (a.s >= a.choc - .4) { a.choc = 0; if (!a.doomed) this.coup(a); if (G.over) return; } else if (!a.doomed) reste++; }
    if (this.file && !this.file.length && !reste) { this.file = null; this.att = 2.2; }
    this.bal = (this.bal || 0) * Math.exp(-dt * 2.2); this.but = lerp(this.but, this.pen, 1 - Math.exp(-dt * 7)); this.pose();
  }
  /** le mirador penche autour de son pied, et le tireur avec */
  pose(chute = 0) { const G = this.G, a = this.but * this.dir + (this.bal || 0) * .05 * Math.sin(G.time * 11) + chute, y = EYE - .15; this.mir.rotation.z = -a; G.poste.x = Math.sin(a) * y; G.poste.y = .15 + Math.cos(a) * y; G.poste.z = 0; const w = G.yaw; G.roul = -a * Math.cos(w); G.tang = a * Math.sin(w); }
  coup(a) {
    const G = this.G, f = a.key === 'solitaire' ? 2 : 1; this.vie -= f; this.intact = false; this.pen = (this.max - this.vie) * .045; this.bal = 1; G.shake = Math.max(G.shake, 4); const [az, d] = G.rel(a.c.root.position); audio.impact('wood', az, 2); audio.thud(az, 3, 1, true); G.fx.burst(a.pos.clone().setY(a.pos.y + 1), 'wood', 26); G.fx.burst(a.pos, 'dirt', 12); navigator.vibrate?.([70, 40, 70]); a.v *= .35; a.c.stag = .001;
    G.ui.toast('Le mirador encaisse', 'bad', '', this.vie > 0 ? `encore ${this.vie} choc${this.vie > 1 ? 's' : ''}` : ''); if (this.vie <= 0) { this.vie = 0; this.tombe = .001; G.finish(); }
  }
  tue(a, { d }) { if (a.choc && d < 13) { const p = Math.round(180 * this.G.lv.pts); this.G.score += p; this.G.ui.score(this.G); this.G.ui.combo('In extremis !', 4, `+${p}`); } a.choc = 0; }
  apres_(dt) { if (!this.tombe) return; this.tombe += dt; const u = Math.min(1, this.tombe / 1.5), k = u * u; this.pose(this.dir * k * 1.22); if (u >= 1 && !this.sol) { this.sol = 1; const G = this.G; G.shake = 7; audio.thud(0, 2, 1, true); audio.impact('wood', 0, 2); G.fx.burst(new V3(G.poste.x, height(G.poste.x, 0), 0), 'dirt', 40); navigator.vibrate?.([120]); } }
  temps() { return `Assaut ${Math.max(1, this.n)}`; }
  jauge() { return [this.vie > 2 ? 'Mirador' : 'Le mirador va céder', this.vie / this.max, this.vie > 2 ? '' : 'ch']; }
  detail() { return `Assaut ${this.n}`; }
  fini() { return ['Le mirador est tombé', `Vous avez tenu ${this.n - 1} assaut${this.n > 2 ? 's' : ''}`]; }
  sortie() { if (this.mir) this.mir.rotation.z = 0; }
}

// ------------------------------------------------------------ Le Monstre
export class Monstre {
  constructor(G) { this.G = G; this.niv = 0; this.pas = 0; this.maxP = 6; this.att = 1.2; this.tues = 0; }
  debut() { this.G.hunt.duree = 1e9; this.v0 = this.G.hunt.speed; this.nouveau(); }
  nouveau() { this.niv++; this.pas = 0; this.pv = this.pvM = Math.round(20 * Math.pow(1.38, this.niv - 1)); }
  passe() {
    const G = this.G, p = ++this.pas, nb = Math.min(10, 1 + this.niv + p), v = this.v0 * (.82 + .07 * p + .08 * (this.niv - 1)); G.hunt.speed = v; const t = p % 3 === 0 ? 'large' : 'travers', [m] = G.spawn({ g: ['colosse'], p: t, bande: p === 1 ? (this.niv > 1 ? `Monstre n° ${this.niv}` : 'Le Monstre') : 'Il revient, furieux', sous: p === 1 ? `Il encaisse. ${this.maxP} passages pour l’abattre` : p === this.maxP ? 'Dernier passage !' : `Passage ${p} sur ${this.maxP}` }); this.m = m; m.v = m.base *= 1.3; m.s = m.L * .13; audio.rumble(0, 30);
    // sa compagnie court autour de lui, sur le même trajet
    G.spawn({ g: Array.from({ length: nb }, () => 'sanglier'), chemin: m.path, bande: 'x', muet: 1, ecart: 2.4 }).forEach((a, i) => { a.s = m.s + (i % 2 ? 1 : -1) * (4 + (i >> 1) * 2.8); a.lat = rnd(-4.5, 4.5) + (i % 2 ? 2 : -2); a.base = a.v = m.base * rnd(.98, 1.03); });
  }
  touche(a, zone, P, s, w) {
    if (a !== this.m) return false; const G = this.G, coeur = zone === 'coeur' && (w?.d ?? 1) < .5, Q = zone === 'tete' || zone === 'cou' || coeur ? 2 : zone === 'coeur' || zone === 'colonne' ? 1 : 0, dg = Math.max(1, Math.round((Q > 1 ? 4 : Q ? 3 : zone === 'epaule' ? 2 : 1) * (.55 + .45 * G.cal.p))), dir = s.v.clone().normalize(), [az, d] = G.rel(P); this.pv = Math.max(0, this.pv - dg);
    a.fear = 1; a.qual = Q; a.hitDir = dir; a.power = 1.5; audio.smack(az, d, zone, Q, G.cal.p); G.puff(P, dir, a, 1.2); G.shake = Math.max(G.shake, .7); navigator.vibrate?.([25, 30, 45]); G.ui.mark(Q > 1 ? 'parti or' : Q ? 'parti bel' : 'blesse'); const w1 = { ...w }; a.shot = { zone, d, was: false, t: G.time, v: a.v, w: w1, multi: 1 };
    if (!this.pv) { a.s = Math.max(a.s, 1); a.v = Math.max(a.v, 6); a.fell('culbute', zone); G.killed(a); G.worth = true; this.tues++; const p = Math.round((1200 + 350 * (this.maxP - this.pas)) * this.niv * G.lv.pts); G.score += p; G.ui.score(G); setTimeout(() => G.ui.combo('Monstre abattu !', 5, `+${p}`), 500); this.nouveau(); this.att = 4; this.m = null; return true; }
    a.c.stag = .001; a.v *= .72; const pt = Math.round(40 * dg * G.lv.pts); G.score += pt; G.ui.score(G); G.ui.toast(`${ZONES[zone]}, il encaisse`, Q ? 'ok' : 'warn', `+${pt}`, `${Math.round(d)} m`, G.dot(a)); return true;
  }
  evade(a) { if (a === this.m) { this.m = null; this.att = 1.6; if (this.pas >= this.maxP) this.G.finish(); } }
  tick(dt) { if (!this.m && (this.att -= dt) < 0) this.passe(); }
  temps() { return `Passage ${Math.max(1, this.pas)}/${this.maxP}`; }
  jauge() { return [this.niv > 1 ? `Monstre n° ${this.niv}` : 'Le Monstre', this.pv / this.pvM, 'ch']; }
  detail() { return this.tues ? `${this.tues} monstre${this.tues > 1 ? 's' : ''}` : ''; }
  fini() { return ['Il a disparu dans les bois', this.tues ? `${this.tues} abattu${this.tues > 1 ? 's' : ''} avant lui` : 'Il reviendra']; }
}

// ------------------------------------------------------------ Sauve le maïs
/** Un sanglier conduit pas à pas : le mode lui donne un but, il y va. */
export class Guide {
  constructor(x, z) { this.p = new V3(x, 0, z); this.t = new V3(0, 0, 1); this.bx = x; this.bz = z; this.v = 0; }
  getLength() { return 1e6; } getPointAt() { return this.p; } getTangentAt() { return this.t; }
  va(x, z) { this.bx = x; this.bz = z; }
  get dist() { return Math.hypot(this.bx - this.p.x, this.bz - this.p.z); }
  /** avance vers le but à la vitesse de l'animal, en tournant sans à-coup */
  avance(a, dt, tour = 3.2) { const d = this.dist; if (d > .05) { const w = Math.atan2(this.bx - this.p.x, this.bz - this.p.z), h = Math.atan2(this.t.x, this.t.z), n = h + clamp(wrap(w - h), -tour * dt, tour * dt); this.t.set(Math.sin(n), 0, Math.cos(n)); } const p = a.v * dt; this.p.x += this.t.x * p; this.p.z += this.t.z * p; }
  tourne(x, z, dt, k = 3) { const w = Math.atan2(x - this.p.x, z - this.p.z), h = Math.atan2(this.t.x, this.t.z), n = h + clamp(wrap(w - h), -k * dt, k * dt); this.t.set(Math.sin(n), 0, Math.cos(n)); }
}
const CH = [-28, 28, -60, -24];
export class Mais {
  constructor(G) { this.G = G; this.duree = 110; this.att = .5; this.herbes = true; this.perdu = 0; }
  debut() {
    const G = this.G; G.hunt.duree = 1e9; this.v0 = G.hunt.speed; this.im = G.world.grass; this.garde = this.im.instanceMatrix.array.slice(); this.epis = G.world.epis.filter((e) => e[0] < this.im.count).map(([i, x, z]) => ({ i, x, z, d: 1 })); this.tot = this.epis.length || 1; G.eng.g.lampe.value = 1; G.pitch = -.12; G.limite = 1.3;
  }
  /** couche les épis autour d'un point ; k : force de 0 à 1 */
  couche(x, z, r) { let n = 0; const M = this.im.instanceMatrix.array, O = this.garde; for (const e of this.epis) if (e.d) { const dx = e.x - x, dz = e.z - z; if (dx * dx + dz * dz < r * r) { e.d = 0; n++; for (const c of [4, 5, 6]) M[e.i * 16 + c] = O[e.i * 16 + c] * .14; } } if (n) { this.im.instanceMatrix.needsUpdate = true; this.perdu += n; } return n; }
  get etat() { return clamp(1 - this.perdu / this.tot / .62); }
  place() { for (let i = 0; i < 12; i++) { const x = rnd(CH[0], CH[1]), z = rnd(CH[2], CH[3]); if (this.epis.some((e) => e.d && Math.abs(e.x - x) < 1.5 && Math.abs(e.z - z) < 1.5)) return [x, z]; } return [rnd(CH[0], CH[1]), rnd(CH[2], CH[3])]; }
  lache() {
    const G = this.G, u = this.t / this.duree, n = 1 + (Math.random() * (1.6 + 2.4 * u) | 0), c = pick([[-48, rnd(-60, -26)], [48, rnd(-60, -26)], [rnd(-25, 25), -78]]);
    for (let i = 0; i < n; i++) { const g = new Guide(c[0] + rnd(-3, 3), c[1] + rnd(-3, 3) - i * 1.5), [a] = G.spawn({ g: [i === 0 && u > .35 && Math.random() < .4 ? 'solitaire' : 'sanglier'], chemin: g, bande: 'x', muet: 1 }); a.gd = g; a.file = 1; a.s = 1; g.va(...this.place()); g.tourne(g.bx, g.bz, 9, 9); a.etape = 'va'; a.r = 1; a.vs = a.base; }
  }
  get t() { return Math.max(0, this.G.t); }
  tick(dt) {
    const G = this.G, V = G.animals.filter((a) => a.gd && a.state === 'run'); if ((this.att -= dt) < 0 && V.length < 5 + 9 * this.t / this.duree) { this.att = rnd(1.1, 2.6) * (1 - .4 * this.t / this.duree); this.lache(); }
    for (const a of V) {
      const g = a.gd; if (a.etape === 'mange') { a.base = 0; a.v = Math.min(a.v, .4); a.tm += dt; a.r = Math.min(a.key === 'solitaire' ? 4.1 : 3.3, .9 + a.tm * .6); if ((a.tf = (a.tf || 0) - dt) < 0) { a.tf = rnd(.12, .26); for (let i = 0; i < 2; i++) G.fx.add({ x: g.p.x + rnd(-.8, .8), y: a.pos.y + rnd(1.7, 2.3), z: g.p.z + rnd(-.8, .8), vx: rnd(-1.4, 1.4), vy: rnd(2, 4.2), vz: rnd(-1.4, 1.4), g: 5.5, drag: .8, life: rnd(.8, 1.2), s0: .24, s1: .2, k: 1, r: .95, gr: .66, b: .2, vr: rnd(-9, 9) }); } // feuilles arrachées au-dessus des épis
        if ((a.tc = (a.tc || 0) - dt) < 0) { a.tc = .4; this.couche(g.p.x, g.p.z, a.r); } if (a.fear > .5 && a.tm > .6 || a.tm > 7.5) { a.etape = 'va'; a.fear = 0; g.va(...this.place()); } }
      else { const vite = a.fear > .5 || a.wound; a.base = a.vs * (vite ? .95 : .62); g.avance(a, dt); if (g.dist < 1.3) { if (a.sort) { a.state = 'gone'; a.dispose(); continue; } a.etape = 'mange'; a.tm = 0; a.fear = 0; } if (a.wound && !a.sort) { a.sort = 1; g.va(g.p.x < 0 ? -62 : 62, g.p.z - 8); } }
    }
    // les épis bougent là où ils sont : c'est ce qui les trahit
    const L = V.slice().sort((a, b) => Math.abs(G.rel(a.c.root.position)[0]) - Math.abs(G.rel(b.c.root.position)[0])); G.world.push.forEach((v, i) => { const a = L[i]; if (!a) return v.set(999, 0, 0); const t = G.time * (a.etape === 'mange' ? 7 : 11) + i * 2; v.set(a.pos.x + Math.sin(t) * .5, a.pos.z + Math.cos(t * 1.3) * .5, 3.2 + 1.2 * Math.sin(t * 1.7)); });
    if (this.etat <= 0 || this.t > this.duree) { if (this.etat > 0) { const p = Math.round(this.etat * 4000 * G.lv.pts); G.score += p; G.log.push({ key: 'sanglier', nom: 'Maïs sauvé', zone: 'domino', d: 0, pts: p, kind: 'boar', n: 1 }); this.gagne = 1; } G.finish(); }
  }
  tue(a) { const P = a.pos; this.couche(P.x, P.z, 1.2); }
  temps() { return this.t < this.duree ? `Aube dans ${mmss(this.duree - this.t)}` : 'Aube'; }
  jauge() { return [`Champ : ${Math.round(this.etat * 100)} %`, this.etat, this.etat < .35 ? 'ch' : '']; }
  detail() { return `${Math.round(this.etat * 100)} % du champ`; }
  fini() { return this.gagne ? ['Le jour se lève', `${Math.round(this.etat * 100)} % du champ sauvé`] : ['Le champ est perdu', 'Ils ont tout mangé']; }
  sortie() { if (this.garde) { this.im.instanceMatrix.array.set(this.garde); this.im.instanceMatrix.needsUpdate = true; } this.G.eng.g.lampe.value = 0; }
}

// ------------------------------------------------------------ Le Ferme
const LIEUX = [[4, -42], [-9, -57], [17, -37], [-3, -34], [22, -52], [9, -62]];
export class Ferme {
  constructor(G) { this.G = G; this.vies = 3; this.n = 0; this.pris = 0; this.att = .3; this.pasT = 0; this.apresfin = 3.2; }
  debut() { const G = this.G; G.hunt.duree = 1e9; G.ui.marche?.(true); this.o = G.poste; this.o.x = 0; this.o.z = -12; this.v0 = G.hunt.speed; G.limite = 1.5; this.sol(); G.pitch = -.03; G.world.mirador.visible = false; }
  sol() { const o = this.o; o.y = height(o.x, o.z) + 1.62 + (this.bob || 0); }
  suite() {
    const G = this.G; this.n++; for (const a of G.animals.slice()) if (a.gd || a.pose) { if (a.state !== 'gone') a.dispose(); a.state = 'gone'; } const o = this.o, L = LIEUX.filter(([x, z]) => { const d = Math.hypot(x - o.x, z - o.z); return d > 21 && d < 44; }), [x, z] = pick(L.length ? L : LIEUX), g = new Guide(x, z), gros = this.n > 2 && this.n % 3 === 0;
    const [b] = G.spawn({ g: ['ferme'], chemin: g, bande: this.n === 1 ? 'Ferme !' : gros ? 'Un très gros' : `Ferme n° ${this.n}`, sous: this.n === 1 ? 'Avancez jusqu’au sanglier, gare aux chiens' : '', taille: gros ? 1.35 : 1 }); b.gd = g; b.s = 1; b.vs = 8.8 * G.hunt.speed ** .6 * (1 + .04 * (this.n - 1)); b.base = b.v = 0; b.nerf = 0; b.gros = gros; this.b = b; this.d0 = Math.hypot(x - o.x, z - o.z);
    this.ch = Array.from({ length: Math.min(5, 3 + (this.n / 3 | 0)) }, (_, i) => { const q = new Guide(x + Math.cos(i * 2.1) * 2.6, z + Math.sin(i * 2.1) * 2.6), [a] = G.spawn({ g: ['chien'], chemin: q, bande: 'x', muet: 1 }); a.gd = q; a.s = 1; a.ph = i * TAU / 4 + rnd(-.3, .3); a.base = a.v = 0; a.q = i; return a; });
    // le regard se tourne doucement vers le nouveau ferme
    this.vise = Math.atan2(-(x - o.x), -(z - o.z));
  }
  avance(v) { this.va = v; }
  tick(dt) {
    const G = this.G, o = this.o, b = this.b; if (!b || b.state === 'gone' || (b.state === 'dead' && (b.pose || b.c.dead >= 1 && G.time - this.fin > 2.4))) { if ((this.att -= dt) < 0) { this.att = .5; if (this.vies > 0) this.suite(); } this.sol(); return; }
    if (this.vise != null) { const e = wrap(this.vise - G.cap); G.cap = wrap(G.cap + clamp(e, -1.5 * dt, 1.5 * dt)); if (Math.abs(e) < .01) this.vise = null; }
    const P = b.gd.p, dx = P.x - o.x, dz = P.z - o.z, d = Math.hypot(dx, dz); this.dist = d;
    // à pied : tenir « Avancer » ; on s'arrête devant lui
    const v = this.va && !G.scoped && b.state === 'run' && b.etape !== 'charge' && d > 6 ? 2.3 : 0; this.vm = lerp(this.vm || 0, v, 1 - Math.exp(-dt * 6)); if (this.vm > .05) { let ux = dx / d, uz = dz / d; for (const q of G.world.trunks) { const ex = o.x + ux - q[0], ez = o.z + uz - q[1], e = Math.hypot(ex, ez); if (e < 1.5) { ux += ex / e * (1.5 - e); uz += ez / e * (1.5 - e); } } o.x += ux * this.vm * dt; o.z += uz * this.vm * dt; const f = this.pasT; this.pasT += this.vm * dt * 1.25; this.bob = -Math.abs(Math.sin(this.pasT * Math.PI)) * .05; if (Math.floor(f) !== Math.floor(this.pasT)) audio.step(rnd(-.3, .3), 2, false, false); const c = Math.atan2(-(P.x - o.x), -(P.z - o.z)); G.cap = wrap(G.cap + clamp(wrap(c - G.cap), -.8 * dt, .8 * dt)); } this.sol();
    if (b.state !== 'run') return;
    // les chiens tournent et bousculent
    for (const a of this.ch) if (a.state === 'run') { const q = a.gd, r = 2.1 + a.q * .3 + Math.sin(G.time * 1.3 + a.q * 2) * .7, w = a.ph + Math.sin(G.time * .55 + a.q * 1.7) * 1.5 + G.time * .16 * (a.q % 2 ? 1 : -1); q.va(P.x + Math.cos(w) * r, P.z + Math.sin(w) * r); const e = q.dist; a.base = e > 3 ? 6.5 : e > .6 ? 1.2 + e * 1.6 : 0; if (a.base) q.avance(a, dt, 6); else q.tourne(P.x, P.z, dt, 5); a.v = Math.min(a.v, 7); }
    if (b.etape === 'charge') { b.tc += dt; if (b.tc < Math.max(.3, .8 - .03 * this.n)) { b.base = 0; b.gd.tourne(o.x, o.z, dt, 7); } else { b.gd.va(o.x, o.z); b.base = b.vs * (b.wound ? .8 : 1); b.gd.avance(b, dt, 4); if (d < 1.7) this.renverse(b); } return; }
    if (b.etape === 'fuit') { b.base = b.vs; b.gd.avance(b, dt); if (b.gd.dist < 2) { b.state = 'gone'; b.dispose(); } return; }
    b.base = 0; const w = this.ch.find((a) => a.state === 'run'); if (d < 16 || !w) b.gd.tourne(o.x, o.z, dt, 1.6 + (16 - Math.min(16, d)) * .1); else b.gd.tourne(w.gd.p.x, w.gd.p.z, dt, 2.2);
    b.nerf += dt * (.034 + .012 * Math.min(40, this.n) + (d < 13 ? .05 : 0) + (this.vm > .5 ? .025 : 0)) * ({ facile: .75, normal: 1, difficile: 1.4 }[G.level] || 1) + (b.fear > .5 ? .22 : 0) + (b.wound && !b.dja ? .25 : 0); if (b.wound) b.dja = 1; b.fear = 0;
    if (b.nerf > 1) { b.etape = 'charge'; b.tc = 0; G.ui.combo('Il charge !', 5, 'Tirez !'); audio.rumble(0, 14); G.shake = 1; navigator.vibrate?.([40, 30, 40]); }
  }
  renverse(b) { const G = this.G; this.vies--; b.etape = 'fuit'; const t = b.gd.t; b.gd.va(b.gd.p.x + t.x * 45, b.gd.p.z + t.z * 45); G.shake = 9; G.toggleScope(false); G.eng.g.flash.value = 0; audio.thud(0, 1, 1, true); audio.impact('flesh', 0, 1); navigator.vibrate?.([120, 50, 80]); this.culb = 1; G.ui.toast('Il vous a renversé', 'bad', '', this.vies > 0 ? `encore ${this.vies} vie${this.vies > 1 ? 's' : ''}` : ''); G.ui.score(G); if (this.vies <= 0) G.finish(); else { this.b = null; this.att = 2.2; } }
  touche(a, zone, P, s) { if (!a.S.chien) return false; if (s.n) return true; const G = this.G, p = Math.round(500 * G.lv.pts); G.score -= p; G.fautes++; G.log.push({ faute: 'Un chien a été touché', pts: -p }); G.ui.toast('Attention au chien !', 'bad', `−${p}`); audio.bad(); this.vies--; a.gd.va(a.gd.p.x + 40, a.gd.p.z); a.state = 'gone'; a.dispose(); G.ui.score(G); if (this.vies <= 0) G.finish(); return true; }
  tue(a, { Q }) { const G = this.G, d = this.dist ?? 30; this.fin = G.time; this.pris++; const pr = Math.round((d < 9 ? 900 : d < 14 ? 600 : d < 20 ? 300 : 100) * (a.etape === 'charge' ? 1.6 : 1) * (a.gros ? 1.5 : 1) * (Q ? 1 : .6) * Math.min(2.5, 1 + .1 * (this.n - 1)) * G.lv.pts); G.score += pr; G.ui.score(G); setTimeout(() => G.ui.combo(a.etape === 'charge' ? 'Arrêté net !' : d < 9 ? 'À bout portant' : d < 14 ? 'De tout près' : 'Ferme servi', 4, `+${pr}`), 350); this.att = .6; for (const c of this.ch) if (c.state === 'run') { c.base = 0; } }
  apres_(dt) { this.bascule(dt); }
  bascule(dt) { const G = this.G; if (this.culb > 0) { this.culb -= dt * (this.vies > 0 ? .6 : .12); const k = smooth(0, .25, 1 - this.culb) * smooth(0, .5, this.culb); G.roul = k * 1.15; G.tang = k * .35; this.bob = -k * 1.25; this.sol(); } else if (G.roul) { G.roul = G.tang = 0; this.bob = 0; } }
  temps() { return `Ferme ${Math.max(1, this.n)}`; }
  jauge() { const b = this.b; return b?.state === 'run' ? [b.etape === 'charge' ? 'Il charge !' : `À ${Math.round(this.dist || 0)} m, ${b.nerf > .7 ? 'il va charger' : b.nerf > .4 ? 'il s’énerve' : 'il tient tête'}`, b.etape === 'charge' ? 1 : b.nerf, b.nerf > .55 ? 'ch' : ''] : ['Les chiens cherchent', 0]; }
  detail() { return `${this.pris} ferme${this.pris > 1 ? 's' : ''}`; }
  fini() { return ['Direction l’infirmerie', `${this.pris} ferme${this.pris > 1 ? 's' : ''} servi${this.pris > 1 ? 's' : ''}`]; }
  sortie() { this.G.ui.marche?.(false); this.G.world.mirador.visible = true; }
}

export const MODES = { juste: Juste, galop: Galop, folie: Folie, domino: Domino, poursuite: Poursuite, chrono: Chrono, siege: Siege, monstre: Monstre, mais: Mais, ferme: Ferme, sniper: Sniper, hardes: Hardes, etang: Petit, passee: Petit, perdreaux: Petit, faisans: Petit, palombes: Petit };
