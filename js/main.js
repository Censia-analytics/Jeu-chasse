// Écrans, commandes et boucle de jeu.
import * as THREE from 'three';
import { Engine } from './engine.js';
import { World, QUAL, MOODS, loadTextures, EYE } from './world.js';
import { Game } from './game.js';
import { Creature, ajouter } from './creatures.js';
import { setEnv } from './people.js';
import { HUNTERS, HUNTS, QN, SPECIES, LEVELS, RIFLES, CALIBRES, OPTIQUES, ARME0, LEGENDES, ZONES, FUSILS, PLOMBS } from './data-game.js';
import { audio } from './audio.js';
import { Progres, GRADES, FINIS } from './progres.js';
import { BONUS } from './modes.js';
import { silhouette } from './oiseaux.js';
import { VIGNETTES } from './vignettes.js';
import * as scores from './scores.js';

const $ = (i) => document.getElementById(i), wait = (ms) => new Promise((r) => setTimeout(r, ms)), D = Math.PI / 180;
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('battue.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('battue.' + k, JSON.stringify(v)); } catch { /* stockage indisponible */ } } };
if (store.get('h', null) !== null) store.set('vuh', store.get('vuh', 1)); const prog = new Progres(store);
const Q = new URLSearchParams(location.search), touch = matchMedia('(pointer:coarse)').matches;
let qn = Q.get('q') || store.get('q', null) || (touch ? (!/iPhone|iPad|Mac/.test(navigator.userAgent) && ((navigator.deviceMemory || 6) < 4 || (navigator.hardwareConcurrency || 6) < 5) ? 'bas' : 'moyen') : 'haut'); if (!QUAL[qn]) qn = 'moyen';
const q = QUAL[qn];
let eng, world, game, screen = 'load', paused = false, dpr = Math.min(q.dpr, window.devicePixelRatio || 1), icons = {}, hi = 0, mi = 0;

// ---------- navigation
const show = (id) => { screen = id; document.querySelectorAll('.scr').forEach((s) => s.classList.toggle('on', s.id === id)); };
const fade = async (fn) => { $('fade').classList.add('on'); await wait(300); await fn(); for (let i = 0; i < 2; i++) await new Promise((r) => requestAnimationFrame(r)); $('fade').classList.remove('on'); };
const sndIcon = () => { const on = audio.on; document.querySelectorAll('.snd').forEach((b) => { b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/>${on ? '<path d="M15.500 9a4 4 0 010 6M18 6.500a8 8 0 010 11"/>' : '<path d="M16 9.500l5 5M21 9.500l-5 5"/>'}</svg>`; }); $('psn').textContent = on ? 'Couper le son' : 'Remettre le son'; };
const dots = (el, n, i) => { el.innerHTML = Array.from({ length: n }, (_, k) => `<i class="${k === i ? 'x' : ''}"></i>`).join(''); };
const keys = Object.keys(HUNTERS);
function drawHunter() { const h = HUNTERS[keys[hi]]; game.sel = hi; $('hnom').textContent = h.nom; $('htit').textContent = h.titre; $('hbio').textContent = h.bio; $('harm').textContent = h.arme; $('hst').innerHTML = Object.entries(h.st).map(([k, v]) => `<div><b>${k}</b><i>${[1, 2, 3, 4, 5].map((n) => `<u class="${n <= v ? 'x' : ''}"></u>`).join('')}</i></div>`).join(''); dots($('hd'), 3, hi); $('hgo').textContent = `Partir avec ${h.nom}`; store.set('h', hi); }
const brac = (o) => Object.entries(o).map(([k, n]) => `<span data-q="${k}" class="${n ? '' : 'no'}"><img alt="${QN[k]}" src="${icons[k]}">${n}</span>`).join('');
const medal = (h, s) => (s >= h.or ? 'or' : s >= h.argent ? 'argent' : s >= h.bronze ? 'bronze' : ''); const MN = { or: 'Médaille d’or', argent: 'Médaille d’argent', bronze: 'Médaille de bronze' };
const nf = (n) => n.toLocaleString('fr-FR').replace(/\s/g, '\u202f'); const lieuDe = (h) => h.lieu || 'sologne';
// ordre du menu : les modes d'abord, puis les battues. Les battues marquées « cache » restent en réserve dans data-game.js.
const RANG = ['sniper', 'hardes', 'etang', 'passee', 'perdreaux', 'faisans', 'palombes', 'ruee', 'folie', 'chrono', 'domino', 'siege', 'poursuite', 'monstre', 'mais', 'ferme', 'noires', 'plaine', 'saut', 'lune', 'jabalies'], ORD = RANG.map((id) => HUNTS.findIndex((h) => h.id === id && !h.cache)).filter((k) => k >= 0), estJeu = (h) => !!(h.jeu || h.ruee), famDe = (h) => h.fam || 'noir', dansFam = (f) => ORD.filter((k) => famDe(HUNTS[k]) === f);
let fam = 'noir'; const FAMS = { noir: 'Sangliers', montagne: 'Montagne', plume: 'Petit gibier' };
const barre = (de, a = de) => `<i class="xp"><u style="--a:${de * 100}%;--b:${a * 100}%"></u></i>`;
const ligneDefi = (d, v, cl = '') => `<li class="${v >= d.n ? 'ok' : ''} ${cl}"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M7.500 12.500l3 3 6-7"/></svg><span>${d.t}</span>${d.n > 1 ? `<b>${v}/${d.n}</b>` : ''}</li>`;
function drawGrade() { const i = prog.grade(); $('gnom').textContent = GRADES[i].nom; $('gbar').innerHTML = barre(prog.part()); $('gnum').textContent = i + 1; }
const ETO = '<svg viewBox="0 0 24 24"><path d="M12 3l2.700 5.900 6.300.7-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.7z"/></svg>';
/** Le menu : une image par mode, ce qu'on y fait, et son record. */
function drawHub() {
  const best = store.get('best', {}); drawGrade();
  const carte = (k) => { const h = HUNTS[k], b = best[h.id], m = b ? medal(h, b) : '', ouv = prog.ouvert('battue', h.id), gr = prog.gradeDe('battue', h.id); return `<button class="mode ${k === dansFam(fam)[0] ? 'gd' : ''} ${ouv ? '' : 'f'}" data-k="${k}"><img alt="" src="${VIGNETTES[h.id] || ''}"><span class="rec ${m ? 'm-' + m : ''}">${ouv ? (b ? ETO + nf(b) : 'À découvrir') : CAD + `Grade ${gr + 1}`}</span><span class="tx"><b>${h.nom}</b><small>${h.sous}</small></span></button>`; };
  const L = dansFam(fam), vus = store.get('fams', {}); if (!vus[fam] && fam !== 'noir') { vus[fam] = 1; store.set('fams', vus); }
  $('fam').innerHTML = Object.entries(FAMS).map(([k, n]) => `<button data-f="${k}" class="${k === fam ? 'x' : ''}" aria-pressed="${k === fam}">${n}${k !== 'noir' && !vus[k] ? '<i></i>' : ''}</button>`).join('');
  { const nm = L.filter((k) => medal(HUNTS[k], best[HUNTS[k].id] || 0)).length; $('hubj').previousElementSibling.innerHTML = `${fam === 'noir' ? 'Les modes' : fam === 'montagne' ? 'Au loin, sur le versant' : 'Au fusil, visée libre'}<small>${nm} médaille${nm > 1 ? 's' : ''} sur ${L.length}</small>`; }
  $('hubj').innerHTML = L.filter((k) => estJeu(HUNTS[k])).map(carte).join(''); $('hubb').innerHTML = L.filter((k) => !estJeu(HUNTS[k])).map(carte).join(''); $('hubb').hidden = $('hubb').previousElementSibling.hidden = !$('hubb').children.length;
  $('hubd').innerHTML = prog.actifs(fam).map((d) => ligneDefi(d, prog.avance(d))).join('');
}
const PICT = { but: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/>', fin: '<path d="M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>', truc: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.500 10.900V16h7v-2.100A6 6 0 0012 3z"/>' };
/** La fiche d'un mode : la règle en trois lignes, le record, l'équipement. */
function drawHunt() {
  const h = HUNTS[mi], best = store.get('best', {}), b = best[h.id], m = b ? medal(h, b) : '', gr = prog.gradeDe('battue', h.id), ferme = !prog.ouvert('battue', h.id);
  $('mnom').textContent = h.nom; $('msou').textContent = h.sous; $('mreg').innerHTML = ['but', 'fin', 'truc'].filter((k) => h[k]).map((k) => `<li class="${k}"><svg viewBox="0 0 24 24">${PICT[k]}</svg><span>${h[k]}</span></li>`).join('');
  $('mbest').innerHTML = `<span class="pal">${[['bronze', h.bronze], ['argent', h.argent], ['or', h.or]].map(([k, n]) => `<i class="${b >= n ? 'x' : ''} p-${k}" aria-label="${MN[k]}">${ETO}<small>${nf(n)}</small></i>`).join('')}</span>${b ? `<span>Record <b class="m-${m}">${nf(b)}</b></span>` : ''}`;
  $('msc').hidden = innerHeight < 740 || innerWidth > innerHeight; if (!$('msc').hidden) scores.carte($('msc'), h.id, 2);
  $('md').innerHTML = dansFam(famDe(h)).map((k) => { const q = HUNTS[k], s = best[q.id] ? medal(q, best[q.id]) : ''; return `<i class="${k === mi ? 'x' : ''} ${s ? 'p-' + s : ''} ${prog.ouvert('battue', q.id) ? '' : 'f'}"></i>`; }).join('');
  $('mgo').textContent = ferme ? `Au grade ${gr + 1}, ${GRADES[gr].nom}` : h.go || (h.lieu ? 'Gagner le poste' : 'Monter au mirador'); $('mgo').disabled = ferme;
  const a = arme(); $('kch').querySelector('b').textContent = HUNTERS[keys[hi]].nom; $('kar').querySelector('small').textContent = h.plomb ? 'Fusil' : 'Carabine'; $('kar').querySelector('b').textContent = h.plomb ? FUSILS[a.f].nom : RIFLES[a.r].nom; drawNiv();
}
const toTab = () => { $('tabn').textContent = HUNTS[mi].nom; $('tabs').scrollTop = 0; scores.complet($('tabs'), HUNTS[mi].id); show('tab'); };
let niv = store.get('niv', 'facile'); if (!LEVELS[niv]) niv = 'facile';
const drawNiv = () => { game.level = niv; $('kni').querySelector('b').textContent = LEVELS[niv].nom; };
$('kni').onclick = () => { const L = Object.keys(LEVELS); niv = L[(L.indexOf(niv) + 1) % L.length]; store.set('niv', niv); audio.tick(); drawNiv(); };
const toTitle = () => fade(() => { game.title(); show('title'); audio.theme(); });
const toChoose = () => fade(() => { game.choose(); drawHunter(); show('choose'); });
// ---------- armurerie
const arme = () => ({ ...ARME0[keys[hi]], ...store.get('arme.' + keys[hi], {}) }); let armeK = 'r';
let plomb = false; const TAB = { r: RIFLES, c: CALIBRES, o: OPTIQUES, f: FUSILS, g: PLOMBS };
function drawArms() {
  const a = arme(); game.arme = a; if (plomb && !/[fg]/.test(armeK)) armeK = 'f'; if (!plomb && /[fg]/.test(armeK)) armeK = 'r'; $('ar-o').hidden = plomb; $('arms').querySelector('h2').textContent = plomb ? 'Les fusils' : 'L’armurerie'; $('argo').textContent = plomb ? 'Prendre ce fusil' : 'Prendre cette carabine';
  for (const [k, q] of plomb ? [['f', 'r'], ['g', 'c']] : [['r', 'r'], ['c', 'c'], ['o', 'o']]) { const el = $('ar-' + q); if (el.dataset.k !== k) { el.innerHTML = ''; el.dataset.k = k; } if (!el.children.length) for (const [id, v] of Object.entries(TAB[k])) { const b = document.createElement('button'); b.textContent = v.nom; b.dataset.n = id; b.onclick = () => { store.set('arme.' + keys[hi], { ...arme(), [k]: id }); armeK = k; k === 'c' ? audio.shot(CALIBRES[id].son, null, 0, RIFLES[arme().r].mod, RIFLES[arme().r].dbl) : k === 'g' ? audio.shot(PLOMBS[id].son) : audio.tick(); drawArms(); if (k !== 'c' && k !== 'g') game.showArm(); }; el.append(b); } for (const b of el.children) { const on = b.dataset.n === a[k]; b.classList.toggle('x', on); b.setAttribute('aria-pressed', on); } }
  $('arfin').innerHTML = Object.entries(FINIS).map(([id, f]) => { const o = prog.ouvert('fin', id); return `<button data-f="${id}" class="${id === prog.s.fin ? 'x' : ''} ${o ? '' : 'f'}" aria-pressed="${id === prog.s.fin}" aria-label="${f.nom}${o ? '' : ', verrouillé'}"><i style="background:${f.t}"></i>${o ? '' : CAD}</button>`; }).join('');
  $('arbio').textContent = TAB[armeK][a[armeK]].bio; const R = RIFLES[a.r], C = CALIBRES[a.c], O = OPTIQUES[a.o], bar = (n) => `<i>${[1, 2, 3, 4, 5].map((i) => `<u class="${i <= n ? 'x' : ''}"></u>`).join('')}</i>`; $('arst').innerHTML = (plomb ? [['Gerbe', PLOMBS[a.g].st[0]], ['Recul', Math.max(1, Math.round(PLOMBS[a.g].st[1] * (FUSILS[a.f].doux || 1)))], ['Cadence', FUSILS[a.f].st[1]], ['Cartouches', FUSILS[a.f].mag]] : [['Puissance', C.st[0]], ['Vitesse', C.st[1]], ['Cadence', ((q) => (q < .15 ? 5 : q < .4 ? 4 : q < .7 ? 3 : q < 1.1 ? 2 : 1))(R.cycle * C.cyc)], ['Recul', C.st[2]], ['Grossissement', O.st]]).map(([n, v]) => `<div><b>${n}</b>${bar(v)}</div>`).join('');
}
const CAD = '<svg viewBox="0 0 24 24"><rect x="6" y="11" width="12" height="9" rx="2"/><path d="M8.500 11V8a3.500 3.500 0 017 0v3"/></svg>';
$('arfin').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; const id = b.dataset.f; audio.tick(); if (!prog.ouvert('fin', id)) { const i = prog.gradeDe('fin', id); $('arbio').textContent = `${FINIS[id].nom} : à gagner au grade ${i + 1}, ${GRADES[i].nom}.`; return; } prog.s.fin = id; prog.save(); game.fini = FINIS[id]; drawArms(); $('arbio').textContent = `Finition ${FINIS[id].nom.toLowerCase()}.`; game.showArm(); };
const toArms = () => fade(() => { plomb = !!HUNTS[mi].plomb; game.arme = arme(); game.plomb = plomb; game.arms(); drawArms(); show('arms'); });
const LEG = [...new Set(Object.values(LEGENDES).flat())];
const pickLegend = () => { if (HUNTS[mi].jeu) return null; if (/^(noires|lune|jabalies|saut|plaine)$/.test(HUNTS[mi].id)) return Math.random() < .5 ? 'monstre' : null; const LEG = LEGENDES[HUNTS[mi].lieu || 'sologne']; const n = store.get('sansleg', 0), seen = store.get('legendes', {}); if (Math.random() < .3 + n * .25) { store.set('sansleg', 0); const L = LEG.filter((k) => !seen[k]); return (L.length ? L : LEG)[Math.random() * (L.length || LEG.length) | 0]; } store.set('sansleg', n + 1); return null; };
let afP = null; // les animaux d'Afrique ne sont chargés qu'au besoin
const afrique = () => afP ||= import('./data-afrique.js').then((m) => { ajouter(m.default); makeIcons(ICO_AF); Object.assign(ICO, ICO_AF); }).catch((e) => { afP = null; throw e; });
const ROUTE = { montagne: 'On monte au petit jour…', monteria: 'En route pour la Sierra Morena…', savane: 'En route pour le Botswana…', sologne: 'Retour en Sologne…' };
const toHub = () => fade(() => { stopRecap(); game.clear(); game.mode = 'hunts'; world.setMood(screen === 'hunts' && world.fr ? HUNTS[mi].mood : 'aube'); drawHub(); show('hub'); });
const toHunts = (d = 0) => fade(async () => { stopRecap(); { const L = dansFam(famDe(HUNTS[mi])); mi = L[(L.indexOf(mi) + d + L.length) % L.length] ?? ORD[0]; fam = famDe(HUNTS[mi]); } const l = lieuDe(HUNTS[mi]), rt = HUNTS[mi].route; if (l !== world.pays || (rt && !world.lieux[MOODS[HUNTS[mi].mood].lieu])) { $('fade').textContent = rt || ROUTE[l]; await wait(60); } if (l === 'savane') try { await afrique(); } catch { mi = 0; } game.clear(); game.mode = 'hunts'; world.setMood(HUNTS[mi].mood); $('fade').textContent = ''; drawHunt(); show('hunts'); });
const play = () => { stopRecap(); audio.start(); audio.stopTheme(); store.set('mid', HUNTS[mi].id); return fade(async () => { if (HUNTS[mi].lieu === 'savane') await afrique(); if ($('hud').classList.contains('cine')) ui.cine(false); game.level = niv; game.arme = arme(); game.legend = game.forceLegend || pickLegend(); game.start(HUNTS[mi], keys[hi]); show('hud'); t0 = performance.now(); scores.usage('partie lancée', { mode: HUNTS[mi].id, niveau: niv, chasseur: keys[hi] }); }); }; let t0 = 0;

// ---------- interface pendant la traque
let sayT = 0, retW = 0; const cx = $('cmp').getContext('2d');
const ui = {
  dits: new Set(),
  hud(g) { g.medaille = ''; document.body.classList.toggle('plomb', !!g.plomb); this.dits.clear(); this.score(g); this.ammo(g); $('toast').innerHTML = ''; $('bs').classList.remove('on'); },
  /** trois bonus au choix entre deux vagues ; null referme */
  choix(L, cb) { const e = $('choix'); this.cb = cb; if (!L) { e.classList.remove('on'); return; } $('chl').innerHTML = L.map((b, i) => `<button data-i="${i}"><i>${b.ic}</i><span><b>${b.nom}${b.n ? ` <em>niv. ${b.n + 1}</em>` : ''}</b><small>${b.txt}</small></span></button>`).join(''); e.classList.add('on'); this.chT = performance.now(); },
  prend(i) { if (!this.cb || performance.now() - this.chT < 350) return; if (i >= $('chl').children.length) return; const cb = this.cb; this.cb = null; $('choix').classList.remove('on'); cb(i); },
  jauge(g) { const j = g.M?.jauge?.(), e = $('jauge'); if (!j) { if (!e.hidden) e.hidden = true; return; } e.hidden = false; const [t, v, c = ''] = j, V = Math.round(Math.max(0, Math.min(1, v)) * 100); if (this.jt !== t) $('jt').textContent = this.jt = t; if (this.jv !== V) { this.jv = V; $('ju').style.width = V + '%'; } if (this.jc !== c) { this.jc = c; e.className = c; } },
  marche(v) { $('bv').hidden = !v; },
  score(g) { $('score').textContent = g.score; $('hbr').innerHTML = g.hunt.ruee ? Array.from({ length: 5 }, (_, i) => `<span class="${i < 5 - g.evades ? '' : 'no'}"><img alt="" src="${icons[iconOf(g.hunt.ruee[0])]}"></span>`).join('') : g.M?.vies != null ? Array.from({ length: 3 }, (_, i) => `<span class="${i < g.M.vies ? '' : 'no'}">${BONUS.coeur.ic}</span>`).join('') : brac(g.left); },
  ammo(g) { $('ammo').innerHTML = Array.from({ length: g.H.mag }, (_, i) => `<i class="${i < g.ammo ? '' : 'x'}"></i>`).join(''); this.am = g.ammo; },
  mark(st) { const h = $('hm'); h.className = ''; h.offsetWidth; h.className = 'on ' + st; },
  /** un voisin de ligne annonce le côté : k = -1 à gauche, 1 à droite, 0 devant ou derrière */
  ou(t, k, sub = '') { const e = $('ou'); e.innerHTML = ''; const b = document.createElement('b'), s = document.createElement('small'); b.textContent = t; s.textContent = sub; e.append(b, s); e.className = 'sh'; e.offsetWidth; e.className = 'sh on ' + (k < 0 ? 'g' : k > 0 ? 'd' : 'c'); },
  combo(t, n = 1, sub = '') { const e = $('combo'); e.innerHTML = ''; const b = document.createElement('b'); b.textContent = t; if (t.length > 13) b.className = 'lg'; e.append(b); if (sub) { const s = document.createElement('small'); s.textContent = sub; e.append(s); } e.className = ''; e.offsetWidth; e.className = 'on n' + Math.min(5, n); },
  toast(t, k = 'info', pts = '', sub = '', dot = null) { const d = document.createElement('div'); d.className = k; const b = document.createElement('b'); b.textContent = t; d.append(b); if (pts) { const s = document.createElement('span'); s.textContent = pts; d.append(s); } if (sub) { const s = document.createElement('small'); s.textContent = sub; d.append(s); } const T = $('toast'); if (dot) d.classList.add('pt'); if (dot || k === 'miss') T.querySelectorAll('.pt,.miss').forEach((e) => e.remove()); while (T.children.length > 1) T.firstChild.remove(); if (dot) { const ic = ICO[iconOf(dot.key)], w = document.createElement('i'); w.className = 'sil'; const im = document.createElement('img'); im.src = icons[iconOf(dot.key)]; im.alt = ''; const p = document.createElement('u'); p.style.left = Math.max(2, Math.min(98, 50 + (dot.x - ic[3]) / ic[1] * 100)) + '%'; p.style.top = Math.max(2, Math.min(98, 50 - (dot.y - ic[2]) / (ic[1] * .75) * 100)) + '%'; w.append(im, p); d.prepend(w); } T.append(d); setTimeout(() => d.remove(), 2000); },
  say(t, who) { if (who !== 'Défi réussi' && Math.random() > .3) return; // le chasseur parle peu
    $('say').querySelector('b').textContent = who; $('say').querySelector('span').textContent = t; $('say').classList.add('on'); clearTimeout(sayT); sayT = setTimeout(() => $('say').classList.remove('on'), 2200); },
  prise(g) { for (const d of prog.actifs(g.hunt.fam)) if (!this.dits.has(d.id) && prog.avance(d, g) >= d.n) { this.dits.add(d.id); setTimeout(() => { if (screen === 'hud') this.say(d.t, 'Défi réussi'); }, 1500); } },
  vague() { this.prise(game); },
  /** Repère de l'animal à trouver : cadre à l'œil nu, flèche au bord quand il est hors champ. */
  mire(g) {
    const e = $('mire'), P = g.M?.mire; if (!P || g.kc || g.over) { if (!e.hidden) e.hidden = true; return; } const W = innerWidth, H = HV(), v = this.mv ||= new THREE.Vector3(); v.set(P.x, P.y + .6, P.z).applyMatrix4(g.cam.matrixWorldInverse); const dv = v.z < 0, k = H / 2 / Math.tan(g.cam.fov * D / 2) / Math.max(.01, -v.z), x = v.x * k, y = -v.y * k, sc = g.sk > .5, R = sc ? Math.min(W * .40, H * .36) : 0, hors = !dv || (sc ? Math.hypot(x, y) > R : Math.abs(x) > W * .44 || Math.abs(y) > H * .40);
    e.hidden = sc && !hors; if (e.hidden) return; let X = x, Y = y; if (hors) { const a = Math.atan2(dv ? y : -y, dv ? x : -x), q = sc ? R : Math.min(W * .42 / Math.max(.01, Math.abs(Math.cos(a))), H * .34 / Math.max(.01, Math.abs(Math.sin(a)))); X = Math.cos(a) * q; Y = Math.sin(a) * q; e.style.setProperty('--r', a + 'rad'); } e.className = hors ? 'h' : ''; e.style.transform = `translate(${W / 2 + X}px,${H / 2 + Y}px)`; const t = hors ? '' : `${g.level === 'difficile' ? '≈ ' : ''}${g.M.lue()} m`; if (this.mt !== t) $('mirt').textContent = this.mt = t;
  },
  /** Graduations de la lunette de précision : une échelle de distances. */
  mil(g, s) {
    const M = g.M, e = $('mil'), on = !!M?.chute; this.imp(g); if (!on) { if (this.mk) { this.mk = ''; e.innerHTML = ''; } return; } const K = HV() / 2 / Math.tan(g.cam.fov * D / 2) * 200 / s / 1000, key = [K.toFixed(1), g.VB | 0, g.zero].join(); if (g.sk < .99) return;
    if (key !== this.mk) { this.mk = key; let h = ''; for (const z of M.echelle || [200, 250, 300, 350, 400, 450, 500]) { const y = M.chute(z) * K, c = z % 100 === 0; h += `<path d="M${c ? -7 : -4} ${y}H${c ? 7 : 4}"/>${c && z !== g.zero ? `<text x="9" y="${y + 2}">${z}</text>` : ''}`; } e.innerHTML = h; }
  },
  /** L'impact de la balle manquée, marqué là où elle a frappé, avec l'écart. */
  imp(g) {
    const e = $('imp'), I = g.M?.imp; if (!I || g.kc || g.over) { if (!e.hidden) e.hidden = true; return; } const W = innerWidth, H = HV(), v = this.iv ||= new THREE.Vector3(); v.copy(I.P).applyMatrix4(g.cam.matrixWorldInverse); const k = H / 2 / Math.tan(g.cam.fov * D / 2) / Math.max(.01, -v.z); let x = v.x * k, y = -v.y * k; if (v.z > 0) { e.hidden = true; return; } const R = g.sk > .5 ? Math.min(W * .36, H * .34) : Math.min(W, H) * .42, q = Math.hypot(x, y); e.classList.toggle('h', q > R); if (q > R) { x *= R / q; y *= R / q; } e.hidden = false; e.style.opacity = Math.min(1, I.t * 2); e.style.transform = `translate(${W / 2 + x}px,${H / 2 + y}px)`; e.classList.toggle('g', x > 20); const t = I.txt + '|' + I.sous; if (this.it !== t) { this.it = t; $('impt').textContent = I.txt; $('imps').textContent = I.sous; }
  },
  scope(v) { $('bs').classList.toggle('on', v); $('bb').classList.toggle('ok', v); },
  cine(v) { $('hud').classList.toggle('cine', v); document.body.classList.toggle('cineb', v); },
  fadeIn() { const f = $('fade'); f.style.transition = 'none'; f.classList.add('on'); f.offsetWidth; f.style.transition = ''; requestAnimationFrame(() => f.classList.remove('on')); },
  reticle(k, g) { const r = $('ret'); r.style.opacity = k; if (g.arme) { const o = g.arme.o; $('rcr').style.display = g.op?.tube ? '' : 'none'; $('rdot').style.display = o === 'libre' || o === 'approche' ? 'none' : ''; $('rdot').setAttribute('r', o === 'point' ? 1.15 : 1.7); } const s = Math.min(innerWidth, HV()) * eng.g.sr.value * 2; if (s !== retW) { r.style.width = r.style.height = s + 'px'; retW = s; } this.mil(g, s); const R = $('rng'); const tel = g.op?.tube; R.style.opacity = tel && !g.M?.chute ? k : 0; if (k > .5 && tel && !g.M?.chute) { let b = null; for (const a of g.animals) if (a.c.root.visible && Math.abs(a.az2) < .05 && (!b || a.d < b.d)) b = a; R.textContent = b ? `${Math.round(b.d)} m` : ''; } },
  frame(g, run) {
    if (this.am !== g.ammo) this.ammo(g); const left = Math.max(0, g.hunt.duree - Math.max(0, g.t)); this.jauge(g); this.mire(g); const tx = g.over ? (g.M ? 'Terminé' : 'Fin de traque') : g.M?.temps ? g.M.temps() : g.hunt.ruee ? `Vague ${g.vague || 1}` : `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`; if (tx !== this.tx) $('time').textContent = this.tx = tx;
    const br = Math.round(g.breath / g.H.breath * 100); if (br !== this.br) { this.br = br; $('bb').querySelector('.p').setAttribute('stroke-dasharray', `${br} 100`); }
    // boussole : secteur de tir, angles interdits, gibier repéré
    const c = $('cmp'), k = Math.min(2, devicePixelRatio), w = c.clientWidth, h = c.clientHeight; if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); } cx.setTransform(k, 0, 0, k, 0, 0); cx.clearRect(0, 0, w, h); const sp = (g.tour ? 180 : 100) * D, X = (a) => w / 2 + a / sp * w * .5 * 1.0, yw = -g.yaw; cx.fillStyle = 'rgba(8,12,9,.42)'; cx.fillRect(0, 13, w, 10); if (!g.M) { cx.fillStyle = 'rgba(255,86,48,.85)'; for (const s of [-1, 1]) { const a = X(s * 60 * D - yw), b = X(s * 190 * D - yw); cx.fillRect(Math.min(a, b), 13, Math.abs(b - a), 10); } } cx.fillStyle = 'rgba(246,241,230,.75)'; for (let a = g.tour ? -180 : -60; a <= (g.tour ? 165 : 60); a += 15) { let q = a * D - yw; if (g.tour) q = Math.atan2(Math.sin(q), Math.cos(q)); const x = X(q); if (x > 0 && x < w) cx.fillRect(x - .75, a % 30 ? 17 : 13, 1.5, a % 30 ? 6 : 10); }
    if (!g.plomb) for (const a of run) if (a.state === 'run' && a.etape !== 'mange' && a.d < Math.max(125, g.loin)) { const x = Math.max(5, Math.min(w - 5, X(a.az2))); cx.fillStyle = a.S.interdit ? '#9fb2a6' : '#ffd25a'; cx.beginPath(); cx.arc(x, 18, a.S.legende ? 7 : 4.5, 0, 7); cx.fill(); } cx.fillStyle = '#fff'; cx.beginPath(); cx.moveTo(w / 2 - 6, 4); cx.lineTo(w / 2 + 6, 4); cx.lineTo(w / 2, 12); cx.fill();
    const hf = Math.atan(Math.tan(g.cam.fov * D / 2) * g.cam.aspect); let L = null, R = null; if (!g.over && !g.plomb && !g.M?.chute) for (const a of run) if (a.state === 'run' && !a.S.chien && a.etape !== 'mange') { if (a.az2 < -hf && (!L || a.az2 > L.az2)) L = a; if (a.az2 > hf && (!R || a.az2 < R.az2)) R = a; } for (const [el, a] of [[$('arrL'), L], [$('arrR'), R]]) { el.style.opacity = a ? 1 : 0; if (a) { const s = icons[iconOf(a.key)]; const im = el.querySelector('img'); if (im.src !== s) im.src = s; } }
  },
  finished(g) { results(g); },
};
const iconOf = (k) => ({ bouc: 'chamois', fantome: 'mouflon', cane: 'colvert', poule: 'faisan', brocard: 'chevreuil', chevrette: 'chevreuil', solitaire: 'sanglier', colosse: 'sanglier', ferme: 'sanglier', laie: 'sanglier', marcassin: 'sanglier', chien: 'chien', dixhuit: 'cerf', blanc: 'cerf', monstre: 'sanglier', argente: 'renard', belier: 'mouflon', mouflonne: 'mouflon', patriarche: 'mouflon', dagga: 'buffle', tusker: 'elephant', elephanteau: 'elephant', panthere: 'leopard', koudoue: 'koudou' }[k] || k);
function results(g) {
  const h = g.hunt, det = g.M?.detail?.() || (h.ruee ? `Vague ${g.vague}` : ''), kills = g.log.filter((l) => l.key), acc = g.fired ? Math.round(g.hits / g.fired * 100) : 0; if (kills.length && !g.fautes) { g.score += 150; } if (acc >= 80 && g.fired >= 3) g.score += 100; const s = Math.max(0, g.score), m = medal(h, s), best = store.get('best', {}), rec = s > (best[h.id] || 0); const lg = kills.filter((l) => l.legende); if (lg.length) { const L = store.get('legendes', {}); for (const l of lg) L[l.legende] = (L[l.legende] || 0) + 1; store.set('legendes', L); } if (rec) { best[h.id] = s; store.set('best', best); }
  g.medaille = m; const ex = g.excl ? null : prog.clore(g, s), duree = Math.round((performance.now() - t0) / 1000); const fiche = { mode: h.id, score: s, medaille: m, niveau: g.level, chasseur: g.hk, vague: h.ruee ? g.vague : 0, prises: kills.length, duree, exclu: !!g.excl, detail: det }; scores.usage('partie finie', { mode: h.id, duree, score: s });
  fade(() => { const log = g.log.slice(), excl = g.excl; g.tableau(); show('res'); recap(g, { log, excl, s, m, rec, acc, ex, h, det }); scores.fin($('rscore'), fiche); });
}

// ---------- récap : les points montent, les prises tombent une à une, puis le grade
let rj = 0; const stopRecap = () => { rj++; $('grade').classList.remove('on'); };
const point = (l) => { const ic = ICO[iconOf(l.key)]; return l.dot && ic ? `<u style="left:${Math.max(4, Math.min(96, 50 + (l.dot.x - ic[3]) / ic[1] * 100))}%;top:${Math.max(4, Math.min(96, 50 - (l.dot.y - ic[2]) / (ic[1] * .75) * 100))}%"></u>` : ''; };
async function recap(g, { log, excl, s, m, rec, acc, ex, h, det }) {
  const me = ++rj, vif = () => me === rj && screen === 'res', K = log.filter((l) => l.key), F = log.filter((l) => l.faute), top = K.reduce((a, l) => (!a || l.pts > a.pts ? l : a), null);
  $('rtit').textContent = excl ? 'Exclu de la battue' : det ? `${h.nom} · ${det}` : h.nom; $('rsc').textContent = 0; $('rmed').textContent = ''; $('rmed').className = 'med';
  $('rtx').innerHTML = excl ? excl + '. Le président vous raccompagne à la voiture.' : K.length ? [`<b>${K.length}</b> au tableau`, `<b>${acc} %</b> au but`, ((b) => b ? game.hunt.plomb ? `<b>${b}</b> plein centre` : `<b>${b}</b> belle${b > 1 ? 's' : ''} balle${b > 1 ? 's' : ''}` : '')(K.filter((l) => l.belle).length), ((f, p) => [f ? `<b class="f">${f}\u00a0faute${f > 1 ? 's' : ''}</b>` : '', p ? `<b class="f">${p}</b>\u00a0perdu${p > 1 ? 's' : ''}` : ''].filter(Boolean).join(' · '))(F.filter((l) => !l.perdu).length, F.filter((l) => l.perdu).length), g.best > 1 && innerHeight > 560 ? `série de <b>${g.best}</b>` : ''].filter(Boolean).join(' · ') : 'Bredouille. Le casse-croûte, lui, est assuré.';
  $('rli').innerHTML = K.map((l) => `<li class="${l === top && K.length > 1 ? 'top' : ''} ${l.legende ? 'leg' : ''}"><span class="v"><img alt="${l.nom}" src="${icons[iconOf(l.key)] || ''}">${point(l)}</span><b>${l.pts}</b></li>`).join('') + F.map((l) => `<li class="f"><span class="v">!</span><b>−${-l.pts}</b></li>`).join(''); $('rli').hidden = !$('rli').children.length;
  const viser = excl || !s || s >= h.or ? null : s >= h.argent ? ['l’or', h.or] : s >= h.bronze ? ['l’argent', h.argent] : ['le bronze', h.bronze]; if (viser) $('rtop').innerHTML = `Encore <b>${nf(viser[1] - s)}</b> points pour ${viser[0]}`; else $('rtop').textContent = top ? `Plus beau tir : ${top.nom.toLowerCase()}, ${(ZONES[top.zone] || '').toLowerCase()}, ${top.d} m` : F[0]?.faute || '';
  const i0 = ex ? prog.grade(ex.avant) : prog.grade(), i1 = prog.grade(); $('rgr').innerHTML = `<div class="row"><b>${GRADES[i0].nom}</b><span class="sp"></span><small></small></div>${barre(ex ? prog.part(ex.avant) : prog.part())}`; $('rdef').innerHTML = ex ? ex.defis.map((d) => ligneDefi(d, d.de)).join('') : '';
  const li = [...$('rli').children], n = li.length, pas = Math.min(170, 2200 / Math.max(1, n)); await wait(650);
  for (let i = 0; i < n; i++) { if (!vif()) return; li[i].classList.add('on'); if (li[i].offsetTop > $('rli').scrollTop + $('rli').clientHeight - 20) $('rli').scrollTop = li[i].offsetTop; $('rsc').textContent = Math.round(s * (i + 1) / n); audio.tick(); await wait(pas); }
  if (!vif()) return; $('rsc').textContent = s; $('rli').scrollTop = 0; await wait(160); if (!vif()) return;
  $('rmed').textContent = m ? MN[m] : rec && s ? 'Nouveau record' : ''; $('rmed').className = 'med on m-' + m; if (m) { audio.chain(2); if (rec) $('rmed').textContent += ', record\u00a0!'; }
  if (!ex) return; await wait(350); if (!vif()) return; const dl = [...$('rdef').children];
  for (let i = 0; i < dl.length; i++) { const d = ex.defis[i]; if (d.v === d.de) continue; const e = document.createElement('ul'); e.innerHTML = ligneDefi(d, d.v, 'on'); if (d.ok) { e.querySelector('b')?.remove(); const b = document.createElement('b'); b.textContent = `+${d.xp}`; e.firstChild.append(b); audio.chain(1); } dl[i].replaceWith(e.firstChild); await wait(d.ok ? 380 : 120); if (!vif()) return; }
  const u = $('rgr').querySelector('u'); $('rgr').querySelector('small').textContent = `+${ex.apres - ex.avant}`; u.style.setProperty('--b', (i1 > i0 ? 100 : prog.part() * 100) + '%'); u.classList.add('go'); await wait(1000); if (!vif() || i1 === i0) return;
  // un grade de plus : on montre le dernier atteint et tout ce qu'il ouvre
  const lots = GRADES.slice(i0 + 1, i1 + 1).map((_, k) => prog.lot(i0 + 1 + k)).filter(Boolean), bt = GRADES.slice(i0 + 1, i1 + 1).map((q) => q.battue).filter(Boolean).pop(), fi = GRADES.slice(i0 + 1, i1 + 1).map((q) => q.fin).filter(Boolean).pop();
  $('grn').textContent = `Grade ${i1 + 1}`; $('grt').textContent = GRADES[i1].nom; $('grl').innerHTML = lots.map((t) => `<p>${t}</p>`).join(''); $('gry').hidden = !bt && !fi; $('gry').textContent = bt ? 'Voir cette battue' : 'Voir ma carabine'; $('gry').onclick = () => { audio.tick(); if (bt) { mi = HUNTS.findIndex((q) => q.id === bt); toHunts(); } else { prog.s.fin = fi; prog.save(); game.fini = FINIS[fi]; stopRecap(); toArms(); } }; $('grade').classList.add('on'); audio.chain(4); navigator.vibrate?.([30, 60, 30, 60, 90]); drawGrade();
}

// ---------- carnet de chasse
const FAUNE = { sologne: ['sanglier', 'solitaire', 'cerf', 'biche', 'brocard', 'chevrette', 'renard'], monteria: ['belier', 'mouflonne'], montagne: ['chamois', 'bouc'], plume: ['colvert', 'cane', 'sarcelle', 'perdrix', 'faisan', 'poule', 'becasse', 'palombe'], savane: ['phaco', 'koudou', 'koudoue', 'oryx', 'babouin', 'leopard', 'buffle', 'elephant'] }, NOIRS = ['sanglier', 'solitaire', 'monstre'];
let carDe = 'title';
function drawCarnet() {
  const C = prog.s.carnet, i = prog.grade(), nx = GRADES[i + 1], case_ = (k) => { const c = C[k], ic = icons[iconOf(k)]; return `<li class="${c ? '' : 'no'}">${ic ? `<img alt="" src="${ic}">` : '<em>?</em>'}<b>${c ? SPECIES[k].nom : '?'}</b><small>${c ? `${c.n}${c.d ? ` · ${c.d} m` : ''}` : 'à trouver'}</small></li>`; };
  $('cgr').innerHTML = `<div class="row"><b>Grade ${i + 1}, ${GRADES[i].nom}</b></div>${barre(prog.part())}<p>${nx ? `Encore ${nx.xp - prog.s.xp} points pour « ${nx.nom} ». ${prog.lot(i + 1)}.` : 'Vous êtes au sommet. Respect.'}</p>`;
  $('cdef').innerHTML = Object.keys(FAMS).flatMap((f) => { const L = prog.actifs(f); return L.length ? [`<li class="fa">${FAMS[f]}</li>`, ...L.map((d) => ligneDefi(d, prog.avance(d)))] : []; }).join('') || '<li class="ok"><span>Tous les défis sont réussis.</span></li>'; const tot = Object.values(C).reduce((a, c) => a + c.n, 0); $('ctot').textContent = tot ? `${tot} ${tot > 1 ? 'animaux' : 'animal'} au tableau` : 'La première page attend.';
  const MONT = ['mouflonne', 'belier', 'chamois', 'bouc', 'cerf', 'biche', 'fantome'].filter((k) => SPECIES[k]), pris = Object.values(FAUNE).flat().concat(LEG).filter((k) => !NOIRS.includes(k) && !MONT.includes(k) && !FAUNE.plume.includes(k) && prog.s.carnet[k]); // les prises des battues en réserve restent au carnet
  $('cfa').innerHTML = `<h3>Les bêtes noires</h3><ul class="faune">${NOIRS.map(case_).join('')}</ul><h3>La montagne</h3><ul class="faune">${MONT.map(case_).join('')}</ul><h3>Le petit gibier</h3><ul class="faune">${FAUNE.plume.map(case_).join('')}</ul>` + (pris.length ? `<h3>Autres prises</h3><ul class="faune">${pris.map(case_).join('')}</ul>` : '');
}
const toCarnet = () => { carDe = screen; drawCarnet(); show('carnet'); $('cscr').scrollTop = 0; if (Object.keys(prog.s.carnet).some((k) => FAUNE.savane.includes(k) || LEGENDES.savane.includes(k))) afrique().then(() => { if (screen === 'carnet') drawCarnet(); }).catch(() => {}); };

// ---------- réglages : vitesse de visée et main de tir
const VIS = { Douce: .7, Normale: 1, Vive: 1.45 }; let vis = +store.get('vis', 1) || 1, gau = !!store.get('gau', 0);
function drawRegl() { document.body.classList.toggle('gau', gau); $('pvi').innerHTML = Object.entries(VIS).map(([k, v]) => `<button data-v="${v}" class="${v === vis ? 'x' : ''}" aria-pressed="${v === vis}">${k}</button>`).join(''); $('pma').innerHTML = ['À droite', 'À gauche'].map((k, i) => `<button data-v="${i}" class="${+gau === i ? 'x' : ''}" aria-pressed="${+gau === i}">${k}</button>`).join(''); }
$('pvi').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; vis = +b.dataset.v; store.set('vis', vis); audio.tick(); drawRegl(); }; $('pma').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; gau = b.dataset.v === '1'; store.set('gau', gau ? 1 : 0); audio.tick(); drawRegl(); }; drawRegl();
// ---------- commandes
const ptr = new Map(); let sw = null;
const inHunt = () => screen === 'hud' && !paused;
addEventListener('pointerdown', (e) => { if (!inHunt()) { if (e.target.id === 'c' || !e.target.closest('button,ol')) sw = { x: e.clientX, y: e.clientY }; return; } const ca = e.target.closest('#chl button'); if (ca) { e.preventDefault(); ui.prend(+ca.dataset.i); return; } if (e.target.closest('#bp,#ammo,#choix')) return; ptr.set(e.pointerId, { x: e.clientX, y: e.clientY }); const b = e.target.closest('.ctl'); if (b) e.preventDefault(); if (e.pointerType === 'mouse' && e.button === 2) { game.toggleScope(); return; } if (!b) { game.skipKc(); return; } if (b.id === 'bf') game.fire(); else if (b.id === 'bs') game.toggleScope(); else if (b.id === 'bv') { ptr.get(e.pointerId).m = 1; game.M?.avance?.(true); } else if (b.id === 'bb') { ptr.get(e.pointerId).b = 1; game.hold(true); } }, { passive: false });
addEventListener('pointermove', (e) => { const p = ptr.get(e.pointerId); if (!p || !inHunt()) return; const s = (touch ? 1.15 : 1) * vis; game.look((e.clientX - p.x) * s, (e.clientY - p.y) * s); p.x = e.clientX; p.y = e.clientY; });
const up = (e) => { const p = ptr.get(e.pointerId); ptr.delete(e.pointerId); if (p?.b) game.hold(false); if (p?.m) game.M?.avance?.(false); if (sw && e.type === 'pointerup') { const dx = e.clientX - sw.x; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - sw.y)) { if (screen === 'choose') stepHunter(dx < 0 ? 1 : -1); if (screen === 'hunts') toHunts(dx < 0 ? 1 : -1); } } sw = null; };
addEventListener('pointerup', up); addEventListener('pointercancel', up); addEventListener('contextmenu', (e) => e.preventDefault()); document.addEventListener('touchmove', (e) => { if (!e.target.closest('ol,#rules,#cscr,#hubs,#tabs')) e.preventDefault(); }, { passive: false }); document.addEventListener('gesturestart', (e) => e.preventDefault());
addEventListener('keydown', (e) => { if (e.repeat || /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) return; const k = e.key.toLowerCase(); if (inHunt()) { if (k === ' ') { e.preventDefault(); game.fire(); } else if (k === 'z' || k === 'w' || k === 'arrowup') game.M?.avance?.(true); else if (k === 'shift') game.hold(true); else if (k === 'e' || k === 'enter') { e.preventDefault(); game.toggleScope(); } else if (k === 'r') game.reload(); else if (/^[123]$/.test(k) && $('choix').classList.contains('on')) ui.prend(k - 1); else if (k === 'escape' || k === 'p') setPause(true); } else if (k === 'escape' && paused) setPause(false); else if (k === 'arrowright') { if (screen === 'choose') stepHunter(1); if (screen === 'hunts') toHunts(1); } else if (k === 'arrowleft') { if (screen === 'choose') stepHunter(-1); if (screen === 'hunts') toHunts(-1); } });
addEventListener('keyup', (e) => { if (e.key === 'Shift') game?.hold(false); if (/^(z|w|arrowup)$/i.test(e.key)) game?.M?.avance?.(false); });
const stepHunter = (d) => { hi = (hi + d + 3) % 3; drawHunter(); audio.tick(); };
const setPause = (v) => { if (v && screen !== 'hud') return; paused = v; $('pause').classList.toggle('on', v); audio.pause(v); if (!v) last = performance.now(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (screen === 'hud') setPause(true); else audio.pause(true); } else if (!paused) audio.pause(false); });
$('bplay').onclick = () => { audio.start(); audio.tick(); audio.stopTheme(); store.get('vuh', 0) ? toHub() : toChoose(); }; $('hp').onclick = () => stepHunter(-1); $('hn').onclick = () => stepHunter(1); $('hgo').onclick = () => { audio.start(); audio.tick(); const neuf = !store.get('vuh', 0); store.set('vuh', 1); neuf ? toHub() : toHunts(); }; $('argo').onclick = () => { audio.tick(); toHunts(); }; $('mp').onclick = () => { audio.tick(); toHunts(-1); }; $('mn').onclick = () => { audio.tick(); toHunts(1); };
$('mgo').onclick = () => { audio.tick(); if (store.get('vu', 0) || HUNTS[mi].plomb || HUNTS[mi].optique) play(); else show('rules'); }; $('rgo').onclick = () => { store.set('vu', 1); play(); }; $('rre').onclick = play; $('rno').onclick = () => { audio.tick(); toHub(); }; $('fam').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; audio.tick(); fam = b.dataset.f; drawHub(); $('hubs').scrollTop = 0; }; for (const id of ['hubj', 'hubb']) $(id).onclick = (e) => { const b = e.target.closest('.mode'); if (!b) return; audio.tick(); mi = +b.dataset.k; toHunts(); }; $('btab').onclick = () => { audio.tick(); toTab(); }; $('tback').onclick = () => { audio.tick(); show('hunts'); }; $('kch').onclick = () => { audio.tick(); toChoose(); }; $('kar').onclick = () => { audio.tick(); toArms(); }; $('gbad').onclick = $('bcar').onclick = () => { audio.start(); audio.tick(); toCarnet(); }; $('cback').onclick = () => { audio.tick(); show(carDe); if (carDe === 'hub') drawHub(); }; $('grc').onclick = () => { audio.tick(); $('grade').classList.remove('on'); }; $('ammo').onclick = () => game.reload(); $('bp').onclick = () => setPause(true); $('pgo').onclick = () => setPause(false); $('pq').onclick = () => { setPause(false); ui.scope(false); ui.cine(false); scores.usage('partie quittée', { mode: HUNTS[mi].id, duree: Math.round((performance.now() - t0) / 1000) }); toHunts(); };
document.querySelectorAll('.back').forEach((b) => { b.onclick = () => { audio.tick(); b.dataset.to === 'title' || !store.get('vuh', 0) ? toTitle() : b.dataset.to === 'hub' ? toHub() : toHunts(); }; }); document.querySelectorAll('.snd,#psn').forEach((b) => { b.onclick = () => { audio.start(); audio.mute(audio.on); store.set('mute', !audio.on); sndIcon(); }; });
if (!touch) $('how').innerHTML = '<b>Pour tirer juste</b>Glissez la souris pour viser, clic droit pour la lunette, Maj pour bloquer le souffle, Espace pour tirer. Une balle au coffre le fait bouler, une balle de panse le laisse courir.';

