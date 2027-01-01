// L'armurerie : les armes à gagner, leurs accessoires, leur maîtrise, et ce que tout cela change au tir.
import * as DG from './data-game.js';
const { RIFLES, CALIBRES, FUSILS, PLOMBS, OPTIQUES } = DG;
const CAL = () => ({ ...CALIBRES, ...(DG.AFRI || {}) });

// ---------- accessoires
// n : tier (rang) ; p : prix de base en louis ; m : maîtrise de l'arme demandée ; e : effets (multiplicateurs, sauf mag et souffle)
// cyc : durée entre deux balles ; rel : rechargement ; ep : temps pour épauler ; sway : tremblement ; disp : dispersion ; kick : recul ; peur : affolement au coup de feu ; p, v : force et vitesse de la balle ; perce : chance de traverser ; pts, or, mai : points, louis et maîtrise gagnés
export const EMPL = {
  cal: { nom: 'Calibre', ic: '<path d="M9 20V10c0-3 1.500-5 3-7 1.500 2 3 4 3 7v10zM9 16h6M8 20h8"/>' },
  mun: { nom: 'Balles', ic: '<path d="M6 20v-8c0-2 .8-3.500 2-5 1.200 1.500 2 3 2 5v8zM14 20v-8c0-2 .8-3.500 2-5 1.200 1.500 2 3 2 5v8zM6 17h4M14 17h4"/>' },
  visee: { nom: 'Visée', ic: '<circle cx="12" cy="12" r="7.500"/><path d="M12 2v7M12 15v7M2 12h7M15 12h7"/>' },
  culasse: { nom: 'Culasse', ic: '<path d="M3 9h12v5H3zM15 10h4v3h-4M11 14l3 5"/><circle cx="15" cy="20" r="1.600"/>' },
  mag: { nom: 'Chargeur', ic: '<path d="M7 3h9l2 16-9 2zM9.500 8h6M10 12h6M10.500 16h6"/>' },
  canon: { nom: 'Canon', ic: '<path d="M2 10h20v4H2zM6 10v4M10 10v4"/>' },
  bouche: { nom: 'Bouche', ic: '<path d="M2 11h6v3H2zM8 8h13v9H8zM12 8v9M16.500 8v9"/>' },
  crosse: { nom: 'Crosse', ic: '<path d="M2 8c5 0 6-1 9 1h11v8c-5 0-8-3-11-3-1 2-1 4-3 4s-1-5-6-6z"/>' },
  cartou: { nom: 'Cartouches', ic: '<path d="M3 9h18v7H3zM6 20V6M10 20V6M14 20V6M18 20V6"/>' },
  bretelle: { nom: 'Bretelle', ic: '<path d="M3 6c0 15 18 15 18 0M3 6V3M21 6V3M7.500 14.500v3M16.500 14.500v3"/>' },
  appui: { nom: 'Appui', ic: '<path d="M4 7h16M12 7L6 21M12 7l6 14"/>' },
  grigri: { nom: 'Grigri', ic: '<path d="M12 2v5M12 7c-6 3-5 12 2 15-2-5-1-9 3-11-1-3-3-4-5-4z"/>' },
  maitre: { nom: 'Chef-d’œuvre', ic: '<path d="M12 3l2.700 5.700 6.300.8-4.600 4.300 1.200 6.200L12 17l-5.600 3 1.200-6.200L3 9.500l6.300-.8z"/>' },
};
export const PIECES = {
  mun: {
    plomb: { nom: 'Plomb nu', t: 'La balle de tous les jours.', n: 0 },
    pointe: { nom: 'Pointe bleue', t: 'Elle file plus droit et s’ouvre mieux.', n: 1, p: 180, m: 1, e: { v: 1.08, p: 1.08 } },
    cuivre: { nom: 'Cuivre massif', t: 'Elle ne se brise pas : elle traverse.', n: 2, p: 420, m: 2, e: { p: 1.16, perce: .25 } },
    noire: { nom: 'Noire « Foudre »', t: 'Rapide et brutale.', n: 3, p: 850, m: 4, e: { p: 1.25, v: 1.07, perce: .2 } },
    or: { nom: 'Balle d’or', t: 'Gravée une par une. Les points aussi valent plus.', n: 4, p: 1700, m: 6, e: { p: 1.34, v: 1.06, perce: .4, pts: 1.08 } },
    solide: { nom: 'Solide laiton', t: 'Pour les géants : rien ne l’arrête.', n: 2, p: 700, m: 2, e: { p: 1.12, perce: 1 } },
    nickel: { nom: 'Plomb nickelé', t: 'Une gerbe plus régulière.', n: 1, p: 250, m: 2, e: { n: 1.12 } },
    tungstene: { nom: 'Tungstène', t: 'Une gerbe dense, même très haut.', n: 2, p: 900, m: 4, e: { n: 1.26 } },
  },
  visee: {
    mire: { nom: 'Mire d’origine', t: 'Un cran, un guidon de laiton. À l’ancienne.', n: 0, o: 'libre', zoom: 1.25 },
    fibre: { nom: 'Fibre optique', t: 'Un guidon qui brille, on le trouve tout de suite.', n: 1, p: 120, m: 1, o: 'libre', zoom: 1.42, e: { ep: .9 } },
    plume: { nom: 'Bande ventilée', t: 'Une bande haute et un guidon rouge vif.', n: 2, p: 450, m: 2, o: 'libre', e: { ep: .8 } },
    pr1: { nom: 'Point rouge premier prix', t: 'Gros point qui bave, verre violet, pile faiblarde.', n: 1, p: 250, m: 1, o: 'point', zoom: 1.6, ret: 'pr1' },
    lun1: { nom: 'Lunette 4 × 32 d’occasion', t: 'Réticule épais, verre jauni, champ étroit.', n: 2, p: 380, m: 2, o: 'battue', zoom: 2.35, champ: .80, ret: 'lun1', e: { ep: 1.12 } },
    pr2: { nom: 'Point rouge net', t: 'Petit point franc, les deux yeux ouverts.', n: 2, p: 650, m: 2, o: 'point', zoom: 1.85, ret: 'pr2', e: { ep: .92 } },
    holo: { nom: 'Viseur holographique', t: 'Un cercle et un point : idéal quand ça galope.', n: 3, p: 1100, m: 3, o: 'point', zoom: 2, ret: 'holo', e: { ep: .85 } },
    lun2: { nom: 'Lunette de battue 1-6 × 24', t: 'Champ large, réticule fin, point lumineux.', n: 3, p: 1200, m: 3, o: 'battue', zoom: 2.5, champ: .96, ret: 'lun2' },
    app: { nom: 'Lunette d’approche 3-12 × 56', t: 'On choisit l’œil. Champ étroit.', n: 3, p: 1300, m: 3, o: 'approche', zoom: 6, champ: 1, ret: 'app', e: { ep: 1.15, disp: .8 } },
    lun3: { nom: 'Battue Prestige 1-8 × 30', t: 'Champ immense, et des repères pour prendre de l’avance.', n: 4, p: 2200, m: 5, o: 'battue', zoom: 2.75, champ: 1.10, ret: 'lun3', e: { ep: .9 } },
    maitre: { nom: 'Lunette « Grand Veneur »', t: 'Bagues d’or, verre parfait, réticule de feu.', n: 5, p: 3600, m: 6, o: 'battue', zoom: 2.95, champ: 1.17, ret: 'maitre', e: { ep: .82, sway: .92 } },
  },
  culasse: {
    std: { nom: 'D’origine', t: 'Elle accroche un peu.', n: 0 },
    polie: { nom: 'Culasse polie', t: 'Elle glisse enfin.', n: 1, p: 200, m: 1, e: { cyc: .86 } },
    bois: { nom: 'Boule en loupe', t: 'Une boule de noyer qui tombe dans la main.', n: 2, p: 480, m: 2, e: { cyc: .76 } },
    titane: { nom: 'Titane bleui', t: 'Cannelée, légère, très vive.', n: 3, p: 1000, m: 4, e: { cyc: .65 } },
    or: { nom: 'Culasse dorée', t: 'Deux doigts suffisent.', n: 4, p: 2100, m: 6, e: { cyc: .55 } },
    eject: { nom: 'Éjecteurs automatiques', t: 'Les étuis sautent tout seuls.', n: 1, p: 600, m: 2, e: { rel: .7 } },
  },
  mag: { c3: { nom: '3 coups', t: 'Le chargeur de série.', n: 0, mag: 3 }, c5: { nom: '5 coups', t: 'Deux de plus, ça change une compagnie.', n: 1, p: 320, m: 1, mag: 5 }, c8: { nom: '8 coups', t: 'Pour les grosses compagnies.', n: 2, p: 950, m: 3, mag: 8, e: { sway: 1.04 } }, c10: { nom: '10 coups', t: 'Talon orange. Déraisonnable, et alors ?', n: 3, p: 2000, m: 5, mag: 10, e: { sway: 1.06 } } },
  canon: {
    std: { nom: 'D’origine', t: 'Droit, sans histoire.', n: 0 }, flute: { nom: 'Canon cannelé', t: 'Plus léger, plus précis.', n: 1, p: 450, m: 2, e: { ep: .92, sway: .94, disp: .65 } }, lourd: { nom: 'Canon lourd', t: 'Lent à monter, puis il ne bouge plus.', n: 2, p: 600, m: 2, e: { ep: 1.14, sway: .80, disp: .45 } }, octo: { nom: 'Canon octogonal', t: 'Pans coupés et filet d’or. La balle sort plus fort.', n: 3, p: 1300, m: 4, e: { v: 1.06, p: 1.07, disp: .6 } }, carbone: { nom: 'Gainé de carbone', t: 'Une plume, et droit comme un fil.', n: 4, p: 2300, m: 5, e: { ep: .78, sway: .86, disp: .35, v: 1.04 } },
    regl: { nom: 'Choke demi', t: 'Une gerbe un peu plus serrée.', n: 1, p: 220, m: 1, e: { serre: .90, n: 1.06 } }, full: { nom: 'Choke plein doré', t: 'Serrée : pour les oiseaux très hauts.', n: 2, p: 750, m: 3, e: { serre: .78, n: 1.14 } },
  },
  bouche: {
    nue: { nom: 'Nue', t: 'Rien au bout du canon.', n: 0 }, frein1: { nom: 'Frein de bouche', t: 'Moins de recul, mais ça claque fort.', n: 1, p: 260, m: 1, e: { kick: .72, ret: 1.15, peur: 1.2 } }, sil1: { nom: 'Silencieux d’occasion', t: 'Lourd, mais les sangliers s’affolent moins.', n: 2, p: 500, m: 2, sil: .55, e: { kick: .86, peur: .55, ep: 1.12 } }, frein2: { nom: 'Frein à trois chambres', t: 'L’arme ne relève presque plus.', n: 3, p: 900, m: 3, e: { kick: .48, ret: 1.4, peur: 1.3 } }, sil2: { nom: 'Silencieux', t: 'Un souffle. La compagnie garde son allure.', n: 4, p: 1500, m: 4, sil: .36, e: { kick: .74, peur: .25, ep: 1.06 } }, sil3: { nom: 'Silencieux carbone', t: 'Discret, léger, et le recul fond.', n: 5, p: 2600, m: 6, sil: .24, e: { kick: .60, ret: 1.25, peur: .08 } },
  },
  crosse: {
    origine: { nom: 'D’origine', t: 'Elle a vécu.', n: 0 }, noyer: { nom: 'Noyer quadrillé', t: 'Bien en main, quadrillage net.', n: 1, p: 260, m: 1, e: { sway: .90 } }, noir: { nom: 'Synthétique noire', t: 'Appui-joue réglable, insensible à la pluie.', n: 2, p: 520, m: 2, e: { sway: .84, ret: 1.1 } }, camo: { nom: 'Camouflage sous-bois', t: 'Appui-joue réglable. Les animaux s’affolent moins.', n: 3, p: 800, m: 3, e: { sway: .82, peur: .85 } }, select: { nom: 'Noyer de choix', t: 'Veines flammées, appui-joue de cuir.', n: 4, p: 1300, m: 4, e: { sway: .77, ret: 1.18 } }, loupe: { nom: 'Loupe de noyer', t: 'Un tableau. Et elle ne bouge plus.', n: 5, p: 2400, m: 5, e: { sway: .70, ret: 1.3, souffle: 1.5 } },
  },
  cartou: { sans: { nom: 'Sans', t: 'Les balles sont au fond de la poche.', n: 0 }, toile: { nom: 'Brassard de toile', t: 'Trois cartouches sous la main.', n: 1, p: 130, m: 1, e: { rel: .82 } }, cuir: { nom: 'Cuir cousu main', t: 'Cinq cartouches, rangées sur la crosse.', n: 2, p: 420, m: 2, e: { rel: .65 } }, plaque: { nom: 'Plaque rapide', t: 'Huit cartouches, prêtes à partir.', n: 3, p: 1100, m: 4, e: { rel: .47 } } },
  bretelle: { sans: { nom: 'Sans', t: 'On la porte à bout de bras.', n: 0 }, ficelle: { nom: 'Ficelle à ballots', t: 'Gaspard jure que ça suffit.', n: 1, p: 60, m: 1, e: { ep: .90 } }, cuir: { nom: 'Bretelle de cuir', t: 'Boucles de laiton, elle se patine.', n: 2, p: 300, m: 2, e: { ep: .76 } }, neo: { nom: 'Néoprène', t: 'Elle amortit, l’arme monte toute seule.', n: 3, p: 700, m: 3, e: { ep: .63, sway: .96 } }, eclair: { nom: 'Bretelle éclair', t: 'Orange, à dégagement rapide.', n: 4, p: 1400, m: 5, e: { ep: .46 } } },
  appui: { sans: { nom: 'Sans', t: 'À bras francs.', n: 0 }, patin: { nom: 'Patin de mirador', t: 'Une semelle de gomme pour la rambarde.', n: 1, p: 240, m: 2, e: { sway: .88 } }, bipied: { nom: 'Bipied', t: 'Stable comme un rocher, un peu lourd.', n: 2, p: 800, m: 3, e: { sway: .74, ep: 1.12 } }, bicarb: { nom: 'Bipied carbone', t: 'Le rocher, sans le poids.', n: 3, p: 1700, m: 5, e: { sway: .66 } } },
  grigri: { sans: { nom: 'Sans', t: 'Vous ne croyez pas à la chance.', n: 0 }, defense: { nom: 'Défense de sanglier', t: 'Tous les points montent un peu.', n: 1, p: 300, m: 2, e: { pts: 1.06 } }, plume: { nom: 'Plumes de bécasse', t: 'Plus de souffle au moment de viser.', n: 2, p: 300, m: 2, e: { souffle: 2.5 } }, queue: { nom: 'Queue de renard', t: 'Elle porte bonheur : plus de louis.', n: 3, p: 600, m: 3, e: { or: 1.18 } }, trompe: { nom: 'Petite trompe', t: 'L’arme s’apprivoise plus vite.', n: 4, p: 600, m: 3, e: { mai: 1.25 } } },
  maitre: { non: { nom: 'Version de série', t: 'Elle attend son exploit.', n: 0 }, oui: { nom: 'Chef-d’œuvre', t: 'Gravée, sertie d’or, loupe de noyer. Il n’y en a qu’une.', n: 5, p: 0, m: 6, ex: 1, e: { sway: .88, cyc: .92, p: 1.06, n: 1.06, pts: 1.10 } } },
};
const TOUT = { culasse: ['std', 'polie', 'bois', 'titane', 'or'], mag: ['c3', 'c5', 'c8', 'c10'], canon: ['std', 'flute', 'lourd', 'octo', 'carbone'], bouche: ['nue', 'frein1', 'sil1', 'frein2', 'sil2', 'sil3'], crosse: ['origine', 'noyer', 'noir', 'camo', 'select', 'loupe'], cartou: ['sans', 'toile', 'cuir', 'plaque'], bretelle: ['sans', 'ficelle', 'cuir', 'neo', 'eclair'], appui: ['sans', 'patin', 'bipied', 'bicarb'], grigri: ['sans', 'defense', 'plume', 'queue', 'trompe'], maitre: ['non', 'oui'], mun: ['plomb', 'pointe', 'cuivre', 'noire', 'or'] };
const PC = { c243: [0, 1], c7: [220, 1], c300: [480, 2], c93: [480, 2], c375: [1100, 3], c470: [900, 2], c600: [0, 1], p16: [0, 1], p12: [200, 1], p20: [200, 1], p28: [350, 2], p410: [500, 3] };
const ex = (t, n, f) => ({ t, n, f }), cible = (l) => l.key && l.kind !== 'bonus';
// mod : geste de la culasse ; k : multiplicateur de prix ; cond : ce qu'il faut avoir fait ; exploit : ouvre le chef-d'œuvre
export const ARMES = {
  verrou: { nom: 'Baikal Los-7', genre: 'Verrou', bio: 'Hêtre verni, bronzage usé, un tour de ruban adhésif. Elle a tout vu, et elle tire.', prix: 0, k: 1, mod: 'gaspard', cycle: 1.12, reload: 2.5, sway: 1.08, disp: .0008, ep: 1.5, cal: ['c243', 'c7', 'c300'], visee: ['mire', 'fibre', 'pr1', 'lun1', 'pr2', 'lun2'], sans: { mag: ['c10'], bouche: ['sil3', 'frein2'], canon: ['carbone', 'octo'], appui: ['bicarb'] }, exploit: ex('40 sangliers avec elle', 40, (L) => L.filter((l) => l.kind === 'boar' && l.key).length) },
  tikka: { nom: 'Tikka T3x', genre: 'Verrou', bio: 'Finlandaise, nette et précise. La culasse glisse comme sur la glace.', prix: 900, k: 1.1, mod: 'gaspard', cycle: .92, reload: 2.1, sway: .92, disp: .0005, ep: 1.3, cal: ['c243', 'c7', 'c300', 'c93'], visee: ['mire', 'fibre', 'pr1', 'lun1', 'pr2', 'lun2', 'app', 'lun3'], sans: { canon: ['octo'] }, exploit: ex('25 balles parfaites', 25, (L) => L.filter((l) => l.belle === 2 || /^(tete|cou)$/.test(l.zone)).length) },
  lineaire: { nom: 'Browning Maral', genre: 'Linéaire', bio: 'On tire, on ramène, on retire. Bascule gravée, faite pour la battue.', prix: 2200, k: 1.2, mod: 'thibault', cycle: .64, reload: 1.9, sway: 1, disp: .0007, ep: 1.15, cal: ['c7', 'c300', 'c93'], visee: ['mire', 'fibre', 'pr1', 'lun1', 'pr2', 'holo', 'lun2', 'lun3'], sans: { canon: ['lourd'], appui: ['bipied', 'bicarb'] }, cond: ex('Faire bouler 25 sangliers', 25, (A) => A.carnet('sanglier', 'solitaire', 'monstre', 'colosse', 'ferme')), exploit: ex('15 triplés', 15, (L) => L.filter((l) => l.n === 3).length) },
  semi: { nom: 'Benelli Argo', genre: 'Semi-auto', bio: 'Elle se recharge seule. Le doigt est le seul frein.', prix: 3400, k: 1.3, mod: 'aymar', cycle: .29, reload: 1.7, sway: 1.16, disp: .0007, ep: 1.1, cal: ['c7', 'c300', 'c93'], visee: ['mire', 'fibre', 'pr1', 'pr2', 'holo', 'lun2', 'lun3'], sans: { canon: ['lourd', 'octo'], appui: ['bipied', 'bicarb'] }, cond: ex('Réussir 12 triplés', 12, (A) => A.s.tot.trip || 0), exploit: ex('10 quadruplés', 10, (L) => L.filter((l) => l.n === 4).length) },
  mauser: { nom: 'Mauser M98 Magnum', genre: 'Verrou', bio: 'La grande classique d’Afrique. Massive, sûre, elle ne recule devant rien.', prix: 4200, k: 1.35, mod: 'gaspard', cycle: 1.0, reload: 2.3, sway: .78, disp: .0005, ep: 1.35, cal: ['c93', 'c375'], visee: ['mire', 'fibre', 'pr2', 'lun2', 'app', 'lun3', 'maitre'], sans: { mag: ['c8', 'c10'], bouche: ['sil1', 'sil2', 'sil3'], canon: ['flute', 'carbone'], crosse: ['camo'] }, mun: ['plomb', 'cuivre', 'solide', 'or'], cond: ex('15 animaux à plus de 80 m', 15, (A) => A.s.tot.loin || 0), exploit: ex('20 animaux à plus de 80 m', 20, (L) => L.filter((l) => cible(l) && l.d > 80).length) },
  blaser: { nom: 'Blaser R8 Ultimate', genre: 'Linéaire', bio: 'Trou de pouce, armeur rouge, culasse linéaire. L’horlogerie allemande.', prix: 6500, k: 1.5, mod: 'thibault', cycle: .50, reload: 1.6, sway: .80, disp: .0003, ep: 1, cal: ['c7', 'c300', 'c93', 'c375'], visee: ['mire', 'fibre', 'pr2', 'holo', 'lun2', 'app', 'lun3', 'maitre'], sans: { crosse: ['noir', 'noyer'] }, cond: ex('Maîtrise 4 avec une carabine', 4, (A) => A.maxi(0)), exploit: ex('80 prises avec elle', 80, (L) => L.filter(cible).length) },
  express: { nom: 'Express Verney-Carron', genre: 'Juxtaposé', bio: 'Deux canons, deux détentes, l’élégance du doublé.', prix: 7000, k: 1.5, mod: 'gaspard', dbl: true, cycle: .10, reload: 1.7, sway: .92, disp: .0008, ep: .95, mag: 2, cal: ['c93', 'c375', 'c470'], visee: ['mire', 'fibre', 'pr2', 'holo', 'lun2'], seul: ['cal', 'mun', 'visee', 'culasse', 'crosse', 'cartou', 'bretelle', 'grigri', 'maitre'], sans: { crosse: ['noir', 'camo', 'origine'] }, mun: ['plomb', 'cuivre', 'solide', 'or'], base: { crosse: 'select' }, culasse: ['std', 'eject'], cond: ex('Réussir 30 doublés', 30, (A) => A.s.tot.doub || 0), exploit: ex('25 doublés avec elle', 25, (L) => L.filter((l) => l.n === 2).length) },
  walther: { nom: 'Walther RS3', genre: 'Linéaire bullpup', bio: 'La culasse sous la joue, le chargeur dans la crosse. Courte, stable, venue de demain.', prix: 11000, k: 1.8, mod: 'thibault', cycle: .42, reload: 1.5, sway: .66, disp: .0002, ep: .8, cal: ['c7', 'c300'], visee: ['mire', 'fibre', 'pr2', 'holo', 'lun2', 'app', 'lun3', 'maitre'], sans: { mag: ['c3'], crosse: ['origine', 'noyer'], canon: ['octo', 'lourd', 'carbone'] }, base: { mag: 'c5', crosse: 'select' }, cond: ex('Maîtrise 5 avec une carabine', 5, (A) => A.maxi(0)), exploit: ex('30 balles parfaites', 30, (L) => L.filter((l) => l.belle === 2 || /^(tete|cou)$/.test(l.zone)).length) },
  nitro: { nom: 'Express .600 Nitro', genre: 'Juxtaposé géant', bio: 'Deux tubes énormes, un éléphant d’or. Pas de gadget : il n’en a pas besoin.', prix: 15000, k: 2, mod: 'gaspard', dbl: true, cycle: .16, reload: 2.3, sway: 1.02, disp: .0009, ep: 1.25, mag: 2, cal: ['c600'], visee: ['mire', 'fibre', 'pr2'], seul: ['cal', 'mun', 'visee', 'culasse', 'cartou', 'bretelle', 'grigri', 'maitre'], mun: ['plomb', 'solide', 'or'], base: { crosse: 'loupe' }, culasse: ['std', 'eject'], cond: ex('Coucher 10 géants : buffles, éléphants', 10, (A) => A.carnet('buffle', 'elephant', 'dagga', 'tusker')), exploit: ex('20 géants avec lui', 20, (L) => L.filter((l) => /buffle|elephant/.test(l.kind)).length) },
  // fusils
  juxta: { f: 1, nom: 'Baikal MP-43', genre: 'Juxtaposé', bio: 'Deux canons, zéro chichi. Il pivote tout seul vers l’oiseau.', prix: 0, k: 1, exploit: ex('20 doublés en plein vol', 20, (L) => L.filter((l) => l.n === 2).length) },
  pompe: { f: 1, nom: 'Remington 870', genre: 'À pompe', bio: 'Le claquement du fût entre chaque coup. Une grosse gerbe.', prix: 700, k: 1.1, cond: null, exploit: ex('15 triplés', 15, (L) => L.filter((l) => l.n === 3).length) },
  superpose: { f: 1, nom: 'Browning B525', genre: 'Superposé', bio: 'Un canon sur l’autre, une gerbe serrée. Précis, même de loin.', prix: 1900, k: 1.25, cond: ex('Faire tomber 20 oiseaux', 20, (A) => A.s.tot.ois || 0), exploit: ex('25 oiseaux à plus de 34 m', 25, (L) => L.filter((l) => l.kind === 'oiseau' && l.d > 34).length) },
  auto: { f: 1, nom: 'Benelli Raffaello', genre: 'Semi-auto', bio: 'Recul tout doux, trois cartouches d’affilée. La reine des triplés.', prix: 3200, k: 1.35, cond: ex('10 triplés en plein vol', 10, (A) => A.s.tot.ptrip || 0), exploit: ex('10 quadruplés', 10, (L) => L.filter((l) => l.n === 4).length) },
  quatre: { f: 1, nom: 'Famars Rombo', genre: 'Quatre canons', bio: 'Quatre tubes, quatre coups, une folie d’armurier italien.', prix: 9000, k: 1.8, mod: 'quatre', mag: 4, cycle: .15, reload: 1.9, sway: .95, dbl: true, serre: .95, st: [3, 5], cond: ex('Maîtrise 5 avec un fusil', 5, (A) => A.maxi(1)), exploit: ex('60 oiseaux avec lui', 60, (L) => L.filter((l) => l.kind === 'oiseau').length) },
};
const PARF = { juxta: 1, superpose: 1, quatre: 1 };
for (const [id, a] of Object.entries(ARMES)) {
  a.id = id; if (a.f) { const b = FUSILS[id] || {}; for (const k of ['mag', 'cycle', 'reload', 'sway', 'dbl', 'serre', 'doux', 'st', 'mod']) a[k] ??= b[k]; a.ep = { juxta: 1.3, pompe: 1.25, superpose: 1.1, auto: 1, quatre: 1.05 }[id]; a.disp = 0; a.cal = ['p16', 'p12', 'p20', 'p28', 'p410']; a.visee = ['mire', 'fibre', 'plume']; a.canon = ['std', 'regl', 'full']; a.mun = ['plomb', 'nickel', 'tungstene']; a.seul = ['cal', 'mun', 'visee', 'canon', PARF[id] ? 'culasse' : 'mag', 'crosse', 'cartou', 'bretelle', 'grigri', 'maitre']; a.culasse = ['std', 'eject']; a.sans = { mag: ['c10'], crosse: PARF[id] ? ['noir', 'camo'] : [], ...a.sans }; }
  a.slots = {}; for (const s of Object.keys(EMPL)) { if (a.seul && !a.seul.includes(s)) continue; const no = a.sans?.[s] || []; a.slots[s] = (a[s] && Array.isArray(a[s]) ? a[s] : TOUT[s]).filter((x) => !no.includes(x)); } for (const [s, v] of Object.entries(a.base || {})) if (a.slots[s]) a.slots[s] = [v, ...a.slots[s].filter((x) => x !== v && PIECES[s][x].n > PIECES[s][v].n)];
}
/** une pièce, calibre compris, avec son prix pour cette arme */
export function piece(id, s, x) { const a = ARMES[id], i = a.slots[s].indexOf(x); if (s === 'cal') { const C = a.f ? PLOMBS[x] : CAL()[x], [p, m] = PC[x] || [400, 2]; return { id: x, nom: a.f ? `Calibre ${C.nom}` : C.nom, t: C.bio, p: i ? Math.round(p * a.k / 10) * 10 : 0, m: i ? m : 1, n: i, C }; } const q = PIECES[s][x]; return { id: x, ...q, p: i ? Math.round((q.p || 0) * a.k / 10) * 10 : 0, m: i ? q.m || 1 : 1 }; }

