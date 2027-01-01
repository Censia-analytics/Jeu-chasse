// Tous les sons sont synthétisés : aucun fichier audio.
let A = null, master, wet, sfx, amb, mus, noiseB, rev;
const now = () => A.currentTime, rnd = (a, b) => a + Math.random() * (b - a);
const clamp01 = (x) => Math.max(0, Math.min(1, x)), SAT = Float32Array.from({ length: 1025 }, (_, i) => Math.tanh((i / 512 - 1) * 1.6) / Math.tanh(1.6));
// un caractère par calibre. claque : hauteur du claquement ; sec : sa force ; souffle, corps : hauteur du souffle et du coup ; gras : saturation ; long : durée ; lourd : seconde poussée
const TIR = {
  c243: { claque: 5200, sec: 1.15, souffle: 6200, corps: 210, gras: .75, long: .55, lourd: 0, salle: .7, vol: .78, echo: [[.30, .30, 1900, .5]] },
  c7: { claque: 3700, sec: 1, souffle: 4600, corps: 160, gras: 1, long: .85, lourd: 0, salle: 1, vol: .95, echo: [[.34, .48, 1400, .9], [.78, .26, 800, 1.2]] },
  c300: { claque: 4300, sec: 1.5, souffle: 5400, corps: 150, gras: 1.5, long: 1, lourd: .2, salle: 1.2, vol: 1.08, echo: [[.30, .62, 1700, 1.0], [.66, .42, 1100, 1.2], [1.15, .20, 700, 1.3]] },
  c93: { claque: 2100, sec: .55, souffle: 2500, corps: 118, gras: 1.5, long: 1.25, lourd: .5, salle: 1.1, vol: 1.0, echo: [[.40, .55, 850, 1.2], [.92, .34, 520, 1.5]] },
  // les fusils : moins de claquement, plus de souffle et de poitrine
  p12: { claque: 1500, sec: .55, souffle: 2300, corps: 132, gras: 1.7, long: .95, lourd: .35, salle: 1, vol: .98, echo: [[.36, .50, 900, .9], [.82, .26, 560, 1.2]] },
  p16: { claque: 1700, sec: .58, souffle: 2600, corps: 146, gras: 1.5, long: .85, lourd: .2, salle: .95, vol: .93, echo: [[.35, .44, 1000, .8], [.8, .2, 620, 1.1]] },
  p20: { claque: 2100, sec: .66, souffle: 3100, corps: 164, gras: 1.25, long: .72, lourd: 0, salle: .9, vol: .88, echo: [[.33, .38, 1200, .7]] },
  p28: { claque: 2600, sec: .74, souffle: 3700, corps: 186, gras: 1.05, long: .6, lourd: 0, salle: .8, vol: .82, echo: [[.32, .30, 1400, .6]] },
  p410: { claque: 3300, sec: .85, souffle: 4600, corps: 220, gras: .8, long: .45, lourd: 0, salle: .65, vol: .72, echo: [[.30, .22, 1700, .45]] },
  c470: { claque: 1900, sec: .8, souffle: 2400, corps: 84, gras: 2.5, long: 1.7, lourd: 1, salle: 1.5, vol: 1.02, echo: [[.38, .85, 800, 1.6], [.95, .6, 560, 2.0], [1.7, .4, 400, 2.4]] },
  c600: { claque: 1500, sec: .8, souffle: 2000, corps: 72, gras: 2.8, long: 2.0, lourd: 1, salle: 1.7, vol: 1.05, echo: [[.38, .95, 700, 1.9], [1.0, .75, 480, 2.3], [1.8, .5, 340, 2.7], [2.8, .3, 260, 3]] },
  c375: { claque: 2700, sec: 1.05, souffle: 3000, corps: 96, gras: 2.3, long: 1.6, lourd: 1, salle: 1.7, vol: 1.0, echo: [[.36, .85, 1000, 1.5], [.85, .65, 700, 1.8], [1.5, .45, 480, 2.2], [2.4, .25, 340, 2.6]] },
};
export const audio = {
  on: true, listenerYaw: 0,
  start() {
    if (A) { A.resume?.(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return; try { A = new C(); } catch { return; }
    const comp = A.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = .002; comp.release.value = .22; comp.connect(A.destination);
    master = A.createGain(); master.gain.value = this.on ? .9 : 0; master.connect(comp);
    const n = A.sampleRate * 3; noiseB = A.createBuffer(1, n, A.sampleRate); const d = noiseB.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // réverbération de sous-bois : premières réflexions espacées puis traîne sourde
    const L = Math.floor(A.sampleRate * 3.2), ir = A.createBuffer(2, L, A.sampleRate); for (let c = 0; c < 2; c++) { const q = ir.getChannelData(c); let lp = 0; for (let i = 0; i < L; i++) { const t = i / A.sampleRate; lp += ((Math.random() * 2 - 1) - lp) * Math.max(.04, .5 - t * .22); q[i] = lp * Math.exp(-t * 1.9) * .9; } for (let k = 0; k < 9; k++) { const p = Math.floor(rnd(.05, .75) * A.sampleRate); for (let j = 0; j < 500; j++) q[p + j] += (Math.random() * 2 - 1) * Math.exp(-j / 130) * .6 * (1 - k / 12); } }
    rev = A.createConvolver(); rev.buffer = ir; wet = A.createGain(); wet.gain.value = .55; rev.connect(wet); wet.connect(master);
    sfx = A.createGain(); sfx.connect(master); amb = A.createGain(); amb.gain.value = .9; amb.connect(master); mus = A.createGain(); mus.gain.value = .5; mus.connect(master); const ms = A.createGain(); ms.gain.value = .5; mus.connect(ms); ms.connect(rev);
    this.wind();
  },
  mute(v) { this.on = !v; if (master) master.gain.setTargetAtTime(v ? 0 : .9, now(), .05); },
  pause(v) { if (A) v ? A.suspend() : A.resume(); },
  /** nœud de sortie placé dans l'espace : az en radians par rapport au regard, d en mètres */
  out(az = null, d = 0, send = .3, vol = 1) {
    const g = A.createGain(); let att = 1; if (d) att = 1 / (1 + d / 26); g.gain.value = att * vol; let e = g;
    if (az !== null) { const p = A.createStereoPanner(); p.pan.value = Math.sin(az) * .9; const lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.max(700, 14000 / (1 + d / 28)) * (Math.cos(az) < 0 ? .6 : 1); g.connect(lp); lp.connect(p); e = p; }
    e.connect(sfx); const s = A.createGain(); s.gain.value = send * (d ? Math.min(2.4, 1 + d / 50) : 1); e.connect(s); s.connect(rev); return g;
  },
  noise(o, t, dur, type, f0, f1, vol, q = 1, atk = .002) { const s = A.createBufferSource(); s.buffer = noiseB; s.loop = true; s.playbackRate.value = rnd(.9, 1.1); const f = A.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur); const g = A.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(f); f.connect(g); g.connect(o); s.start(t, Math.random() * 2); s.stop(t + dur + .05); },
  tone(o, t, dur, type, f0, f1, vol, atk = .004) { const s = A.createOscillator(); s.type = type; s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur); const g = A.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(g); g.connect(o); s.start(t); s.stop(t + dur + .05); return s; },
  /** Coup de feu. k : calibre (voir TIR) ; loin : arme d'un voisin ; arme : mécanique ; dbl : canons courts de l'express */
  shot(k = 'c7', az = null, d = 0, arme = '', dbl = false, sil = 0) {
    if (!A) return; if (sil) return this.etouffe(k, sil, dbl); const T = TIR[k] || TIR.c7, t = now(), vol = (d ? .9 : 1.1) * T.vol, o = this.out(az, d, (d ? 1.2 : 1.1) * T.salle, vol), g = A.createGain(), sat = A.createWaveShaper(); g.gain.value = T.gras; sat.curve = SAT; sat.oversample = '2x'; const hp = A.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = T.lourd >= .5 ? 125 : 80; hp.Q.value = .5; g.connect(sat); sat.connect(hp); hp.connect(o); // les tout petits haut-parleurs vivent au-dessus de 200 Hz : le grave leur arrive par ses harmoniques
    const f = dbl ? 1.12 : arme === 'aymar' ? 1.06 : 1, L = T.long * (dbl ? .9 : 1);
    // claquement sec de la balle, puis souffle de la bouche, puis coup de poitrine
    this.noise(o, t, .012 + .010 * T.sec, 'highpass', T.claque * f, T.claque * .5, 1.7 * T.sec, .6, .0004); this.noise(o, t + .006, .07, 'bandpass', T.claque * .62, T.claque * .22, .9 * T.sec, .8, .0008);
    this.noise(g, t, .20 * L, 'lowpass', T.souffle * f, 180, 1.25, .8, .001); this.noise(g, t + .010, .62 * L, 'lowpass', T.souffle * .20, 75, .75, .7, .004);
    this.tone(g, t, .22 * L, 'triangle', T.corps * 1.9 * f, T.corps * .55, 1.0, .001); this.tone(g, t + .004, .38 * L, 'sine', T.corps * f, T.corps * .30, 1.2, .002);
    this.tone(g, t, .16 * L, 'sawtooth', T.corps * 3.1 * f, T.corps * 1.1, .30, .0015);
    if (T.lourd) { // deuxième poussée, grave et longue
      this.tone(g, t + .045, .75, 'triangle', T.corps * 1.15, 38, 1.0 * T.lourd, .012); this.noise(g, t + .05, .95, 'lowpass', 760, 110, 1.15 * T.lourd, .9, .02); this.noise(o, t + .10, 1.9, 'lowpass', 260, 60, .9 * T.lourd, .8, .10); this.tone(o, t + .02, .5, 'triangle', 262, 208, .34 * T.lourd, .004);
    }
    // l'écho revient des lisières, plus long et plus sourd avec les gros calibres
    T.echo.forEach(([dt, v, fr, dur], i) => { const e = this.out(az === null ? (i % 2 ? .8 : -.8) + rnd(-.3, .3) : az, 60, 1.8, .85 * vol); this.noise(e, t + dt * rnd(.95, 1.05), dur, 'lowpass', fr, 95, v, .7, .03 + .03 * i); });
  },
  /** coup de feu au silencieux : un souffle court, le claquement de la balle au loin, et le métal qui travaille */
  etouffe(k, sil, dbl) {
    const T = TIR[k] || TIR.c7, t = now(), o = this.out(null, 0, .5, .85 * T.vol * (.55 + sil)), g = A.createGain(); g.gain.value = .8 + .8 * sil; g.connect(o);
    this.noise(g, t, .07 + .05 * sil, 'lowpass', 1500 + 1800 * sil, 260, 1.5, .8, .002); this.noise(g, t + .012, .20 + .16 * sil, 'bandpass', 620, 240, .8, .7, .006);
    this.tone(g, t, .11, 'triangle', T.corps * 1.6, T.corps * .6, .9, .001); this.tone(g, t + .003, .18, 'sine', T.corps, T.corps * .4, .8, .002);
    this.noise(o, t + .028, .016, 'highpass', 4200, 2600, .55 * sil + .15, .7, .0004); this.noise(o, t + .05, .03, 'bandpass', 3100, 2300, .30, 6, .001);
    const e = this.out(-.5, 60, 1.6, .30 * sil * T.vol); this.noise(e, t + .22, .7, 'lowpass', 900, 140, .7, .7, .05);
  },
  /** une pièce se monte : elle glisse, se verrouille, puis tinte ; or : plus la pièce est belle, plus le tintement est riche */
  monte(n = 0) { if (!A) return; const t = now(), o = this.out(null, 0, .16, .95); this.noise(o, t, .10, 'bandpass', 2600, 4200, .30, 3, .02); this.noise(o, t + .11, .04, 'bandpass', 1900, 1200, 1.3, 4, .0008); this.tone(o, t + .11, .07, 'square', 420, 250, .16, .0008); this.noise(o, t + .19, .03, 'bandpass', 3300, 2500, .8, 6, .0006); this.tone(o, t + .11, .16, 'sine', 120, 62, .7, .001); for (let i = 0; i <= n; i++) this.tone(o, t + .22 + i * .065, .5, 'sine', [1046, 1318, 1568, 2093, 2637, 3136][Math.min(5, i)], [1046, 1318, 1568, 2093, 2637, 3136][Math.min(5, i)], .10, .002); },
  /** une poignée de louis d'or */
  louis(n = 4) { if (!A) return; const t = now(), o = this.out(null, 0, .12, .6); for (let i = 0; i < n; i++) { const f = 3400 + (i * 733) % 1500; this.tone(o, t + i * .055, .14, 'triangle', f, f * .985, .16, .0008); this.tone(o, t + i * .055, .09, 'sine', f * 1.52, f * 1.5, .08, .0008); } },
  bolt(k, m = 1) { if (!A) return; const t = now(), o = this.out(null, 0, .12, .65 + .15 * m); const c = (dt, f, v) => { dt *= m; f /= m * m; this.noise(o, t + dt, .035, 'bandpass', f, f * .7, v, 5, .0008); this.tone(o, t + dt, .03, 'square', f * .52, f * .4, v * .10, .0005); };
    if (k === 'aymar') { c(.03, 3000, .7); c(.09, 2200, .8); } else if (k === 'thibault') { c(.16, 2700, .7); this.noise(o, t + .20, .09, 'bandpass', 3600, 4800, .14, 3, .02); c(.33, 2300, .9); c(.37, 3500, .4); } else { c(.22, 2100, .8); this.noise(o, t + .28, .14, 'bandpass', 2800, 4200, .16, 3, .03); c(.45, 1800, .7); this.noise(o, t + .62, .13, 'bandpass', 4200, 2600, .16, 3, .03); c(.78, 2000, .9); c(.88, 3000, .5); }
    this.tone(o, t + (k === 'aymar' ? .5 : .62), .25, 'triangle', 5200, 4900, .05); this.tone(o, t + (k === 'aymar' ? .62 : .8), .16, 'triangle', 5600, 5300, .035); },
  /** la pompe : le fût recule, puis revient */
  pompe() { if (!A) return; const t = now(), o = this.out(null, 0, .14, .95); for (const [d, f] of [[0, 1500], [.13, 2100]]) { this.noise(o, t + d, .055, 'bandpass', f, f * .6, 1.5, 3, .001); this.noise(o, t + d + .035, .03, 'bandpass', f * 1.7, f * 1.2, .9, 5, .0008); this.tone(o, t + d, .05, 'square', f * .22, f * .15, .16, .001); } },
  load() { if (!A) return; const t = now(), o = this.out(null, 0, .1, .7); for (let i = 0; i < 3; i++) this.noise(o, t + .1 + i * .24, .05, 'bandpass', 1500 + i * 150, 1100, .6, 4); this.noise(o, t + .95, .05, 'bandpass', 2300, 1700, 1, 4); },
  /** charger un fusil : ouverture, étuis, cartouches, fermeture ; ou les cartouches une à une dans le magasin */
  charge(dbl, n, dur) { if (!A) return; const t = now(), o = this.out(null, 0, .1, .85), c = (d, f, v) => { this.noise(o, t + d, .045, 'bandpass', f, f * .62, v, 4, .001); this.tone(o, t + d, .04, 'triangle', f * .16, f * .10, v * .35, .001); };
    if (dbl) { c(dur * .06, 2100, .9); c(dur * .18, 3300, .5); c(dur * .50, 1500, .8); c(dur * .57, 1650, .8); c(dur * .87, 1250, 1.5); c(dur * .885, 2700, 1.1); } else { for (let i = 0; i < n; i++) { const d = dur * (.10 + .80 * (i + .58) / n); c(d, 1500 + i * 120, .9); c(d + .05, 2600, .6); } c(dur * .95, 2300, 1); } },
  dry() { if (!A) return; const o = this.out(null, 0, .05, .7); this.noise(o, now(), .03, 'bandpass', 3200, 2500, .7, 6); },
  /** corps lourd qui retombe : v de 0 à 1 */
  thud(az, d, v = 1, big = false) { if (!A) return; const t = now(), o = this.out(az, d * .6, .5, 1.5 * v), k = big ? .8 : 1.15; this.tone(o, t, .26, 'sine', 105 * k, 34 * k, 1.5, .003); this.noise(o, t, .13, 'lowpass', 1100 * k, 140, 1.1, .7); this.noise(o, t + .03, .42, 'bandpass', 3200, 1300, .32, .7, .03); },
  /** la balle arrive : claquement mat, plus ou moins sourd selon la zone */
  smack(az, d, zone, q = 1, p = 1) {
    if (!A) return; const t = now() + Math.min(.12, d / 900), k = clamp01(.55 + .3 * p), o = this.out(az, d * (q ? .32 : .5), q ? .5 : .8, (q ? 1.7 + .25 * q : 1.0) * (.75 + .3 * k)), os = zone === 'tete' || zone === 'epaule' || zone === 'colonne' || zone === 'patte';
    if (os) { this.noise(o, t, .045, 'bandpass', 3400, 1500, 1.7, 2.2, .0006); this.tone(o, t, .07, 'triangle', 700, 240, .7, .0008); }
    if (!q) { this.noise(o, t, .20, 'lowpass', 560, 90, 1.5, 1); this.tone(o, t, .22, 'sine', 100, 42, 1.0, .003); return; } // mou et sourd
    // pleine cible : un claquement net, puis le poids
    this.noise(o, t, .022, 'bandpass', 2600, 1300, 1.8, 1.3, .0005); this.noise(o, t, .15, 'lowpass', 1500, 120, 1.7, .9, .001); this.tone(o, t, .24 + .1 * p, 'triangle', 230 - 40 * p, 48, 1.5, .001); if (q > 1) { this.tone(o, t + .055, .30, 'triangle', 150, 44, 1.5, .002); this.noise(o, t + .055, .16, 'lowpass', 900, 110, 1.2, .8, .002); }
  },
  /** enchaînement : la phrase monte d'un cran à chaque animal */
  chain(n) { if (!A) return; const t = now(); this.tone(this.out(null, 0, .2, .8), t, .3, 'sine', 90, 40, .7 + .08 * Math.min(4, n), .003); },
  rumble(az, d) { if (!A) return; const o = this.out(az, d * .5, .4, 1.2), t = now(); for (let i = 0; i < 46; i++) { const q = t + i * .085 + rnd(0, .05); this.tone(o, q, .10, 'sine', rnd(60, 95), 32, .5 * Math.sin(Math.PI * (i + 1) / 48), .003); } this.noise(o, t, 4, 'lowpass', 240, 160, .35, .7, 1.2); },
  slideOff(az, d) { if (!A) return; const o = this.out(az, d * .6, .4, 1); this.noise(o, now(), .9, 'bandpass', 2600, 700, .4, .6, .05); },
  impact(kind, az, d) { if (!A) return; const t = now(), o = this.out(az, d, .6, 1.5); if (kind === 'flesh') { this.noise(o, t, .03, 'bandpass', 2400, 1200, 1.4, 1.2, .0008); this.noise(o, t, .16, 'lowpass', 1100, 110, 1.6, .8); this.tone(o, t, .24, 'sine', 150, 42, 1.7, .002); } else if (kind === 'wood') { this.noise(o, t, .07, 'bandpass', 1100, 500, 1.6, 2); this.tone(o, t, .09, 'triangle', 420, 210, .8); } else if (kind === 'water') { this.noise(o, t, .5, 'bandpass', 700, 2600, .9, 1, .01); } else { this.noise(o, t, .16, 'lowpass', 1500, 250, 1, .6); } },
  whizz() { if (!A) return; const t = now(), o = this.out(null, 0, .5, .5); this.noise(o, t, 1.5, 'bandpass', 420, 1500, .35, 2.5, .4); this.tone(o, t, 1.3, 'sine', 70, 46, .7, .1); },
  step(az, d, big, soft) { if (!A || d > 85) return; const t = now(), o = this.out(az, d, .2, big ? 1.0 : .55); this.noise(o, t, rnd(.05, .11), 'bandpass', soft ? 900 : rnd(1800, 3600), 700, soft ? .25 : .42, .8, .004); if (big) this.tone(o, t, .09, 'sine', 90, 44, .8, .002); },
  crack(az, d) { if (!A) return; const t = now(), o = this.out(az, d, .7, 1.3); for (let i = 0; i < 3; i++) this.noise(o, t + i * rnd(.05, .15), .03, 'bandpass', rnd(1500, 3200), 900, .8, 3, .0007); },
  voice(o, t, dur, f0, f1, formants, vol, buzz = .5) { const s = A.createOscillator(), n = A.createBufferSource(); s.type = 'sawtooth'; s.frequency.setValueAtTime(f0, t); s.frequency.linearRampToValueAtTime(f0 * 1.15, t + dur * .25); s.frequency.exponentialRampToValueAtTime(f1, t + dur); n.buffer = noiseB; n.loop = true; const ng = A.createGain(); ng.gain.value = buzz; n.connect(ng); const g = A.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .12); g.gain.setValueAtTime(vol, t + dur * .5); g.gain.exponentialRampToValueAtTime(.0001, t + dur); for (const [f, q, v] of formants) { const b = A.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; const h = A.createGain(); h.gain.value = v; s.connect(b); ng.connect(b); b.connect(h); h.connect(g); } g.connect(o); s.start(t); n.start(t, Math.random()); s.stop(t + dur + .05); n.stop(t + dur + .05); },
  bark(az, d, p = 1) { if (!A) return; const o = this.out(az, d, .9, 1.7), t = now(), n = 1 + (Math.random() * 3 | 0); for (let i = 0; i < n; i++) this.voice(o, t + i * rnd(.24, .36), rnd(.13, .22), 430 * p * rnd(.92, 1.1), 250 * p, [[700 * p, 4, 1.2], [1350 * p, 5, .9], [2600, 6, .35]], 1.1, .35); if (Math.random() < .3) this.voice(o, t + n * .33, .75, 380 * p, 300 * p, [[620 * p, 4, 1], [1150 * p, 5, .8]], .9, .2); },
  shout(az, d) { if (!A) return; const o = this.out(az, d, 1.2, 1.7), t = now(), p = rnd(.9, 1.15), v = [[[600, 7, 1], [1050, 8, .8], [2500, 9, .3]], [[430, 7, 1], [820, 8, .6], [2400, 9, .2]]]; if (Math.random() < .5) { this.voice(o, t, .2, 190 * p, 170 * p, v[1], 1, .12); this.voice(o, t + .34, .2, 195 * p, 170 * p, v[1], 1, .12); } else { this.voice(o, t, .28, 180 * p, 215 * p, v[0], 1, .12); this.voice(o, t + .3, .55, 235 * p, 170 * p, v[0], 1, .12); } if (Math.random() < .5) for (let i = 0; i < 4; i++) this.noise(o, t + 1 + i * .3, .05, 'bandpass', 900, 600, 1.1, 4, .001); },
  grunt(az, d) { if (!A) return; const o = this.out(az, d, .4, 1.6), t = now(); for (let i = 0; i < 3; i++) this.voice(o, t + i * rnd(.15, .26), .13, 85 * rnd(.9, 1.1), 65, [[260, 3, 1.4], [620, 4, .8]], 1.2, .8); },
  roe(az, d) { if (!A) return; this.voice(this.out(az, d, .8, 1.5), now(), .28, 380, 210, [[800, 3, 1], [1600, 4, .7]], 1, .6); },
  brame(az, d) { if (!A) return; const o = this.out(az, d, 1.8, 1.8), t = now(); this.voice(o, t, 2.4, 140, 92, [[420, 3, 1.3], [900, 4, .8], [1900, 6, .25]], 1, .5); this.voice(o, t + 2.7, .5, 115, 85, [[380, 3, 1.2], [820, 4, .7]], .9, .6); this.voice(o, t + 3.4, .45, 112, 82, [[380, 3, 1.2], [820, 4, .7]], .8, .6); },
  heart() { if (!A) return; const t = now(), o = this.out(null, 0, 0, .55); this.tone(o, t, .13, 'sine', 62, 40, 1); this.tone(o, t + .17, .12, 'sine', 54, 36, .75); },
  breath(i) { if (!A) return; this.noise(this.out(null, 0, .05, .35), now(), i ? .5 : .8, 'bandpass', i ? 900 : 1500, i ? 1700 : 500, .22, 1.2, .16); },
  tick() { if (!A) return; const o = this.out(null, 0, .08, .5); this.noise(o, now(), .03, 'bandpass', 1900, 1300, .5, 4, .001); this.tone(o, now(), .05, 'triangle', 520, 380, .16); },
  ok() { if (!A) return; const t = now(); [587, 880].forEach((f, i) => this.tone(this.out(null, 0, .3, .5), t + i * .09, .5, 'triangle', f, f, .25)); },
  bad() { if (!A) return; const o = this.out(null, 0, .2, .5), t = now(); this.tone(o, t, .35, 'sawtooth', 165, 150, .28); this.tone(o, t, .35, 'sawtooth', 175, 156, .28); },
  splash(az, d) { if (!A) return; this.noise(this.out(az, d, .4, 1), now(), .35, 'bandpass', 900, 2800, .6, .9, .02); },
  // ---- trompe de chasse en ré : harmoniques naturelles
  horn(notes, t0 = 0, vol = .5, bus = mus, det = 0) {
    if (!A) return 0; let t = now() + .05 + t0; const beat = .19;
    for (const [f, l] of notes) { const dur = l * beat; if (f) { const g = A.createGain(), lp = A.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 1.1; lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(f * 5.5, t + .05); lp.frequency.setTargetAtTime(f * 3.6, t + .07, .12); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(vol, t + .035); g.gain.setTargetAtTime(vol * .72, t + .06, .1); g.gain.setTargetAtTime(.0001, t + dur * .9, .035);
      for (const [m, v, d] of [['sawtooth', .5, det], ['sawtooth', .35, det + 7], ['square', .14, det - 4]]) { const s = A.createOscillator(); s.type = m; s.frequency.setValueAtTime(f * .97, t); s.frequency.linearRampToValueAtTime(f, t + .035); s.detune.value = d; if (l >= 4) { const vb = A.createOscillator(), vg = A.createGain(); vb.frequency.value = 5.6; vg.gain.setValueAtTime(0, t); vg.gain.linearRampToValueAtTime(f * .011, t + .35); vb.connect(vg); vg.connect(s.frequency); vb.start(t); vb.stop(t + dur + .3); } const q = A.createGain(); q.gain.value = v; s.connect(q); q.connect(lp); s.start(t); s.stop(t + dur + .3); } lp.connect(g); g.connect(bus); } t += dur; }
    return t - now();
  },
  signal(k, far = false) { if (!A || k === 'vue') return; const D = 293.66, F = 369.99, a = 440, d = 587.33, e = 659.25, f = 739.99, S = { debut: [[a, 1], [a, 1], [d, 4], [0, 1], [a, 1], [a, 1], [d, 2], [f, 5]], fin: [[d, 6], [0, 1], [d, 6], [0, 1], [a, 7]], vue: [[d, 1], [d, 1], [f, 1], [d, 1], [f, 3]] }; const o = far ? this.out(rnd(-.4, .4), 60, 1.6, 1.4) : mus; this.horn(S[k], 0, far ? .5 : .34, o); },
  honneurs() { if (!A) return; const F = 369.99, a = 440, d = 587.33, e = 659.25, f = 739.99, g = 783.99, h = 880, D = 293.66;
    const m1 = [[a, 1], [d, 2], [d, 1], [d, 2], [e, 1], [f, 3], [d, 2], [f, 1], [h, 3], [f, 2], [d, 1], [e, 3], [a, 3], [d, 2], [d, 1], [d, 2], [e, 1], [f, 2], [g, 1], [h, 3], [f, 2], [e, 1], [d, 6]], m2 = [[F, 1], [a, 2], [a, 1], [a, 2], [a, 1], [d, 3], [a, 2], [d, 1], [f, 3], [d, 2], [a, 1], [a, 3], [F, 3], [a, 2], [a, 1], [a, 2], [a, 1], [d, 2], [e, 1], [f, 3], [d, 2], [a, 1], [a, 6]], b = [[0, 1], [D, 6], [D, 6], [D, 6], [D / 2 * 1.5, 6], [D, 6], [D, 6], [D, 6]];
    this.horn(m1, 0, .30, mus, 0); this.horn(m2, 0, .20, mus, 5); this.horn(b, 0, .16, mus, -5); },
  theme() { // nappe et appels lointains de l'écran titre
    if (!A || this._th) return; this._th = true; const ch = [[146.83, 220, 293.66, 369.99], [123.47, 185, 293.66, 440], [98, 196, 293.66, 493.88], [110, 220, 329.63, 440]]; let i = 0; const go = () => { if (!this._th) return; const t = now() + .05; for (const f of ch[i % 4]) for (const dt of [-5, 4]) { const s = A.createOscillator(), g = A.createGain(), l = A.createBiquadFilter(); s.type = 'sawtooth'; s.frequency.value = f; s.detune.value = dt; l.type = 'lowpass'; l.frequency.setValueAtTime(240, t); l.frequency.linearRampToValueAtTime(760, t + 3); l.frequency.linearRampToValueAtTime(260, t + 7.4); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.055, t + 2.4); g.gain.linearRampToValueAtTime(.0001, t + 7.6); s.connect(l); l.connect(g); g.connect(mus); s.start(t); s.stop(t + 7.7); }
      if (i % 2 === 1) { const o = this.out(rnd(-.6, .6), 45, 1.8, 1.5), a = 440, d = 587.33, f = 739.99, e = 659.25; this.horn(i % 4 === 1 ? [[a, 2], [d, 4], [f, 2], [e, 4], [d, 8]] : [[d, 2], [f, 4], [a, 2], [d, 8]], 1.2, .34, o); } i++; this._tt = setTimeout(go, 6100); }; go(); },
  stopTheme() { this._th = false; clearTimeout(this._tt); },
  wind() { const s = A.createBufferSource(); s.buffer = noiseB; s.loop = true; const f = A.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; const g = A.createGain(); g.gain.value = .05; const l = A.createOscillator(), lg = A.createGain(); l.frequency.value = .09; lg.gain.value = .025; l.connect(lg); lg.connect(g.gain); s.connect(f); f.connect(g); g.connect(amb); s.start(); l.start();
    const s2 = A.createBufferSource(); s2.buffer = noiseB; s2.loop = true; s2.playbackRate.value = .8; const f2 = A.createBiquadFilter(); f2.type = 'bandpass'; f2.frequency.value = 3400; f2.Q.value = .6; const g2 = A.createGain(); g2.gain.value = .009; const l2 = A.createOscillator(), lg2 = A.createGain(); l2.frequency.value = .13; lg2.gain.value = .006; l2.connect(lg2); lg2.connect(g2.gain); s2.connect(f2); f2.connect(g2); g2.connect(amb); s2.start(); l2.start(); this._bird = 1; },
  birds(dt, snow) { if (!A) return; this._bird -= dt; if (this._bird > 0) return; this._bird = rnd(1.2, snow ? 9 : 4.5); const az = rnd(-3, 3), d = rnd(18, 60), o = this.out(az, d, .9, .8), t = now(), r = Math.random();
    if (snow || r < .2) { for (let i = 0; i < 3; i++) this.voice(o, t + i * .42, .28, 520, 440, [[1100, 5, 1], [1700, 6, .9]], .8, .7); } // corneille
    else if (r < .55) { let q = t; for (let i = 0; i < 9; i++) { const f = rnd(2600, 5600), l = rnd(.05, .16); this.tone(o, q, l, 'sine', f, f * rnd(.75, 1.3), .20, .01); q += l * rnd(.8, 1.4); } } // rouge-gorge
    else if (r < .8) { const f = rnd(4200, 5000); for (let i = 0; i < 5; i++) { this.tone(o, t + i * .24, .08, 'sine', f, f * .98, .22, .008); this.tone(o, t + i * .24 + .11, .08, 'sine', f * .78, f * .76, .2, .008); } } // mésange
    else for (let i = 0; i < 2; i++) this.noise(o, t + i * .3, .22, 'bandpass', 2600, 1700, .8, 3, .02); }, // geai
};
// Choix de Guillaume : ni cris d'animaux, ni voix, ni ambiance, ni musique. Restent les tirs, les impacts, les chutes, les pas et la trompe de début et de fin.
for (const k of ['wind', 'birds', 'bark', 'shout', 'grunt', 'roe', 'brame', 'breath', 'heart', 'crack', 'theme', 'honneurs', 'bad']) audio[k] = () => {};
