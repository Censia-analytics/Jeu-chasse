// La Sologne : clairière, layon, étang, forêt de chênes, bouleaux et pins, ciel et saisons.
import * as THREE from 'three';
import TREES from './data-trees.js';
import TEX from './data-textures.js';
import { U, patch, NOISE, FOGFN, b64, rng, clamp, lerp, smooth } from './fx.js';

const V3 = THREE.Vector3, C = (r, g, b) => new THREE.Color(r, g, b);
// Trois lieux : chacun a son relief, sa lisière, ses arbres, son sol. « REL » est le lieu courant.
export let lieu = 'sologne', EYE = 4.75, TZ = -21; // hauteur des yeux au poste, profondeur du tableau de chasse
export const POND = { x: -34, z: -37, rx: 17, rz: 10.5, y: -.62 };
const wob = (x, z) => 3.4 * Math.sin(x * .071 + 1.3) + 2.2 * Math.sin(x * .173 + z * .09) + 1.6 * Math.sin(z * .21 - x * .05);
export const alleeX = (z) => 13 + (z + 60) * -.045;
const pondD = (x, z) => Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) + .07 * Math.sin(Math.atan2(z - POND.z, x - POND.x) * 3 + 1);
export const inPond = (x, z, m = 1) => pondD(x, z) < m;
const pathZ = (x) => -15.5 + 2.2 * Math.sin(x * .055);
/** versant d'en face : profondeur depuis le fond du ravin */
const versant = (x, z) => -z + x * x * .0011 + 3.5 * Math.sin(x * .031 + 1) - 17;
const RELIEF = {
  sologne: {
    eye: 4.75, tz: -21, box: [-80, -110, 160, 160], pond: { x: -34, z: -37, rx: 17, rz: 10.5, y: -.62 },
    h(x, z) { let h = .55 * Math.sin(x * .043 + .6) * Math.sin(z * .051) + .22 * Math.sin(x * .13 + z * .11) + .08 * Math.sin(x * .41) * Math.sin(z * .37); const o = openness(x, z); if (o < 0) h += Math.min(.5, -o * .06); const d = pondD(x, z); h = lerp(POND.y - 1.1, h, smooth(.72, 1.35, d)); return h * smooth(2, 12, Math.hypot(x, z)); },
    open(x, z) { const w = wob(x, z), cl = Math.min(94 - Math.abs(x) + w * .5, 63 + z + w, 9 - z + w * .3), al = z < -40 && z > -250 ? 5.2 - Math.abs(x - alleeX(z)) + w * .12 : -99; return Math.max(cl, al); },
  },
  monteria: {
    eye: 1.72, tz: 8, box: [-105, -150, 210, 185], pond: null,
    h(x, z) {
      const t = -z, s0 = versant(x, z), s = s0 > 0 ? s0 * s0 / (s0 + 7) : 0, up = s < 78 ? s : 78 + 16 * (1 - Math.exp(-(s - 78) / 16)) - Math.max(0, s - 112) * .5, k = smooth(4, 34, s);
      let h = -6.5 * smooth(3, 17, t + x * x * .0004) + .44 * up + k * (2.3 * Math.sin(x * .082 + 1.7 + z * .018) + .9 * Math.sin(x * .19 + z * .07) + .5 * Math.sin(z * .23 + x * .05)) + .16 * Math.sin(x * .37 + z * .3) * smooth(3, 14, t);
      if (z > 20) h += (z - 20) * .32; return h * smooth(1.5, 7, Math.max(t, Math.abs(x) - 9, z - 18));
    },
    open(x, z) { if (z > -14) return 6; const c = Math.abs(x - 16 - 5 * Math.sin(z * .04)); return Math.max(5.5 * (Math.sin(x * .052 + z * .071) + Math.sin(x * .113 - z * .045 + 2) + .6 * Math.sin(z * .17 + x * .03)) + 4.5, 6.5 - c); },
  },
  savane: {
    eye: 4.4, tz: -21, box: [-105, -140, 210, 180], pond: { x: 17, z: -45, rx: 19, rz: 9.5, y: -.55 },
    h(x, z) { let h = .7 * Math.sin(x * .026 + .6) * Math.sin(z * .031 + .4) + .2 * Math.sin(x * .11 + z * .09) + .06 * Math.sin(x * .37) * Math.sin(z * .33); h += smooth(-95, -190, z) * 3; const d = pondD(x, z); h = lerp(POND.y - 1.0, h, smooth(.74, 1.5, d)); return h * smooth(2, 12, Math.hypot(x, z)); },
    open(x, z) { const w = wob(x, z); return Math.min(100 - Math.abs(x) + w, 76 + z + w * 1.2, 24 - z); },
  },
};
/** Étoile forestière : trois allées droites partent du mirador. */
const RAIS = [-.56, 0, .56].map((a) => [Math.sin(a), -Math.cos(a)]);
export const allee3 = (x, z) => { let m = 99; for (const [a, b] of RAIS) if (x * a + z * b > 0) m = Math.min(m, Math.abs(x * b - z * a)); return m; };
RELIEF.layon = {
  eye: 4.75, tz: -21, box: [-90, -130, 180, 170], pond: null,
  h(x, z) { const d = allee3(x, z); return (.5 * Math.sin(x * .04 + .6) * Math.sin(z * .045) + .10 * Math.sin(x * .3) * Math.sin(z * .27) + .35 * smooth(4, 6.6, d) - .28 * Math.exp(-((d - 5) ** 2) * 1.6)) * smooth(4, 13, Math.hypot(x, z)); },
  open(x, z) { const w = wob(x, z), r = Math.hypot(x, z); return Math.max(10.5 - r + w * .15, r < 190 ? 5.4 - allee3(x, z) + w * .07 : -99); },
};
/** Blocs de maïs laissés sur pied : [x0, x1, z0, z1] */
export const MAIS = { plaine: [[13, 40, -29, -21], [-66, -26, -57, -47], [18, 70, -92, -82]], champ: [[-30, 30, -62, -22]] };
export const dansMais = (x, z) => (MAIS[lieu] || []).some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
RELIEF.plaine = {
  eye: 4.75, tz: -21, box: [-135, -165, 270, 200], pond: null,
  h(x, z) { return (1.0 * Math.sin(x * .021 + .8) * Math.sin(z * .026 + .5) + .10 * Math.sin(x * .16 + z * .12) + .028 * Math.max(0, -z - 18)) * smooth(3, 16, Math.hypot(x, z)); },
  open(x, z) { const w = wob(x, z); return Math.min(128 - Math.abs(x) + w, 132 + z + w, 26 - z); },
};
RELIEF.champ = RELIEF.plaine; // la même plaine, avec un grand champ de maïs au milieu
/** La haute montagne : un épaulement, un vallon profond, et en face un versant de vires et de barres rocheuses. Le relief est lu sur une grille, la même que le maillage : rien ne flotte dans la lunette. */
const bn = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), q = (m, n) => { const t = Math.sin(m * 127.1 + n * 311.7) * 43758.5453; return t - Math.floor(t); }; return lerp(lerp(q(i, j), q(i + 1, j), a), lerp(q(i, j + 1), q(i + 1, j + 1), a), b); };
export const GRILLE = { x0: -231, z0: -552, nx: 220, nz: 290, p: 2.1, H: null };
function brut(x, z) {
  const t = -z, R = Math.hypot(x, z), t2 = t + x * x * .0015 + 26 * (bn(x * .013 + 3, .5) - .5), u = clamp((t2 - 146) / 330); let r = 176 * Math.pow(u, 1.06) * (.88 + .28 * bn(x * .011 + 7, 2.5));
  const cou = Math.pow(Math.abs(2 * bn(x * .019 + 4, t * .004 + 2) - 1), .8); r += u * 44 * (cou - .5) + u * 20 * (bn(x * .045 + 1, t * .016) - .5); // éperons et couloirs
  const k = smooth(.30, .68, bn(x * .016 + 11, t * .011 + 3)), pas = 25, q = (r + 58 * bn(x * .011 + 2, t * .006 + 5) + 9 * bn(x * .05, t * .03)) / pas, f = q - Math.floor(q), st = r + (smooth(.46, .92, f) - f) * pas; r = lerp(r, st, (.22 + .62 * k) * smooth(.01, .08, u)); r += u * 2.6 * (bn(x * .085, t * .085) - .5) * 2 - Math.max(0, t2 - 482) * .8;
  let y = -64 * smooth(2.5, 112, t + x * x * .0009) + r + (bn(x * .05 + 9, z * .05) - .5) * 5 * smooth(9, 30, R) + (bn(x * .2, z * .2) - .5) * .7 * smooth(5, 12, R); if (z > 18) y += (z - 18) * .4; return y;
}
RELIEF.montagne = {
  eye: 1.75, tz: 8, box: [-231, -552, 462, 609], pond: null,
  h(x, z) { const G = GRILLE; if (!G.H) { G.H = new Float32Array((G.nx + 1) * (G.nz + 1)); for (let j = 0; j <= G.nz; j++) for (let i = 0; i <= G.nx; i++) G.H[j * (G.nx + 1) + i] = brut(G.x0 + i * G.p, G.z0 + j * G.p); } const a = clamp((x - G.x0) / G.p, 0, G.nx - .001), b = clamp((z - G.z0) / G.p, 0, G.nz - .001), i = a | 0, j = b | 0, u = a - i, v = b - j, k = j * (G.nx + 1) + i, H = G.H, A = H[k], D = H[k + 1], B = H[k + G.nx + 1], E = H[k + G.nx + 2]; return u + v <= 1 ? A + u * (D - A) + v * (B - A) : E + (1 - u) * (B - E) + (1 - v) * (D - E); },
  open() { return 6; },
};
/** Un grand étang bordé de roseaux, au milieu des bois. */
RELIEF.etang = {
  eye: 1.9, tz: 10, box: [-100, -140, 200, 180], pond: { x: 0, z: -36, rx: 40, rz: 25, y: -.62 },
  h(x, z) { let h = .35 * Math.sin(x * .05 + .6) * Math.sin(z * .06) + .10 * Math.sin(x * .31) * Math.sin(z * .27); const o = openness(x, z); if (o < 0) h += Math.min(1.2, -o * .08); const d = pondD(x, z); h = lerp(POND.y - 1.1, h, smooth(.86, 1.16, d)); return h * smooth(1.5, 7, Math.hypot(x, z)) + smooth(6, 1.5, Math.hypot(x, z)) * .25; },
  open(x, z) { const w = wob(x, z); return Math.min(66 - Math.abs(x) + w, 76 + z + w * .8, 22 - z); },
};
let REL = RELIEF.sologne;
export function setLieu(n) { lieu = n; REL = RELIEF[n]; EYE = REL.eye; TZ = REL.tz; U.uFogD.value.w = 0; Object.assign(POND, REL.pond || { x: 9999, z: 9999, rx: 1, rz: 1, y: -99 }); U.uShadeBox.value.set(...REL.box); }
/** distance signée à la lisière : positif à découvert, négatif sous bois */
export const openness = (x, z) => REL.open(x, z);
export const height = (x, z) => REL.h(x, z);
/** pente du sol : [dh/dx, dh/dz] */
export const slope = (x, z) => [(REL.h(x + .6, z) - REL.h(x - .6, z)) / 1.2, (REL.h(x, z + .6) - REL.h(x, z - .6)) / 1.2];

// ---------- ambiances
export const MOODS = {
  aube: { az: -24, alt: 10, sun: C(3.6, 2.05, 1.05), sky: C(.50, .55, .70), gnd: C(.30, .22, .15), hemi: 1.25, zen: C(.16, .25, .46), hor: C(.95, .66, .48), fog: C(.50, .45, .46), fogSun: C(1.5, .82, .38), fd: [.0026, .030, .55], cloud: .45, expo: 1.12, sat: 1.08, con: 1.16, lift: [.012, .01, .03], gain: [1.02, 1, .97], rays: 1.0, wind: .5, leaf: 1, motes: 1 },
  matin: { az: 52, alt: 27, sun: C(4.3, 3.45, 2.35), sky: C(.62, .76, 1.0), gnd: C(.36, .29, .18), hemi: 1.45, zen: C(.10, .26, .62), hor: C(.62, .74, .88), fog: C(.40, .52, .66), fogSun: C(.55, .42, .26), fd: [.0011, .0035, .35], cloud: .55, expo: 1.05, sat: 1.12, con: 1.14, lift: [.0, .006, .02], gain: [1.02, 1, .97], rays: .30, wind: 1, leaf: 1.4, motes: .7 },
  soir: { az: 20, alt: 7, sun: C(4.2, 1.75, .62), sky: C(.44, .40, .60), gnd: C(.30, .18, .12), hemi: 1.15, zen: C(.10, .13, .34), hor: C(1.35, .58, .24), fog: C(.42, .30, .32), fogSun: C(1.9, .75, .22), fd: [.0022, .017, .50], cloud: .75, expo: 1.12, sat: 1.08, con: 1.16, lift: [.015, .004, .035], gain: [1.03, .99, .96], rays: 1.0, wind: .6, leaf: .8, motes: 1 },
  neige: { az: -48, alt: 17, sun: C(3.3, 2.65, 2.05), sky: C(.66, .76, .95), gnd: C(.50, .52, .58), hemi: 1.35, zen: C(.22, .36, .62), hor: C(.82, .80, .82), fog: C(.60, .64, .70), fogSun: C(.75, .55, .36), fd: [.0026, .008, .35], cloud: .7, expo: .92, sat: 1.0, con: 1.14, lift: [.0, .008, .025], gain: [.99, 1, 1.03], rays: .6, wind: .5, leaf: 0, motes: 0, snow: 1 },
};

MOODS.perso = { ...MOODS.matin, az: 142, alt: 24, sun: C(4.4, 3.3, 2.2), hemi: 1.5, fogSun: C(.3, .22, .14), fog: C(.42, .50, .60), fd: [.0030, .012, .4], cloud: .5, expo: 1.0, motes: 0 };
MOODS.titre = { ...MOODS.aube, fd: [.0022, .014, .62], fogSun: C(1.25, .70, .33), expo: 1.02, con: 1.2 };
MOODS.nuit = { az: 38, alt: 5, sun: C(.7, .42, .36), sky: C(.30, .36, .58), gnd: C(.16, .12, .11), hemi: .95, zen: C(.018, .035, .11), hor: C(.42, .20, .16), fog: C(.075, .080, .125), fogSun: C(.42, .16, .07), fd: [.0040, .020, .45], cloud: .7, expo: 1.28, sat: 1.06, con: 1.08, lift: [.0, .004, .02], gain: [1.02, 1, .98], rays: .3, wind: .4, leaf: .5, motes: 0 };
MOODS.layon = { ...MOODS.matin, lieu: 'layon', az: 30, alt: 38, hemi: 1.95, expo: 1.12, fd: [.0022, .004, .4] };
MOODS.plaine = { ...MOODS.matin, lieu: 'plaine', az: -58, alt: 21, sun: C(4.5, 3.2, 1.85), hor: C(.72, .74, .80), fog: C(.50, .55, .62), fogSun: C(.60, .40, .20), fd: [.0013, .0008, .3], cloud: .42, leaf: .15, motes: .5 };
MOODS.lune = { ...MOODS.nuit, az: 48, alt: 34, sun: C(1.25, 1.55, 2.15), sky: C(.34, .46, .78), gnd: C(.16, .18, .24), hemi: 1.5, zen: C(.02, .05, .15), hor: C(.13, .20, .36), fog: C(.10, .16, .27), fogSun: C(.22, .32, .50), fd: [.0024, .008, .40], expo: 1.25 };
// soleil dans le dos du tireur, lumière dorée : on voit le moindre poil
MOODS.juste = { ...MOODS.plaine, az: 142, alt: 21, sun: C(4.5, 3.5, 2.35), sky: C(.58, .70, .96), gnd: C(.38, .28, .16), hemi: 1.45, hor: C(.98, .80, .62), fog: C(.46, .46, .50), fogSun: C(.70, .46, .24), fd: [.0010, .0010, .3], cloud: .5 };
MOODS.plainesoir = { ...MOODS.plaine, az: -38, alt: 9, sun: C(4.6, 2.0, .75), sky: C(.48, .44, .62), gnd: C(.34, .20, .12), hemi: 1.3, zen: C(.10, .14, .36), hor: C(1.30, .60, .28), fog: C(.46, .34, .34), fogSun: C(1.6, .66, .22), fd: [.0018, .0016, .3], cloud: .7, expo: 1.1 };
MOODS.champ = { ...MOODS.plaine, lieu: 'champ', az: 64, alt: 26 };
MOODS.mais = { ...MOODS.nuit, lieu: 'champ', az: 48, alt: 34, sun: C(1.25, 1.5, 2.0), sky: C(.36, .46, .74), gnd: C(.2, .19, .2), hemi: 1.7, zen: C(.02, .05, .15), hor: C(.13, .20, .36), fog: C(.10, .15, .25), fogSun: C(.22, .32, .50), fd: [.0018, .002, .3], expo: 1.6 };
MOODS.orage = { ...MOODS.soir, az: 34, alt: 12, sun: C(2.6, 1.5, .9), sky: C(.42, .46, .58), gnd: C(.22, .17, .13), hemi: 1.25, zen: C(.07, .09, .15), hor: C(.55, .36, .28), fog: C(.30, .29, .33), fogSun: C(.9, .40, .18), fd: [.0045, .012, .5], cloud: .97, expo: 1.15, sat: .92, con: 1.2, rays: .7, wind: 1.7 };
MOODS.nuitneige = { ...MOODS.nuit, snow: 1, leaf: 0, hor: C(.30, .24, .28), fog: C(.10, .12, .18), expo: 1.1 };