// ---------- silhouettes des animaux, photographiées sur les modèles
const ICO = { chevreuil: ['roe', 1.35, .60, .06], sanglier: ['boar', 2.0, .56, .14], cerf: ['stag', 3.4, 1.28, .10], biche: ['stag', 2.6, .92, .10, false], renard: ['fox', 1.15, .32, -.06], chien: ['hound', 1.05, .32, 0], mouflon: ['mouflon', 2.5, .84, .02], chamois: ['chamois', 1.5, .60, .06] };
const ICO_OI = { colvert: ['o:colvert', 1.05], sarcelle: ['o:sarcelle', .8], perdrix: ['o:perdrix', .68], faisan: ['o:faisan', 1.35], becasse: ['o:becasse', .85], palombe: ['o:palombe', .95] };
const ICO_AF = { buffle: ['buffle', 2.7, .74, .18], elephant: ['elephant', 3.1, .90, .24], leopard: ['leopard', 1.6, .31, -.14], koudou: ['kudu', 4.0, 1.42, .06], oryx: ['oryx', 3.5, 1.22, .06], phaco: ['wart', 2.0, .56, .14], babouin: ['babouin', 1.2, .33, 0] };
function makeIcons(L = ICO) {
  const W = 160, H = 120, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 20), m = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), px = new Uint8Array(W * H * 4), cv = document.createElement('canvas'), x = cv.getContext('2d'); cv.width = W; cv.height = H; const r = eng.r, old = r.getClearColor(new THREE.Color()).clone(); r.setClearColor(0, 0);
  for (const [k, [kind, w, cy = 0, cxx = 0, ant = true]] of Object.entries(L)) { let c; if (kind[1] === ':') { const o = silhouette(kind.slice(2), m), g = new THREE.Group(); g.add(o); g.rotation.set(1.05, .55, .3); c = { root: g, mesh: o, update() {}, dispose() { s.remove(g); } }; } else c = new Creature(kind, { antlers: ant }); c.root.traverse((o) => { if (o.isMesh) o.material = o === c.fur ? o.material : m; }); c.t = 0; c.update(0, 0); s.add(c.root); const h = w * H / W; cam.left = -w / 2; cam.right = w / 2; cam.top = h / 2; cam.bottom = -h / 2; cam.position.set(cxx, cy, 6); cam.updateProjectionMatrix(); r.setRenderTarget(rt); r.clear(); r.render(s, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, px); const im = x.createImageData(W, H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = px[((H - 1 - j) * W + i) * 4 + 3], o = (j * W + i) * 4; im.data[o] = 246; im.data[o + 1] = 241; im.data[o + 2] = 230; im.data[o + 3] = a; } x.putImageData(im, 0, 0); icons[k] = cv.toDataURL(); c.dispose(); }
  r.setRenderTarget(null); r.setClearColor(old, 1); rt.dispose(); m.dispose();
}

