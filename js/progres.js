// Progression : grades, récompenses, défis et carnet de chasse.
import { HUNTS } from './data-game.js';

// c : couleur de la crosse ; a : couleur de l'acier ; t : pastille du menu
export const FINIS = {
  bois: { nom: 'Noyer', t: 'linear-gradient(135deg,#8a5a34,#4d2d17)' },
  nuit: { nom: 'Noir de nuit', c: [0x17181c, .55, .1], a: [0x0c0d10, .35], t: 'linear-gradient(135deg,#3a3d45,#0c0d10)' },
  orange: { nom: 'Orange battue', c: [0xe2500c, .6, 0], t: 'linear-gradient(135deg,#ff8b4d,#c94306)' },
  cuivre: { nom: 'Vieux cuivre', a: [0xb06a3c, .3], t: 'linear-gradient(135deg,#e8a576,#7c4220)' },
  sang: { nom: 'Rouge braise', c: [0x8c1410, .5, .1], a: [0x1a1213, .35], t: 'linear-gradient(135deg,#d8402f,#5c0b08)' },
  argent: { nom: 'Argent gravé', a: [0xcdd2d8, .2], t: 'linear-gradient(135deg,#fff,#8d959e)' },
  neige: { nom: 'Blanc de neige', c: [0xdcdad2, .6, 0], a: [0x9aa0a8, .3], t: 'linear-gradient(135deg,#fff,#cfd6dc)' },
  or: { nom: 'Or du maître', a: [0xe0a92e, .2], t: 'linear-gradient(135deg,#ffe9a0,#b87c12)' },
};
export const GRADES = [
  { nom: 'Traqueur', xp: 0 },
  { nom: 'Posté', xp: 2500, battue: 'lune' },
  { nom: 'Bon fusil', xp: 8000, fin: 'nuit' },
  { nom: 'Fine gâchette', xp: 16000, battue: 'jabalies' },
  { nom: 'Chef de ligne', xp: 28000, fin: 'orange' },
  { nom: 'Piqueur', xp: 44000, fin: 'cuivre' },
  { nom: 'Louvetier', xp: 65000, fin: 'argent' },
  { nom: 'Grand veneur', xp: 92000, fin: 'sang' },
  { nom: 'Maître d’équipage', xp: 125000, fin: 'neige' },
  { nom: 'Légende de Sologne', xp: 170000, fin: 'or' },
];
const K = (g) => g.log.filter((l) => l.key), noir = (l) => /^(sanglier|solitaire|monstre)$/.test(l.key), nb = (g, f) => K(g).filter(f).length, serie = (n) => (g) => (K(g).some((l) => l.n >= n) ? 1 : 0), MED = { bronze: 1, argent: 2, or: 3 }, med = (n) => (g) => ((MED[g.medaille] || 0) >= n ? 1 : 0);
// n : objectif ; cum : le compte continue d'une battue à l'autre ; f : avancée dans la battue en cours
// cache : défi d'une battue gardée en réserve
export const DEFIS = [
  { id: 'doub', t: 'Réussir un doublé', n: 1, xp: 600, f: serie(2) },
  { id: 'sang8', t: 'Faire bouler 8 sangliers', n: 8, cum: 1, xp: 800, f: (g) => nb(g, noir) },
  { id: 'coeur3', t: '3 balles plein coffre dans une battue', n: 3, xp: 800, f: (g) => nb(g, (l) => /^(j_)?coeur$/.test(l.zone)) },
  { id: 'bronze', t: 'Gagner une médaille', n: 1, xp: 1000, f: med(1) },
  { id: 'trip', t: 'Réussir un triplé', n: 1, xp: 1200, f: serie(3) },
  { id: 'm55', t: 'Un animal à plus de 55 m', n: 1, xp: 1000, f: (g) => nb(g, (l) => l.d > 55) },
  { id: 'vague4', t: 'Tenir jusqu’à la vague 4', n: 4, xp: 1500, f: (g) => (g.hunt.ruee ? g.vague : 0) },
  { id: 'mouf', cache: 1, t: '4 mouflons en Montería', n: 4, cum: 1, xp: 1200, f: (g) => nb(g, (l) => l.kind === 'mouflon') },
  { id: 'tete', t: '2 animaux foudroyés à la tête', n: 2, cum: 1, xp: 1200, f: (g) => nb(g, (l) => l.zone === 'tete') },
  { id: 'phaco', fam: 'afrique', t: '5 phacochères au Botswana', n: 5, cum: 1, xp: 1200, f: (g) => nb(g, (l) => l.key === 'phaco') },
  { id: 'net', t: '8 animaux sans une seule faute', n: 8, xp: 1500, f: (g) => (g.fautes ? 0 : K(g).length) },
  { id: 'leg', t: 'Un animal de légende', n: 1, xp: 2000, f: (g) => nb(g, (l) => l.legende) },
  { id: 'sang30', t: 'Faire bouler 30 sangliers', n: 30, cum: 1, xp: 2000, f: (g) => nb(g, noir) },
  { id: 'deux', t: 'Deux animaux d’une seule balle', n: 1, xp: 2000, f: (g) => nb(g, (l) => l.multi > 1) },
  { id: 'argent', t: 'Une médaille d’argent', n: 1, xp: 2000, f: med(2) },
  { id: 'm100', t: 'Un animal à plus de 100 m', n: 1, xp: 2500, f: (g) => nb(g, (l) => l.d > 100) },
  { id: 'quad', t: 'Réussir un quadruplé', n: 1, xp: 2000, f: serie(4) },
  { id: 'libre', t: '4 animaux en visée libre', n: 4, xp: 2200, f: (g) => (g.arme.o === 'libre' ? K(g).length : 0) },
  { id: 'eleph', fam: 'afrique', t: 'Coucher un éléphant', n: 1, xp: 2200, f: (g) => nb(g, (l) => l.kind === 'elephant') },
  { id: 'coeur10', t: '10 balles plein coffre dans une battue', n: 10, xp: 2500, f: (g) => nb(g, (l) => /^(j_)?coeur$/.test(l.zone)) },
  { id: 'vague8', t: 'Tenir jusqu’à la vague 8', n: 8, xp: 3000, f: (g) => (g.hunt.ruee ? g.vague : 0) },
  { id: 'express', t: '5 animaux à l’express', n: 5, xp: 2500, f: (g) => (g.arme.r === 'express' ? K(g).length : 0) },
  { id: 'or', t: 'Une médaille d’or', n: 1, xp: 3000, f: med(3) },
  { id: 'norm', t: 'Une médaille en Normal ou Difficile', n: 1, xp: 3500, f: (g) => (g.level === 'facile' ? 0 : med(1)(g)) },
  { id: 'cinq', t: '6 animaux d’affilée', n: 1, xp: 3000, f: serie(6) },
  { id: 'belles5', t: '5 belles balles de suite', n: 5, xp: 2500, f: (g) => g.bellesMax || 0 },
  { id: 'sang100', t: 'Faire bouler 100 sangliers', n: 100, cum: 1, xp: 6000, f: (g) => nb(g, noir) },
  { id: 'leg5', t: '5 animaux de légende', n: 5, cum: 1, xp: 6000, f: (g) => nb(g, (l) => l.legende) },
  // petit gibier
  { id: 'pdoub', fam: 'plume', t: 'Un doublé en plein vol', n: 1, xp: 600, f: serie(2) },
  { id: 'p8', fam: 'plume', t: 'Faire tomber 8 oiseaux', n: 8, cum: 1, xp: 800, f: (g) => K(g).length },
  { id: 'pc3', fam: 'plume', t: '3 oiseaux plein centre dans une chasse', n: 3, xp: 1000, f: (g) => nb(g, (l) => l.belle) },
  { id: 'pvolte', fam: 'plume', t: 'Une volte-face', n: 1, xp: 1200, f: (g) => (g.M?.tours ? 1 : 0) },
  { id: 'pmed', fam: 'plume', t: 'Une médaille au fusil', n: 1, xp: 1200, f: med(1) },
  { id: 'pbec', fam: 'plume', t: 'Une bécasse', n: 1, xp: 1500, f: (g) => nb(g, (l) => l.key === 'becasse') },
  { id: 'phaut', fam: 'plume', t: 'Un oiseau à plus de 40 m', n: 1, xp: 1500, f: (g) => nb(g, (l) => l.d > 40) },
  { id: 'pdeux', fam: 'plume', t: 'Deux oiseaux d’un seul coup', n: 1, xp: 1500, f: (g) => nb(g, (l) => l.multi > 1) },
  { id: 'proi', fam: 'plume', t: 'Un coup du roi, à la verticale', n: 1, xp: 1800, f: (g) => nb(g, (l) => l.zone === 'roi') },
  { id: 'pvol', fam: 'plume', t: 'Un vol entier', n: 1, xp: 2000, f: (g) => (g.M?.pleins ? 1 : 0) },
  { id: 'p40', fam: 'plume', t: 'Faire tomber 40 oiseaux', n: 40, cum: 1, xp: 2500, f: (g) => K(g).length },
  { id: 'psix', fam: 'plume', t: '6 oiseaux d’affilée', n: 1, xp: 2500, f: serie(6) },
  { id: 'pfin', fam: 'plume', t: '8 oiseaux au calibre 28 ou .410', n: 8, xp: 3000, f: (g) => (/p28|p410/.test(g.arme.g) ? K(g).length : 0) },
  { id: 'por', fam: 'plume', t: 'Une médaille d’or au fusil', n: 1, xp: 3000, f: med(3) },
  // Afrique
  { id: 'f10', fam: 'afrique', t: '10 animaux en Afrique', n: 10, cum: 1, xp: 1000, f: (g) => K(g).length },
  { id: 'fbuf', fam: 'afrique', t: '5 buffles arrêtés', n: 5, cum: 1, xp: 1200, f: (g) => nb(g, (l) => l.kind === 'buffle') },
  { id: 'fpres', fam: 'afrique', t: 'Arrêter une charge à moins de 6 m', n: 1, xp: 1500, f: (g) => (g.hunt.id === 'assaut' ? nb(g, (l) => l.d < 6) : 0) },
  { id: 'fmed', fam: 'afrique', t: 'Une médaille en Afrique', n: 1, xp: 1500, f: med(1) },
  { id: 'fdeux', fam: 'afrique', t: 'Deux buffles d’une seule balle', n: 1, xp: 1800, f: (g) => nb(g, (l) => l.kind === 'buffle' && l.multi > 1) },
  { id: 'fcalme', fam: 'afrique', t: 'Garder son sang-froid devant un éléphant qui bluffe', n: 1, xp: 2000, f: (g) => (g.M?.calmes ? 1 : 0) },
  { id: 'fkoud', fam: 'afrique', t: 'Un grand koudou', n: 1, xp: 1800, f: (g) => nb(g, (l) => l.key === 'koudou') },
  { id: 'f50', fam: 'afrique', t: '50 animaux en Afrique', n: 50, cum: 1, xp: 3000, f: (g) => K(g).length },
  { id: 'for', fam: 'afrique', t: 'Une médaille d’or en Afrique', n: 1, xp: 3000, f: med(3) },
  // montagne
  { id: 'a3', fam: 'montagne', t: '3 animaux sur le versant', n: 3, cum: 1, xp: 800, f: (g) => K(g).length },
  { id: 'a200', fam: 'montagne', t: 'Un animal à plus de 200 m', n: 1, xp: 1000, f: (g) => nb(g, (l) => l.d > 200) },
  { id: 'adoub', fam: 'montagne', t: 'Un doublé à la hausse', n: 1, xp: 1500, f: serie(2) },
  { id: 'amed', fam: 'montagne', t: 'Une médaille en montagne', n: 1, xp: 1500, f: med(1) },
  { id: 'acoeur', fam: 'montagne', t: '3 balles plein coffre en montagne', n: 3, xp: 1800, f: (g) => nb(g, (l) => l.zone === 'coeur') },
  { id: 'a300', fam: 'montagne', t: 'Un animal à plus de 300 m', n: 1, xp: 2200, f: (g) => nb(g, (l) => l.d > 300) },
  { id: 'a25', fam: 'montagne', t: '25 animaux sur le versant', n: 25, cum: 1, xp: 2500, f: (g) => K(g).length },
  { id: 'aor', fam: 'montagne', t: 'Le bélier d’or de la Dégringolade', n: 1, xp: 3000, f: (g) => nb(g, (l) => l.key === 'fantome') },
  { id: 'a400', fam: 'montagne', t: 'Un animal à plus de 400 m', n: 1, xp: 4000, f: (g) => nb(g, (l) => l.d > 400) },
];