// Montería : le versant est éclairé de côté, dans le dos du poste
MOODS.sierra = { lieu: 'monteria', az: 104, alt: 26, sun: C(4.5, 3.5, 2.35), sky: C(.60, .74, 1.0), gnd: C(.44, .34, .20), hemi: 1.4, zen: C(.07, .22, .60), hor: C(.60, .74, .92), fog: C(.44, .56, .72), fogSun: C(.40, .30, .18), fd: [.0016, .0006, .05], cloud: .42, expo: 1.0, sat: 1.12, con: 1.14, lift: [.0, .006, .02], gain: [1.03, 1, .96], rays: .1, wind: .9, leaf: 0, motes: .4 };
MOODS.sierrasoir = { ...MOODS.sierra, az: 80, alt: 19, sun: C(5.0, 3.05, 1.6), sky: C(.50, .50, .72), gnd: C(.36, .23, .14), hemi: 1.45, zen: C(.10, .16, .42), hor: C(1.15, .66, .38), fog: C(.52, .40, .42), fogSun: C(1.1, .50, .20), fd: [.0021, .0012, .06], cloud: .62, expo: 1.08, rays: .5, motes: .9 };
MOODS.nuitsierra = { ...MOODS.nuit, lieu: 'monteria', az: 60, fd: [.0030, .001, .05], leaf: 0 };
MOODS.savaneaube = { lieu: 'savane', az: -20, alt: 9, sun: C(4.1, 2.1, .95), sky: C(.52, .50, .62), gnd: C(.40, .27, .15), hemi: 1.25, zen: C(.16, .24, .46), hor: C(1.05, .64, .36), fog: C(.50, .40, .34), fogSun: C(1.1, .56, .22), fd: [.0019, .006, .40], cloud: .35, expo: 1.06, sat: 1.1, con: 1.14, lift: [.012, .006, .02], gain: [1.04, 1, .95], rays: 1, wind: .6, leaf: 0, motes: 1 };
MOODS.savanejour = { lieu: 'savane', az: 70, alt: 36, sun: C(4.7, 3.9, 2.8), sky: C(.62, .74, .96), gnd: C(.50, .38, .22), hemi: 1.45, zen: C(.08, .24, .60), hor: C(.74, .78, .82), fog: C(.60, .62, .62), fogSun: C(.40, .30, .16), fd: [.0016, .0022, .35], cloud: .5, expo: .96, sat: 1.1, con: 1.14, lift: [.0, .004, .012], gain: [1.03, 1, .95], rays: .1, wind: 1, leaf: 0, motes: .5 };
MOODS.savanesoir = { ...MOODS.savaneaube, az: 64, alt: 8, sun: C(4.4, 1.6, .5), sky: C(.46, .36, .50), gnd: C(.40, .24, .15), hemi: 1.5, zen: C(.12, .11, .30), hor: C(1.15, .46, .17), fog: C(.40, .26, .23), fogSun: C(1.05, .40, .12), fd: [.0017, .004, .40], cloud: .7, expo: .98, rays: .55 };
MOODS.savaneor = { ...MOODS.savanejour, az: 74, alt: 21, sun: C(5.2, 3.5, 1.9), sky: C(.58, .64, .80), gnd: C(.56, .38, .20), hemi: 1.5, zen: C(.10, .22, .50), hor: C(.98, .76, .52), fog: C(.62, .52, .42), fogSun: C(.70, .42, .18) };
MOODS.nuitsavane = { ...MOODS.nuit, lieu: 'savane', leaf: 0 };

MOODS.montagne = { lieu: 'montagne', az: -72, alt: 27, sun: C(4.6, 3.7, 2.55), sky: C(.62, .78, 1.05), gnd: C(.36, .34, .28), hemi: 1.45, zen: C(.045, .17, .52), hor: C(.55, .72, .95), fog: C(.42, .56, .76), fogSun: C(.42, .32, .20), fd: [.00062, .0001, .02], cloud: .40, expo: 1.0, sat: 1.12, con: 1.14, lift: [.0, .006, .022], gain: [1.02, 1, .98], rays: .1, wind: 1, leaf: 0, motes: 0 };
MOODS.nuitmontagne = { ...MOODS.nuit, lieu: 'montagne', az: 60, fd: [.0012, .0001, .02], leaf: 0 };
MOODS.etang = { ...MOODS.aube, lieu: 'etang', az: 146, alt: 17, fd: [.0022, .010, .45], expo: 1.14, plume: 1, rays: 0, fogSun: C(.42, .28, .15) };
MOODS.passee = { ...MOODS.soir, lieu: 'etang', az: 152, alt: 10, sun: C(4.0, 1.5, .5), hor: C(1.55, .66, .26), fd: [.0021, .010, .45], cloud: .62, expo: 1.18, rays: .8, plume: 1, rays: 0, fogSun: C(.42, .28, .15) };
MOODS.plaineplume = { ...MOODS.plaine, az: -140, alt: 26, plume: 1, rays: 0, fogSun: C(.42, .28, .15) };
MOODS.bois = { ...MOODS.matin, az: -138, alt: 32, hemi: 1.7, expo: 1.1, plume: 1, rays: 0, fogSun: C(.42, .28, .15) };
MOODS.palombe = { ...MOODS.matin, az: 128, alt: 24, sun: C(4.6, 3.1, 1.7), fd: [.0012, .0040, .10], cloud: .48, plume: 1, rays: 0, fogSun: C(.42, .28, .15) };

const tex = {};
function load(k, srgb = true, rep = true) {
  if (tex[k]) return tex[k];
  const t = tex[k] = new THREE.Texture(); const im = new Image();
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  t.userData.p = new Promise((ok, ko) => { im.onload = () => { t.image = im; t.needsUpdate = true; ok(); }; im.onerror = ko; }); im.src = TEX[k]; return t;
}
export const loadTextures = () => { ['litter', 'grass', 'sand', 'cards', 'leaf_oak', 'leaf_aspen', 'leaf_pine', 'bark_oak', 'bark_birch', 'bark_pine'].forEach((k) => load(k, true, !/leaf|cards/.test(k))); ['litterN', 'bark_oak_n', 'bark_pine_n', 'bark_birch_n'].forEach((k) => load(k, false)); return Promise.all(Object.values(tex).map((t) => t.userData.p)); };
export const getTex = (k) => tex[k];

// ---------- arbres
function treeGeo(d) {
  const dec = (m, leaf) => {
    const g = new THREE.BufferGeometry(), q = new Uint16Array(b64(m.p)), P = new Float32Array(m.nv * 3); for (let i = 0; i < P.length; i++) P[i] = m.o[i % 3] + q[i] / 65535 * m.s;
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); const uv = new Uint8Array(b64(m.uv)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(b64(m.i)), 1));
    if (!leaf) { const n8 = new Int8Array(b64(m.n)), n = new Float32Array(P.length); for (let i = 0; i < n.length; i++) n[i] = n8[i] / 127; g.setAttribute('normal', new THREE.BufferAttribute(n, 3)); }
    return g;
  };
  const b = dec(d.b), l = dec(d.l, 1), P = l.attributes.position.array, n = P.length / 3; let cx = 0, cy = 0, cz = 0, top = 0, bot = 1e9;
  for (let i = 0; i < n; i++) { cx += P[i * 3]; cy += P[i * 3 + 1]; cz += P[i * 3 + 2]; top = Math.max(top, P[i * 3 + 1]); bot = Math.min(bot, P[i * 3 + 1]); } cx /= n; cy /= n; cz /= n;
  let R = 0; for (let i = 0; i < n; i++) R = Math.max(R, Math.hypot(P[i * 3] - cx, P[i * 3 + 2] - cz));
  const N = new Float32Array(n * 3), A = new Float32Array(n);
  for (let q = 0; q < n; q += 4) { // un quadrilatère = une grappe de feuilles
    let ax = 0, ay = 0, az = 0; for (let k = 0; k < 4; k++) { ax += P[(q + k) * 3] / 4; ay += P[(q + k) * 3 + 1] / 4; az += P[(q + k) * 3 + 2] / 4; }
    let nx = (ax - cx) / R, ny = (ay - cy) / ((top - bot) * .5) + .25, nz = (az - cz) / R; const L = Math.hypot(nx, ny, nz) || 1, ao = clamp(.30 + .75 * Math.min(L, 1) * (.72 + .28 * (ay - bot) / (top - bot)));
    for (let k = 0; k < 4; k++) { const i = q + k; N[i * 3] = nx / L; N[i * 3 + 1] = ny / L; N[i * 3 + 2] = nz / L; A[i] = ao; }
  }
  l.setAttribute('normal', new THREE.BufferAttribute(N, 3)); l.setAttribute('ao', new THREE.BufferAttribute(A, 1));
  return { bark: b, leaf: l, h: top, r: R, d };
}
const SWAY = `float swA=uWind*(transformed.y*transformed.y)*.00042;
#ifdef USE_INSTANCING
float swP=instanceMatrix[3].x*.31+instanceMatrix[3].z*.23;
#else
float swP=0.;
#endif
transformed.x+=swA*(sin(uTime*.9+swP)+.5*sin(uTime*2.1+swP*2.));transformed.z+=swA*.7*cos(uTime*.8+swP);`;
const SNOWN = 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96),uSnow*smoothstep(.15,.6,vWN.y+(vn(vWP.xz*3.+vWP.y*2.)-.5)*.5)';
const GRIS = 'diffuseColor.rgb=vec3(pow(dot(diffuseColor.rgb/max(vColor,vec3(.01)),vec3(.4,.4,.2)),.7))*vColor;';
const leafMat = (t, o = {}) => patch(new THREE.MeshLambertMaterial({ map: load(t), alphaTest: .42, side: THREE.DoubleSide, alphaToCoverage: true }), {
  key: 'leaf' + t + !!o.gris, vpars: 'attribute float ao;varying float vAo;varying vec3 vWN;', vnormal: '#ifdef USE_INSTANCING\nvWN=normalize(mat3(instanceMatrix)*normal);\n#else\nvWN=normal;\n#endif', vert: `vAo=ao;${SWAY}
   transformed+=normal*.05*uWind*sin(uTime*2.6+position.x*3.+position.y*2.+swP)*(1.-uv.y*.3);`,
  fpars: 'varying float vAo;varying vec3 vWN;',
  color: `${o.gris ? GRIS : ''}float lv=vn(vWP.xz*.9+vWP.y*1.3);diffuseColor.rgb*=vAo*(.62+.7*lv);${t === 'leaf_pine' ? 'diffuseColor.rgb*=vec3(.62,.70,.62);' + SNOWN + '*.85);' : o.gris ? '' : 'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.25,.80,.5),smoothstep(.45,.9,vn(vWP.zy*.6+vWP.x)));' + SNOWN + '*.5);'}`,
  normal: 'normal=normalize((viewMatrix*vec4(vWN,0.)).xyz);',
  out: `{vec3 vd=normalize(vWP-cameraPosition);float bk=pow(max(dot(vd,uSun),0.),4.);outgoingLight+=diffuseColor.rgb*uFogSun*bk*vAo*${t === 'leaf_pine' ? '.35' : '1.15'};}`, shade: false,
});
const barkMat = (k) => patch(new THREE.MeshLambertMaterial({ map: load('bark_' + k) }), {
  key: 'bark' + k, vpars: 'varying vec3 vWN;varying vec2 vB;', vnormal: '#ifdef USE_INSTANCING\nvWN=normalize(mat3(instanceMatrix)*normal);\n#else\nvWN=normal;\n#endif', vert: `vB=vec2(uv.x,position.y*${k === 'birch' ? '.55' : '.30'}+uv.y*.02);${SWAY}`, fpars: 'varying vec3 vWN;varying vec2 vB;',
  color: `diffuseColor.rgb=texture2D(map,vB*vec2(${k === 'birch' ? '1.' : '2.'},1.)).rgb;${k === 'pine' ? 'diffuseColor.rgb=mix(diffuseColor.rgb*.85,diffuseColor.rgb*vec3(1.9,1.05,.62),smoothstep(5.,11.,vWP.y));' : ''}
   ${k === 'birch' ? 'diffuseColor.rgb*=mix(.55,1.25,smoothstep(0.,2.5,vWP.y));' : k === 'oak' ? 'diffuseColor.rgb*=mix(vec3(.75,.95,.55),vec3(1.),smoothstep(0.,2.2,vWP.y));' : ''}
   diffuseColor.rgb*=smoothstep(-.4,1.2,vWP.y)*.6+.4;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96),uSnow*smoothstep(.2,.75,vWN.y+.75*dot(vWN.xz,vec2(-.6,-.5))+(vn(vWP.xy*5.)-.5)*.6)*.9);`,
  out: '{vec3 vd=normalize(vWP-cameraPosition);float rim=pow(clamp(1.-abs(dot(vd,normalize(vWN))),0.,1.),3.)*pow(max(dot(vd,uSun),0.),2.);outgoingLight+=diffuseColor.rgb*uFogSun*rim*1.6;}',
});
/** Branches coniques : liste de [points, rayon0, rayon1] */
function tubes(list, seg = 7) {
  const P = [], N = [], UV = [], I = []; for (const [pts, r0, r1] of list) {
    const n = pts.length, b0 = P.length / 3; let u = new V3(1, 0, 0), dist = 0; for (let i = 0; i < n; i++) { const p = pts[i], t = (pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)])).normalize(); if (i) dist += p.distanceTo(pts[i - 1]); u.addScaledVector(t, -u.dot(t)); if (u.lengthSq() < .01) u.set(0, 0, 1).addScaledVector(t, -t.z); u.normalize(); const w = t.clone().cross(u), k = i / (n - 1), r = typeof r1 === 'function' ? r1(k) : lerp(r0, r1, k); for (let j = 0; j <= seg; j++) { const a = j / seg * 6.2832, d = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); P.push(p.x + d.x * r, p.y + d.y * r, p.z + d.z * r); N.push(d.x, d.y, d.z); UV.push(j / seg, dist * .3); } }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < seg; j++) { const a = b0 + i * (seg + 1) + j, b = a + seg + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); return g;
}
/** Acacia parasol, baobab, termitière d'arbre : tronc en tubes, feuillage en grappes. */
function africain(kind, seed) {
  const R = rng(seed), br = [], lf = [], v = (x, y, z) => new V3(x, y, z), add = (a, b, r0, r1, sag = 0) => { const pts = []; for (let i = 0; i <= 5; i++) { const k = i / 5; pts.push(a.clone().lerp(b, k).add(v((R() - .5) * .22, Math.sin(k * 3.14) * sag, (R() - .5) * .22).multiplyScalar(i && i < 5 ? 1 : 0))); } br.push([pts, r0, r1]); };
  const disc = (c, r, th, n, s) => { for (let i = 0; i < n; i++) { const a = R() * 6.283, d = Math.sqrt(R()) * r, y = (R() - .25) * th * (1 - (d / r) ** 2 * .7); lf.push([c.x + Math.cos(a) * d, c.y + y, c.z + Math.sin(a) * d, s * (.7 + R() * .6), R() * 6.283, (R() - .5) * 1.1]); } };
  if (kind === 'baobab') {
    const H = 7.2; br.push([[v(0, -.4, 0), v(.05, .6, 0), v(0, 2.2, .05), v(.1, 4.2, 0), v(.05, 6, 0), v(0, H, 0)], 0, (k) => [1.95, 1.62, 1.52, 1.42, 1.18, .6][Math.round(k * 5)]]);
    for (let i = 0; i < 9; i++) { const a = i * .7 + R() * .4, y0 = 5.2 + R() * 1.7, l = 2.4 + R() * 1.8, A = v(Math.cos(a) * .7, y0, Math.sin(a) * .7), B = v(Math.cos(a) * l, y0 + 1.4 + R() * 1.3, Math.sin(a) * l); add(A, B, .42, .16, -.1); for (let j = 0; j < 4; j++) { const b = a + (R() - .5) * 1.8, m = 1 + R() * 1.1, E = B.clone().add(v(Math.cos(b) * m, .4 + R() * 1.1, Math.sin(b) * m)); add(B, E, .15, .03); if (R() < .75) disc(E, .8, .6, 7, .75); } }
  } else {
    const H = kind === 'acaciaA' ? 5.0 : 3.9, W = kind === 'acaciaA' ? 5.2 : 4.0, F = v((R() - .5) * .8, H * .45, (R() - .5) * .8); add(v(0, -.3, 0), F, .27, .20);
    const n = kind === 'acaciaA' ? 7 : 6; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * .5, d = W * (.42 + R() * .25), B = v(F.x + Math.cos(a) * d * .75, H * (.86 + R() * .1), F.z + Math.sin(a) * d * .75); add(F, B, .13, .06, .25); for (let j = 0; j < 4; j++) { const b = a + (R() - .5) * 2.4, m = W * (.18 + R() * .22), E = B.clone().add(v(Math.cos(b) * m, .3 + R() * .35, Math.sin(b) * m)); add(B, E, .055, .015); disc(E, W * .27, .5, 15, 1.25); } } disc(v(F.x, H + .35, F.z), W * .66, .55, 80, 1.3);
  }
  const P = [], UV = [], I = []; lf.forEach(([x, y, z, s, a, t], i) => { const c = Math.cos(a) * s, q = Math.sin(a) * s, ty = Math.sin(t) * s, ct = Math.cos(t); for (const [u, w] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const f = w - .5; P.push(x + u * c * .5 - f * q * ct, y + f * ty + (w ? .1 : 0), z + u * q * .5 + f * c * ct); UV.push((u + 1) / 2, w); } const b = i * 4; I.push(b, b + 1, b + 2, b, b + 2, b + 3); });
  const l = new THREE.BufferGeometry(); l.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); l.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); l.setIndex(I); const n = P.length / 3, N = new Float32Array(n * 3), A = new Float32Array(n); let top = 0, r = 0, bot = 99; for (let i = 0; i < n; i++) { top = Math.max(top, P[i * 3 + 1]); bot = Math.min(bot, P[i * 3 + 1]); r = Math.max(r, Math.hypot(P[i * 3], P[i * 3 + 2])); }
  for (let i = 0; i < n; i++) { const q = (P[i * 3 + 1] - bot) / (top - bot), d = new V3(P[i * 3] / r * .7, .35 + q, P[i * 3 + 2] / r * .7).normalize(); d.toArray(N, i * 3); A[i] = .45 + .65 * q; } l.setAttribute('normal', new THREE.BufferAttribute(N, 3)); l.setAttribute('ao', new THREE.BufferAttribute(A, 1));
  return { bark: tubes(br, kind === 'baobab' ? 12 : 7), leaf: l, h: top, r, d: { bark: 'oak', leafTex: 'aspen' } };
}
/** Rocher : icosaèdre bosselé */
function rocher(seed) { const g = new THREE.IcosahedronGeometry(1, 2), P = g.attributes.position, R = rng(seed), k = Array.from({ length: 7 }, () => { const d = new V3(R() - .5, R() - .5, R() - .5).normalize(); return [d, .55 + R() * .35]; }), v = new V3(); for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); for (const [d, o] of k) { const q = v.dot(d); if (q > o) v.addScaledVector(d, (o - q) * .85); } v.multiplyScalar(1 + .05 * Math.sin(v.x * 9 + v.y * 7) * Math.sin(v.z * 8)); P.setXYZ(i, v.x, v.y * .78, v.z); } g.computeVertexNormals(); lisse(g); return g; }
/** normales partagées entre facettes voisines : une pierre, pas un dé */
function lisse(g) { const P = g.attributes.position, N = g.attributes.normal, M = new Map(), c = (i) => `${P.getX(i).toFixed(3)},${P.getY(i).toFixed(3)},${P.getZ(i).toFixed(3)}`; for (let i = 0; i < P.count; i++) { const k = c(i), m = M.get(k) || [0, 0, 0]; m[0] += N.getX(i); m[1] += N.getY(i); m[2] += N.getZ(i); M.set(k, m); } for (let i = 0; i < P.count; i++) { const m = M.get(c(i)), l = Math.hypot(...m) || 1; N.setXYZ(i, m[0] / l, m[1] / l, m[2] / l); } }
const ESS = { sologne: ['oakA', 'oakB', 'oakC', 'birchA', 'birchB', 'pineA', 'pineB', 'spruce'], monteria: ['oakA', 'oakB', 'oakC', 'pineA', 'pineB'], savane: ['acaciaA', 'acaciaA2', 'acaciaB', 'baobab', 'oakC'] };
ESS.layon = ESS.plaine = ESS.champ = ESS.etang = ESS.sologne; ESS.montagne = ['spruce', 'pineA', 'pineB', 'birchA'];
const persistant = (k) => /pine|spruce/.test(k);