// ---------- maîtrise
export const SEUILS = [0, 3000, 10000, 24000, 46000, 78000, 120000], TITRES = ['Découverte', 'Familière', 'Bien en main', 'Complice', 'Redoutable', 'Fidèle', 'Légendaire'];
const NEUTRE = { cyc: 1, rel: 1, ep: 1, sway: 1, disp: 1, kick: 1, ret: 1, peur: 1, p: 1, v: 1, perce: 0, souffle: 0, pts: 1, or: 1, mai: 1, n: 1, serre: 1 };
const PRET = { mun: 'pointe', visee: 'fibre', culasse: 'polie', mag: 'c5', canon: 'std', bouche: 'nue', crosse: 'noyer', cartou: 'cuir', bretelle: 'cuir', appui: 'sans', grigri: 'sans', maitre: 'non' }, BASEO = { libre: ['fibre', 'mire'], point: ['pr2', 'pr1'], battue: ['lun2', 'lun1'], approche: ['app'] };
export class Armurerie {
  constructor(store, prog) {
    this.store = store; this.prog = prog; let s = store.get('armurerie', null); this.neuf = !s;
    if (!s) s = { louis: 150 + Math.min(9000, Math.round(prog.s.xp / 14 / 10) * 10), armes: {}, r: 'verrou', f: 'juxta', tot: {} }; // l'expérience déjà gagnée donne une bourse de départ
    for (const [k, v] of Object.entries({ louis: 0, armes: {}, r: 'verrou', f: 'juxta', tot: {} })) s[k] ??= v; this.s = s; for (const id of ['verrou', 'juxta']) this.e(id); if (!s.armes[s.r]) s.r = 'verrou'; if (!s.armes[s.f]) s.f = 'juxta';
  }
  save() { this.store.set('armurerie', this.s); }
  /** état d'une arme possédée (créé au besoin) */
  e(id) { const A = this.s.armes; if (!A[id]) A[id] = { xp: 0, a: [], c: {}, ex: 0 }; return A[id]; }
  a(id) { return !!this.s.armes[id]; }
  niv(id) { const x = this.s.armes[id]?.xp || 0; let i = 0; while (i + 1 < SEUILS.length && x >= SEUILS[i + 1]) i++; return i + 1; }
  part(id) { const x = this.s.armes[id]?.xp || 0, n = this.niv(id); return n >= SEUILS.length ? 1 : (x - SEUILS[n - 1]) / (SEUILS[n] - SEUILS[n - 1]); }
  maxi(f) { return Math.max(0, ...Object.keys(this.s.armes).filter((k) => ARMES[k] && !!ARMES[k].f === !!f).map((k) => this.niv(k))); }
  carnet(...K) { const c = this.prog.s.carnet || {}; return K.reduce((n, k) => n + (c[k]?.n || 0), 0); }
  cond(id) { const c = ARMES[id].cond; if (!c) return null; const v = Math.min(c.n, c.f(this)); return { t: c.t, n: c.n, v, ok: v >= c.n }; }
  possede(id, s, x) { return ARMES[id].slots[s][0] === x || !!this.s.armes[id]?.a.includes(s + ':' + x); }
  monte(id, s) { const L = ARMES[id].slots[s], x = this.s.armes[id]?.c[s]; return x && L.includes(x) && this.possede(id, s, x) ? x : L[0]; }
  /** ce qu'il manque pour avoir une pièce : null si on peut l'acheter */
  manque(id, s, x) { const P = piece(id, s, x), n = this.niv(id); if (P.ex) { const E = ARMES[id].exploit, v = Math.min(E.n, this.s.armes[id]?.ex || 0); if (n < P.m) return { m: P.m }; if (v < E.n) return { ex: E, v }; } if (n < P.m) return { m: P.m }; if (this.s.louis < P.p) return { l: P.p - this.s.louis }; return null; }
  acheterArme(id) { const A = ARMES[id], c = this.cond(id); if (this.a(id) || (c && !c.ok) || this.s.louis < A.prix) return false; this.s.louis -= A.prix; this.e(id); this.prend(id); return true; }
  acheter(id, s, x) { if (!this.a(id) || this.possede(id, s, x) || this.manque(id, s, x)) return false; this.s.louis -= piece(id, s, x).p; this.e(id).a.push(s + ':' + x); this.monter(id, s, x); return true; }
  monter(id, s, x) { if (!this.possede(id, s, x)) return false; this.e(id).c[s] = x; this.save(); return true; }
  prend(id) { this.s[ARMES[id].f ? 'f' : 'r'] = id; this.save(); }
  /** pièces nouvelles, à portée de bourse et de maîtrise */
  offres(id) { let n = 0; if (!this.a(id)) return 0; for (const [s, L] of Object.entries(ARMES[id].slots)) for (const x of L) if (!this.possede(id, s, x) && !this.manque(id, s, x)) n++; return n; }
  /** pièces montées ; essai : { emplacement: pièce } pour voir avant d'acheter */
  config(id, essai = {}) { const c = { id }; for (const s of Object.keys(ARMES[id].slots)) c[s] = essai[s] || this.monte(id, s); c.maitre = c.maitre === 'oui'; c.crosse ||= ARMES[id].base?.crosse; return c; }
  /** choix envoyé au jeu, dans la forme qu'il connaît déjà */
  arme() { const r = this.s.r, f = this.s.f, V = PIECES.visee[this.monte(r, 'visee')]; return { r, f, c: this.monte(r, 'cal'), g: this.monte(f, 'cal'), o: V.o }; }
  /** arme prêtée par un mode : accessoires corrects, sans rien débloquer */
  pretee(id, cal, o) { const a = ARMES[id], c = { id }; for (const s of Object.keys(a.slots)) c[s] = a.slots[s].includes(PRET[s]) ? PRET[s] : a.slots[s][0]; if (cal) c.cal = cal; if (o) c.visee = BASEO[o][0]; c.maitre = false; c.crosse ||= a.base?.crosse; return c; }
  /** réglages de tir : à partir de l'arme demandée par le jeu, renvoie { rf, cal, op, c, e } */
  profil(arme, plomb, essai) {
    let id = plomb ? arme.f : arme.r; if (!ARMES[id]) id = plomb ? 'juxta' : 'verrou'; const a = ARMES[id], mien = (essai || id === (plomb ? this.s.f : this.s.r)) && (this.a(id) || essai), cv = plomb ? arme.g : arme.c; let c = mien ? this.config(id, essai) : this.pretee(id, cv, plomb ? null : arme.o);
    if (mien && !essai) { if (cv && cv !== c.cal) c.cal = cv; const V = PIECES.visee[c.visee]; if (!plomb && arme.o && V.o !== arme.o) c.visee = (BASEO[arme.o] || []).find((v) => this.possede(id, 'visee', v)) || a.slots.visee.find((v) => PIECES.visee[v].o === arme.o) || BASEO[arme.o][0]; }
    const e = { ...NEUTRE }; for (const s in PIECES) { const q = PIECES[s][s === 'maitre' ? (c.maitre ? 'oui' : 'non') : c[s]]; if (q?.e && (a.slots[s] || s === 'crosse')) for (const k in q.e) e[k] = /perce|souffle/.test(k) ? e[k] + q.e[k] : e[k] * q.e[k]; }
    const B = plomb ? PLOMBS[c.cal] : CAL()[c.cal] || CALIBRES.c7, V = PIECES.visee[c.visee] || PIECES.visee.mire, mag = a.dbl ? a.mag : a.slots.mag ? PIECES.mag[c.mag].mag : a.mag; c.gros = plomb ? 1 : .86 + .15 * Math.min(2.6, B.p);
    const cal = { ...B, v: B.v * e.v, p: B.p * e.p, kick: B.kick * e.kick, ret: B.ret * e.ret, cyc: B.cyc * (a.dbl ? 1 : e.cyc), peur: Math.min(1, B.peur * e.peur), perce: B.perce > 1 ? B.perce : Math.min(e.perce >= 1 ? 2 : .97, B.perce + e.perce), sil: PIECES.bouche[c.bouche]?.sil || 0 }; if (plomb) cal.n = B.n * e.n;
    const rf = { nom: a.nom, mag, cycle: a.cycle, reload: a.reload * e.rel, sway: a.sway * e.sway, mod: a.mod, dbl: a.dbl, st: a.st, doux: a.doux, serre: (a.serre || 1) * e.serre, disp: a.disp * e.disp, ep: a.ep * e.ep, souffle: e.souffle }, base = OPTIQUES[V.o] || OPTIQUES.libre, op = { ...base, nom: V.nom, zoom: V.zoom || base.zoom, champ: V.champ || 1, ret: V.ret }; return { id, rf, cal, op, c, e, prete: !mien };
  }
  /** six jauges de 0 à 1 pour la fiche */
  jauges(id, essai) { const a = ARMES[id], P = this.profil({ r: id, f: id, ...(a.f ? { g: null } : {}) }, !!a.f, essai || {}), { rf, cal } = P, q = (x) => Math.max(.04, Math.min(1, x)), mag = Math.max(2, rf.dbl ? rf.mag : rf.mag - (cal.moins || 0)); return [[a.f ? 'Gerbe' : 'Puissance', q(a.f ? cal.n / 1.45 : Math.log2(1 + cal.p) / 2.05)], [a.f ? 'Portée' : 'Précision', q(a.f ? 1.55 - rf.serre : 1 - Math.sqrt(rf.disp / .0012) * .82)], ['Cadence', q(1 - Math.pow(rf.cycle * cal.cyc / 1.35, .6))], ['Épaulé', q(1.12 - rf.ep * .62)], ['Stabilité', q(1.18 - rf.sway * .62 - cal.kick * .12)], ['Chargeur', q(.72 * (1 - rf.reload / 3.2) + .034 * mag), `${mag}`]]; }
  /** fin de partie : louis, maîtrise, exploits. Renvoie de quoi l'annoncer */
  clore(g, score, medaille) {
    const L = g.log.filter((l) => l.key), id = g.pf?.id, mien = id && !g.pf.prete, e = g.pf?.e || NEUTRE, T = this.s.tot, s = Math.max(0, Math.min(score, 15000)), ct = (k, f) => { T[k] = (T[k] || 0) + L.filter(f).length; }; ct('prises', cible); ct('doub', (l) => l.n === 2); ct('trip', (l) => l.n === 3); ct('loin', (l) => l.kind !== 'oiseau' && l.d > 80); ct('ois', (l) => l.kind === 'oiseau'); ct('ptrip', (l) => l.kind === 'oiseau' && l.n === 3);
    const louis = Math.round((s / 9 + ({ bronze: 120, argent: 280, or: 550 }[medaille] || 0)) * e.or); this.s.louis += louis; const r = { louis, id, nom: id && ARMES[id].nom, mien };
    if (mien) { const E = this.e(id), n0 = this.niv(id), x0 = E.ex; r.p0 = this.part(id); E.xp += Math.round(s * e.mai); E.ex += ARMES[id].exploit.f(L); r.n0 = n0; r.n1 = this.niv(id); r.p1 = this.part(id); const X = ARMES[id].exploit; r.exploit = x0 < X.n && E.ex >= X.n ? X.t : ''; r.neuf = r.n1 > n0 ? Object.entries(ARMES[id].slots).flatMap(([sl, K]) => K.filter((x) => !this.possede(id, sl, x) && piece(id, sl, x).m > n0 && piece(id, sl, x).m <= r.n1).map((x) => piece(id, sl, x).nom)) : []; }
    r.offres = mien ? this.offres(id) : 0; this.save(); return r;
  }
}

