// La Balle juste : huit animaux calmes, tout le temps de viser. La balle part au ralenti, on voit l'organe qu'elle traverse, et l'animal réagit selon l'endroit exact.
import * as THREE from 'three';
import { U, clamp, lerp, smooth } from './fx.js';
import { height, openness, dansMais } from './world.js';
import { SPECIES, ZONES } from './data-game.js';
import { audio } from './audio.js';

const V3 = THREE.Vector3, rnd = (a, b) => a + Math.random() * (b - a), pick = (a) => a[Math.random() * a.length | 0], wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/* ---------- les zones. n : nom ; r : réaction ; q : 3 foudroyant, 2 mortel et net, 1 mortel mais lent, 0 blessé, -1 effleuré ; dit : ce qui arrive */
export const ZJ = {
  cerveau: { n: 'Cerveau', r: 'foudre', q: 3, dit: 'Il tombe foudroyé, sans un pas.' },
  cervicales: { n: 'Vertèbres du cou', r: 'foudre', q: 3, dit: 'La moelle est coupée : il s’effondre sur place.' },
  dorsale: { n: 'Colonne, au garrot', r: 'assis', q: 2, dit: 'L’arrière lâche d’un coup, il s’assoit puis se couche.' },
  lombaire: { n: 'Colonne, aux reins', r: 'cloue', q: 1, dit: 'L’arrière-train est paralysé. Doublez.' },
  coeur: { n: 'Cœur', r: 'bond', q: 3, dit: 'Il bondit, part à fond de train et boule en pleine course.' },
  vaisseaux: { n: 'Gros vaisseaux, au-dessus du cœur', r: 'chancelle', q: 3, dit: 'Deux pas, il chancelle et tombe.' },
  poumons: { n: 'Les deux poumons', r: 'poumons', q: 2, dit: 'Il fuit, ralentit, titube et se couche.' },
  poumon: { n: 'Un seul poumon', r: 'poumon', q: 1, dit: 'Il part loin et s’arrête, voûté. Doublez si vous pouvez.' },
  plongeon: { n: 'Épaule et coffre', r: 'plongeon', q: 3, dit: 'L’épaule cède, il plonge du nez.' },
  foie: { n: 'Foie', r: 'foie', q: 1, dit: 'Il se voûte, marche, puis va se coucher.' },
  rein: { n: 'Rein', r: 'assis', q: 2, dit: 'Il s’assoit d’un coup et bascule.' },
  panse: { n: 'Panse', r: 'panse', q: 0, dit: 'Il rue, le dos rond, et s’éloigne au pas. Doublez.' },
  intestins: { n: 'Intestins', r: 'panse', q: 0, dit: 'Il rue des deux pattes et s’en va voûté. Doublez.' },
  bassin: { n: 'Bassin', r: 'cloue', q: 0, dit: 'L’arrière tombe, il se traîne. Doublez.' },
  femorale: { n: 'Artère de la cuisse', r: 'femorale', q: 1, dit: 'Il court, puis l’arrière faiblit et se dérobe.' },
  femur: { n: 'Fémur', r: 'troisAr', q: 0, dit: 'La patte arrière pend, il fuit sur trois pattes. Doublez.' },
  cuissot: { n: 'Cuissot, dans le muscle', r: 'boiteux', q: 0, dit: 'Il fuit en boitant. Doublez.' },
  omoplate: { n: 'Omoplate', r: 'genoux', q: 0, dit: 'Il tombe sur les genoux, puis se relève. Doublez.' },
  humerus: { n: 'Os du bras', r: 'genoux', q: 0, dit: 'L’avant s’écroule, il repart sur trois pattes. Doublez.' },
  garrot: { n: 'Pointe du garrot', r: 'etourdi', q: 0, dit: 'Il tombe comme mort… mais il n’est qu’assommé !' },
  gorge: { n: 'Gorge', r: 'tourne', q: 2, dit: 'Il tourne sur lui-même, puis s’affaisse.' },
  encolure: { n: 'Muscle du cou', r: 'secoue', q: -1, dit: 'Il secoue l’encolure et détale.' },
  machoire: { n: 'Mâchoire', r: 'machoire', q: 0, dit: 'Il fuit la tête basse. Doublez vite.' },
  museau: { n: 'Museau', r: 'machoire', q: 0, dit: 'Il s’ébroue et fuit la tête basse. Doublez.' },
  oreille: { n: 'Oreille', r: 'secoue', q: -1, dit: 'Il secoue la tête, rien de grave.' },
  bois: { n: 'Dans les bois', r: 'sonne', q: -1, dit: 'Le choc le sonne un instant, puis il file.' },
  cornes: { n: 'Dans les cornes', r: 'sonne', q: -1, dit: 'Le choc le sonne un instant, puis il file.' },
  sternum: { n: 'Bas du poitrail', r: 'effleure', q: -1, dit: 'Trop bas : du poil coupé, il saute et file.' },
  dos: { n: 'Gras du dos', r: 'effleure', q: -1, dit: 'Trop haut : éraflé, il saute et file.' },
  ventre: { n: 'Sous le ventre', r: 'effleure', q: -1, dit: 'Juste la peau : il sursaute et file.' },
  flanc: { n: 'Flanc', r: 'boiteux', q: 0, dit: 'Dans le muscle : il fuit, touché. Doublez.' },
  epaule: { n: 'Muscle de l’épaule', r: 'boiteux', q: 0, dit: 'Il accuse le coup et boite. Doublez.' },
  avantbras: { n: 'Avant-bras', r: 'troisAv', q: 0, dit: 'La patte avant ne porte plus. Doublez.' },
  canonav: { n: 'Canon, patte avant', r: 'troisAv', q: 0, dit: 'Il trébuche et repart sur trois pattes. Doublez.' },
  jambe: { n: 'Jambe arrière', r: 'troisAr', q: 0, dit: 'La patte arrière ne porte plus. Doublez.' },
  jarret: { n: 'Jarret', r: 'troisAr', q: 0, dit: 'Le jarret lâche, il boite bas. Doublez.' },
  sabot: { n: 'Sabot', r: 'effleure', q: -1, dit: 'Il lève la patte, surpris, et détale.' },
  trompe: { n: 'Trompe', r: 'secoue', q: -1, dit: 'Il enroule la trompe et recule, vexé.' },
  defense: { n: 'Dans la défense', r: 'sonne', q: -1, dit: 'L’ivoire a tout pris : sonné un instant, puis il file.' },
  casque: { n: 'Dans le casque', r: 'sonne', q: -1, dit: 'La corne est épaisse comme un pavé. Il secoue la tête.' },
  queue: { n: 'Queue', r: 'effleure', q: -1, dit: 'Un cheveu trop en arrière : il détale.' },
};
for (const k in ZJ) ZONES['j_' + k] = ZJ[k].n; // pour le récapitulatif
// du plus décisif au moins décisif : c'est l'organe qui commande la réaction
const RANG = ['cerveau', 'cervicales', 'dorsale', 'coeur', 'vaisseaux', 'poumons', 'poumon', 'gorge', 'lombaire', 'foie', 'rein', 'femorale', 'bassin', 'garrot', 'omoplate', 'humerus', 'femur', 'panse', 'intestins', 'avantbras', 'jambe', 'jarret', 'canonav', 'sabot'];
const OS = { omoplate: .14, humerus: .15, dorsale: .20, lombaire: .20, bassin: .22, femur: .15, cervicales: .18 };
const DANS = { coeur: 'le cœur', vaisseaux: 'les gros vaisseaux', poumons: 'les deux poumons', poumon: 'un poumon', foie: 'le foie', rein: 'le rein', panse: 'la panse', intestins: 'les intestins', omoplate: 'l’omoplate', humerus: 'l’os du bras', dorsale: 'la colonne', lombaire: 'la colonne', bassin: 'le bassin', femur: 'le fémur', femorale: 'l’artère', cervicales: 'les vertèbres', gorge: 'la gorge', garrot: 'le garrot', cerveau: 'le cerveau' };