export class Progres {
  constructor(store) {
    this.store = store; const s = store.get('prog', null);
    // les parties jouées avant l'arrivée des grades comptent
    this.s = s || { xp: Math.min(27000, Object.values(store.get('best', {})).reduce((a, b) => a + (+b || 0), 0)), faits: [], cum: {}, carnet: Object.fromEntries(Object.entries(store.get('legendes', {})).map(([k, n]) => [k, { n, d: 0, pts: 0 }])), fin: 'bois' };
    for (const [k, v] of Object.entries({ xp: 0, faits: [], cum: {}, carnet: {}, fin: 'bois' })) this.s[k] ??= v; if (!FINIS[this.s.fin]) this.s.fin = 'bois';
  }
  save() { this.store.set('prog', this.s); }
  grade(xp = this.s.xp) { let i = 0; while (i + 1 < GRADES.length && xp >= GRADES[i + 1].xp) i++; return i; }
  part(xp = this.s.xp) { const i = this.grade(xp), a = GRADES[i], b = GRADES[i + 1]; return b ? (xp - a.xp) / (b.xp - a.xp) : 1; }
  gradeDe(type, id) { return GRADES.findIndex((g) => g[type] === id); }
  ouvert(type, id) { return this.gradeDe(type, id) <= this.grade(); }
  /** trois défis à la fois, propres à chaque type de chasse */
  actifs(fam = 'noir') { return DEFIS.filter((d) => !d.cache && (d.fam || 'noir') === fam && !this.s.faits.includes(d.id)).slice(0, 3); }
  avance(d, g) { return Math.min(d.n, (d.cum ? this.s.cum[d.id] || 0 : 0) + (g ? d.f(g) : 0)); }
  lot(i) { const g = GRADES[i]; if (!g) return ''; return g.battue ? `Nouvelle battue : ${HUNTS.find((h) => h.id === g.battue).nom}` : g.fin ? `Nouvelle finition : ${FINIS[g.fin].nom}` : ''; }
  /** clôt une battue : range les prises au carnet, valide les défis, compte l'expérience */
  clore(g, score) {
    const avant = this.s.xp, defis = this.actifs(g.hunt.fam).map((d) => { const v = this.avance(d, g); return { t: d.t, n: d.n, v, de: this.avance(d), xp: d.xp, id: d.id, cum: d.cum, ok: v >= d.n }; }); let bonus = 0;
    for (const d of defis) { if (d.ok) { this.s.faits.push(d.id); bonus += d.xp; delete this.s.cum[d.id]; } else if (d.cum) this.s.cum[d.id] = d.v; }
    const neufs = []; for (const l of K(g)) { const c = this.s.carnet[l.key]; if (!c) neufs.push(l.key); this.s.carnet[l.key] = { n: (c?.n || 0) + 1, d: Math.max(c?.d || 0, l.d), pts: Math.max(c?.pts || 0, l.pts) }; }
    score = Math.min(score, 15000); this.s.xp += score + bonus; this.save(); // plafonné : les longues parties ne donnent pas tous les grades d'un coup
    return { avant, apres: this.s.xp, score, bonus, defis, neufs };
  }
}