// sols : litière et layons de Sologne, terre ocre et pierres de la sierra, sable et herbe rase de la savane
const SOL = {
  tete: `vec2 w=vWP.xz;float dist=length(vWP-cameraPosition);
      vec3 L=texture2D(tL,w*.27).rgb,L2=texture2D(tL,w.yx*.071+.3).rgb;vec3 G=texture2D(tG,w*.21).rgb,G2=texture2D(tG,w.yx*.047).rgb;vec3 S=texture2D(tS,w*.16).rgb;
      L=mix(L,L2,.4);G=mix(G,G2,.45);
      float big=fbm(w*.06),mid=fbm(w*.33);
      `,
  sologne: `
      G=mix(G*vec3(.95,1.05,.75),G*vec3(1.75,1.35,.9),smoothstep(.35,.65,big));
      float f=smoothstep(.62,.38,vSp.x+(mid-.5)*.42);
      vec3 c=mix(G,L,max(f,smoothstep(.62,.72,mid)*.6));
      float pz=w.y+15.5-2.2*sin(w.x*.055);float pa=w.x-(13.-(w.y+60.)*.045);
      float d1=abs(pz),d2=mix(99.,abs(pa),step(w.y,-13.));float rut=min(abs(d1-.95),abs(d2-.95));float dp=min(d1,d2);
      float path=smoothstep(2.5,1.3,dp+(mid-.5)*2.);float ru=smoothstep(.5,.12,rut)*path;
      c=mix(c,mix(S*1.15,G*.9,smoothstep(.6,.2,dp)*.7),path*.85);c*=1.-ru*.38;
      float pd=vSp.y*3.;float mud=smoothstep(1.32,1.04,pd+(mid-.5)*.25);c=mix(c,S*vec3(.42,.38,.32),mud);
      gWet=max(mud,ru*.22);
      gSnow=uSnow*smoothstep(.10,.42,fbm(w*.5+3.)+.35-ru*.5-f*.25)*(1.-mud*.6);c=mix(c,vec3(.80,.85,.93)*(.92+.1*mid),gSnow);
      `,
  layon: `G=mix(G*vec3(.95,1.08,.72),G*vec3(1.6,1.32,.85),smoothstep(.35,.65,big));vec3 c=mix(L,G,smoothstep(.42,.60,vSp.x+(mid-.5)*.10));
      float a1=abs(w.x),a2=abs(w.x*-.8473-w.y*.5312),a3=abs(w.x*-.8473+w.y*.5312);a1=mix(99.,a1,step(w.y,-4.));a2=mix(99.,a2,step(4.,w.x*.5312-w.y*.8473));a3=mix(99.,a3,step(4.,-w.x*.5312-w.y*.8473));float pa=min(a1,min(a2,a3));
      float rut=smoothstep(.55,.15,abs(pa-.95)+(mid-.5)*.5);c=mix(c,S*vec3(.95,.86,.70),rut*.8);c=mix(c,L*.8,smoothstep(.62,.72,mid)*.5);gWet=rut*.2;
      gSnow=0.;`,
  plaine: `G=vec3(dot(G,vec3(.34,.5,.16)));vec3 P=G*mix(vec3(3.35,2.35,1.02),vec3(2.9,2.05,.95),big);float ro=w.x*.94+w.y*.34;float rg=sin(ro*7.5+mid*.8)*.5+.5;float nr=smoothstep(60.,12.,dist);
      vec3 c=mix(P,S*vec3(.80,.62,.44),(1.-rg)*.55*nr+.12);c=mix(c,G*vec3(1.05,1.45,.55),smoothstep(.60,.74,fbm(w*.045+9.))*.5);c*=.9+.16*sin(ro*.52);c=mix(c,L*vec3(1.,.9,.7),smoothstep(.62,.45,vSp.x)*.6);gWet=0.;gSnow=0.;`,
  monteria: `float st=vn(w*1.7)*.6+vn(w*4.1)*.4;vec3 T=S*mix(vec3(1.02,.66,.42),vec3(1.10,.82,.56),big);G=vec3(dot(G,vec3(.34,.5,.16)))*vec3(1.85,1.55,.92);
      float f=smoothstep(.40,.62,fbm(w*.11+3.)*.6+mid*.45);vec3 c=mix(T,G,f*.85);c=mix(c,L*vec3(1.0,.85,.6),smoothstep(.62,.40,vSp.x)*.55);
      float pi=smoothstep(.66,.74,st)*(1.-f*.7);c=mix(c,vec3(.22,.20,.17)*(.6+.8*mid),pi*.55);
      float cx=w.x-16.-5.*sin(w.y*.04);float co=smoothstep(4.6,3.2,abs(cx)+(mid-.5)*2.5)*smoothstep(-22.,-30.,w.y);c=mix(c,T*1.22,co*.8);
      float pz=abs(-w.y+w.x*w.x*.0011+3.5*sin(w.x*.031+1.)-17.);float li=smoothstep(2.6,.8,pz+(mid-.5)*2.);c=mix(c,vec3(.27,.23,.18)*(.6+.7*st),li*.7);gWet=0.;gSnow=0.;`,
  montagne: `float pt=vSp.y,st=vn(vec2(w.x*.35+w.y*.2,vWP.y*1.1))*.6+vn(w*1.9+vWP.y)*.4;G=vec3(dot(G,vec3(.34,.5,.16)));vec3 H1=G*mix(vec3(2.15,1.75,.82),vec3(1.35,1.62,.72),smoothstep(.35,.62,big));
      float al=w.x+w.y*.35,fi=vn(vec2(al*.55,vWP.y*.10+3.)),f2=vn(vec2(al*1.9+vWP.y*.5,vWP.y*.45)),f3=vn(vec2(al*6.,vWP.y*3.2));vec3 K=mix(vec3(.27,.27,.285),vec3(.60,.575,.54),st*.45+f2*.35+f3*.25)*(.74+.45*mid);K*=1.-.55*smoothstep(.10,.0,abs(fi-.5))*(.5+f3)-.35*smoothstep(.09,.0,abs(f2-.45));K=mix(K,K*vec3(1.15,.92,.72),smoothstep(.55,.75,vn(w*.09+vWP.y*.05)));vec3 E=mix(vec3(.44,.43,.42),vec3(.60,.58,.54),vn(w*3.1))*(.65+.6*vn(w*7.));
      float ro=smoothstep(.62,.92,pt+(mid-.5)*.45),eb=smoothstep(.50,.66,fbm(w*.035+4.)+(pt-.5)*.35+(mid-.5)*.2)*(1.-ro);vec3 c=mix(H1,E,eb*.85);c=mix(c,K,ro);
      float ng=smoothstep(34.,92.,vWP.y+(big-.5)*60.)*smoothstep(.75,.38,pt+(mid-.5)*.5);c=mix(c,vec3(.80,.85,.93)*(.9+.15*mid),ng);gWet=0.;gSnow=ng;`,
  savane: `vec3 T=S*mix(vec3(1.18,.74,.45),vec3(1.28,.94,.62),big);G=vec3(dot(G,vec3(.34,.5,.16)))*vec3(2.15,1.70,1.0);float f=smoothstep(.38,.60,fbm(w*.09+5.)*.55+mid*.5);vec3 c=mix(T,G,f*.8);c=mix(c,L*vec3(1.1,.85,.6),smoothstep(.6,.35,vSp.x)*.5);
      float pz=w.y+17.-2.*sin(w.x*.06);float rut=abs(abs(pz)-.95);float path=smoothstep(2.4,1.2,abs(pz)+(mid-.5)*2.);c=mix(c,T*1.2,path*.6);c*=1.-smoothstep(.5,.12,rut)*path*.25;
      float pd=vSp.y*3.;float mud=smoothstep(1.55,1.04,pd+(mid-.5)*.35);c=mix(c,S*vec3(.62,.46,.34),mud);float trk=smoothstep(.62,.72,vn(w*3.1))*smoothstep(1.9,1.2,pd);c*=1.-trk*.3;gWet=smoothstep(1.22,1.03,pd);gSnow=0.;`,
};
export class World {
  constructor(eng, q) {
    this.eng = eng; this.s = eng.scene; this.q = q; this.trunks = []; this.group = new THREE.Group(); this.s.add(this.group);
    this.sun = new THREE.DirectionalLight(0xffffff, 1); this.sun.castShadow = true; this.sun.shadow.mapSize.set(q.shadow, q.shadow); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .02; this.sun.shadow.radius = 2.5;
    this.s.add(this.sun, this.sun.target); this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); this.s.add(this.hemi);
  }
  async build(step) {
    const wait = () => new Promise((r) => setTimeout(r, 0));
    this.geo = {}; for (const k in TREES) this.geo[k] = treeGeo(TREES[k]);
    this.lm = { oak: leafMat('leaf_oak'), aspen: leafMat('leaf_aspen'), pine: leafMat('leaf_pine') }; this.bm = { oak: barkMat('oak'), birch: barkMat('birch'), pine: barkMat('pine') };
    this.lieux = {}; this.lieu = 'sologne'; this.fr = true; setLieu('sologne'); this.vars = ESS.sologne; this.fond = new THREE.Group(); this.s.add(this.fond);
    step(.2); await wait(); this.sky(); this.terrain(); step(.35); await wait(); this._snow = false; this.impostors(); step(.5); await wait(); this.forest(); step(.7); await wait(); this.plants(); this.water(); step(.85); await wait(); this.props(); this.air(); step(.95); await wait();
  }
  /** Change de lieu ; le construit la première fois. */
  place(n) {
    if (n === this.lieu) return; const K = ['group', 'trunks', 'far', 'decid', 'shadeSrc', 'allTrees', 'grass', 'push', 'waterMesh', 'mirador', 'ground', 'epis']; const o = this.lieux[this.lieu] = {}; for (const k of K) o[k] = this[k]; this.group.visible = false;
    this.lieu = n; this.fr = !/monteria|savane|montagne/.test(n); setLieu(n); this.vars = ESS[n]; this._snow = false; U.uSnow.value = 0; const d = this.lieux[n];
    if (d) { for (const k of K) this[k] = d[k]; this.group.visible = true; this.impostors(); }
    else {
      if (n === 'savane' && !this.geo.baobab) { this.geo.acaciaA = africain('acaciaA', 3); this.geo.acaciaA2 = africain('acaciaA', 11); this.geo.acaciaB = africain('acaciaB', 7); this.geo.baobab = africain('baobab', 5); }
      for (const k of K) this[k] = null; this.trunks = []; this.shadeSrc = []; this.group = new THREE.Group(); this.s.add(this.group); this.terrain(); this.impostors(); this.forest(); this.plants(); this.water(); this.props();
    }
    this.skyU.uRel.value = n === 'monteria' ? 1 : n === 'savane' ? 2 : n === 'montagne' ? 3 : 0; this.nappes(); if (this.waterM) this.waterM.uniforms.eye.value.set(0, 2 * POND.y - EYE, 0);
  }
  /** le pays du terrain courant */
  get plat() { return this.lieu === 'plaine' || this.lieu === 'champ'; }
  get pays() { return this.fr ? 'sologne' : this.lieu; }
  sky() {
    this.skyU = { uZen: { value: C(0, 0, 0) }, uHor: { value: C(0, 0, 0) }, uSc: { value: C(0, 0, 0) }, uCl: { value: .5 }, uRel: { value: 0 }, uDk: { value: 1 } };
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { ...U, ...this.skyU }, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
      fragmentShader: `varying vec3 vD;uniform vec3 uZen,uHor,uSc,uSun,uFogCol,uFogSun;uniform float uCl,uTime,uRel,uDk;${NOISE}
      void main(){vec3 d=normalize(vD);float y=max(d.y,0.);float s=max(dot(d,uSun),0.);
        vec3 c=mix(uHor,uZen,pow(y,.42));c+=uFogSun*(.30*pow(s,5.)+.55*pow(s,40.));
        vec2 p=d.xz/(d.y+.12);float n=fbm(p*1.15+uTime*.004),n2=fbm(p*vec2(.5,2.6)+4.);float cl=smoothstep(.50,.80,n*.72+n2*.36+(uCl-.5)*.34)*smoothstep(.0,.22,d.y);
        float n3=fbm((p+uSun.xz*.09)*1.15+uTime*.004);vec3 cc=mix(uHor*.75+.10,uSc*.42+uHor*.5,clamp(.5+(n-n3)*4.,0.,1.));cc+=uFogSun*pow(s,7.)*.55;c=mix(c,cc,cl*.82);
        c+=uDk*uSc*(smoothstep(.99935,.99975,s)*7.+pow(s,900.)*1.6)*(1.-cl*.7);
        c=mix(uFogCol+uFogSun*(.22*pow(s,3.)+.55*pow(s,14.)+.5*pow(s,90.)),c,smoothstep(-.02,.16,d.y));
        float an=atan(d.x,-d.z);
        if(uRel<.5){float tl=.052+.022*vn(vec2(an*26.,1.))+.012*vn(vec2(an*90.,4.));c=mix(c*vec3(.50,.50,.53),c,smoothstep(tl-.004,tl+.006,d.y));}
        else if(uRel<1.5){for(int i=0;i<3;i++){float k=float(i);float tl=.27-.075*k+.13*fbm(vec2(an*(2.2+k*1.3)+k*7.,k*3.+1.))-.06+.012*vn(vec2(an*(30.+k*20.),k));vec3 mc=mix(uHor*.40+uFogCol*.22,uFogCol*vec3(.26,.34,.32),k*.42+.08);mc*=.86+.28*fbm(vec2(an*14.,d.y*22.+k*4.));c=mix(mc,c,smoothstep(tl-.002,tl+.003,d.y));}}
        else if(uRel>2.5){for(int i=0;i<3;i++){float k=float(i);float cr=0.,am=.5,fq=2.4+k*.9;for(int j=0;j<5;j++){cr+=am*(1.-abs(2.*vn(vec2(an*fq+k*11.,float(j)+k*3.))-1.));fq*=2.1;am*=.5;}float tl=.40-.085*k+.20*(cr-.6);float ne=smoothstep(.06,.22,d.y-(tl-.20)+.10*fbm(vec2(an*22.,d.y*30.+k)));vec3 rc=mix(uFogCol*vec3(.52,.58,.70),uFogCol*vec3(.40,.46,.56),k*.5);float ec=smoothstep(.3,.7,fbm(vec2(an*17.+d.y*14.,d.y*9.+k*5.)));vec3 mc=mix(rc,uFogCol*.55+uSc*.13,ne*(.45+.55*ec));mc=mix(mc,uFogCol,.38-.10*k);c=mix(mc,c,smoothstep(tl-.002,tl+.002,d.y));}}
        else{float tl=.030+.012*vn(vec2(an*20.,1.))+.010*vn(vec2(an*75.,4.))+.055*smoothstep(.72,.80,vn(vec2(an*3.3,9.)))*(.8+.2*vn(vec2(an*60.,2.)));c=mix(mix(uFogCol,c,.35)*vec3(.62,.58,.56),c,smoothstep(tl-.003,tl+.004,d.y));}
        float lu=dot(c,vec3(.3,.55,.15));c*=mix(1./(1.+max(lu-.42,0.)*1.25),1.,uDk); // au fusil, le ciel n'éblouit pas
        gl_FragColor=vec4(c,1.);}` });
    this.skyM = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), m); this.skyM.frustumCulled = false; this.skyM.renderOrder = -10; this.fond.add(this.skyM);
  }
  terrain() {
    // maille plus serrée près du mirador
    const MT = this.lieu === 'montagne', GR = GRILLE, nx = MT ? GR.nx : this.lieu === 'monteria' ? 200 : 170, nz = MT ? GR.nz : nx, sol = SOL[this.plat ? 'plaine' : this.lieu === 'etang' ? 'sologne' : this.lieu], g = new THREE.PlaneGeometry(1, 1, nx, nz), P = g.attributes.position, A = new Float32Array(P.count * 2);
    if (MT) for (let i = 0; i < P.count; i++) { const x = GR.x0 + (i % (nx + 1)) * GR.p, z = GR.z0 + (i / (nx + 1) | 0) * GR.p, [a, b] = slope(x, z); P.setXYZ(i, x, height(x, z), z); A[i * 2] = 1; A[i * 2 + 1] = Math.hypot(a, b) * .72; }
    else for (let i = 0; i < P.count; i++) { const u = P.getX(i) * 2, v = P.getY(i) * 2; const x = Math.sign(u) * (Math.abs(u) * 60 + Math.pow(Math.abs(u), 3) * 130), z = v > 0 ? -(v * 95 + v * v * v * 190) : -v * 60; P.setXYZ(i, x, height(x, z), z); const o = openness(x, z); A[i * 2] = clamp(o / 14 + .5); A[i * 2 + 1] = clamp(pondD(x, z) / 3); }
    g.setAttribute('sp', new THREE.BufferAttribute(A, 2)); g.computeVertexNormals();
    const m = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), {
      key: 'ground' + (this.plat ? 'plaine' : this.lieu), uniforms: { tL: { value: load('litter') }, tG: { value: load('grass') }, tS: { value: load('sand') }, tN: { value: load('litterN', false) } }, vpars: 'attribute vec2 sp;varying vec2 vSp;', vert: 'vSp=sp;',
      fpars: 'uniform sampler2D tL,tG,tS,tN;varying vec2 vSp;float gWet,gSnow;',
      color: SOL.tete + sol + 'diffuseColor.rgb=c;',
      rough: 'roughnessFactor=mix(mix(.95,.42,gWet),.62,gSnow);',
      normal: MT ? `{vec3 nm=texture2D(tN,vWP.xz*.27).xyz*2.-1.;vec3 n2=texture2D(tN,vWP.xy*.11+vWP.z*.04).xyz*2.-1.;float ks=mix(.75,.2,gSnow);normal=normalize(normal+(viewMatrix*vec4(nm.x*ks+n2.x*vSp.y,n2.y*vSp.y*.8,-nm.y*ks,0.)).xyz);}` : `if(dist<45.){vec3 nm=texture2D(tN,vWP.xz*.27).xyz*2.-1.;float ks=(1.-dist/45.)*mix(.9,.25,gSnow);normal=normalize(normal+(viewMatrix*vec4(nm.x*ks,0.,-nm.y*ks,0.)).xyz);}`,
    });
    const M = this.ground = new THREE.Mesh(g, m); M.receiveShadow = true; M.frustumCulled = false; this.group.add(M);
  }
  /** Photographie chaque arbre une fois pour dessiner la forêt lointaine en un seul appel. */
  impostors() {
    const CW = this.q.imp, CH = CW * 2, cols = 8, r = this.eng.r; const rt = this.impRT ||= new THREE.WebGLRenderTarget(CW * cols, CH, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, anisotropy: 4, colorSpace: THREE.NoColorSpace });
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100), s = new THREE.Scene(), old = r.getClearColor(new THREE.Color()).clone(); r.setClearColor(0x000000, 0); r.setRenderTarget(rt); r.clear(); r.autoClear = false;
    this.impS = []; rt.viewport.set(0, 0, CW * cols, CH); rt.scissorTest = false; r.setRenderTarget(rt); r.clear(); const bare = U.uSnow.value > .5;
    this.vars.forEach((k, i) => {
      const G = this.geo[k], pine = G.d.leafTex === 'pine';
      const mat = (t, bark) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: t }, tone: { value: C(1, 1, 1) } }, vertexShader: `${bark ? '' : 'attribute float ao;'}varying vec2 vU;varying float vA;varying float vY;varying vec3 vN;void main(){vN=normal;vY=position.y;vU=${bark ? 'vec2(uv.x*2.,position.y*.3)' : 'uv'};vA=${bark ? '1.' : 'ao'};gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader: `uniform sampler2D map;varying vec2 vU;varying float vA;varying float vY;varying vec3 vN;${NOISE}void main(){vec4 c=texture2D(map,vU);${bark ? (G.d.bark === 'pine' ? 'c.rgb=mix(c.rgb*.85,c.rgb*vec3(1.9,1.05,.62),smoothstep(5.,11.,vY));' : '') + 'c.rgb*=.55+.45*vN.z;c.a=1.;' : `if(c.a<.42)discard;c.a=1.;c.rgb*=vA*(.7+.6*vn(vec2(vY*1.3,vN.x*5.)));${pine ? 'c.rgb*=vec3(.62,.70,.62);' : ''}`}gl_FragColor=vec4(sqrt(c.rgb)*1.0,${bark ? '.6' : '1.'});}` });
      const a = new THREE.Mesh(G.bark, mat(load('bark_' + G.d.bark), 1)), b = new THREE.Mesh(G.leaf, mat(load('leaf_' + G.d.leafTex))); s.add(a); if (!bare || pine) s.add(b);
      const H = G.h * 1.03, W = H / 2; cam.left = -W / 2; cam.right = W / 2; cam.top = H; cam.bottom = 0; const k2 = Math.min(1, W / 2 / G.r * .98); a.scale.set(k2, 1, k2); b.scale.copy(a.scale); cam.position.set(0, 0, 50); cam.lookAt(0, 0, 0); cam.updateProjectionMatrix();
      rt.viewport.set(i * CW, 0, CW, CH); rt.scissor.set(i * CW, 0, CW, CH); rt.scissorTest = true; r.setRenderTarget(rt); r.render(s, cam); s.remove(a, b); a.material.dispose(); b.material.dispose(); this.impS.push(H);
    });
    rt.scissorTest = false; r.autoClear = true; r.setRenderTarget(null); r.setClearColor(old, 1);
  }
  forest() {
    const R = rng(20), near = {}, far = [], q = this.q; for (const k of [...this.vars, 'bush']) near[k] = [];
    const oakT = () => { const t = R(); return t < .22 ? C(.36, .42, .13) : t < .5 ? C(.72, .52, .17) : t < .8 ? C(.80, .42, .13) : C(.60, .28, .10); };
    const pick = (x, z) => { const n = Math.sin(x * .031 + 2) + Math.sin(z * .043 + x * .02) + (R() - .5) * 2.2, t = R(); if (n > .75) return t < .5 ? 'pineA' : t < .9 ? 'pineB' : 'birchA'; if (n < -1) return t < .5 ? 'birchA' : t < .75 ? 'birchB' : 'oakC'; return t < .34 ? 'oakA' : t < .62 ? 'oakB' : t < .84 ? 'oakC' : t < .92 ? 'birchB' : 'spruce'; };
    const put = (x, z, k, s, forceFar, col) => {
      const d = Math.hypot(x, z), o = { x, z, k, s: s * (.86 + R() * .3), r: R() * 6.28, d, c: col || (/oak/.test(k) ? oakT() : /birch/.test(k) ? C(.95 + R() * .1, .8 + R() * .2, .55) : C(.8 + R() * .3, .9 + R() * .2, .8)), fl: R() < .5 ? -1 : 1 };
      if (d < q.nearD * (this.lieu === 'layon' ? .74 : this.lieu === 'montagne' ? .8 : 1) && !forceFar) near[k].push(o); else far.push(o); if (k !== 'bush') this.trunks.push([x, z, (k === 'baobab' ? 1.5 : k[0] === 'a' ? .24 : k[0] === 'o' ? .34 : k[0] === 'b' ? .2 : .26) * s, d, height(x, z) + 14 * s]);
    };
    if (this.lieu === 'monteria') this.encinar(put, R); else if (this.lieu === 'montagne') this.sapins(put, R); else if (this.lieu === 'savane') this.brousse(put, R); else {
    const LY = this.lieu === 'layon';
    for (let gx = -150; gx < 150; gx += 4.3) for (let gz = -262; gz < 52; gz += 4.3) {
      const x = gx + (R() - .5) * 3.6, z = gz + (R() - .5) * 3.6, o = openness(x, z); if (o > -1.1) continue; if (o < -44 || (o < -16 && R() < .35)) continue; if (Math.hypot(x, z) < 7.5) continue; if (z > 8 && o < -25) continue; if (LY && o < -9 && (z > 14 || R() < .5)) continue;
      put(x, z, pick(x, z), 1);
      if (o < -14) put(x + 2.1, z + 1.9, R() < .7 ? 'spruce' : 'oakB', .34 + R() * .3, 1);
      if (o > -9 && R() < .30) put(x + 2, z + 1.5, 'spruce', .22 + R() * .28);
    }
    // quelques arbres isolés dans la clairière
    const SEULS = { layon: [], etang: [[-46, -12, 'birchA', .95], [-48, -14.5, 'birchB', .9], [49, -20, 'oakB', 1], [44, -66, 'pineA', .95], [-40, -64, 'pineB', 1]], plaine: [[-52, -74, 'oakB', 1.15], [44, -106, 'oakA', 1.1], [84, -58, 'oakC', 1.05], [-88, -40, 'birchA', 1], [-92, -43, 'birchB', .9], [6, -121, 'pineA', .9]], champ: [[84, -58, 'oakC', 1.05], [-88, -40, 'birchA', 1], [6, -121, 'pineA', .9], [-74, -108, 'oakB', 1.2]] }[this.lieu];
    for (const [x, z, k, s] of SEULS || [[-13, -46, 'birchA', .9], [-10.5, -47.5, 'birchB', .85], [36, -41, 'pineB', 1.05], [39, -44, 'pineA', .9], [58, -25, 'oakB', 1.0], [-61, -20, 'birchA', 1], [-63.5, -22, 'birchB', .9], [-53, -50, 'spruce', .5], [25, -52, 'spruce', .33], [47, -54, 'birchB', .9]]) put(x, z, k, s);
    if (this.plat) for (const [a, b, z] of [[-118, -72, -84], [70, 122, -72]]) for (let x = a; x < b; x += 3.1) put(x, z + Math.sin(x) * 1.2, 'bush', .7 + R() * .5);
    else for (let i = 0; i < q.bush; i++) { const x = (R() - .5) * 190, z = -66 + R() * 70, o = openness(x, z); if (o > 1.5 || o < -7) { if (R() < .9) i -= .7; continue; } put(x, z, 'bush', .55 + R() * .6); }
    }
    this.nearList = near; const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new V3(0, 1, 0); this.shadeSrc = [];
    for (const k in near) {
      const L = near[k].filter((o) => k !== 'bush' || o.d < 1e9); if (!L.length) continue; const G = this.geo[k];
      for (const part of ['bark', 'leaf']) {
        const im = new THREE.InstancedMesh(G[part], part === 'bark' ? this.bm[G.d.bark] : !this.fr && G.d.leafTex !== 'pine' ? (this.lmg ||= { oak: leafMat('leaf_oak', { gris: 1 }), aspen: leafMat('leaf_aspen', { gris: 1 }) })[G.d.leafTex] : this.lm[G.d.leafTex], L.length); im.frustumCulled = false; im.userData.arbres = L;
        L.forEach((o, i) => { M.compose(new V3(o.x, height(o.x, o.z) - .12 - (this.lieu === 'monteria' && k[0] === 'o' ? G.h * o.s * .13 : 0), o.z), Q.setFromAxisAngle(Y, o.r), new V3(o.s, o.s * (k[0] === 'b' && k !== 'bush' ? 1 : .96) * (this.lieu === 'monteria' && k[0] === 'o' ? .78 : 1), o.s)); im.setMatrixAt(i, M); if (part === 'leaf') im.setColorAt(i, k === 'bush' && this.fr ? C(.75, .72, .4) : o.c); });
        if (part === 'leaf' && !/pine|spruce/.test(k)) (this.decid ||= []).push(im); this.group.add(im); this.shadeSrc.push(im);
      }
    }
    // forêt lointaine
    const pg = new THREE.PlaneGeometry(1, 1); pg.translate(0, .5, 0); const im = this.far = new THREE.InstancedMesh(pg, null, far.length); const cell = new Float32Array(far.length * 2);
    far.sort((a, b) => a.d - b.d); far.forEach((o, i) => { const vi = Math.max(0, this.vars.indexOf(o.k)), H = this.impS[vi] * o.s; M.makeScale(H / 2 * o.fl, H * (this.lieu === 'monteria' && o.k[0] === 'o' ? .78 : 1), 1).setPosition(o.x, height(o.x, o.z) - .15 - (this.lieu === 'monteria' && o.k[0] === 'o' ? H * .13 : 0), o.z); im.setMatrixAt(i, M); im.setColorAt(i, o.c); cell[i * 2] = vi; cell[i * 2 + 1] = persistant(o.k) ? 1 : 0; });
    pg.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 2)); im.frustumCulled = false; im.userData.arbres = far;
    im.material = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, alphaTest: .4, alphaToCoverage: true }), {
      key: 'imp' + (this.fr), shade: false, uniforms: { tI: { value: this.impRT.texture } }, vpars: 'attribute vec2 cell;varying vec2 vU,vQ;varying float vPine;varying vec3 vWN;',
      vert: `vQ=uv;vU=vec2((uv.x*.97+.015+cell.x)/8.,uv.y);vPine=cell.y;vec3 ip=instanceMatrix[3].xyz;vec2 td=normalize(cameraPosition.xz-ip.xz);float sx=instanceMatrix[0].x,sy=instanceMatrix[1].y;
        vec3 rt=vec3(td.y,0.,-td.x);float sw=uWind*uv.y*uv.y*.12*sin(uTime*.9+ip.x*.31+ip.z*.23);
        vWN=normalize(rt*(uv.x-.5)*2.*sign(sx)*1.2+vec3(0.,(uv.y-.55)*1.7+.25,0.)+vec3(td.x,0.,td.y)*.75);
        vec3 wq=rt*(position.x*sx+sw)+vec3(0.,position.y*sy,0.);transformed=vec3(wq.x/sx,wq.y/sy,wq.z);`,
      fpars: 'uniform sampler2D tI;varying vec2 vU,vQ;varying float vPine;varying vec3 vWN;',
      color: `vec3 tint=diffuseColor.rgb;vec4 im=texture2D(tI,vU);float lf=smoothstep(.62,.9,im.a);diffuseColor.a=smoothstep(.18,.5,im.a);im.rgb/=max(im.a>.7?1.:im.a/.6,.4);vec3 al=im.rgb*im.rgb;${this.fr ? '' : 'if(vPine<.5)al=mix(al,vec3(pow(dot(al,vec3(.4,.4,.2)),.7)),lf);'}
        diffuseColor.rgb=al*mix(vec3(1.),tint,lf)*mix(.6,1.,smoothstep(0.,.25,vQ.y));
        
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.8,.85,.93),uSnow*mix(.35,.7,lf)*smoothstep(.40,.72,fbm(vQ*vec2(34.,58.)+vWP.x)+vWN.y*.22));`,
      normal: 'normal=normalize((viewMatrix*vec4(vWN,0.)).xyz);',
      out: '{vec3 vd=normalize(vWP-cameraPosition);float bk=pow(max(dot(vd,uSun),0.),4.);outgoingLight+=diffuseColor.rgb*uFogSun*bk*mix(1.,.35,vPine);}',
    });
    this.group.add(im); this.allTrees = [...Object.entries(near).flatMap(([k, L]) => k === 'bush' ? [] : L), ...far];
  }
  /** Dégage les arbres à moins de R mètres de o, pour voir le ciel tout autour ; sans argument, les remet. */
  clairiere(o, R) {
    const Z = new THREE.Matrix4(); if (this.coupes) { for (const [im, i, m] of this.coupes) { im.setMatrixAt(i, m); im.instanceMatrix.needsUpdate = true; } this.coupes = null; if (!o) this.bakeShade(); } if (!o) return; const C = this.coupes = [];
    this.group.traverse((im) => { const L = im.userData.arbres; if (L) L.forEach((t, i) => { if (Math.hypot(t.x - o.x, t.z - o.z) < R + 3 * Math.sin(t.x * .7 + t.z)) { const m = new THREE.Matrix4(); im.getMatrixAt(i, m); C.push([im, i, m]); im.setMatrixAt(i, Z.makeScale(0, 0, 0).setPosition(t.x, -50, t.z)); im.instanceMatrix.needsUpdate = true; } }); }); this.bakeShade();
  }
  /** Projette l'ombre des houppiers au sol, une seule fois par ambiance. */
  bakeShade() {
    const r = this.eng.r, B = U.uShadeBox.value, S = this.q.shade; this.shRT ||= [0, 1].map(() => new THREE.WebGLRenderTarget(S, S, { depthBuffer: false })); const [a, b] = this.shRT;
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, -1, 1), sun = U.uSun.value, sh = new V3(sun.x, Math.max(sun.y, .42), sun.z); const k = sh.y; const off = new THREE.Vector2(sun.x / k * .8, sun.z / k * .8);
    const head = 'uniform vec2 off;uniform vec4 box;', prj = (p) => `vec3 w=${p};vec2 q=w.xz-off*w.y;gl_Position=vec4((q-box.xy)/box.zw*2.-1.,0.,1.);`;
    const mats = {}, sc = new THREE.Scene(); const old = r.getClearColor(new THREE.Color()).clone(); r.setClearColor(0xffffff, 1);
    for (const im of this.shadeSrc) {
      if (!im.visible) continue; const map = im.material.map, leaf = im.material.alphaTest > 0, key = map.id; const m = mats[key] ||= new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, uniforms: { map: { value: map }, off: { value: off }, box: { value: B } }, vertexShader: `${head}varying vec2 vU;void main(){vU=uv;${prj('(instanceMatrix*vec4(position,1.)).xyz')}}`, fragmentShader: `uniform sampler2D map;varying vec2 vU;void main(){${leaf ? 'if(texture2D(map,vU).a<.4)discard;gl_FragColor=vec4(vec3(.45),1.);' : 'gl_FragColor=vec4(vec3(.25),1.);'}}` });
      const c = new THREE.InstancedMesh(im.geometry, m, im.count); c.instanceMatrix = im.instanceMatrix; c.frustumCulled = false; sc.add(c);
    }
    const dg = new THREE.CircleGeometry(1, 14), dm = new THREE.ShaderMaterial({ depthTest: false, transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, side: THREE.DoubleSide, uniforms: { off: { value: off }, box: { value: B }, sn: U.uSnow }, vertexShader: `${head}varying float e;void main(){vec4 c=instanceMatrix[3];e=length(position.xy);${prj('c.xyz+vec3(position.x,0.,position.y)*instanceMatrix[0].x')}}`, fragmentShader: 'varying float e;uniform float sn;void main(){gl_FragColor=vec4(vec3(mix(mix(.62,.85,sn),1.,smoothstep(.2,1.,e))),1.);}' });
    const L = this.allTrees, dc = new THREE.InstancedMesh(dg, dm, L.length), M = new THREE.Matrix4(); const so = this.fr; L.forEach((o, i) => { const G = this.geo[o.k]; dc.setMatrixAt(i, M.makeScale((so ? 4.4 : G.r * (o.k === 'baobab' ? .8 : .95)) * o.s, 1, 1).setPosition(o.x, so ? 10 * o.s : height(o.x, o.z) + G.h * .68 * o.s, o.z)); }); dc.frustumCulled = false; sc.add(dc);
    r.setRenderTarget(a); r.clear(); r.render(sc, cam);
    // flou doux
    const e = this.eng, bl = e.mBlur; for (let i = 0; i < 1; i++) { bl.uniforms.t.value = a.texture; bl.uniforms.d.value.set(.7 / S, 0); e.pass(bl, b); bl.uniforms.t.value = b.texture; bl.uniforms.d.value.set(0, .7 / S); e.pass(bl, a); }
    r.setRenderTarget(null); r.setClearColor(old, 1); U.uShadeMap.value = a.texture; dc.dispose(); dg.dispose(); dm.dispose(); Object.values(mats).forEach((m) => m.dispose());
  }
  plants() {
    const g = new THREE.BufferGeometry(), P = [], UV = [], I = [], N = []; let n = 0;
    for (let k = 0; k < 2; k++) { const a = k * 1.57 + .3, c = Math.cos(a) / 2, s = Math.sin(a) / 2; P.push(-c, 0, -s, c, 0, s, c, 1, s, -c, 1, -s); UV.push(0, 0, 1, 0, 1, 1, 0, 1); for (let q = 0; q < 4; q++) N.push(0, 1, 0); I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(I);
    const R = rng(7), L = [], add = (x, z, c, w, h, col) => L.push([x, z, c, w * (.75 + R() * .5), h * (.7 + R() * .6), R() * 6.28, col]);
    const Q = this.q.grass, onPath = (x, z) => Math.abs(z - pathZ(x)) < 2.3 || (z < -13 && Math.abs(x - alleeX(z)) < 2.0), heath = (x, z) => Math.sin(x * .11 + 1) + Math.sin(z * .17 + x * .05) + .6 * Math.sin(x * .29 - z * .2);
    const tryN = (N_, f) => { let i = 0, t = 0; while (i < N_ && t < N_ * 14) { t++; const x = (R() - .5) * 184, z = 6 - R() * 72; if (Math.hypot(x, z) < 3.2) continue; if (f(x, z)) i++; } };
    if (this.lieu === 'monteria') this.jaral(add, R, Q); else if (this.lieu === 'montagne') this.alpage(add, R, Q); else if (this.lieu === 'etang') this.roseaux(add, R, Q); else if (this.lieu === 'savane') this.herbes(add, R, Q); else if (this.lieu === 'layon') this.sousbois(add, R, Q); else if (this.plat) this.chaumes(add, R, Q); else {
    tryN(13500 * Q, (x, z) => { const o = openness(x, z); if (o < -1.5 || onPath(x, z) || inPond(x, z, 1.08) || heath(x, z) < -.9) return 0; const k = .8 + R() * .5; const lo = R() < .45 ? .5 : 1; add(x, z, 0, 1.12 * (.6 + .4 * lo), .74 * lo, C(k, k * (.95 + R() * .15), k * .85)); return 1; });
    tryN(2600 * Q, (x, z) => { const o = openness(x, z); if (heath(x, z) > -.75 || o < 1 || onPath(x, z) || inPond(x, z, 1.2)) return 0; const k = .75 + R() * .5; add(x, z, 2, 1.0, .5, C(k, k, k)); return 1; });
    tryN(3400 * Q, (x, z) => { const o = openness(x, z); if (o > 2.2 + 1.5 * Math.sin(x * .3) || o < -9 || onPath(x, z)) return 0; const k = .7 + R() * .5, gr = R() < .22; add(x, z, 1, 1.5, 1.0, gr ? C(k * .55, k * .95, k * .5) : C(k, k * (.85 + R() * .3), k * .9)); return 1; });
    for (let i = 0; i < 480 * Q; i++) { const a = R() * 6.28, d = .93 + R() * .22, x = POND.x + Math.cos(a) * POND.rx * d, z = POND.z + Math.sin(a) * POND.rz * d; if (Math.sin(a * 3 + 1) < -.35 && z > POND.z) continue; add(x, z, 3, 1.5, 1.9, C(.95, .95, .9)); }
    for (let i = 0; i < 700 * Q; i++) { const z = -64 - R() * 150, x = alleeX(z) + (R() < .5 ? -1 : 1) * (2.6 + R() * 4); add(x, z, R() < .6 ? 0 : 1, 1.2, .8, C(.95, .9, .8)); }
    }
    const im = this.grass = new THREE.InstancedMesh(g, null, L.length), cell = new Float32Array(L.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new V3(0, 1, 0); L.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
    this.epis = []; L.forEach((o, i) => { if (o[2] === 3 && this.lieu === 'champ') this.epis.push([i, o[0], o[1]]); M.compose(new V3(o[0], height(o[0], o[1]) - .03, o[1]), q.setFromAxisAngle(Y, o[5]), new V3(o[3], o[4], o[3])); im.setMatrixAt(i, M); im.setColorAt(i, o[6]); cell[i] = o[2]; }); g.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 1));
    im.material = patch(new THREE.MeshLambertMaterial({ map: load('cards'), alphaTest: .36, side: THREE.DoubleSide, alphaToCoverage: true }), {
      key: 'plants' + (this.fr), vpars: 'attribute float cell;varying vec2 vU;varying float vH;uniform vec3 uPush[8];uniform vec4 uClear;', uniforms: { uPush: { value: this.push = [0, 1, 2, 3, 4, 5, 6, 7].map(() => new V3(999, 0, 0)) } },
      vert: `vec2 cc=vec2(mod(cell,2.),1.-floor(cell/2.));vU=(uv*.985+.0075+cc)*.5;vH=uv.y;vec3 gp=instanceMatrix[3].xyz;
        float gu=sin(uTime*1.3+gp.x*.22+gp.z*.17)*.5+.5*sin(uTime*2.7+gp.x*.9);vec2 bend=vec2(.13,.05)*uWind*(gu+.4)*uv.y*uv.y;
        for(int i=0;i<8;i++){vec2 e=gp.xz-uPush[i].xy;float d=length(e);bend+=e/(d+.05)*smoothstep(1.7,.2,d)*.7*uv.y*uPush[i].z;}
        mat3 im3=mat3(instanceMatrix);transformed+=(vec3(bend.x,-dot(bend,bend)*.4,bend.y)*im3)/dot(im3[0],im3[0])*.8;
        if(uClear.w>0.){vec2 ca=cameraPosition.xz,cd=uClear.xz-ca;float cs=clamp(dot(gp.xz-ca,cd)/max(dot(cd,cd),.01),0.,1.);transformed*=mix(1.,.16,uClear.w*smoothstep(1.7,.8,length(gp.xz-ca-cd*cs)));}`,
      fpars: 'varying vec2 vU;varying float vH;',
      color: `vec3 tn=vColor;vec4 cd=texture2D(map,vU);${this.fr ? '' : 'cd.rgb=vec3(pow(dot(cd.rgb,vec3(.4,.4,.2)),.75))*1.15;'}diffuseColor=vec4(cd.rgb*tn,cd.a);diffuseColor.rgb*=mix(.38,1.12,vH);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.4)))*vec3(1.15,.95,.72),uSnow*.7);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.86,.9,.96),uSnow*smoothstep(.25,.9,vH+vn(vU*70.)*.4-.2)*.75);`,
      normal: 'normal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);',
      out: '{vec3 vd=normalize(vWP-cameraPosition);float bk=pow(max(dot(vd,uSun),0.),3.);outgoingLight+=diffuseColor.rgb*uFogSun*bk*vH*1.5*treeShade(vWP);}',
    }); im.receiveShadow = true; im.frustumCulled = false; this.group.add(im);
  }
  water() {
    if (!REL.pond) return; if (this.waterM) { const w = this.waterMesh = new THREE.Mesh(this.waterG, this.waterM); w.scale.set(POND.rx * 1.2, 1, POND.rz * 1.2); w.position.set(POND.x, POND.y, POND.z); this.group.add(w); return; }
    const g = this.waterG = new THREE.CircleGeometry(1, 48); g.rotateX(-Math.PI / 2); this.cube = new THREE.WebGLCubeRenderTarget(this.q.cube, { type: THREE.HalfFloatType, generateMipmaps: false });
    const eye = new V3(0, 2 * POND.y - EYE, 0);
    const m = this.waterM = new THREE.ShaderMaterial({ uniforms: { ...U, tC: { value: this.cube.texture }, eye: { value: eye }, sc: { value: C(1, 1, 1) }, rip: { value: [0, 1, 2].map(() => new V3(0, 0, -99)) } }, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: `varying vec3 vW;uniform samplerCube tC;uniform vec3 eye,sc;uniform vec3 rip[3];uniform float uSnow,uWind;${FOGFN}${NOISE}
      void main(){vec2 p=vW.xz;float t=uTime;vec2 n=vec2(vn(p*1.6+vec2(t*.35,0.))+.5*vn(p*4.3-vec2(0.,t*.6)),vn(p*1.6+vec2(9.,t*.3))+.5*vn(p*4.3+vec2(t*.5,5.)))-.75;n*=.045*(.4+uWind);
        for(int i=0;i<3;i++){float a=t-rip[i].z;float d=length(p-rip[i].xy);if(a<5.)n+=normalize(p-rip[i].xy+.001)*sin(d*7.-a*11.)*.12*exp(-a*.9)*smoothstep(a*2.2+.3,a*2.2-.6,d);}
        vec3 vd=normalize(vW-cameraPosition);vec3 r=normalize(vW-eye);r=normalize(r+vec3(n.x,abs(n.y)*.2,n.y)*1.);vec3 c=textureCube(tC,vec3(-r.x,r.yz)).rgb;
        float fr=.10+.90*pow(1.-max(-vd.y,0.),3.2);vec3 deep=vec3(.018,.022,.014);c=mix(deep,c,fr);
        vec3 h=reflect(vd,normalize(vec3(n.x*2.2,1.,n.y*2.2)));c+=sc*pow(max(dot(h,uSun),0.),420.)*5.;
        c=mix(c,vec3(.62,.70,.78)*(.75+.3*fbm(p*.8))*.9,uSnow*.72);
        gl_FragColor=vec4(applyFog(c,vW,cameraPosition),1.);}` });
    const w = this.waterMesh = new THREE.Mesh(g, m); w.scale.set(POND.rx * 1.2, 1, POND.rz * 1.2); w.position.set(POND.x, POND.y, POND.z); this.group.add(w);
  }
  captureReflection() {
    if (!this.waterMesh) return;
    const r = this.eng.r, cc = new THREE.CubeCamera(.5, 700, this.cube); cc.position.copy(this.waterM.uniforms.eye.value); this.s.add(cc); const hide = [this.waterMesh, this.ground, this.grass, this.mist, this.leaves, this.motes].filter(Boolean); const vis = hide.map((o) => o.visible); hide.forEach((o) => { o.visible = false; });
    const cl = r.clippingPlanes; cc.update(r, this.s); r.clippingPlanes = cl; hide.forEach((o, i) => { o.visible = vis[i]; }); this.s.remove(cc);
  }
  props() {
    const wood = this.woodM ||= patch(new THREE.MeshStandardMaterial({ map: load('bark_oak'), normalMap: load('bark_oak_n', false), roughness: .85, color: C(1.05, .92, .78) }), { key: 'wood', vpars: 'varying vec3 vWN;', vnormal: 'vWN=normalize(mat3(modelMatrix)*normal);', fpars: 'varying vec3 vWN;', color: 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.91,.96),uSnow*smoothstep(.55,.85,vWN.y+(vn(vWP.xz*9.)-.5)*.3));' });
    const G = this.mirador = new THREE.Group(); if (!/monteria|montagne|etang/.test(this.lieu)) this.group.add(G);
    const log = (a, b, r0, r1 = r0, seg = 9) => { const A = new V3(...a), B = new V3(...b), d = B.clone().sub(A), L = d.length(), g = new THREE.CylinderGeometry(r1, r0, L, seg, 1); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .6, uv.getY(i) * L * .5); const m = new THREE.Mesh(g, wood); m.position.copy(A).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize()); m.castShadow = m.receiveShadow = true; return m; };
    const F = EYE - 1.62, w = .85, z0 = -.62, z1 = 1.1; G.userData.floor = F;
    for (const x of [-w, w]) for (const z of [z0, z1]) G.add(log([x * 1.35, -.3, z < 0 ? z * 1.5 : z * 1.35], [x, F + 1.04, z], .075, .06));
    for (const x of [-w, w]) G.add(log([x, F + .55, z0 - .1], [x, F + .55, z1 + .1], .04), log([x, F + 1.0, z0 - .12], [x, F + 1.0, z1 + .1], .045), log([x * 1.3, .8, z0 * 1.4], [x * 1.1, F - .3, z1 * 1.1], .04));
    G.add(log([-w - .22, F + 1.0, z0], [w + .22, F + 1.0, z0], .052), log([-w - .1, F + .55, z0], [w + .1, F + .55, z0], .04), log([-w * 1.3, .9, z0 * 1.4], [w * 1.1, F - .3, z0 * 1.1], .04));
    for (let i = 0; i < 9; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(.2, .04, 1.95), wood); p.position.set(-w + .02 + i * .21, F, .25); p.receiveShadow = p.castShadow = true; G.add(p); }
    for (let i = 0; i < 8; i++) G.add(log([-.3, .35 + i * .38, z1 + .95 - i * .1], [.3, .35 + i * .38, z1 + .95 - i * .1], .028)); for (const x of [-.3, .3]) G.add(log([x, 0, z1 + 1.04], [x, F + .7, z1 + .1], .04));
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.5, .05, .34), wood); seat.position.set(0, F + .5, .75); G.add(seat);
    if (this.lieu === 'montagne') this.rochers(); else if (this.lieu === 'etang') this.affut(log, wood); else if (this.plat) this.bottes(); else if (this.lieu === 'layon') { /* rien de plus : la forêt */ } else if (this.fr) {
    // tas de bois au bord du layon
    const R = rng(3), pile = new THREE.Group(), end = new THREE.MeshStandardMaterial({ color: C(.55, .36, .19), roughness: .9 }); patch(end, { key: 'cut', color: 'float rg=length(vWP.yz*1.);diffuseColor.rgb*=.8+.35*sin(vn(vWP.yz*14.)*20.);' });
    const lg = new THREE.CylinderGeometry(1, 1, 3.4, 12, 1); for (let r = 0; r < 4; r++) for (let i = 0; i < 8 - r; i++) { const ra = .19 + R() * .05, m = new THREE.Mesh(lg, [wood, end, end]); m.scale.set(ra, 1, ra); m.rotation.z = Math.PI / 2; m.rotation.y = 0; m.position.set((R() - .5) * .25, .2 + r * .37, i * .46 + r * .23); m.castShadow = m.receiveShadow = true; pile.add(m); }
    pile.position.set(25, height(25, -23), -24); pile.rotation.y = .5; this.group.add(pile);
    // tronc couché
    const t = log([-9, .1, -28], [-4.4, .28, -30.2], .26, .18, 12); this.group.add(t);
    } else if (this.lieu === 'monteria') this.sierra(); else this.termites();
    // jalons des angles de 30° : piquets fluo
    const fl = new THREE.MeshStandardMaterial({ color: C(1, .16, .02), emissive: C(1, .12, .01), emissiveIntensity: .35, roughness: .6 }); this.stakes = [];
    if (!/montagne|etang/.test(this.lieu)) for (const a of [-60, 60]) { const r = a * Math.PI / 180, x = Math.sin(r) * 11, z = -Math.cos(r) * 11, h = height(x, z), s = new THREE.Group(); s.add(log([0, -.2, 0], [0, 1.5, 0], .03, .028)); const b = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, .34, 10), fl); b.position.y = 1.32; const f = new THREE.Mesh(new THREE.PlaneGeometry(.42, .16, 6, 1), fl.clone()); f.material.side = THREE.DoubleSide; f.position.set(.24, 1.4, 0); s.add(b, f); s.position.set(x, h, z); this.group.add(s); this.stakes.push(s); }
  }
  air() {
    // brume en nappes
    const g = new THREE.PlaneGeometry(1, 1), n = 14, R = rng(31), im = this.mist = new THREE.InstancedMesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U, k: this.mistK = { value: 1 } }, vertexShader: 'varying vec2 vU;varying vec3 vW;varying float vS;uniform float uTime;void main(){vU=uv;vec3 c=instanceMatrix[3].xyz;vS=c.x+c.z;c.x+=sin(uTime*.03+c.z)*7.;vec2 d=normalize(cameraPosition.xz-c.xz);vec3 w=c+vec3(d.y,0.,-d.x)*position.x*instanceMatrix[0].x+vec3(0.,position.y*instanceMatrix[1].y,0.);vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: `varying vec2 vU;varying vec3 vW;varying float vS;uniform float k;${FOGFN}${NOISE}void main(){vec2 p=vU-.5;float e=smoothstep(.5,.05,length(p*vec2(1.,1.)));float d=fbm(vec2(vU.x*3.+vS+uTime*.02,vU.y*1.6+uTime*.012));float a=e*smoothstep(.28,.75,d)*smoothstep(0.,.3,vU.y)*k;vec3 r=normalize(vW-cameraPosition);float s=max(dot(r,uSun),0.);gl_FragColor=vec4(uFogCol*1.12+uFogSun*(.26*pow(s,3.)+.6*pow(s,14.)),a*.55);}` }), n);
    const M = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const p = i < 5; const x = p ? POND.x + (R() - .5) * 26 : (R() - .5) * 130, z = p ? POND.z + (R() - .5) * 12 : -30 - R() * 40; M.makeScale(24 + R() * 22, 3.4 + R() * 2.6, 1).setPosition(x, 1.3 + R() * .7, z); im.setMatrixAt(i, M); } im.frustumCulled = false; im.renderOrder = 5; this.fond.add(im); this.nappes();
    // feuilles mortes ou flocons
    const N = this.q.leaves, lg = new THREE.PlaneGeometry(1, 1), sd = new Float32Array(N * 4); for (let i = 0; i < N * 4; i++) sd[i] = R(); const ig = new THREE.InstancedBufferGeometry(); ig.index = lg.index; ig.attributes.position = lg.attributes.position; ig.attributes.uv = lg.attributes.uv; ig.setAttribute('sd', new THREE.InstancedBufferAttribute(sd, 4)); ig.instanceCount = N;
    this.leafK = { value: 1 }; this.leaves = new THREE.Mesh(ig, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, k: this.leafK }, vertexShader: `attribute vec4 sd;varying vec2 vU;varying vec3 vC;varying vec3 vW;uniform float uTime,uSnow,uWind,k;
      void main(){vU=uv;float t=uTime*(.055+.03*sd.w)*mix(1.,.75,uSnow)+sd.y*9.;float f=fract(t);vec3 c=vec3((sd.x-.5)*64.,(1.-f)*17.-.4,-3.-sd.z*46.);c.x+=sin(t*9.+sd.x*30.)*1.6+f*uWind*5.;c.z+=cos(t*7.+sd.z*20.)*1.2;
        float a=uTime*(1.5+sd.w*2.)+sd.x*40.,b=uTime*(1.1+sd.y)+sd.z*40.;float s=mix(.10,.045,uSnow)*(.7+.6*sd.w);vec3 p=vec3(position.xy*s,0.);p.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*p.yz;p.xz=mat2(cos(b),-sin(b),sin(b),cos(b))*p.xz;if(sd.w>k)p*=0.;
        if(uSnow>.5){vec4 mv=viewMatrix*vec4(c,1.);mv.xy+=position.xy*s;vW=c;gl_Position=projectionMatrix*mv;}else{vW=c+p;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}
        vC=mix(vec3(.62,.30,.07),vec3(.75,.50,.10),sd.y);}`, fragmentShader: `varying vec2 vU;varying vec3 vC,vW;uniform float uSnow;uniform vec3 uSunCol;${FOGFN}void main(){vec2 p=(vU-.5)*2.;float d=length(p*vec2(mix(1.7+.4*sin(p.y*9.),1.,uSnow),1.));if(d>1.)discard;vec3 r=normalize(vW-cameraPosition);float s=pow(max(dot(r,uSun),0.),3.);vec3 c=mix(vC*(.35+uSunCol*.18+uFogSun*s*1.4),vec3(.75,.8,.88)+uFogSun*s*.5,uSnow);gl_FragColor=vec4(applyFog(c,vW,cameraPosition),1.);}` })); this.leaves.frustumCulled = false; this.fond.add(this.leaves);
    // poussières dans la lumière
    const pn = 260, pp = new Float32Array(pn * 3); for (let i = 0; i < pn; i++) { pp[i * 3] = (R() - .5) * 26; pp[i * 3 + 1] = .5 + R() * 8; pp[i * 3 + 2] = -2 - R() * 22; } const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
    this.motK = { value: 1 }; this.motes = new THREE.Points(pg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U, k: this.motK, hp: this.motH = { value: 800 } }, vertexShader: 'uniform float uTime,hp;uniform vec3 uSun;varying float a;void main(){vec3 p=position;p.x+=sin(uTime*.23+p.y*3.)*.8;p.y+=sin(uTime*.17+p.x*2.)*.5;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=hp*.012*(1.+sin(p.x*9.)*.5)/-m.z*projectionMatrix[1][1];float s=max(dot(normalize(p-cameraPosition),uSun),0.);a=pow(s,3.)*(.5+.5*sin(uTime*1.3+p.x*7.));}', fragmentShader: 'varying float a;uniform vec3 uFogSun;uniform float k;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(uFogSun*a*k*smoothstep(.5,.0,d)*.9,1.);}' })); this.motes.frustumCulled = false; this.fond.add(this.motes);
    // vol d'oiseaux
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, .5, 0, 0, -.45, -1, 0, -.1, 0, 0, .5, 1, 0, -.1, 0, 0, -.45], 3)); const bn = 13, bi = new THREE.InstancedMesh(bg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...U, o: this.birdO = { value: new V3(-200, 45, -150) } }, vertexShader: 'uniform vec3 o;uniform float uTime;varying vec3 vW;void main(){vec3 c=instanceMatrix[3].xyz;vec3 p=position;p.y+=abs(p.x)*sin(uTime*7.+c.x)*.7;vec3 w=vec3(p.z,p.y,p.x)*vec3(1.)+c+o;vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}', fragmentShader: `varying vec3 vW;${FOGFN}void main(){gl_FragColor=vec4(applyFog(vec3(.02),vW,cameraPosition),1.);}` }), bn);
    for (let i = 0; i < bn; i++) { const s = Math.ceil(i / 2); bi.setMatrixAt(i, M.makeTranslation(-s * 2.3 + R(), R() * .8, (i % 2 ? 1 : -1) * s * 1.7)); } bi.frustumCulled = false; this.birds = bi; this.fond.add(bi);
  }
  /** Pose les nappes de brume selon le lieu. */
  nappes() { const im = this.mist, M = new THREE.Matrix4(), R = rng(31); if (!im) return; for (let i = 0; i < im.count; i++) { const p = i < 5; let x = p ? POND.x + (R() - .5) * 26 : (R() - .5) * 130, z = p ? POND.z + (R() - .5) * 12 : -30 - R() * 40, y = 1.3 + R() * .7; if (this.lieu === 'monteria') { x = (R() - .5) * 170; z = -24 - R() * 14; y = height(x, z) + 1.6; } M.makeScale(24 + R() * 22, 3.4 + R() * 2.6, 1).setPosition(x, y, z); im.setMatrixAt(i, M); } im.instanceMatrix.needsUpdate = true; }
  /** Allées herbues, fougères et bruyère en lisière. */
  sousbois(add, R, Q) {
    const semer = (N, f) => { let i = 0, t = 0; while (i < N && t < N * 20) { t++; const k = RAIS[R() * 3 | 0], d = 5 + Math.pow(R(), .8) * 118, e = (R() - .5) * 17, x = k[0] * d - k[1] * e, z = k[1] * d + k[0] * e; if (f(x, z, allee3(x, z))) i++; } };
    semer(6200 * Q, (x, z, a) => { if (a > 5.2 || Math.abs(a - .95) < .45) return 0; const k = .8 + R() * .5, b = a < 3; add(x, z, 0, b ? .9 : 1.15, b ? .30 : .62, C(k, k * (.95 + R() * .15), k * .85)); return 1; });
    semer(3600 * Q, (x, z, a) => { if (a < 4.5) return 0; const k = .7 + R() * .5, gr = R() < .25; add(x, z, 1, 1.4, .85, gr ? C(k * .55, k * .95, k * .5) : C(k, k * (.85 + R() * .3), k * .9)); return 1; });
    semer(500 * Q, (x, z, a) => { if (a < 3.6 || a > 5.6) return 0; const k = .75 + R() * .5; add(x, z, 2, 1, .5, C(k, k, k)); return 1; });
  }
  /** Chaumes ras, repousses, et maïs sur pied d'où sortent les compagnies. */
  chaumes(add, R, Q) {
    let i = 0, t = 0; const N = 11000 * Q; while (i < N && t < N * 9) { t++; const z = 5 - Math.pow(R(), 1.35) * 122, x = (R() - .5) * (70 + -z * 1.5); if (Math.hypot(x, z) < 3.2 || dansMais(x, z)) continue; const ro = (x * .94 + z * .34) * 1.19; if (Math.abs(ro - Math.round(ro)) > .28 && z > -45) continue; const k = .9 + R() * .5, v = Math.sin(x * .06 + 2) + Math.sin(z * .07 + x * .03) > 1.05; const pr = Math.hypot(x, z) < 26; add(x, z, 0, z < -50 ? 1.2 : pr ? .42 : .7, v ? .42 : pr ? .24 : .27, v ? C(k * .75, k * 1.0, k * .5) : C(k * 1.45, k * 1.25, k * .78)); i++; }
    for (const [a, b, c, d] of MAIS[this.lieu]) for (let x = a; x < b; x += .92) for (let z = c; z < d; z += 1.15 / Math.sqrt(Q)) { const k = .8 + R() * .4; add(x + (R() - .5) * .4, z + (R() - .5) * .5, 3, 1.35, 2.1, C(k * 1.25, k * 1.02, k * .62)); }
  }
  /** Épicéas et mélèzes dans le vallon, de plus en plus rares en montant. */
  sapins(put, R) {
    for (let gx = -205; gx < 205; gx += 5.2) for (let gz = -330; gz < 40; gz += 5.2) { const x = gx + (R() - .5) * 5, z = gz + (R() - .5) * 5, t = -z, y = height(x, z), [a, b] = slope(x, z), p = Math.hypot(a, b); if (Math.hypot(x, z) < 26 || p > 1.05) continue; const bas = y < -44, k = t < 60 ? (Math.abs(x) > 34 ? .30 : 0) : bas ? .72 : y < -30 ? .34 : y < -12 && Math.abs(x) > 60 ? .16 : 0, tache = .5 + .5 * Math.sin(x * .06 + 1) * Math.sin(z * .05 + 2); if (R() > k * (.35 + tache)) continue; const m = R() < .24; put(x, z, m ? 'birchA' : R() < .75 ? 'spruce' : R() < .5 ? 'pineA' : 'pineB', .42 + R() * .4 - Math.max(0, y + 50) * .003, 0, m ? C(1.1, .72, .26) : C(.72 + R() * .2, .84 + R() * .2, .74)); }
  }
  /** Herbe rase sur les vires, plus haute autour du poste. */
  alpage(add, R, Q) {
    let i = 0, t = 0; while (i < 2600 * Q && t++ < 40000) { const a = R() * 6.28, d = 2.6 + Math.pow(R(), .7) * 30, x = Math.cos(a) * d, z = Math.sin(a) * d; const k = .85 + R() * .5; add(x, z, 0, .8, .34, C(k * 1.25, k * 1.08, k * .62)); i++; }
    i = t = 0; while (i < 9000 * Q && t++ < 90000) { const x = (R() - .5) * 330, z = -165 - R() * 320, [a, b] = slope(x, z), p = Math.hypot(a, b); if (p > .85 || (p > .5 && R() < .6) || height(x, z) > 62) continue; const k = .8 + R() * .5; add(x, z, 0, 1.0, .36, C(k * 1.3, k * 1.12, k * .66)); i++; }
  }
  /** Éboulis, blocs et dalles. */
  rochers() {
    const R = rng(12), m = this.rocA ||= patch(new THREE.MeshStandardMaterial({ roughness: .95 }), { key: 'rocA', color: 'float a=fbm(vWP.xy*1.1+vWP.z),b=vn(vWP.xz*5.+vWP.y*4.);diffuseColor.rgb=mix(vec3(.30,.30,.31),vec3(.56,.54,.51),a)*(.72+.5*b)*vColor;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.46,.44,.20),smoothstep(.64,.76,vn(vWP.xz*2.1+vWP.y*2.))*.5);' }), G = [rocher(21), rocher(22), rocher(23)], sets = [[], [], []];
    const pose = (x, z, r, y = 0) => { sets[R() * 3 | 0].push([x, height(x, z) + y, z, r]); if (r > .9) this.trunks.push([x, z, r * .8, Math.hypot(x, z), height(x, z) + r * .7]); };
    for (let i = 0; i < 26; i++) { const a = lerp(-1.35, 1.35, i / 25), x = Math.sin(a) * 2.5 + (R() - .5) * .2, z = -Math.cos(a) * 1.7 + (R() - .5) * .15; if (Math.abs(a) < .28) continue; pose(x, z, .20 + R() * .16, .04); }
    for (let i = 0; i < 90; i++) { const a = R() * 6.28, d = 6 + R() * 34; pose(Math.cos(a) * d, Math.sin(a) * d, Math.pow(R(), 3) * 1.1 + .14); }
    for (let i = 0; i < 620; i++) { const x = (R() - .5) * 330, z = -150 - R() * 335, [a, b] = slope(x, z), p = Math.hypot(a, b); if (p > 1.2) continue; if (R() > .35 + .6 * smooth(.25, .8, p)) continue; pose(x, z, Math.pow(R(), 3) * 2.3 + .22); }
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(); sets.forEach((L, i) => { const im = new THREE.InstancedMesh(G[i], m, L.length); L.forEach(([x, y, z, r], j) => { M.compose(new V3(x, y, z), q.setFromEuler(E.set((R() - .5) * .6, R() * 6.3, (R() - .5) * .6)), new V3(r * (.9 + R() * .5), r * (.7 + R() * .4), r)); im.setMatrixAt(j, M); const k = .8 + R() * .4; im.setColorAt(j, C(k, k, k)); }); im.receiveShadow = true; im.frustumCulled = false; this.group.add(im); });
    // le sac à dos qui sert d'appui
    const toile = patch(new THREE.MeshStandardMaterial({ color: C(.17, .19, .11), roughness: .95 }), { key: 'org' }), cuir = patch(new THREE.MeshStandardMaterial({ color: C(.20, .10, .05), roughness: .7 }), { key: 'org' }), S = new THREE.Group(), c = new THREE.Mesh(new THREE.CapsuleGeometry(.19, .34, 6, 18).rotateZ(Math.PI / 2).scale(1, .78, 1), toile), r2 = new THREE.Mesh(new THREE.TorusGeometry(.155, .016, 6, 22).rotateY(Math.PI / 2), cuir); S.add(c); for (const x of [-.14, .14]) { const o = r2.clone(); o.scale.set(1, 1, 1.24); o.position.x = x; S.add(o); } S.position.set(.05, height(0, -1.5) + .17, -1.55); S.rotation.y = .12; this.group.add(S);
  }
  /** Roseaux tout autour de l'étang, avec des trouées devant le poste. */
  roseaux(add, R, Q) {
    const an = (x, z) => Math.atan2((z - POND.z) / POND.rz, (x - POND.x) / POND.rx);
    for (let i = 0; i < 2600 * Q; i++) { const a = R() * 6.283, d = .93 + R() * R() * .30, x = POND.x + Math.cos(a) * POND.rx * d, z = POND.z + Math.sin(a) * POND.rz * d; if (Math.abs(x) < 9.5 && z > POND.z) continue; const h = Math.abs(x) < 20 && z > -18 ? 1.15 : 1.9; const k = .8 + R() * .4; add(x, z, 3, 1.4, h, C(k * 1.05, k * .92, k * .70)); }
    for (let i = 0, t = 0; i < 9000 * Q && t < 60000; t++) { const x = (R() - .5) * 140, z = 9 - R() * 84; if (Math.hypot(x, z) < 2.4 || inPond(x, z, 1.05) || openness(x, z) < -1.5) continue; const k = .8 + R() * .5, lo = Math.hypot(x, z) < 12 ? .55 : 1; add(x, z, 0, 1.0 * (.6 + .4 * lo), .66 * lo, C(k * 1.05, k, k * .8)); i++; }
    for (let i = 0, t = 0; i < 2200 * Q && t < 30000; t++) { const x = (R() - .5) * 150, z = 12 - R() * 96, o = openness(x, z); if (o > 2.2 || o < -9) continue; const k = .7 + R() * .5; add(x, z, 1, 1.5, 1.0, C(k, k * (.85 + R() * .3), k * .9)); i++; }
  }
  /** La hutte : une palissade de branches et de roseaux, à hauteur de poitrine. */
  affut(log, wood) {
    const G = new THREE.Group(), R = rng(5); for (const [x, z] of [[-1.7, -1.05], [-.75, -1.4], [.75, -1.4], [1.7, -1.05]]) G.add(log([x, -.2, z], [x, 1.18, z], .045, .038)); for (const y of [.55, .98]) G.add(log([-1.75, y, -1.05], [-.7, y + .02, -1.42], .026), log([-.8, y, -1.42], [.8, y + .01, -1.42], .026), log([.7, y, -1.42], [1.75, y + .02, -1.05], .026));
    const pg = new THREE.CylinderGeometry(.007, .011, 1.2, 4), pm = patch(new THREE.MeshLambertMaterial({ color: C(.62, .49, .27) }), { key: 'paille2' }), n = 330, im = new THREE.InstancedMesh(pg, pm, n), M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(); for (let i = 0; i < n; i++) { const u = R() * 3.9 - 1.95, z = Math.abs(u) < .8 ? -1.45 : -1.45 + (Math.abs(u) - .8) * .40; M.compose(new V3(u, .50 + R() * .10, z - .03 + R() * .05), q.setFromEuler(E.set((R() - .5) * .14, 0, (R() - .5) * .22)), new V3(1, .80 + R() * .28, 1)); im.setMatrixAt(i, M); const k = .7 + R() * .5; im.setColorAt(i, C(k, k * .95, k * .85)); } im.frustumCulled = false; im.receiveShadow = true; G.add(im); G.position.y = height(0, -1); this.group.add(G);
  }
  /** Bottes de paille rondes, éparpillées sur la plaine. */
  bottes() {
    const m = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), { key: 'paille', color: 'diffuseColor.rgb=mix(vec3(.62,.43,.18),vec3(.86,.66,.32),vn(vWP.xy*vec2(9.,26.)+vWP.z*17.))*(.72+.4*vn(vWP.zy*vec2(30.,8.)));' }), g = new THREE.CylinderGeometry(.82, .82, 1.35, 26, 1).rotateZ(Math.PI / 2), R = rng(8);
    for (const [x, z] of this.lieu === 'champ' ? [[-70, -30], [-62, -70], [66, -24], [72, -66], [38, -98], [-34, -100], [4, -92], [60, -84]] : [[-9, -24], [-22, -34], [9, -41], [-38, -28], [29, -48], [-14, -63], [46, -62], [2, -80], [-40, -92], [60, -40], [-62, -66], [22, -112], [-20, -108]]) { const o = new THREE.Mesh(g, m); o.position.set(x, height(x, z) + .74, z); o.rotation.y = R() * 3.1; o.castShadow = o.receiveShadow = true; this.group.add(o); this.trunks.push([x, z, .85, Math.hypot(x, z), height(x, z) + 1.5]); }
  }
  /** Chênes verts de la sierra : bouquets serrés, arbres isolés, pins sur la crête. */
  encinar(put, R) {
    const vert = () => { const k = .75 + R() * .5; return C(.17 * k, .215 * k, .085 * k); }, chene = () => 'oak' + 'ABC'[R() * 3 | 0];
    for (let gx = -150; gx < 150; gx += 5.6) for (let gz = -175; gz < -15; gz += 5.6) { const x = gx + (R() - .5) * 5, z = gz + (R() - .5) * 5, s = versant(x, z), o = openness(x, z); if (s < 5 && s > -5) continue; if (z > -20 && Math.abs(x) < 24) continue; const c = Math.abs(x - 16 - 5 * Math.sin(z * .04)); if (c < 6.5) continue; const dense = o < -1.2; const bas = s < 46 && Math.abs(x) < 72; if (R() > (bas ? .014 : dense ? .6 : s > 60 ? .42 : .03)) continue; const pin = s > 74 && R() < .45; put(x, z, pin ? (R() < .5 ? 'pineA' : 'pineB') : chene(), pin ? .42 + R() * .25 : .34 + R() * .24, 0, pin ? undefined : vert()); }
    for (const [x, z, s] of [[-15, -8, .5], [21, -11, .56], [-27, -14, .5], [33, -6, .5], [-9, 26, .6], [12, 28, .62], [-22, 20, .6], [25, 21, .56], [2, 32, .6]]) put(x, z, chene(), s, 0, vert());
    for (let i = 0; i < this.q.bush * 1.3; i++) { const pres = R() < .6, x = (R() - .5) * (pres ? 60 : 200), z = pres ? -5 - R() * 11 : -50 - R() * 40; if (Math.abs(x) < 7 && pres) continue; const k = .7 + R() * .5; put(x, z, 'bush', .3 + R() * .35, 0, C(.24 * k, .29 * k, .12 * k)); }
  }
  /** Jara, lentisques et graminées sèches sur le versant. */
  jaral(add, R, Q) {
    const semer = (N, f, x0 = 105) => { let i = 0, t = 0; while (i < N && t < N * 12) { t++; const x = (R() - .5) * 2 * x0, z = 3 - Math.pow(R(), .8) * 122; if (Math.hypot(x, z) < 3.4 || (Math.abs(x) < 3.5 && z > -5)) continue; if (f(x, z)) i++; } };
    const cort = (x, z) => Math.abs(x - 16 - 5 * Math.sin(z * .04)) < 4.2;
    semer(10500 * Q, (x, z) => { if (cort(x, z) && R() < .8) return 0; const k = .9 + R() * .6, far = z < -45 ? 1.35 : 1; add(x, z, 0, 1.1 * far, .50 * far, C(k * .52, k * .43, k * .22)); return 1; });
    semer(6800 * Q, (x, z) => { const o = openness(x, z); if (cort(x, z) || o > 4.5 + R() * 3) return 0; const k = .6 + R() * .5, far = (z < -40 ? 1.25 : 1) * (z < -20 && versant(x, z) < 46 ? .72 : 1), j = R(); if (far < 1 && R() < .3) return 0; add(x, z, j < .6 ? 2 : 1, (1.15 + R() * .5) * far, (.55 + R() * .35) * far, j < .6 ? C(k * .24, k * .30, k * .16) : C(k * .20, k * .29, k * .12)); return 1; });
  }
  /** Muret du poste, rochers de granite et cortijo blanchi sur le flanc. */
  sierra() {
    const R = rng(9), m = this.rocM = patch(new THREE.MeshStandardMaterial({ roughness: .95 }), { key: 'roc', color: 'float a=fbm(vWP.xy*1.3+vWP.z),b=vn(vWP.xz*6.+vWP.y*5.);diffuseColor.rgb=mix(vec3(.30,.27,.24),vec3(.50,.46,.40),a)*(.75+.5*b)*vColor;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.40,.16),smoothstep(.62,.74,vn(vWP.xz*2.3+vWP.y*2.))*.6);' }), G = [rocher(1), rocher(2), rocher(3)], sets = [[], [], []];
    const pose = (x, z, r, y = 0, k = 1) => { sets[R() * 3 | 0].push([x, height(x, z) + y, z, r, k]); if (r > .8) this.trunks.push([x, z, r * .85, Math.hypot(x, z), height(x, z) + r * .75]); };
    for (let i = 0; i < 46; i++) { const u = i / 45, a = lerp(-1.25, 1.25, u), row = i % 3, x = Math.sin(a) * 2.6 + (R() - .5) * .14, z = -Math.cos(a) * 1.9 + .1 + (R() - .5) * .12; pose(x, z, .17 + R() * .09, .06 + row * .20); }
    for (let i = 0; i < 420; i++) { const x = (R() - .5) * 190, z = -7 - R() * 118, s = versant(x, z); if (Math.abs(x) < 4 && z > -12) continue; if (R() > (Math.abs(s) < 5 ? 1 : .55)) continue; pose(x, z, Math.pow(R(), 2.6) * 1.0 + .16); }
    for (const [x, z, r] of [[-38, -62, 2.6], [-41, -64, 3.4], [-35.5, -63.5, 1.9], [47, -78, 2.9], [50, -80, 3.8], [53.5, -77, 2.1], [-8, -96, 3.2], [-4, -98, 2.5], [-70, -52, 2.7], [74, -50, 2.4], [30, -50, 1.7], [-18, -46, 1.5], [6.5, -7.5, .9], [-6.8, -6.8, 1.0]]) pose(x, z, r, r * .15);
    const M = new THREE.Matrix4(), q = new THREE.Quaternion(), E = new THREE.Euler(); sets.forEach((L, i) => { const im = new THREE.InstancedMesh(G[i], m, L.length); L.forEach(([x, y, z, r], j) => { M.compose(new V3(x, y, z), q.setFromEuler(E.set((R() - .5) * .5, R() * 6.3, (R() - .5) * .5)), new V3(r * (.9 + R() * .4), r * (.75 + R() * .3), r)); im.setMatrixAt(j, M); const k = .8 + R() * .4; im.setColorAt(j, C(k, k, k)); }); im.castShadow = false; im.receiveShadow = true; im.frustumCulled = false; this.group.add(im); });
    const mur = patch(new THREE.MeshStandardMaterial({ color: C(.86, .83, .76), roughness: .95 }), { key: 'chaux', color: 'diffuseColor.rgb*=.82+.3*fbm(vWP.xy*1.2+vWP.z);' }), tuile = patch(new THREE.MeshStandardMaterial({ color: C(.52, .24, .13), roughness: .9 }), { key: 'tuile', color: 'diffuseColor.rgb*=.7+.45*vn(vWP.xz*5.)+.12*sin(vWP.x*22.);' }), noir = patch(new THREE.MeshStandardMaterial({ color: C(.05, .04, .03) }), { key: 'org' });
    const H = new THREE.Group(), maison = (x, y, z, w, h, d) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h + 3, d), mur); b.position.set(x, y + h / 2 - 1.5, z); const sh = new THREE.Shape([new THREE.Vector2(-d / 2 - .4, 0), new THREE.Vector2(d / 2 + .4, 0), new THREE.Vector2(0, d * .30)]), t = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: w + .7, bevelEnabled: false }), tuile); t.rotation.y = Math.PI / 2; t.position.set(x - w / 2 - .35, y + h, z); H.add(b, t); for (let i = 0; i < w / 2.6; i++) { const f = new THREE.Mesh(new THREE.PlaneGeometry(.7, i === 1 ? 2 : 1), noir); f.position.set(x - w / 2 + 1.3 + i * 2.6, y + (i === 1 ? 1 : 1.7), z + d / 2 + .02); H.add(f); } }; maison(0, 0, 0, 11, 3.4, 5.5); maison(8.2, -.4, 1.2, 6, 2.6, 4.6); maison(-6.6, .5, 1.6, 3.2, 5.2, 3.2); const hx = -58, hz = -92; H.position.set(hx, height(hx, hz + 4) + .2, hz); H.rotation.y = .35; this.group.add(H);
  }
  brousse(put, R) {
    const vert = () => { const k = .8 + R() * .5; return C(.27 * k, .31 * k, .115 * k); }, aca = () => ['acaciaA', 'acaciaA2', 'acaciaB'][R() * 3 | 0];
    for (let gx = -165; gx < 165; gx += 7.5) for (let gz = -215; gz < 60; gz += 7.5) { const x = gx + (R() - .5) * 6.5, z = gz + (R() - .5) * 6.5, o = openness(x, z), d = Math.hypot(x, z); if (d < 16 || inPond(x, z, 1.35) || (Math.abs(x) < 9 && Math.abs(z - TZ) < 9)) continue; const dens = o < 0 ? .62 : z > -30 && Math.abs(x) < 40 ? 0 : .035; if (R() > dens) continue; if (R() < .025 && o < 5) put(x, z, 'baobab', .9 + R() * .35, 0, C(.30, .33, .13)); else if (o < 0 && R() < .22) put(x, z, 'oakC', .34 + R() * .2, 0, C(.24, .26, .10)); else put(x, z, aca(), .85 + R() * .5, 0, vert()); }
    for (const [x, z, k, s] of [[-31, -58, 'baobab', 1.25], [-22, -30, 'acaciaA', 1.15], [44, -34, 'acaciaA2', 1.2], [41, -63, 'acaciaA', 1.25], [-58, -44, 'acaciaA2', 1.1], [66, -70, 'baobab', 1.1], [-5, -78, 'acaciaA', 1.2], [16, 13, 'acaciaA2', 1.1], [-15, 12, 'acaciaA', 1.1]]) put(x, z, k, s, 0, k === 'baobab' ? C(.30, .33, .13) : vert());
    for (let i = 0; i < this.q.bush; i++) { const x = (R() - .5) * 150, z = -18 - R() * 70; if (inPond(x, z, 1.4) || (Math.abs(x) < 9 && Math.abs(z - TZ) < 8)) continue; const k = .7 + R() * .5; put(x, z, 'bush', .35 + R() * .45, 0, C(.36 * k, .36 * k, .15 * k)); }
  }
  /** Grandes graminées dorées, touffes et roseaux du point d'eau. */
  herbes(add, R, Q) {
    const piste = (x, z) => Math.abs(z + 17 - 2 * Math.sin(x * .06)) < 2.2, semer = (N, f) => { let i = 0, t = 0; while (i < N && t < N * 12) { t++; const x = (R() - .5) * 196, z = 6 - Math.pow(R(), .85) * 104; if (Math.hypot(x, z) < 3.2 || piste(x, z) || inPond(x, z, 1.32)) continue; if (f(x, z)) i++; } }, touf = (x, z) => Math.sin(x * .09 + 1) + Math.sin(z * .13 + x * .04) + .7 * Math.sin(x * .27 - z * .19);
    semer(13500 * Q, (x, z) => { const t = touf(x, z); if (t < -.7 && R() < .8) return 0; const k = .9 + R() * .55, far = z < -45 ? 1.25 : 1, h = t > .9 ? 1.05 : .62; add(x, z, 0, 1.2 * far, h * far, C(k * .62, k * .49, k * .25)); return 1; });
    semer(1500 * Q, (x, z) => { if (touf(x, z) > .2) return 0; const k = .7 + R() * .5; add(x, z, 2, 1.1, .5, C(k * .34, k * .36, k * .18)); return 1; });
    for (let i = 0; i < 260 * Q; i++) { const a = R() * 6.28, d = .95 + R() * .2, x = POND.x + Math.cos(a) * POND.rx * d, z = POND.z + Math.sin(a) * POND.rz * d; if (Math.sin(a * 2 + 1) < .1) continue; add(x, z, 3, 1.4, 1.5, C(.42, .44, .22)); }
  }
  termites() {
    const R = rng(4), m = patch(new THREE.MeshStandardMaterial({ roughness: 1 }), { key: 'termite', color: 'diffuseColor.rgb=mix(vec3(.36,.19,.10),vec3(.52,.31,.18),fbm(vWP.xy*2.+vWP.z))*(.75+.4*vn(vWP.xz*8.+vWP.y*9.));' });
    for (const [x, z, h] of [[-14, -41, 2.5], [-47, -33, 3.1], [57, -47, 2.8], [28, -74, 3.2], [-70, -66, 3], [8.5, -19.5, 1.2]]) { const g = new THREE.LatheGeometry([[1, 0], [.72, .18], [.5, .42], [.36, .66], [.2, .88], [.0, 1]].map(([a, b]) => new THREE.Vector2(a * h * .42, b * h)), 14), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), y = P.getY(i), k = 1 + .22 * Math.sin(a * 3 + y * 2) + .12 * Math.sin(a * 7 + y * 5); P.setX(i, P.getX(i) * k + y * .08); P.setZ(i, P.getZ(i) * k); } g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.position.set(x, height(x, z) - .15, z); o.rotation.y = R() * 6; o.castShadow = false; o.receiveShadow = true; this.group.add(o); this.trunks.push([x, z, h * .3, Math.hypot(x, z), height(x, z) + h * .8]); }
    const rm = patch(new THREE.MeshStandardMaterial({ roughness: .95 }), { key: 'rocs', color: 'diffuseColor.rgb=mix(vec3(.40,.27,.19),vec3(.58,.42,.31),fbm(vWP.xy*1.3+vWP.z))*(.75+.5*vn(vWP.xz*6.+vWP.y*5.));' }), G = [rocher(4), rocher(5)]; for (const [x, z, r] of [[-86, -58, 4.6], [-82, -62, 6], [-78, -57, 3.4], [-85, -66, 7], [84, -86, 5.4], [79, -84, 3.6], [35, -52, .8], [-3.5, -50, .6]]) { const o = new THREE.Mesh(G[R() * 2 | 0], rm); o.position.set(x, height(x, z) + r * .25, z); o.scale.set(r, r * .95, r * .9); o.rotation.set(R() * .4, R() * 6, R() * .4); o.receiveShadow = true; this.group.add(o); this.trunks.push([x, z, r * .85, Math.hypot(x, z), height(x, z) + r]); }
  }
  setMood(name) {
    this.place(MOODS[name].lieu || 'sologne'); const m = this.mood = MOODS[name], az = m.az * Math.PI / 180, al = m.alt * Math.PI / 180; U.uSun.value.set(Math.sin(az) * Math.cos(al), Math.sin(al), -Math.cos(az) * Math.cos(al)); U.uSunCol.value.copy(m.sun);
    U.uFogCol.value.copy(m.fog); U.uFogSun.value.copy(m.fogSun); U.uFogD.value.set(...m.fd, 0); U.uSnow.value = m.snow || 0; U.uWind.value = m.wind;
    this.sun.color.copy(m.sun); this.sun.intensity = 1; this.hemi.color.copy(m.sky); this.hemi.groundColor.copy(m.gnd); this.hemi.intensity = m.hemi;
    const s = this.skyU; s.uZen.value.copy(m.zen); s.uHor.value.copy(m.hor); s.uSc.value.copy(m.sun); s.uCl.value = m.cloud; s.uDk.value = m.plume ? 0 : 1; this.mood = m; this.waterM.uniforms.sc.value.copy(m.sun);
    const g = this.eng.g; g.expo.value = m.expo; g.sat.value = m.sat; g.con.value = m.con; g.lift.value.setRGB(...m.lift); g.gain.value.setRGB(...m.gain); this.eng.rays = m.rays;
    this.leafK.value = m.snow ? 1 : m.leaf * .5; this.motK.value = m.motes; this.mistK.value = /monteria|montagne/.test(m.lieu) ? 0 : m.fd[1] > .02 ? .8 : m.fd[1] > .01 ? .5 : .12; this.mist0 = this.mistK.value; this.fd0 = m.fd; this.motes.visible = m.motes > 0;
    for (const d of this.decid || []) d.visible = !m.snow; // en janvier les feuillus sont nus
    if (this._snow !== !!m.snow) { this._snow = !!m.snow; this.impostors(); }
    this.bakeShade(); this.captureReflection(); this.onMood?.(); this.focus(0, -35);
  }
  /** Recentre la petite carte d'ombre dynamique. */
  focus(x, z, R = 30) { const c = this.sun.shadow.camera, y = height(x, z), t = this.sun.target; if (c.right !== R) { c.left = c.bottom = -R; c.right = c.top = R; c.near = 1; c.far = 160; c.updateProjectionMatrix(); } const s = U.uSun.value; t.position.set(x, y, z); this.sun.position.set(x + s.x * 80, y + Math.max(s.y, .2) * 80, z + s.z * 80); t.updateMatrixWorld(); }
  update(dt) { U.uTime.value += dt; const o = this.birdO.value; o.x += dt * 11; if (o.x > 260) o.set(-260, 38 + Math.random() * 25, -110 - Math.random() * 90); }
  /** premier tronc touché entre deux points */
hitTrunk(ax, az, bx, bz, ay = 0, by = 0) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz; for (const [x, z, r, d, top = 99] of this.trunks) { if (d > 170 && lieu !== 'montagne') continue; const t = clamp(((x - ax) * dx + (z - az) * dz) / L), qx = ax + dx * t - x, qz = az + dz * t - z; if (qx * qx + qz * qz < r * r && lerp(ay, by, t) < top) return { x, z, t }; } return null; }
}
export const QUAL = {
  haut: { imp: 512, nearD: 62, bush: 60, grass: 1, shade: 2048, cube: 512, leaves: 130, shadow: 1536, dpr: 2 },
  moyen: { imp: 384, nearD: 46, bush: 42, grass: .75, shade: 1024, cube: 256, leaves: 90, shadow: 1024, dpr: 1.5 },
  bas: { imp: 256, nearD: 34, bush: 26, grass: .5, shade: 1024, cube: 256, leaves: 60, shadow: 1024, dpr: 1.15 },
};