/* ---------- anatomie : des ellipsoïdes et des tubes dans le repère de repos, attachés aux os du squelette */
const TRONC = { boar: [.36, .80, .95, .25], stag: [.72, 1.265, 1.30, .24], roe: [.43, .745, .75, .13], mouflon: [.59, 1.155, 1.205, .25] }; // ventre, dos, garrot, demi-largeur
/** Espèces ajoutées après coup : le tronc est mesuré sur le maillage, il suit donc toute retouche du modèle. */
function mesure(c) {
  const g = c.mesh.geometry, P = g.attributes.position, S = g.attributes.skinIndex, w = g.attributes.skinWeight, n = c.skel.bones.map((b) => b.name), J = c.J, L = J.S[0] - J.HS[0], a = J.HS[0] + .35 * L, b = J.HS[0] + .65 * L; let lo = 9, hi = -9, ga = -9, z = 0; const I = g.index, vus = new Set(); for (let k = 0; k < Math.min(I.count, c.principal); k++) vus.add(I.getX(k));
  for (const i of vus) { const x = P.getX(i), y = P.getY(i); let m = 0, q = 0; for (let j = 0; j < 4; j++) if (w.getComponent(i, j) > m) { m = w.getComponent(i, j); q = S.getComponent(i, j); } if (!/^(loin|chest|pelvis)$/.test(n[q])) continue; if (x > a && x < b) { lo = Math.min(lo, y); hi = Math.max(hi, y); z = Math.max(z, Math.abs(P.getZ(i))); } if (x > J.S[0] - .2 * L && x < J.S[0] + .1 * L) ga = Math.max(ga, y); } return [lo, hi, Math.max(ga, hi), z * .96];
}
/** hauteur au garrot, et cadre de la fiche */
export const KJ = { boar: { h: .85, box: [-.78, 1.0, -.02, 1.08] }, stag: { h: 1.25, box: [-.85, 1.15, -.02, 1.95] }, roe: { h: .68, box: [-.44, .60, -.02, 1.14] }, mouflon: { h: 1.12, box: [-.82, 1.05, -.02, 1.62] }, kudu: { h: 1.35, box: [-.9, 1.15, -.02, 2.35], c: .055 }, oryx: { h: 1.2, box: [-.9, 1.15, -.02, 2.0], c: .055 }, buffle: { h: 1.1, box: [-.95, 1.2, -.02, 1.45], corne: 'casque', c: .062 }, wart: { h: .82, box: [-.78, 1.0, -.02, 1.08], corne: 'defense', c: .050 }, elephant: { h: 1.5, box: [-.95, 1.35, -.02, 1.75], corne: 'defense', c: .075 }, leopard: { h: .44, box: [-.62, .55, -.02, .66], c: .032 } };
const COUL = { coeur: 0xff3b30, vaisseaux: 0xff6a4d, poumonG: 0xffa9a0, poumonD: 0xffa9a0, foie: 0xc8553d, rein: 0xd9734e, panse: 0xbfa25a, intestins: 0xc9966b, cerveau: 0xffd6e0, os: 0xf3ecd8 };
const AN = {};
export function anatomie(kind, J, cr) {
  if (AN[kind]) return AN[kind]; const [b, t, g, z] = TRONC[kind] ||= mesure(cr), H = t - b, x0 = J.HS[0], L = J.S[0] - x0, X = (u) => x0 + u * L, Y = (v) => b + v * H, O = [], k = L / 1.0;
  const el = (id, os, u, v, w, rx, ry, rz, c) => O.push({ id, os, c: [X(u), Y(v), w * z], r: [rx * L, ry * H, rz * z], col: c ?? COUL[id] ?? COUL.os });
  const tu = (id, os, A, B, r, c) => O.push({ id, os, a: A, b: B, r, col: c ?? COUL.os });
  el('coeur', 'chest', .825, .27, .06, .082, .165, .40); el('vaisseaux', 'chest', .79, .49, 0, .06, .09, .28);
  el('poumonG', 'chest', .71, .50, .42, .175, .27, .36); el('poumonD', 'chest', .71, .50, -.42, .175, .27, .36);
  el('foie', 'loin', .515, .42, -.05, .060, .24, .66); el('rein', 'loin', .34, .72, .30, .055, .075, .16); el('rein', 'loin', .37, .72, -.30, .055, .075, .16);
  el('panse', 'loin', .385, .34, .08, .115, .27, .74); el('intestins', 'pelvis', .20, .34, 0, .105, .23, .68);
  const ga = (g - b) / H; // la colonne plonge à l'avant, sous les pointes du garrot
  tu('dorsale', 'chest', [X(.56), Y(.845), 0], [X(.84), Y(.80), 0], .060 * H); tu('dorsale', 'chest', [X(.84), Y(.80), 0], [X(1.0), Y(.72), 0], .062 * H);
  tu('lombaire', 'loin', [X(.22), Y(.86), 0], [X(.56), Y(.845), 0], .060 * H); tu('lombaire', 'pelvis', [X(.02), Y(.86), 0], [X(.22), Y(.86), 0], .055 * H);
  tu('garrot', 'chest', [X(.62), Y(.955), 0], [X(.94), Y(ga - .085), 0], .070 * H);
  el('bassin', 'pelvis', .035, .68, 0, .105, .10, .50);
  for (const [s, e] of [['L', 1], ['R', -1]]) {
    const A = J.legz[0] * e, Q = J.legz[1] * e, p = (j, w) => [J[j][0], J[j][1], w], zo = z * .80 * e;
    tu('omoplate', 'chest', [X(.84), Y(.80), zo * .86], [J.S[0] - .015 * k, J.S[1] + .02 * k, zo], .050 * H); tu('humerus', 'FU' + s, p('S', zo * .95), p('E', zo * .75), .050 * H);
    tu('avantbras', 'FL' + s, p('E', A), p('K', A), .10 * H); tu('canonav', 'FC' + s, p('K', A), p('F', A), .10 * H); tu('sabot', 'FH' + s, p('F', A), p('T', A), .10 * H);
    tu('femur', 'HU' + s, p('HS', Q * 1.05), p('HE', Q * 1.15), .050 * H); tu('femorale', 'HU' + s, [J.HS[0] + .11 * k, J.HS[1] - .09 * k, Q * .62], [J.HE[0] - .05 * k, J.HE[1] - .02 * k, Q * .75], .030 * H, 0xff6a4d);
    tu('jambe', 'HL' + s, p('HE', Q), p('HK', Q), .10 * H); tu('jarret', 'HC' + s, p('HK', Q), p('HF', Q), .10 * H); tu('sabot', 'HH' + s, p('HF', Q), p('HT', Q), .10 * H);
  }
  const n1 = J.neck1, n2 = J.neck2, h = J.head, d = new V3(h[0] - n1[0], h[1] - n1[1], 0).normalize(), nx = -d.y, ny = d.x, r = (kind === 'boar' ? .105 : .085) * H, up = (kind === 'boar' ? .15 : .05) * H, bas = (kind === 'boar' ? -.20 : -.13) * H, q = (P, e) => [P[0] + nx * e, P[1] + ny * e, 0];
  tu('cervicales', 'neck1', [X(1.0), Y(.72), 0], q(n2, up), r); tu('cervicales', 'neck2', q(n2, up), q(h, up * .8), r); tu('gorge', 'neck1', q(n1, bas), q(n2, bas), r * .72, 0xff9a86); tu('gorge', 'neck2', q(n2, bas), q(h, bas * .8), r * .66, 0xff9a86);
  const ce = [lerp(h[0], J.ear[0], .45) + .012 * k, lerp(h[1], J.ear[1], .60), 0], rc = { boar: .058, stag: .060, roe: .036, mouflon: .058 }[kind] || KJ[kind].c; O.push({ id: 'cerveau', os: 'head', c: ce, r: [rc * 1.15, rc * .9, rc * .8], col: COUL.cerveau });
  return AN[kind] = { O, b, t, g, z, H, L, X, Y };
}

