// Tableau des scores par mode, nom du joueur et statistiques d'utilisation.
// Sans base joignable (hors ligne, page claude.ai), tout se replie sur les scores du téléphone.
import { URL_BASE, CLE, JEU } from './scores-config.js';

const NIV = { facile: 'Facile', normal: 'Normal', difficile: 'Difficile' }, QUOI = { ouverture: 'ouverture', 'partie lancée': 'lancee', 'partie finie': 'finie', 'partie quittée': 'quittee' };
let store = { get: (k, d) => d, set() {} }, base = { url: URL_BASE, cle: CLE };
const cache = {}, vues = new WeakMap();   // vues : dernier dessin demandé pour chaque élément

const uuid = () => crypto.randomUUID?.() ?? '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
const nombre = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u202f');
const net = (t) => t.replace(/[\u0000-\u001f\u007f<>\u200b-\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16).trim();
const rangTxt = (r) => (r === 1 ? '1er' : `${r}e`);
/** petit constructeur d'éléments : les noms des joueurs passent toujours par textContent */
const el = (tag, cl, txt, ...enf) => { const e = document.createElement(tag); if (cl) e.className = cl; if (txt != null) e.textContent = txt; e.append(...enf); return e; };
const nom = () => store.get('nom', '');
function moi() { let a = store.get('appareil', ''); if (!a) { a = uuid(); store.set('appareil', a); } return a; }

async function appel(fn, corps, keepalive = false) {
  if (!base.url || !base.cle) throw new Error('pas de base');
  const c = new AbortController(), t = setTimeout(() => c.abort(), 8000);
  try {
    const r = await fetch(`${base.url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { apikey: base.cle, 'Content-Type': 'application/json' }, body: JSON.stringify(corps), signal: c.signal, keepalive });
    if (!r.ok) { const e = new Error(`base ${r.status}`); e.refus = r.status >= 400 && r.status < 500 && ![401, 403, 404, 408, 429].includes(r.status); throw e; }
    const t2 = await r.text(); return t2 ? JSON.parse(t2) : null;
  } finally { clearTimeout(t); }
}

// ---------- scores du téléphone et envois en attente
function garder(p) {
  if (p.exclu || !p.score) return;
  const L = store.get('scores', {}), l = (L[p.mode] ||= []).filter((x) => x.id !== p.id);
  l.push({ id: p.id, nom: p.nom || '', score: p.score, medaille: p.infos.medaille, niveau: p.infos.niveau, detail: p.infos.detail });
  const par = new Map(); for (const x of l.sort((a, b) => b.score - a.score)) { const k = x.nom.toLowerCase(); if (!par.has(k)) par.set(k, x); }
  L[p.mode] = [...par.values()].slice(0, 20); store.set('scores', L);
}
function local(mode) {
  const n = nom().toLowerCase(), l = (store.get('scores', {})[mode] || []).slice(), vieux = store.get('best', {})[mode] || 0;
  if (vieux && !l.some((x) => x.score >= vieux)) l.push({ nom: '', score: vieux });   // records d'avant le tableau
  return { local: true, total: l.length, lignes: l.sort((a, b) => b.score - a.score).map((x, i) => ({ ...x, nom: x.nom || 'Sans nom', rang: i + 1, moi: x.nom.toLowerCase() === n })) };
}
const envoi = (p) => appel('battue_fin', { p_partie: p.id, p_appareil: moi(), p_mode: p.mode, p_score: p.score, p_nom: p.nom || null, p_infos: p.infos });
async function envoyer(p) {
  store.set('attente', [...store.get('attente', []).filter((x) => x.id !== p.id), p].slice(-30));
  const retirer = () => store.set('attente', store.get('attente', []).filter((x) => x.id !== p.id || (x.nom || '') !== (p.nom || '')));
  try { const r = await envoi(p); retirer(); delete cache[p.mode]; return r; } catch (e) { if (e.refus) retirer(); throw e; }
}
let videe = null;
/** renvoie les parties jouées hors ligne ; une seule tentative à la fois, arrêt au premier échec réseau */
const vider = () => (videe ??= (async () => { for (const p of store.get('attente', [])) { try { await envoyer(p); } catch (e) { if (!e.refus) break; } } })().finally(() => { videe = null; }));

async function lire(mode, frais) {
  const c = cache[mode]; if (c && !frais && Date.now() - c.t < 30000) return c.v;
  try { const v = await appel('battue_tableau', { p_mode: mode, p_appareil: moi(), p_nom: nom() || null, p_n: 100 }); cache[mode] = { t: Date.now(), v }; return v; } catch { return local(mode); }
}

// ---------- dessin
const CSS = `
.sc{font-size:16px;line-height:1.2}.sc-l{list-style:none;margin:0;padding:0;display:grid;gap:3px}
.sc-l li{display:grid;grid-template-columns:30px minmax(0,1fr) auto;gap:8px;align-items:center;min-height:30px;padding:3px 10px 3px 6px;border-radius:5px;background:rgba(246,241,230,.08)}
.sc-l li>i{font:400 17px/1 'Young Serif',Georgia,serif;text-align:center;color:var(--dim)}.sc-l li>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700}.sc-l li>span small{font-weight:500;color:var(--dim);font-size:14px;margin-left:7px}
.sc-l li>b{font-variant-numeric:tabular-nums;font-weight:800}.sc-l .r1>i{color:#ffce54}.sc-l .r2>i{color:#dfe5ea}.sc-l .r3>i{color:#e09a62}.sc-l .moi{background:rgba(255,106,31,.26);box-shadow:inset 3px 0 var(--or)}
.sc-l.g li{min-height:42px;font-size:17px}.sc-l.g{gap:4px}.sc .saut{margin-top:8px}
.sc-n{color:var(--dim);font-size:15px;margin:6px 0 0}.sc a{color:var(--ink);text-underline-offset:3px;pointer-events:auto}
.sc-f{display:flex;gap:8px;margin:0}.sc-f input{flex:1;min-width:0;min-height:46px;padding:0 12px;font:700 17px 'Alegreya Sans',system-ui,sans-serif;color:var(--ink);background:rgba(10,16,11,.6);border:1px solid rgba(246,241,230,.4);border-radius:6px;user-select:text;-webkit-user-select:text;touch-action:manipulation;pointer-events:auto}
.sc-f input::placeholder{color:var(--dim)}.sc-f input:focus{outline:2px solid var(--or);outline-offset:1px}.sc-f button{min-height:46px;padding:0 16px;border-radius:6px;background:var(--ink);color:#14190f;font-weight:800;pointer-events:auto}
.sc-r{display:flex;align-items:center;gap:10px;min-height:46px}.sc-r p{flex:1;min-width:0;margin:0}.sc-r b{color:#ffce54;font-weight:800}.sc-r button{min-height:44px;padding:0 6px;text-decoration:underline;text-underline-offset:3px;font-weight:700;flex:none;pointer-events:auto}`;
function style() { if (document.getElementById('sc-css')) return; const s = el('style', '', CSS); s.id = 'sc-css'; document.head.append(s); }
function ligne(x, saut) {
  const n = el('span', '', x.nom), d = [x.detail || '', NIV[x.niveau] || ''].filter(Boolean).join(', ');
  if (d) n.append(el('small', '', d));
  return el('li', `${x.rang < 4 ? `r${x.rang}` : ''} ${x.moi ? 'moi' : ''} ${saut ? 'saut' : ''}`, null, el('i', '', x.rang), n, el('b', '', nombre(x.score)));
}
function liste(lignes, cl = '') { let av = 0; const ul = el('ol', `sc-l ${cl}`); for (const x of lignes) { ul.append(ligne(x, x.rang > av + 1 && av)); av = x.rang; } return ul; }
function noteLocale() {
  const p = el('p', 'sc-n', 'Scores de ce téléphone. ');
  if (base.url && !location.href.startsWith(JEU) && navigator.onLine !== false) { const a = el('a', '', 'Jouer avec le tableau commun'); a.href = JEU; a.target = '_blank'; a.rel = 'noopener'; p.append(a); }
  return p;
}
/** dessine tout de suite ce qu'on a, puis l'état à jour, sauf si l'élément sert déjà à autre chose */
async function dessiner(e, mode, rendu) {
  style(); const jeton = {}; vues.set(e, jeton);
  e.replaceChildren(rendu(cache[mode]?.v || null)); const v = await lire(mode); if (vues.get(e) === jeton) e.replaceChildren(rendu(v));
}

export function init(o = {}) {
  if (o.store) store = o.store; if (o.base) base = o.base;
  try { style(); vider(); addEventListener('online', vider); } catch { /* le jeu passe avant */ }
}

/** petit tableau : les premiers, et le joueur s'il est plus bas */
export function carte(e, mode, n = 3) {
  return dessiner(e, mode, (v) => {
    const d = el('div', 'sc'); if (!v) { d.append(el('p', 'sc-n', 'Lecture du tableau…')); return d; }
    if (!v.lignes.length) { d.append(el('p', 'sc-n', 'Personne au tableau. La première place est à prendre.')); return d; }
    const h = v.lignes.filter((x) => x.rang <= n), m = v.lignes.find((x) => x.moi && x.rang > n); d.append(liste(m ? [...h, m] : h)); return d;
  });
}

/** tableau entier, à placer dans un conteneur qui défile */
export function complet(e, mode) {
  return dessiner(e, mode, (v) => {
    const d = el('div', 'sc'); if (!v) { d.append(el('p', 'sc-n', 'Lecture du tableau…')); return d; }
    d.append(v.lignes.length ? liste(v.lignes, 'g') : el('p', 'sc-n', 'Personne au tableau. La première place est à prendre.'));
    if (v.local) d.append(noteLocale()); else if (v.total > 3) d.append(el('p', 'sc-n', `${nombre(v.total)} joueurs classés`)); return d;
  });
}

/** fin de partie : envoie le score, demande le nom la première fois, affiche le rang */
export function fin(e, o) {
  style(); const jeton = {}; vues.set(e, jeton); const vif = () => vues.get(e) === jeton;
  const ent = (x) => (Number.isFinite(x) ? Math.round(x) : null);
  const p = { id: uuid(), mode: o.mode, score: Math.max(0, Math.round(o.score || 0)), nom: nom(), exclu: !!o.exclu, infos: { medaille: o.medaille || null, niveau: o.niveau || null, chasseur: o.chasseur || null, detail: o.detail || (o.vague ? `Vague ${Math.round(o.vague)}` : null), vague: ent(o.vague) || null, prises: ent(o.prises), duree: ent(o.duree), exclu: !!o.exclu } };
  garder(p);
  if (p.exclu || !p.score) { e.replaceChildren(); return envoyer(p).catch(() => {}); }
  const rang = (r) => {
    const d = el('div', 'sc sc-r'), t = el('p');
    if (r) { t.append(el('b', '', `${rangTxt(r.rang)} sur ${nombre(r.total)}`)); if (r.meilleur > p.score) t.append(`, ton record reste ${nombre(r.meilleur)}`); else t.append(`, ${p.nom}`); } else t.append(`Score gardé pour ${p.nom}`);
    const b = el('button', '', 'Changer de nom'); b.type = 'button'; b.onclick = () => e.replaceChildren(saisie()); d.append(t, b); return d;
  };
  const poster = async () => {
    if (p.nom) e.replaceChildren(el('div', 'sc sc-r', null, el('p', '', 'Score envoyé au tableau…')));
    const no = p.nom; let r = null; try { r = await envoyer({ ...p }); } catch { /* gardé, renvoyé plus tard */ }
    if (vif() && no && no === p.nom) e.replaceChildren(rang(r));
  };
  const saisie = () => {
    const f = el('form', 'sc sc-f'), i = el('input'), b = el('button', '', 'Inscrire'); b.type = 'submit';
    Object.assign(i, { type: 'text', maxLength: 16, value: p.nom, placeholder: 'Ton nom pour le tableau', autocomplete: 'off', spellcheck: false, enterKeyHint: 'done' }); i.setAttribute('autocapitalize', 'words'); i.setAttribute('aria-label', 'Ton nom pour le tableau');
    for (const k of ['keydown', 'keyup', 'pointerdown', 'touchstart']) i.addEventListener(k, (ev) => ev.stopPropagation(), { passive: true });
    // le clavier de l'iPhone décale la page : on la remet en place en partant
    i.addEventListener('blur', () => setTimeout(() => scrollTo(0, 0), 60));
    f.onsubmit = async (ev) => { ev.preventDefault(); const n = net(i.value); if (!n) { i.focus(); return; } i.blur(); if (n === p.nom) { poster(); return; } p.nom = n; store.set('nom', n); delete cache[p.mode]; garder(p); await premier; poster(); };
    f.append(i, b); return f;
  };
  let premier = Promise.resolve();
  if (p.nom) return poster();
  e.replaceChildren(saisie()); premier = envoyer({ ...p }).catch(() => {}); return premier;
}

export function usage(quoi, d = {}) {
  try { const { mode = null, ...reste } = d || {}, k = Object.keys(reste).length; appel('battue_usage', { p_appareil: moi(), p_quoi: QUOI[quoi] || quoi, p_mode: mode, p_details: k ? reste : null }, true).catch(() => {}); } catch { /* sans effet sur le jeu */ }
}
