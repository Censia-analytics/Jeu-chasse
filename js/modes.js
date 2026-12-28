// Les modes de sangliers. Chaque mode est une petite règle du jeu posée sur la battue (game.js) :
// debut() à l'ouverture, tick(dt) à chaque image, tue(a, tir) et evade(a) sur les animaux, touche(...) pour intercepter une balle,
// attend(vifs) et vague(sc, v) entre les vagues, temps() et jauge() pour l'affichage, fini() à la fin, sortie() pour tout ranger.
import * as THREE from 'three';
import { clamp, lerp, smooth, U } from './fx.js';
import { EYE, height, openness } from './world.js';
import { SPECIES, ZONES } from './data-game.js';
import { audio } from './audio.js';
import { Creature } from './creatures.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0], TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const mmss = (t) => { t = Math.max(0, Math.ceil(t)); return `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`; };
const vivant = (a) => a.state === 'run' && !a.S.interdit;
const courbe = (P) => { const c = new THREE.CatmullRomCurve3(P.map(([x, z]) => new V3(x, 0, z)), false, 'centripetal'); c.arcLengthDivisions = 240; return c; };

/** Ce qu'un bonus peut changer au tir et aux sangliers. */
export const MOD0 = { ricochet: 0, infini: 0, taille: 1, fauche: 0, lent: 1, coeur: 1, perce: 0, cadence: 1, pts: 1, belle: 1, glisse: 0, aimant: 0 };

/** Un sanglier qui roule fauche ceux qu'il rencontre. */
function faucher(G, corps, R, dt) {
  const ch = corps.c.chute; if (!ch || corps.state !== 'dead') return []; corps.roule = (corps.roule || 0) + dt; const v = Math.hypot(ch.V.x, ch.V.z), L = []; if (corps.roule > 2.4 || (v < .8 && corps.roule > .5)) return L;
  const P = corps.c.root.position; for (const a of G.animals) if (vivant(a) && !a.doomed && a !== corps && a.s > 0) { const Q = a.c.root.position; if (Math.min(Math.hypot(Q.x - ch.X.x, Q.z - ch.X.z), Math.hypot(Q.x - P.x, Q.z - P.z)) < R * (a.S.scale + corps.S.scale) * .5) L.push(a); }
  return L;
}
function renverser(G, a, corps, dur = 1) {
  const V = corps.c.chute.V, d = new V3(V.x, 0, V.z); if (d.lengthSq() < .01) d.copy(a.vel).setY(0); a.hitDir = d.normalize(); a.power = .9 + .25 * dur; a.qual = 1; a.fear = 1; a.v = Math.max(a.v, 4.5); a.fell(pick(['culbute', 'roule', 'vrille', 'culbute']), 'epaule');
  const [az, dd] = G.rel(a.c.root.position); audio.smack(az, dd, 'corps', 1, .8); G.shake = Math.max(G.shake, .55); G.fx.burst(a.c.root.position, G.snow ? 'snow' : 'dirt', 12); return Math.round(dd);
}
const noter = (G, a, d, pts, n) => G.log.push({ key: a.key, nom: a.S.nom, zone: 'domino', d, pts, kind: a.S.kind, n, belle: false });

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
const piste = { getLength: () => 1e5, getPointAt: (u) => PIST.getPointAt(((u * 1e5 % PL) + PL) % PL / PL), getTangentAt: (u) => PIST.getTangentAt(((u * 1e5 % PL) + PL) % PL / PL) };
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
    const G = this.G; PL = PIST.getLength(); this.vt = { facile: 6, normal: 7.2, difficile: 8.6 }[G.level] || 6; this.duree = 90; G.hunt.duree = 1e9; G.tour = true; G.limite = 2.2; G.bas = -.7; G.pitch = -.15; this.car = pickup(G.world.woodM); G.eng.scene.add(this.car); G.extra.push(this.car); const d = this.chien = new Creature('hound', { scale: 1.05 }); d.root.position.set(.52, .94, -1.25); d.root.rotation.y = 1.25; this.car.add(d.root); this.roule(0);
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
    const G = this.G, tour = this.s / PL, n = 2 + (Math.random() * (2 + Math.min(3, tour * 1.6)) | 0), cote = Math.random() < .62 ? 1 : -1, g = Array.from({ length: n }, (_, i) => (i === 0 && tour > .5 && Math.random() < .6 ? 'solitaire' : 'sanglier')), ap = cote * rnd(7, 15);
    const L = G.spawn({ g, chemin: piste, bande: this.dit ? 'x' : 'Ils vous suivent !', muet: this.dit, sous: 'Le pick-up ne ralentit pas', lat: cote * rnd(16, 26), ecart: rnd(2.4, 3.4) }); this.dit = 1;
    L.forEach((a, i) => { a.s = this.s - 40 - i * rnd(2, 3.6); a.latM = 90; a.lat = cote * rnd(18, 28); a.file = 1; a.px = { but: rnd(-17, 2) - i * 1.4, lat: ap + rnd(-2.5, 2.5) + cote * i * .4, t: rnd(9, 15) - Math.min(4, tour), ph: 0, cote }; if (a.key === 'solitaire' && Math.random() < .75) a.px.charge = 1; a.v = a.base = this.vt * 1.3; });
  }
  tick(dt) {
    const G = this.G; this.roule(dt); this.chien.look = Math.sin(G.time * .8) * .6; this.chien.update(dt, 0); const V = G.animals.filter(vivant); for (const a of V) {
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

export const MODES = { folie: Folie, domino: Domino, poursuite: Poursuite };