const M4 = new THREE.Matrix4(), A_ = new V3(), B_ = new V3(), C_ = new V3(), D_ = new V3();
/** passe un rayon monde dans le repère de repos d'un os */
const repos = (c, os, o, d, oo, dd) => { const p = c.pos[os]; M4.copy(c.bones[os].matrixWorld).invert(); oo.copy(o).applyMatrix4(M4).add(C_.set(p[0], p[1], p[2])); dd.copy(d).transformDirection(M4).multiplyScalar(1 / c.scale); };
/** entrée et sortie du rayon o + t·d dans un ellipsoïde ou un tube ; null s'il passe à côté */
function coupe(f, o, d) {
  if (f.c) { const [a, b, c] = f.r, x = (o.x - f.c[0]) / a, y = (o.y - f.c[1]) / b, z = (o.z - f.c[2]) / c, u = d.x / a, v = d.y / b, w = d.z / c, A = u * u + v * v + w * w, B = x * u + y * v + z * w, C = x * x + y * y + z * z - 1, q = B * B - A * C; if (q < 0) return null; const s = Math.sqrt(q); return [(-B - s) / A, (-B + s) / A]; }
  const ax = f.b[0] - f.a[0], ay = f.b[1] - f.a[1], az = f.b[2] - f.a[2], L2 = ax * ax + ay * ay + az * az, d2 = d.lengthSq(); let m = 9, T = 0; for (let i = 0; i <= 12; i++) { const s = i / 12, x = f.a[0] + ax * s - o.x, y = f.a[1] + ay * s - o.y, z = f.a[2] + az * s - o.z, t = (x * d.x + y * d.y + z * d.z) / d2, e = Math.hypot(x - d.x * t, y - d.y * t, z - d.z * t); if (e < m) { m = e; T = t; } } if (m > f.r || !L2) return null; const e = Math.sqrt(f.r * f.r - m * m) / Math.sqrt(d2); return [T - e, T + e];
}
/** traverse le vrai maillage, tel qu'il est posé à cet instant : toutes les faces coupées par la droite */
function faces(c, o, d) {
  const g = c.mesh.geometry, P = g.attributes.position, I = g.index, n = P.count, W = (c.vw ||= new Float32Array(n * 3)); c.root.updateMatrixWorld(true); for (let i = 0; i < n; i++) { c.mesh.getVertexPosition(i, A_); W[i * 3] = A_.x; W[i * 3 + 1] = A_.y; W[i * 3 + 2] = A_.z; }
  const R = [], N = Math.min(I.count, g.drawRange.count); for (let i = 0; i < N; i += 3) {
    const a = I.getX(i) * 3, b = I.getX(i + 1) * 3, e = I.getX(i + 2) * 3, ux = W[b] - W[a], uy = W[b + 1] - W[a + 1], uz = W[b + 2] - W[a + 2], vx = W[e] - W[a], vy = W[e + 1] - W[a + 1], vz = W[e + 2] - W[a + 2], px = d.y * vz - d.z * vy, py = d.z * vx - d.x * vz, pz = d.x * vy - d.y * vx, det = ux * px + uy * py + uz * pz; if (Math.abs(det) < 1e-12) continue;
    const tx = o.x - W[a], ty = o.y - W[a + 1], tz = o.z - W[a + 2], u = (tx * px + ty * py + tz * pz) / det; if (u < 0 || u > 1) continue; const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, v = (d.x * qx + d.y * qy + d.z * qz) / det; if (v < 0 || u + v > 1) continue; const t = (vx * qx + vy * qy + vz * qz) / det; if (t > 0) R.push({ t, i, a: a / 3, b: b / 3, e: e / 3, u, v });
  } return R.sort((x, y) => x.t - y.t);
}
const nomOs = (c, f) => { const g = c.mesh.geometry, S = g.attributes.skinIndex, w = g.attributes.skinWeight, i = f.a; let m = 0, q = 0; for (let j = 0; j < 4; j++) { const x = w.getComponent(i, j); if (x > m) { m = x; q = S.getComponent(i, j); } } return c.skel.bones[q].name; };

/** La balle entre en o dans la direction d (unitaire). Dit tout : organe décisif, organes traversés, entrée, sortie, écart au cœur. */
export function autopsie(a, o, d, force) {
  const c = a.c, F = faces(c, o, d); if (!F.length) return null; const f = F[0], P = o.clone().addScaledVector(d, f.t), g = c.mesh.geometry, pos = g.attributes.position, os = nomOs(c, f), AA = anatomie(a.S.kind, c.J, c), s = c.scale;
  const r = new V3().fromBufferAttribute(pos, f.a).multiplyScalar(1 - f.u - f.v).addScaledVector(A_.fromBufferAttribute(pos, f.b), f.u).addScaledVector(A_.fromBufferAttribute(pos, f.e), f.v); // entrée, dans le repère de repos
  const bout = f.t + 1.9 * s, fin = F.filter((q) => q.t < bout).pop().t, main = DATAG(c), corne = f.i >= main, lieux = new Map(); let pen = .36 + .46 * force, T = [];
  if (!corne) for (const q of AA.O) { repos(c, q.os, P, d, B_, D_); const k = coupe(q, B_, D_); if (!k || k[1] < 0 || k[0] > fin - f.t + .02) continue; T.push({ q, t: Math.max(0, k[0]), e: k[1] - Math.max(0, k[0]) }); }
  T.sort((x, y) => x.t - y.t); const vu = []; for (const x of T) { if (x.t > pen) break; vu.push(x); pen -= OS[x.q.id] && !lieux.has(x.q.id) ? OS[x.q.id] : 0; if (!lieux.has(x.q.id)) lieux.set(x.q.id, x.t); }
  const ids = [...lieux.keys()], pou = ids.filter((i) => i[0] === 'p' && i.startsWith('poumon')).length, L = ids.filter((i) => !i.startsWith('poumon')); if (pou) L.push(pou > 1 ? 'poumons' : 'poumon');
  let z = corne ? KJ[a.S.kind].corne || (a.S.kind === 'boar' ? 'museau' : /stag|roe/.test(a.S.kind) ? 'bois' : 'cornes') : RANG.find((i) => L.includes(i)); const casse = L.includes('omoplate') || L.includes('humerus'); if (casse && /^(coeur|vaisseaux|poumons)$/.test(z)) z = 'plongeon';
  if (!z) { // rien de grave : on nomme l'endroit où elle est entrée
    const v = (r.y - AA.b) / AA.H, u = (r.x - AA.X(0)) / AA.L; z = /^ear/.test(os) ? 'oreille' : /^tail/.test(os) ? 'queue' : os === 'jaw' ? (a.S.kind === 'elephant' ? 'trompe' : 'machoire') : os === 'head' ? (r.x > c.J.jaw[0] + .02 * s ? 'museau' : 'machoire') : /^neck/.test(os) ? 'encolure' : /^HU/.test(os) ? 'cuissot' : /^FU/.test(os) ? (v < .12 ? 'sternum' : 'epaule') : /^FL/.test(os) ? 'avantbras' : /^FC/.test(os) ? 'canonav' : /^HL/.test(os) ? 'jambe' : /^HC/.test(os) ? 'jarret' : /H[LR]$/.test(os) ? 'sabot' : v > .80 ? 'dos' : v < .16 ? (u > .62 ? 'sternum' : 'ventre') : u < .14 ? 'cuissot' : u > .9 ? 'epaule' : 'flanc';
  }
  if (z === 'sabot' && !/H[LR]$/.test(os)) z = /^H/.test(os) ? 'jarret' : 'canonav';
  // le cœur, vu le long de la trajectoire : de combien l'a-t-on manqué ?
  const H = AA.O[0]; repos(c, 'chest', P, d, B_, D_); const dh = D_.clone().multiplyScalar(s); C_.set(...H.c).sub(B_); const k = C_.dot(dh) ; C_.addScaledVector(dh, -k).multiplyScalar(s * 100); const dx = C_.x, dy = C_.y;
  const end = vu.length ? Math.min(fin - f.t, Math.max(pen, vu[vu.length - 1].t + .05)) : Math.min(fin - f.t, pen); repos(c, 'chest', P, d, B_, D_); const so = r.clone().addScaledVector(D_, end);
  return { zone: z, P, t: f.t, dir: d.clone(), os, r, so, prof: end, sort: end > fin - f.t - .03, L, cote: r.z > 0 ? 'G' : 'D', dx, dy, norm: normale(c, f, d), touches: new Set(vu.map((x) => x.q)) };
}
const DATAG = (c) => c.principal ?? 1e9;
function normale(c, f, d) { const W = c.vw, v = (i, o) => o.set(W[i * 3], W[i * 3 + 1], W[i * 3 + 2]), n = new V3().crossVectors(v(f.b, A_).clone().sub(v(f.a, B_)), v(f.e, C_).sub(B_)).normalize(); return n.dot(d) > 0 ? n.negate() : n; }