// ---------- réticules (repère de -100 à 100, bord du champ à 100)
const noir = 'stroke="#050505"', lg = (a, w = 1) => `<path d="${a}" stroke-width="${w}" fill="none" stroke-linecap="butt"/>`;
export const RETICULES = {
  pr1: () => `<circle r="7" fill="#ff2a12" opacity=".20" stroke="none"/><ellipse rx="3.300" ry="2.900" fill="#ff3a1a" stroke="none" opacity=".92"/><path d="M2 1l7 4" stroke="#ff3a1a" stroke-width="1.400" opacity=".45"/>`,
  pr2: () => `<circle r="3" fill="#ff2a12" opacity=".22" stroke="none"/><circle r="1.250" fill="#ff2410" stroke="none"/>`,
  holo: () => `<g stroke="#ff2a12" fill="none" stroke-width=".9"><circle r="11.500"/><path d="M0-11.500v-3M0 11.500v3M-11.500 0h-3M11.500 0h3"/></g><circle r="1.100" fill="#ff2410" stroke="none"/>`,
  lun1: () => `<defs><radialGradient id="jauni"><stop offset="0" stop-color="#c9a44a" stop-opacity=".10"/><stop offset=".72" stop-color="#8a6a24" stop-opacity=".20"/><stop offset="1" stop-color="#2a1e08" stop-opacity=".82"/></radialGradient></defs><circle r="100" fill="url(#jauni)" stroke="none"/><g stroke="#e9dcb8" stroke-width=".35" opacity=".35"><path d="M-62-38l24 15M31 49l21-9M-20 64l8 9"/></g><g ${noir} transform="rotate(1.400)">${lg('M-100 0H-17M100 0H17', 5.5)}${lg('M0 100V6', 5.5)}<path d="M-2.750 7L0 0l2.750 7z" fill="#050505" stroke="none"/></g>`,
  lun2: () => `<g ${noir}>${lg('M-100 0H-36M100 0H36M0 100V36', 3)}${lg('M-36 0H36M0 36V-100', .7)}</g><circle r="1.700" fill="#ff2a12" stroke="none"/>`,
  app: () => `<g ${noir}>${lg('M-100 0H-46M100 0H46M0 100V46M0-100V-46', 2.4)}${lg('M-46 0H46M0 46V-46', .5)}</g>`,
  lun3: () => `<g ${noir}>${lg('M-100 0H-52M100 0H52M0 100V52', 2.4)}${lg('M-52 0H-13M52 0H13M0 52V13', .55)}</g><g stroke="#ff3a1a" fill="none" stroke-width=".9"><path d="M-11 0a11 11 0 0122 0" transform="rotate(25)" opacity="0"/><circle r="10" stroke-dasharray="11.700 4" stroke-dashoffset="5.850"/><path d="M-20-2.500v5M20-2.500v5M-30-1.800v3.600M30-1.800v3.600"/></g><circle r="1.300" fill="#ff2410" stroke="none"/>`,
  maitre: () => `<g ${noir}>${lg('M-100 0H-58M100 0H58M0 100V58', 1.8)}</g><g stroke="#ff5a1a" fill="none" stroke-width=".8"><path d="M-9-5.500A10.500 10.500 0 01-5.500-9M9-5.500A10.500 10.500 0 005.500-9M-9 5.500A10.500 10.500 0 00-5.500 9M9 5.500A10.500 10.500 0 015.500 9"/><path d="M-18 0l-3-2v4zM18 0l3-2v4zM-28 0l-3-2v4zM28 0l3-2v4zM-38 0l-3-2v4zM38 0l3-2v4z" fill="#ff5a1a" stroke="none"/><path d="M0 14v5M0 24v5M0 34v5" stroke-width=".6"/></g><circle r="3.200" fill="#ff5a1a" opacity=".25" stroke="none"/><path d="M0-2.100L2.100 0 0 2.100-2.100 0z" fill="#ffd25a" stroke="none"/>`,
};