// ---------- boucle
let last = 0, ft = 16, ftN = 0, warm = 0;
// La page qui héberge le jeu peut le rendre plus haut que l'écran : on mesure la partie vraiment visible et on s'y tient.
let cut = 0; const HV = () => Math.max(200, innerHeight - cut);
const fit = () => { eng.resize(innerWidth, HV(), dpr); world.motH && (world.motH.value = HV() * dpr); };
function cadre() {
  const root = document.documentElement.style; let io = null;
  const marge = () => { let m = 0; if (parent !== window && matchMedia('(pointer:coarse)').matches && innerHeight > innerWidth) { const vu = Math.max(window.screen.width, window.screen.height) - 145; m = Math.min(95, Math.max(0, HV() - vu)); if (HV() >= vu - 2) m += 12; } root.setProperty('--marge', m + 'px'); };
  const lire = (es) => { const e = es[es.length - 1], b = e.boundingClientRect, v = e.intersectionRect; if (v.height < 200) return; const n = Math.round(Math.max(0, b.bottom - v.bottom)), m = n < 3 ? 0 : Math.min(n, innerHeight * .4); if (Math.abs(m - cut) > 1) { cut = m; root.setProperty('--cut', cut + 'px'); if (eng && world && window.__ok) fit(); } marge(); };
  const el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;pointer-events:none;visibility:hidden;z-index:-1'; document.body.append(el);
  const go = () => { io?.disconnect(); io = new IntersectionObserver(lire, { threshold: Array.from({ length: 101 }, (_, i) => i / 100) }); io.observe(el); }; marge(); if ('IntersectionObserver' in window) { go(); let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(go, 150); marge(); }); setInterval(() => { if (!document.hidden) go(); }, 4000); }
}
cadre();
function step(dt) {
  world.update(dt * (game.kc ? .12 : 1)); const m = game.mode; if (m === 'title') game.updateTitle(dt); else if (m === 'arms') game.updateArms(dt); else if (m === 'choose') game.updateChoose(dt); else if (m === 'hunts') { const c = game.cam, t = U_t += dt; c.position.set(0, EYE, -.4); c.rotation.set(-.055 + Math.sin(t * .13) * .01, Math.sin(t * .16) * .42 + (world.mood.az < 0 ? .22 : -.22), 0, 'YXZ'); c.fov = c.aspect < 1 ? 62 : 46; c.updateProjectionMatrix(); audio.birds(dt, world.mood.snow); game.fx.update(dt); } else game.update(dt); eng.render();
}
let U_t = 0;
function loop(t) {
  requestAnimationFrame(loop); const raw = t - last; last = t; if (paused || screen === 'load' || document.hidden) return; const dt = Math.min(.05, raw / 1000); step(dt);
  // résolution adaptée à la puissance du téléphone
  if (raw < 200) { ft = ft * .95 + raw * .05; if (++ftN > 80) { ftN = 0; const mx = Math.min(q.dpr, devicePixelRatio || 1); let n = dpr; if (ft > 24) n = Math.max(.75, dpr * .86); else if (ft < 17.6 && dpr < mx && warm++ > 2) { n = Math.min(mx, dpr * 1.07); } if (Math.abs(n - dpr) > .02) { if (n < dpr) warm = -8; dpr = n; fit(); } if (ft > 26 && n <= .8) world.grass.count = Math.max(4000, world.grass.count * .8 | 0); game.furOk = ft < 21; } }
}
async function boot() {
  const bar = $('bar').firstChild, av = (v, t) => { bar.style.width = v * 100 + '%'; if (t) $('lt').textContent = t; };
  try { eng = new Engine($('c')); } catch (e) { showErr('Ce navigateur ne permet pas la 3D (WebGL). Essayez avec Safari ou Chrome à jour.'); return; }
  audio.on = !store.get('mute', false); sndIcon(); av(.08); await loadTextures(); av(.2, 'On plante les chênes et les bouleaux…'); await wait(20); world = new World(eng, q);
  await world.build((v) => av(.2 + v * .6)); av(.84, 'On lâche les chiens…'); await wait(20);
  const pm = new THREE.PMREMGenerator(eng.r), ss = new THREE.Scene(); let envT = null; world.onMood = () => { const p = world.skyM.parent; ss.add(world.skyM); const t = pm.fromScene(ss, .02, .1, 900); p.add(world.skyM); eng.r.setRenderTarget(null); setEnv(t.texture); if (game) { game.brassMat.envMap = t.texture; game.bullet.material.envMap = t.texture; } envT?.dispose(); envT = t; };
  game = new Game(eng, world, ui); game.furOk = true; game.fini = FINIS[prog.s.fin]; mi = store.get('mid', null); mi = mi ? HUNTS.findIndex((h) => h.id === mi) : -1; if (!ORD.includes(mi)) mi = HUNTS.findIndex((h) => h.id === 'ruee'); fam = famDe(HUNTS[mi]); hi = store.get('h', 0) % 3; game.sel = hi; makeIcons(); makeIcons(ICO_OI); Object.assign(ICO, ICO_OI); av(.92); fit(); addEventListener('resize', fit); await wait(20); game.title(); game.updateTitle(.01); eng.render(); av(1); window.__ok = true; scores.init({ store }); scores.usage('ouverture'); await wait(250); show('title'); last = performance.now();
  window.__g = { game, eng, world, step, ui, THREE, play, toArms, toChoose, toHunts, toHub, toTab, results, prog, toCarnet, HUNTS, set: (a, b) => { mi = a; hi = b; } }; if (!Q.has('test')) requestAnimationFrame(loop);
}
boot().catch((e) => { console.error(e); showErr('Le jeu n’a pas pu démarrer : ' + e.message); });