/* ---------- huit occasions. d : distance ; c : cap de l'animal (0 : de profil, 90 : il vous tourne le dos, -90 : de face) */
const OCC = [
  { d: 58, k: 'sanglier', c: 0, dit: 'De profil, il vermille' },
  { d: 74, k: 'brocard', c: 12, dit: 'Un brocard au gagnage' },
  { d: 82, k: 'solitaire', c: 48, dit: 'De trois quarts arrière' },
  { d: 92, k: 'cerf', c: 8, dit: 'Un cerf, la tête haute' },
  { d: 70, k: 'sanglier', c: -72, dit: 'Presque de face' },
  { d: 104, k: 'belier', c: -38, dit: 'De trois quarts avant' },
  { d: 112, k: 'brocard', c: 30, dit: 'Un petit animal, très loin' },
  { d: 122, k: 'dixhuit', c: 42, dit: 'Le Dix-huit cors' },
];
const NIV = { facile: { sway: .42, peur: 1 }, normal: { sway: .7, peur: 1.15 }, difficile: { sway: 1, peur: 1.35 } };
export const REAC = {
  // chaque fonction reçoit l'animal, le temps depuis l'impact, et renvoie un style de chute quand il tombe
  foudre: () => 'foudre',
  plongeon(a, t, M) { M.corps(a, { av: 1, ar: .15, tete: .6 }, 9); a.vc = t < .5 ? 2.2 : 0; return t > 1.15 && 'pose'; },
  bond(a, t, M) { const j = clamp(t / .55); a.c.rx.saut = Math.sin(Math.PI * j) * .55 * a.H; a.c.rx.cabre = .42 * Math.sin(Math.PI * Math.min(1, j * 1.25)); a.vc = t < .3 ? 4 : 12.5; if (t < .6) M.fuis(a, .6); return t > a.duree && 'culbute'; },
  chancelle(a, t, M) { M.corps(a, { av: smooth(.5, 1.5, t) * .75, ar: smooth(.8, 1.7, t) * .6, tete: .7, roule: .16 * Math.sin(t * 6) * smooth(0, .5, t) }, 8); a.vc = 1.5 * (1 - smooth(.3, 1.2, t)); return t > 1.75 && 'pose'; },
  assis(a, t, M) { M.corps(a, { ar: 1, av: smooth(1.5, 2.5, t) * .5, cabre: .05 * Math.sin(t * 9) * (1 - smooth(1, 2, t)), tete: smooth(1.1, 2.3, t) * .8 }, 11); a.vc = 0; return t > 2.5 && 'assis'; },
  cloue(a, t, M) { const k = 1 - smooth(8, 11, t); M.corps(a, { ar: .95, av: .10 + .14 * Math.sin(t * 5) * k + .7 * (1 - k), cabre: .05 * Math.sin(t * 5 + 1) * k, tete: .15 + .6 * (1 - k) }, 10); a.vc = t > 1 && t < 7 ? .42 * Math.max(0, Math.sin(t * 2.5)) : 0; return t > 12 && 'assis'; },
  poumons(a, t, M) { const f = smooth(3.2, 6, t); M.corps(a, { av: .35 * smooth(.35, 0, t) + smooth(6.2, 7.4, t), ar: smooth(6.8, 7.8, t) * .8, dos: .5 * f, tete: .8 * f, roule: .15 * f * Math.sin(t * 4.5) }, 7); a.vc = t < .25 ? 1 : lerp(9, .6, f) * (t > 6.2 ? 0 : 1); if (t < .5) M.fuis(a, .5); return t > 7.9 && 'pose'; },
  poumon(a, t, M) { const f = smooth(3.5, 7, t), b = smooth(13, 15, t); M.corps(a, { dos: .7 * f, tete: .55 * f + .3 * b, av: b, ar: b, roule: .05 * f * Math.sin(t * 3) }, 5); a.vc = lerp(8, 0, f); if (t < .5) M.fuis(a, .5); return t > 20 && 'pose'; },
  foie(a, t, M) { const b = smooth(9, 10.6, t); M.corps(a, { dos: 1, av: b, ar: b, tete: .3 + .3 * b }, 6); a.vc = t < 2.6 ? 4.5 : t < 7.5 ? 1.2 : 0; if (t < .5) M.fuis(a, .5); return t > 16.5 && 'pose'; },
  panse(a, t, M) { const k = t < .7 ? Math.sin(Math.PI * t / .7) : 0, b = smooth(15, 17, t); a.c.rx.cabre = -.42 * k; a.c.rx.saut = .16 * k * a.H; M.corps(a, { dos: 1, av: b, ar: b, tete: .35 }, 6); a.vc = t < .6 ? .4 : t < 3.2 ? 3.6 : t < 11 ? .95 : 0; if (t > .6 && t < 1) M.fuis(a, .4); return 0; },
  femorale(a, t, M) { M.corps(a, { ar: .35 * smooth(2.4, 4, t) + .65 * smooth(4.6, 5.6, t), av: smooth(5.8, 6.6, t) * .8, tete: .6 * smooth(4, 6, t), roule: .10 * smooth(2.4, 4, t) * Math.sin(t * 5) }, 7); a.vc = lerp(9.5, 0, smooth(1.6, 4.8, t)); if (t < .5) M.fuis(a, .5); return t > 6.9 && 'assis'; },
  tourne(a, t, M) { M.corps(a, { tete: .9 * smooth(0, 1, t), roule: .2 * Math.sin(t * 4), av: smooth(2.6, 3.5, t), ar: smooth(3, 3.8, t) * .7 }, 7); a.vc = t < 2.8 ? 2.6 : 0; if (t < 2.9) a.cv = a.cap += .05 * a.sens * clamp(t * 2); return t > 3.9 && 'pose'; },
  genoux(a, t, M) { const k = smooth(0, .18, t) * smooth(1.7, 1.0, t), b = smooth(17, 19, t); M.corps(a, { av: .92 * k + b, ar: b, tete: .5 * k, boite: 1 }, 14); a.vc = t < 1.3 ? .5 * (1 - k) : lerp(5, 0, smooth(4, 7, t)); if (t > 1.2 && t < 1.7) M.fuis(a, .5); return 0; },
  troisAv(a, t, M) { const k = smooth(0, .15, t) * smooth(.8, .4, t); M.corps(a, { av: .45 * k, boite: 1 }, 12); a.vc = lerp(6.5, 0, smooth(4, 8, t)); if (t < .5) M.fuis(a, .5); return 0; },
  troisAr(a, t, M) { const k = smooth(0, .15, t) * smooth(.8, .4, t); M.corps(a, { ar: .5 * k + .06, boite: 1 }, 12); a.vc = lerp(6.5, 0, smooth(4, 8, t)); if (t < .5) M.fuis(a, .5); return 0; },
  boiteux(a, t, M) { const k = smooth(0, .12, t) * smooth(.6, .3, t); M.corps(a, { av: .25 * k, ar: .25 * k, boite: .45 }, 10); a.vc = lerp(8, 0, smooth(3.5, 7, t)); if (t < .5) M.fuis(a, .5); return 0; },
  etourdi(a, t, M) { const u = smooth(a.leve, a.leve + 1.2, t), k = 1 - u; M.corps(a, { av: k, ar: k, tete: k, roule: (1.15 * smooth(.05, .5, t) + .03 * Math.sin(t * 31) * smooth(a.leve - 1.6, a.leve, t)) * k }, 16); a.vc = u > .85 ? 11 : 0; if (t > a.leve + 1 && t < a.leve + 1.4) M.fuis(a, .6); if (t > a.leve && !a.dit2) { a.dit2 = 1; M.G.ui.toast('Il se relève !', 'warn', '', 'il n’était qu’assommé'); } if (t > a.leve + 5) M.calme(a); return 0; },
  sonne(a, t, M) { const k = smooth(0, .12, t) * smooth(1.3, .8, t); M.corps(a, { av: .5 * k, tete: .6 * k, roule: .14 * k * Math.sin(t * 20), secoue: 1 - smooth(1, 2, t) }, 14); a.vc = t < 1.1 ? 0 : 9; if (t > 1 && t < 1.5) M.fuis(a, .5); if (t > 4.2) M.calme(a); return 0; },
  secoue(a, t, M) { M.corps(a, { secoue: 1 - smooth(1.2, 2.2, t) }, 14); a.vc = 8; if (t < .5) M.fuis(a, .5); if (t > 3.4) M.calme(a); return 0; },
  machoire(a, t, M) { M.corps(a, { tete: .6, secoue: 1 - smooth(.8, 2, t) }, 10); a.vc = lerp(9, 0, smooth(3.5, 7, t)); if (t < .5) M.fuis(a, .5); return 0; },
  effleure(a, t, M) { const j = clamp(t / .45); a.c.rx.saut = Math.sin(Math.PI * j) * .30 * a.H; a.c.rx.cabre = .18 * Math.sin(Math.PI * j); M.corps(a, {}, 8); a.vc = 9.5; if (t < .5) M.fuis(a, .6); if (t > 3) M.calme(a); return 0; },
};

export class Juste {
  constructor(G, occ = OCC) { this.G = G; this.occ = occ; this.n = 0; this.tot = occ.length; this.att = .4; this.pris = 0; this.nets = 0; this.apresfin = 4.2; this.fi = 0; this.marques = []; this.noms = new Set(); }
  debut() {
    const G = this.G; this.nv = NIV[G.level]; G.hunt.duree = 1e9; G.limite = 1.15; G.loin = 400; G.portee = 400; G.zero = 90; G.H.zoom = 9; G.H.sway *= this.nv.sway; G.H.breath += 2; G.finesse = .62; G.pitch = -.05; U.uOnde.value.w = 99;
    // la radiographie : une lumière dans le corps, visible à travers la peau
    this.rx = new THREE.Group(); this.mx = (c, k) => new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.NormalBlending, uniforms: { c: { value: new THREE.Color(c) }, k: { value: 0 }, f: { value: k } }, vertexShader: 'varying vec3 n,v;void main(){n=normalize(normalMatrix*normal);vec4 m=modelViewMatrix*vec4(position,1.);v=normalize(-m.xyz);gl_Position=projectionMatrix*m;}', fragmentShader: 'varying vec3 n,v;uniform vec3 c;uniform float k,f;void main(){float d=abs(dot(normalize(n),normalize(v)));float r=pow(1.-d,1.6);gl_FragColor=vec4(c*mix(.30+.25*d+.45*r,.30+.42*d+.55*r,f),k*mix(.10+.55*r,.62+.34*r,f));}' });
  }
  /** place dégagée, bien vue du poste, à la bonne distance */
  place(o) {
    const G = this.G, e = G.poste; let B = null, m = -1e9; for (let i = 0; i < 500; i++) { const a = rnd(-.52, .52), d = o.d * rnd(.95, 1.05), x = Math.sin(a) * d, z = -Math.cos(a) * d; if (openness(x, z) < 7 || !this.libre(x, z)) continue; let s = Math.random() * 1.4 - Math.abs(a) * .6; if (this.az != null && Math.abs(a - this.az) < .16) s -= 2; if (s > m) { m = s; B = [x, z, a]; } } if (!B) B = [0, -o.d, 0]; this.az = B[2]; return B;
  }
  libre(x, z) {
    if (dansMais(x, z) || Math.abs(x) > 112 || z < -126 || z > -20) return false; const G = this.G, e = G.poste, y = height(x, z), d = Math.hypot(x - e.x, z - e.z); for (let i = 2; i < 46; i++) { const u = i / 46, X = e.x + (x - e.x) * u, Z = e.z + (z - e.z) * u, Y = lerp(e.y, y + .25, u), h = height(X, Z); if (h > Y || (dansMais(X, Z) && h + 2.5 > Y)) return false; }
    const ux = (x - e.x) / d, uz = (z - e.z) / d; for (const q of G.world.trunks) { const dx = q[0] - e.x, dz = q[1] - e.z, k = dx * ux + dz * uz; if (k > 3 && k < d + 4 && Math.abs(dx * uz - dz * ux) < 2.2) return false; } return true;
  }
  suite() {
    const G = this.G, o = this.o = this.occ[this.n++], [x, z, az] = this.place(o); for (const a of G.animals) if (a.state !== 'gone') { a.dispose(); a.state = 'gone'; } this.efface();
    const P = new THREE.CatmullRomCurve3([new V3(x - 1, 0, z), new V3(x, 0, z), new V3(x + 1, 0, z)]), a = this.a = G.spawn({ g: [o.k], chemin: P, bande: 'x', muet: 1 })[0], s = Math.random() < .5 ? 1 : -1;
    // cap : de profil, le corps est en travers de la ligne de visée
    const c = o.c * Math.PI / 180, prof = -az + (s > 0 ? 0 : Math.PI); a.sens = s; a.cap = a.cv = wrap(prof + s * c); a.H = SPECIES[o.k].scale * KJ[a.S.kind].h; a.pos.set(x, height(x, z), z); a.v = a.vc = 0; a.e = 'broute'; a.te = rnd(7, 11); a.peur = 0; a.hit = 0; a.tirs = 0; a.head = a.cap; a.c.rx = {}; a.c.fur.visible = false; a.c.graze = o.k === 'cerf' || o.k === 'dixhuit' ? 0 : 1;
    a.update = (dt) => this.vit(a, dt); a.test = (p, q) => this.touchee(a, p, q); a.L = 1e9; a.s = 1; a.c.root.visible = true; this.vit(a, .001);
    this.f0 = G.fired; this.fini1 = 0; this.fiche = null; this.prevu = null; G.ui.combo(this.n === this.tot ? 'Le dernier' : SPECIES[o.k].nom, this.n === this.tot ? 5 : 1, o.dit);
  }
  /** glisse vers une posture ; ce qui n'est pas cité revient à zéro */
  corps(a, v, k) { const r = a.c.rx, e = 1 - Math.exp(-this.dt * k); for (const n of ['av', 'ar', 'tete', 'dos', 'roule', 'boite', 'secoue']) r[n] = lerp(r[n] || 0, v[n] || 0, n === 'roule' ? 1 - Math.exp(-this.dt * 12) : e); if (v.cabre != null) r.cabre = v.cabre; }
  calme(a) { a.r = null; a.e = 'guet'; a.te = rnd(6, 8); a.vc = 0; a.c.rx = { ...a.c.rx, cabre: 0, saut: 0 }; if (a.hit > 1) a.e = 'part'; }
  /** choisit une fuite bien visible : de préférence en travers, à découvert */
  fuis(a, k) {
    if (a.fuT === a.rt0) return; a.fuT = a.rt0; const P = a.pos; let m = -1e9, B = a.cap; for (let i = 0; i < 24; i++) { const h = a.cap + (i - 12) * .26, X = Math.cos(h), Z = -Math.sin(h); let s = -Math.abs(wrap(h - a.cap)) * .9 * k; const dir = new V3(P.x, 0, P.z).normalize(); s -= Math.abs(X * dir.x + Z * dir.z) * 4.2; for (const d of [8, 18, 30, 44]) if (!this.libre(P.x + X * d, P.z + Z * d)) s -= 1.3; if (s > m) { m = s; B = h; } } a.cap = B;
  }
  vit(a, dt) {
    const G = this.G, c = a.c, r = c.root, x = c.rx; this.dt = dt; if (a.state === 'gone') return; if (a.state === 'dead') return a.fall(dt); if (dt > 0) a.te -= dt;
    if (a.r) { a.rt += dt; if (!a.fige) { const st = (this.reac?.[a.r] || REAC[a.r])(a, a.rt, this); if (st) return this.tombe(a, st); } c.graze = lerp(c.graze, 0, 1 - Math.exp(-dt * 9)); c.alert = lerp(c.alert, a.rt > 1 ? .3 : 1, dt * 5); if (!a.mortel && a.rt > (this.patience || 34)) return this.perdu(a); }
    else {
      this.corps(a, {}, 5); x.cabre = x.saut = 0;
      if (a.e === 'broute') { const haut = Math.sin(a.te * .9 + a.sens) > .55; c.graze = lerp(c.graze, this.o.k === 'cerf' || this.o.k === 'dixhuit' ? (haut ? 1 : 0) : haut ? 0 : 1, dt * 2.2); c.alert = lerp(c.alert, c.graze < .4 ? .8 : 0, dt * 3); c.look = lerp(c.look, c.graze < .4 ? .6 * Math.sin(a.te * .7) : 0, dt * 2); a.vc = 0; if (a.te < 0) { a.e = 'pas'; a.te = rnd(1.6, 3); a.cap += pick([-1, 1]) * rnd(.25, .7); if (!this.libre(a.pos.x + Math.cos(a.cap) * 6, a.pos.z - Math.sin(a.cap) * 6)) a.cap += Math.PI * .7; } } // il avance de quelques pas et change d'angle : patienter peut offrir un meilleur tir
      else if (a.e === 'pas') { a.vc = .8; c.graze = lerp(c.graze, .2, dt * 2); if (a.te < 0) { a.e = 'broute'; a.te = rnd(8, 13); } }
      else if (a.e === 'fuite') { a.vc = 8.5; c.graze = lerp(c.graze, 0, dt * 8); if (a.te < 0) { a.e = 'guet'; a.te = rnd(8, 11) / this.nv.peur; } }
      else if (a.e === 'guet') { a.vc = 0; c.graze = lerp(c.graze, 0, dt * 6); c.alert = lerp(c.alert, 1, dt * 5); c.look = .5 * Math.sin(a.te * 1.3); if (a.te < 0) { a.e = 'broute'; a.te = rnd(7, 11); } }
      else if (a.e === 'part') { a.vc = 11; c.graze = 0; if (!a.cp) { a.cp = 1; a.cap = Math.atan2(-a.pos.z, a.pos.x) + rnd(-.3, .3); a.te = 7; } if (a.te < 0) return this.perdu(a); }
    }
    this.guide?.(a, dt); a.v = lerp(a.v, a.vc, 1 - Math.exp(-dt * (a.vc < a.v ? 3.2 : 4.5))); if (a.vc === 0 && a.v < .12) a.v = 0; const d = wrap(a.cap - a.cv); a.cv += clamp(d, -dt * (1 + a.v * .55), dt * (1 + a.v * .55)); const X = Math.cos(a.cv), Z = -Math.sin(a.cv), px = a.pos.x, pz = a.pos.z; a.pos.x += X * a.v * dt; a.pos.z += Z * a.v * dt; a.pos.y = height(a.pos.x, a.pos.z); a.vel.set(X * a.v, 0, Z * a.v); a.head = a.cv;
    for (const q of G.world.trunks) { const ex = a.pos.x - q[0], ez = a.pos.z - q[1], e = Math.hypot(ex, ez), m = 1.1 + q[2]; if (e < m && e > .01) { a.pos.x += ex / e * (m - e); a.pos.z += ez / e * (m - e); } }
    r.position.copy(a.pos); r.rotation.y = a.cv; c.lean = clamp(-d * .5, -.2, .2); a.incline(Math.max(dt, .001), 0); if (dt < .002) a.incline(9, 0); c.update(dt, a.v); const [az, dd] = G.rel(a.pos); a.az2 = az; a.d = dd;
    if (a.v > 1 && (a.stepT = (a.stepT || 0) - dt) < 0) { a.stepT = .24; audio.step(az, dd, a.H > .8, false); G.fx.add({ x: a.pos.x, y: a.pos.y + .1, z: a.pos.z, vx: rnd(-1, 1), vy: rnd(.5, 1.8), vz: rnd(-1, 1), g: 4, drag: 1, life: .8, s0: .08, s1: .08, k: 1, r: .40, gr: .28, b: .14, vr: 6 }); }
    if (this.hors ? this.hors(a) : a.pos.z < -140 || Math.abs(a.pos.x) > 135) return a.mortel ? this.tombe(a, 'culbute') : this.perdu(a);
  }
  /** essai d'impact : le segment de balle p→q contre le vrai maillage */
  touchee(a, p, q) {
    if (a.state !== 'run') return null; const G = this.G, e = A_.copy(q).sub(p), L = e.length(), d = e.clone().divideScalar(L || 1), K = this.prevu; if (K && G.kc) { // au dernier mètre, on refait le calcul sur l'animal tel qu'il est posé à l'instant du choc
      if (a !== K.a) return null; const t = K.P.clone().sub(p).dot(d); if (t > L + .5) return null; let R = autopsie(a, p, d, G.cal.p); if (!R && t < -.3) { const c = a.c.bones.chest.getWorldPosition(new V3()), o = c.clone().addScaledVector(d, -3); R = autopsie(a, o, d, G.cal.p); if (R) R.t = 0; } if (!R || R.t > L) return null; this.prevu = { ...R, a }; G.kc.pr.point.copy(R.P); return { t: clamp(R.t / L), zone: 'coeur', d: 0, x: R.r.x, y: R.r.y }; }
    const c = a.c.root.position.clone().add(new V3(0, .6 * a.H, 0)), t = clamp(c.clone().sub(p).dot(d), 0, L); if (c.distanceTo(p.clone().addScaledVector(d, t)) > 2.1 * Math.max(.8, a.H)) return null; const R = autopsie(a, p, d, G.cal.p); if (!R || R.t > L) return null; a.au = R; return { t: R.t / L, zone: 'coeur', d: 0, x: R.r.x, y: R.r.y };
  }
  ralenti(pr) { this.prevu = { ...pr.a.au, a: pr.a, P: pr.point.clone() }; this.G.ui.combo(''); return true; }
  /** vitesse du temps pendant le ralenti : la balle file, puis freine à l'approche de la peau */
  kts(k) {
    const G = this.G; if (k.ph === 0) { const r = k.shot.p.distanceTo(this.prevu.P), D = k.pr.dist, v = lerp(1.7, D / 1.15, smooth(1.1, 15, r)) * (1 - .55 * smooth(.9, 1, r / D)); return v / G.VB; }
    if (k.ph === 1) return lerp(.05, .10, clamp(k.t)); const t = k.t; return lerp(.30, 1, smooth(.1, 1.1, t));
  }
  touche(a, zone, P, s) {
    const G = this.G, R = this.prevu || a.au; if (!R) return true; const dir = s.v.clone().normalize(), Z = ZJ[R.zone], d = s.d + s.p.distanceTo(P), un = !a.hit; this.P = R.P.clone(); a.hit++; a.tirs++; a.hitDir = dir; a.power = G.cal.p; a.qual = Z.q > 1 ? 2 : Z.q > 0 ? 1 : 0; a.dist = d; a.peur = 0;
    const bete = a.der; a.der = R.zone; if (un || Z.q > (a.q ?? -2)) { a.q = Z.q; a.zone = R.zone; a.dot = { key: a.key, x: R.r.x, y: R.r.y }; } if (un) a.un = Z.q; if (Z.q > -1) a.maux = (a.maux || 0) + 1;
    this.noms.add(R.zone); a.cote = R.cote; a.av = R.r.x > 0; a.r = Z.r; a.rt = 0; a.rt0 = Math.random(); a.fige = true; a.duree = rnd(3.1, 4.3); a.leve = rnd(3.6, 5); a.dit2 = 0; a.mortel = Z.q > 0 || !!a.mortel; if (!un && Z.q < 1 && a.maux > 1) { a.r = 'chancelle'; a.mortel = true; a.acheve = 1; } // deux balles dans le corps : il n'ira pas plus loin
    a.c.boiteQ = (a.av ? 'F' : 'H') + (R.cote === 'G' ? 'L' : 'R'); const az = G.rel(P)[0]; audio.smack(az, 14, { coeur: 'coeur', poumons: 'coeur', panse: 'corps', intestins: 'corps', cerveau: 'tete' }[R.zone] || (OS[R.zone] ? 'epaule' : 'corps'), a.qual, G.cal.p); navigator.vibrate?.([20, 40, 60]); G.shake = Math.max(G.shake, .5); this.effet(a, R, dir); this.carte(a, R, Z, d); if (!G.kc) a.fige = false; else this.radio(a, R); this.prevu = null; G.last = a; G.hitT = 1.2; return true;
  }
  /** poil, poussière, fine brume à l'entrée et à la sortie ; une onde court sur la peau, et la marque reste */
  effet(a, R, dir) {
    const G = this.G, P = this.P, n = R.norm, k = .6 + .5 * G.cal.p, L = /boar|buffle|elephant|wart/.test(a.S.kind) ? .13 : .40, poil = (Q, v, N) => { for (let i = 0; i < N; i++) G.fx.add({ x: Q.x + rnd(-.03, .03), y: Q.y + rnd(-.03, .03), z: Q.z + rnd(-.03, .03), vx: v.x * rnd(.6, 4) * k + rnd(-.9, .9), vy: v.y * rnd(.6, 4) * k + rnd(-.3, 1.3), vz: v.z * rnd(.6, 4) * k + rnd(-.9, .9), g: 2.2, drag: 3.2, life: rnd(.5, 1.3), s0: .012, s1: .016, k: 1, r: L, gr: L * .66, b: L * .42, vr: rnd(-9, 9) }); for (let i = 0; i < 7; i++) G.fx.add({ x: Q.x, y: Q.y, z: Q.z, vx: v.x * rnd(.4, 2.6) + rnd(-.3, .3), vy: v.y * rnd(.4, 2.6) + rnd(-.1, .5), vz: v.z * rnd(.4, 2.6) + rnd(-.3, .3), drag: 3.5, life: rnd(.35, .8), s0: .03, s1: rnd(.16, .34), r: .62, gr: .50, b: .42, a: .26 }); };
    poil(P, n, 34); if (R.sort && !/^(bois|cornes|casque|defense)$/.test(R.zone)) { const S = P.clone().addScaledVector(dir, R.prof); poil(S, dir, 26); for (let i = 0; i < 10; i++) G.fx.add({ x: S.x, y: S.y, z: S.z, vx: dir.x * rnd(1, 6) + rnd(-.6, .6), vy: dir.y * 3 + rnd(-.4, 1), vz: dir.z * rnd(1, 6) + rnd(-.6, .6), g: 6, drag: 2, life: rnd(.3, .7), s0: .014, s1: .010, k: 1, r: .20, gr: .025, b: .02 }); }
    if (/^(bois|cornes|casque|defense)$/.test(R.zone)) return; U.uOnde.value.set(P.x, P.y, P.z, 0); this.onde = 0; U.uOndeK.value = k * clamp(a.H, .6, 1.2);
    // petite marque sombre, attachée à la peau
    const m = new THREE.Mesh(this.gm ||= new THREE.PlaneGeometry(1, 1), this.mm ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6, vertexShader: 'varying vec2 u;void main(){u=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec2 u;void main(){float a=atan(u.y,u.x),d=length(u)*2.;float e=.62+.16*sin(a*3.+1.)+.10*sin(a*7.);float k=smoothstep(e,e*.45,d);vec3 c=mix(vec3(.16,.018,.012),vec3(.012,.004,.003),smoothstep(.34,.16,d));gl_FragColor=vec4(c,k*.92);}' })), b = a.c.bones[R.os];
    m.scale.setScalar(.055 / a.c.scale); b.updateWorldMatrix(true, false); const w = P.clone().addScaledVector(n, .012); m.position.copy(b.worldToLocal(w.clone())); const q = b.getWorldQuaternion(new THREE.Quaternion()).invert(); m.quaternion.copy(q.multiply(new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), n))); m.renderOrder = 3; b.add(m); this.marques.push(m);
  }
  /** les organes s'allument à travers la peau ; ceux que la balle traverse brillent */
  radio(a, R) {
    this.efface(1); const c = a.c, AA = anatomie(a.S.kind, c.J, c); this.org = []; for (const q of AA.O) { const on = R.touches.has(q), os = !q.c; if (os && !on && !/^(dorsale|lombaire|cervicales|omoplate|humerus|femur)$/.test(q.id)) continue; let g; if (q.c) { g = new THREE.SphereGeometry(1, 22, 16); g.scale(...q.r); if (q.id === 'coeur') { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const y = P.getY(i) / q.r[1]; P.setX(i, P.getX(i) * (1 + .28 * y) - .2 * q.r[0] * y); P.setZ(i, P.getZ(i) * (1 + .22 * y)); } g.computeVertexNormals(); } } else { const A = new V3(...q.a), B = new V3(...q.b), D = B.clone().sub(A); g = new THREE.CapsuleGeometry(q.r * .55, D.length(), 5, 12); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), D.normalize())); g.translate(...A.add(B).multiplyScalar(.5).toArray()); }
      const m = new THREE.Mesh(g, this.mx(q.col, on ? 1 : 0)), p = c.pos[q.os]; m.position.set((q.c?.[0] || 0) - p[0], (q.c?.[1] || 0) - p[1], (q.c?.[2] || 0) - p[2]); m.renderOrder = on ? (q.id === 'coeur' ? 33 : 32) : 30; m.frustumCulled = false; c.bones[q.os].add(m); this.org.push(m); }
    const t = new THREE.Mesh(new THREE.CylinderGeometry(.0055, .0055, 1, 8).rotateX(Math.PI / 2).translate(0, 0, .5), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.15, .42), transparent: true, depthTest: false, fog: false })); t.position.copy(this.P); t.lookAt(this.P.clone().add(R.dir)); t.renderOrder = 34; t.scale.set(1, 1, .001); this.G.eng.scene.add(t); this.tr = t; this.trL = Math.max(.08, R.prof + (R.sort ? .35 : 0));
  }
  efface(org) { for (const m of this.org || []) { m.parent?.remove(m); m.geometry.dispose(); m.material.dispose(); } this.org = null; if (this.tr) { this.tr.parent?.remove(this.tr); this.tr.geometry.dispose(); this.tr = null; } if (!org) { for (const m of this.marques) m.parent?.remove(m); this.marques = []; } }
  /** ce que la fiche écrit : l'endroit exact, ce que la balle a traversé, et l'écart au cœur */
  carte(a, R, Z, d) {
    const cm = (v) => `${Math.max(1, Math.round(Math.abs(v)))} cm`, L = R.L.filter((i) => DANS[i] && !/^(avantbras|canonav|jambe|jarret|sabot)$/.test(i)).sort((x, y) => RANG.indexOf(x) - RANG.indexOf(y)).slice(0, 3).map((i) => DANS[i]); let s = ''; if (L.length > 1 || (R.zone === 'plongeon' && L.length)) s = `A traversé ${L.slice(0, -1).join(', ')}${L.length > 1 ? ' et ' : ''}${L[L.length - 1]}`; else if (!/^(coeur|plongeon)$/.test(R.zone)) { const h = Math.abs(R.dx) > 2.5 ? `${cm(R.dx)} plus en ${R.dx > 0 ? 'avant' : 'arrière'}` : '', v = Math.abs(R.dy) > 2.5 ? `${cm(R.dy)} plus ${R.dy > 0 ? 'haut' : 'bas'}` : ''; if (Math.hypot(R.dx, R.dy) < 130 && (h || v)) s = `Le cœur était ${[h, v].filter(Boolean).join(', ')}`; }
    const AA = anatomie(a.S.kind, a.c.J, a.c); this.fiche = { key: a.key, titre: `${Z.n}${/^(omoplate|humerus|poumon|oreille|avantbras|canonav|jambe|jarret|sabot|cuissot|epaule|femur)$/.test(R.zone) ? (R.cote === 'G' ? ', côté gauche' : ', côté droit') : ''}`, sous: s, dit: a.acheve ? 'Cette fois, il ne se relèvera pas.' : this.dits?.[a.S.kind]?.[R.zone] || Z.dit, q: a.acheve ? 1 : Z.q, flip: this.versG(a), box: KJ[a.S.kind].box, x: R.r.x, y: R.r.y, x2: R.so.x, y2: R.so.y, O: AA.O.filter((q) => q.c || /^(dorsale|lombaire|cervicales|omoplate|humerus|femur|bassin)$/.test(q.id)).filter((q) => (q.c ? q.c[2] : q.a[2]) > -.01 || q.id === 'foie').map((q) => ({ id: q.id, c: q.c, r: q.r, a: q.a, b: q.b, on: R.touches.has(q) || (q.id === 'poumonG' && R.L.some((i) => i.startsWith('poumon'))) || R.L.includes(q.id), col: '#' + q.col.toString(16).padStart(6, '0') })) }; this.fi = 1; this.montre = this.G.kc ? 0 : 1; if (this.montre) { this.G.ui.fiche(this.fiche); this.fiT = 5; }
  }
  /** l'animal regarde-t-il vers la gauche, vu du poste ? la fiche se tourne pareil */
  versG(a) { const P = a.c.root.position, o = this.G.poste; return Math.cos(a.cv) * -(P.z - o.z) - Math.sin(a.cv) * (P.x - o.x) < 0; }
  tombe(a, sty) {
    const G = this.G; if (a.state !== 'run') return; a.mortel = true; if (a.r !== 'bond') a.vel.multiplyScalar(.9); const v = a.v; if (sty === 'pose' || sty === 'assis') a.v = Math.min(a.v, 2); a.c.boiteQ = null; a.fell(sty, a.zone); a.v = v; this.compte(a);
  }
  /** les points : l'organe d'abord, puis la distance, l'angle et la balle unique */
  compte(a) {
    const G = this.G, o = this.o, un = a.tirs <= 1 && G.fired - this.f0 <= 1, q = a.acheve ? 0 : a.q, p = Math.round({ 3: 1000, 2: 750, 1: 400, 0: 150, '-1': 100 }[q] * (.6 + a.dist / 160) * (Math.abs(o.c) > 25 ? 1.25 : 1) * (un ? 1.3 : 1) * G.lv.pts / 10) * 10; this.pris++; if (q > 1 && un) this.nets++; G.score += p; G.belles = q > 1 ? G.belles + 1 : 0; G.bellesMax = Math.max(G.bellesMax, G.belles); G.best = Math.max(G.best, G.belles);
    G.log.push({ key: a.key, nom: a.S.nom, zone: 'j_' + a.zone, d: Math.round(a.dist), pts: p, kind: a.S.kind, legende: a.S.legende, n: 1, belle: q > 1 ? 2 : q > 0 ? 1 : 0, multi: 1, dot: a.dot }); this.pt = p; this.un = un; G.ui.score(G); G.ui.prise?.(G); this.fini1 = 1; this.att = 3.4; setTimeout(() => { if (G.M === this && !G.over) G.ui.combo(un && q > 1 ? 'Une seule balle !' : q > 1 ? 'Net' : 'Il est à vous', un && q > 1 ? 5 : 2, `+${p}`); }, G.kc ? 500 : 250);
  }
  perdu(a) { const G = this.G; if (a.state !== 'run') return; const t = a.maux > 0; G.log.push({ faute: t ? `${a.S.nom} blessé, perdu` : `${a.S.nom} manqué`, perdu: 1, pts: t ? -150 : 0 }); if (t) { G.score -= 150; G.perdus++; G.ui.score(G); } G.belles = 0; G.ui.toast(t ? 'Blessé, perdu de vue' : 'Il est parti', 'miss', t ? '−150' : '', t ? 'un chien de sang le cherchera' : 'au suivant'); a.dispose(); a.state = 'gone'; this.fini1 = 1; this.att = 1.6; }
  /** balle à côté : il détale à découvert, s'arrête et regarde ; au troisième coup il s'en va */
  rate() { const a = this.a; if (!a || a.state !== 'run') return false; a.tirs++; if (a.r) return false; a.peur++; if (a.peur > 2) { a.e = 'part'; a.cp = 0; } else { a.e = 'fuite'; a.te = rnd(1.5, 2.4); a.rt0 = Math.random(); this.fuis(a, .7); } return false; }
  tick(dt, rdt) {
    const G = this.G; if (this.onde != null) { this.onde += G.kc?.ph === 1 ? rdt * .42 : rdt; U.uOnde.value.w = this.onde; if (this.onde > 2) { this.onde = null; U.uOnde.value.w = 99; } } if (this.fiT > 0 && !G.kc && (this.fiT -= rdt) <= 0) G.ui.fiche(null);
    if (this.a && !G.kc) G.zero = this.a.d; // la lunette est réglée sur la distance : la balle va exactement où l'on vise
    if (!this.a || this.fini1) { if (!G.kc && (this.att -= rdt) < 0) { if (this.n >= this.tot) return G.finish(); this.att = 9; G.ui.fiche(null); this.suite(); } }
  }
  /** ---------- la caméra : derrière la balle, puis contre la peau, puis au large pour voir la réaction */
  kcam(dt) {
    const G = this.G, k = G.kc, c = G.cam, a = k.pr.a, g = G.eng.g, B = G.bullet, D = k.dir ||= k.shot.v.clone().normalize(), port = c.aspect < 1; g.scope.value = 0; G.ui.reticle(0, G); k.t += dt; const T = k.pr.point; U.uClear.value.set(T.x, 0, T.z, 1); g.slow.value = k.ph === 2 ? 1 - smooth(.2, 1.4, k.t) : 1;
    if (!k.cote) { // le côté d'où l'on voit le mieux l'entrée
      const S = new V3(-D.z, 0, D.x), n = this.prevu?.norm || S; k.cote = S.multiplyScalar(S.dot(n) >= 0 ? 1 : -1); }
    const S = k.cote, h = Math.max(.75, a.H), near = T.clone().addScaledVector(D, -(port ? 2.15 : 1.6) * h).addScaledVector(S, (port ? .95 : .80) * h).add(new V3(0, .22 * h, 0)); near.y = Math.max(near.y, height(near.x, near.z) + .30);
    if (k.ph === 0) {
      const P = k.shot.done ? T : k.shot.p, r = P.distanceTo(T); B.visible = true; B.position.copy(P); B.lookAt(P.clone().sub(D)); B.rotateZ(k.t * 34); G.wake.scale.set(.3, .3, .6); B.scale.setScalar(1 + .9 * smooth(8, 1, r)); const f = P.clone().addScaledVector(D, -.50).addScaledVector(S, .15).add(new V3(0, .075, 0)), m = smooth(5.2, 1.5, r); f.lerp(near, m); f.y = Math.max(f.y, height(f.x, f.z) + .25); c.position.copy(f); c.lookAt(P.clone().addScaledVector(D, port ? .55 : .9).lerp(T.clone().addScaledVector(D, -Math.min(.55, r * .42)), m)); c.fov = lerp(port ? 60 : 42, port ? 50 : 34, m); c.updateProjectionMatrix();
      if (k.shot.done) { B.scale.setScalar(1); B.visible = false; k.ph = 1; k.t = 0; k.L = T.clone(); k.pos = c.position.clone(); k.look = T.clone().lerp(P, .3); } else if (k.t > 6) { k.ph = 2; k.t = 9; } return;
    }
    if (k.ph === 1) { // le temps se fige, la peau ondule, les organes s'allument
      const u = clamp(k.t / 2.5), x = smooth(.22, .60, k.t) * smooth(2.5, 2.15, k.t); for (const m of this.org || []) m.material.uniforms.k.value = x * (m.renderOrder > 31 ? 1 : .62); if (this.tr) { this.tr.scale.z = Math.max(.001, this.trL * smooth(.35, .95, k.t)); this.tr.material.opacity = x; } const q = k.pos.clone().lerp(T.clone().addScaledVector(D, -.55 * h).addScaledVector(S, (port ? 2.15 : 1.5) * h).add(new V3(0, .18 * h, 0)), smooth(0, 1, u)); q.y = Math.max(q.y, height(q.x, q.z) + .3); c.position.copy(q); const w = G.shake * .03; c.position.x += rnd(-w, w); c.position.y += rnd(-w, w); const ce = T.clone().addScaledVector(D, .10); ce.lerp(a.pos.clone().setY(a.pos.y + .62 * a.H), .25 * u); k.look.lerp(ce, 1 - Math.exp(-dt * 4)); c.lookAt(k.look); if (!this.montre && k.t > .55) { this.montre = 1; G.ui.fiche(this.fiche); this.fiT = 2.6; }
      if (k.t > 2.5) { this.efface(1); a.fige = false; a.rt = 0; k.ph = 2; k.t = 0; k.p2 = c.position.clone(); } return;
    }
    // au large : on suit la réaction jusqu'à la chute, ou le temps de comprendre qu'il faut doubler
    const vb = a.state === 'dead' ? (a.c.chute && !a.c.chute.fini ? a.c.chute.V.clone().setY(0) : new V3()) : a.vel, P = a.c.root.position.clone().addScaledVector(vb, .16), R = (port ? 3.3 : 2.8) + 1.45 * h, n = new V3(Math.sin(a.cv), 0, Math.cos(a.cv)), W = P.clone(); if (a.state !== 'dead' && a.v > 2.5) k.n2 = n.multiplyScalar((k.n2 ? n.dot(k.n2) : n.dot(S) - 1.6 * n.dot(D)) < 0 ? -1 : 1); // il court : on se met à sa hauteur, de profil
    if (k.n2) W.addScaledVector(k.n2, R).addScaledVector(D, -R * .25); else W.addScaledVector(S, R).addScaledVector(D, -R * .42); { const s = height(W.x, W.z) + .9, y = P.y + .6 + h * .55; W.y = Math.max(s, (Math.max(s, y) + Math.min(s, y)) / 2); } k.p2.addScaledVector(vb, dt * (a.v0 ? 1 : .8 * smooth(.3, 1.2, k.t)) * this.kts(k)); k.p2.lerp(W, 1 - Math.exp(-dt * 2.6)); k.p2.y = Math.max(k.p2.y, height(k.p2.x, k.p2.z) + .5); c.position.copy(k.p2); k.look.lerp(C_.set(P.x, P.y + .48 * a.H, P.z), 1 - Math.exp(-dt * 8)); c.lookAt(k.look); c.fov = lerp(c.fov, port ? 54 : 38, 1 - Math.exp(-dt * 2)); c.updateProjectionMatrix();
    if (a.state === 'gone') return this.rends(); if (a.state === 'dead') { k.fin = (k.fin || 0) + dt; if (k.fin > 2.3 && (a.c.dead >= 1 || k.fin > 4)) this.rends(); } else if (k.t > (this.suivi?.(a) || a.mortel && ZJ[a.zone].q > 1 ? 11 : a.r === 'etourdi' ? 3.2 : 4.2)) this.rends();
  }
  rends() { const G = this.G; G.endKc(); G.cam.near = .06; this.vise(.0035); this.fiT = 0; G.ui.fiche(null); }
  passe() { const k = this.G.kc; if (!k || k.ph === 0) return; if (k.ph === 1 && k.t > .9) k.t = Math.max(k.t, 2.16); else if (k.ph === 2 && k.t > .6) this.rends(); }
  vise(f) { const G = this.G, a = this.a; if (!a || a.state === 'gone') return; const P = a.c.root.position, o = G.poste, y = wrap(Math.atan2(-(P.x - o.x), -(P.z - o.z)) - G.cap), p = Math.atan2(P.y + .6 * a.H - o.y, Math.hypot(P.x - o.x, P.z - o.z)); G.yaw = G.borne(y + (Math.random() < .5 ? 1 : -1) * f); G.pitch = p + rnd(-.5, .8) * f; }
  /** à la mise en joue, la lunette tombe tout près de l'animal, jamais dessus */
  epaule() { const G = this.G, a = this.a; if (!a || a.state !== 'run') return; const P = a.c.root.position, o = G.poste; if (Math.abs(wrap(Math.atan2(-(P.x - o.x), -(P.z - o.z)) - G.cap - G.yaw)) < .34) this.vise(G.cam.aspect < 1 ? .012 : .020); }
  get mire() { const a = this.a; return a?.state === 'run' ? a.c.root.position : null; }
  lue() { return Math.round(this.a?.d || 0); }
  temps() { return `${Math.max(1, this.n)} sur ${this.tot}`; }
  jauge() { const a = this.a; if (!a || a.state !== 'run') return ['On attend le suivant', 0]; return a.r ? [a.mortel ? 'Touché' : 'Blessé, doublez', clamp(1 - a.rt / (this.patience || 34)), a.mortel ? '' : 'ch'] : a.e === 'broute' || a.e === 'pas' ? ['Calme', 1] : a.e === 'part' ? ['Il s’en va', .1, 'ch'] : ['Inquiet', 1 - a.peur * .33, a.peur > 1 ? 'ch' : '']; }
  detail() { return `${this.nets} ${this.nets > 1 ? 'balles nettes' : 'balle nette'}`; }
  fini() { return [this.nets === this.tot ? `${this.tot} balles, ${this.tot} animaux !` : `${this.pris} sur ${this.tot}`, `${this.nets} d’une seule balle bien placée`]; }
  sortie() { const G = this.G; this.efface(); U.uOnde.value.w = 99; G.ui.fiche?.(null); G.wake.scale.set(1, 1, 1); G.cam.near = .06; G.cam.updateProjectionMatrix(); this.gm?.dispose(); this.mm?.dispose(); }
}
