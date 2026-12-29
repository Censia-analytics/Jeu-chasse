// Personnages, mains en vue subjective et carabines.
import * as THREE from 'three';
import DATA from './data-people.js';
import { U, patch, decodeMesh, clamp, lerp, smooth } from './fx.js';

export const NAMES = DATA.gaspard.names;
const PAR = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', thighR: 'hips', shinR: 'thighR' };

let env = null; export const setEnv = (t) => { env = t; for (const m of all) { m.envMap = t; m.needsUpdate = true; } };
const all = [];
/** Matière unique : peau, velours, loden, cuir, camouflage, laine, bois ciré, acier. */
export function cloth(o = {}) {
  const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, envMapIntensity: .8, side: o.side || THREE.FrontSide }), {
    key: 'cloth' + (o.key || ''), shade: o.shade, uniforms: { uShade: { value: 1 } }, vpars: 'attribute vec4 ext;varying vec4 vExt;varying vec3 vRest,vRN;', vert: 'vExt=ext;vRest=position;vRN=normal;',
    fpars: 'varying vec4 vExt;varying vec3 vRest,vRN;float mid;float gBump;float tri(vec3 p,vec3 n,float f){vec3 a=abs(n);return a.y>max(a.x,a.z)?vn(p.xz*f):(a.x>a.z?vn(p.zy*f):vn(p.xy*f));}',
    color: `diffuseColor.rgb=pow(diffuseColor.rgb,vec3(2.2));mid=floor(vExt.x*12.+.5);vec3 p=vRest;gBump=0.;
      float n1=tri(p,vRN,60.),n2=tri(p,vRN,260.),n3=tri(p,vRN,14.);
      if(mid<.5){diffuseColor.rgb*=.90+.16*n1+.06*n2;}
      else if(mid<1.5){float a=atan(p.x,p.z+.0001);float r=abs(fract(a*17.)-.5)*2.;diffuseColor.rgb*=.62+.55*smoothstep(.1,.7,r)*(.85+.3*n1);diffuseColor.rgb*=.8+.45*n3;}
      else if(mid<2.5){diffuseColor.rgb*=.72+.34*n2+.26*n1;diffuseColor.rgb*=.85+.3*n3;}
      else if(mid<3.5){diffuseColor.rgb*=.70+.35*n1+.35*n3;}
      else if(mid<4.5){float c1=smoothstep(.52,.56,tri(p+3.,vRN,15.)),c2=smoothstep(.58,.62,tri(p+9.,vRN,23.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.05,.028),c1*.88);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.17,.09),c2*(1.-c1)*.7);diffuseColor.rgb*=.85+.25*n2;}
      else if(mid<5.5){float k=.5+.5*sin(p.y*900.)*sin((p.x+p.z)*700.);diffuseColor.rgb*=.66+.3*k+.25*n1;}
      else if(mid<6.5){diffuseColor.rgb*=.75+.35*n3;}
      else if(mid<7.5){diffuseColor.rgb*=.86+.16*n2+.08*n3;}
      else if(mid<8.5){float st=tri(p*vec3(1.,.18,1.),vRN,420.);diffuseColor.rgb*=.55+.8*st;}
      else if(mid<9.5){vec2 q=abs(vRN.x)>abs(vRN.z)?p.zy:p.xy;vec2 g=abs(fract(q*vec2(26.,26.))-.5);float ln=smoothstep(.055,.02,min(g.x,g.y));float hb=step(.5,fract((q.x+abs(fract(q.y*70.)-.5)*.02)*140.));diffuseColor.rgb*=.74+.26*hb+.16*n2;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.22,.10,.05),ln*.55);}
      else if(mid<10.5){float w=p.y+p.x*.85;float g=vn(vec2(w*95.+vn(vec2(p.z*9.,w*30.))*7.,p.z*5.));float f=vn(vec2(w*560.,p.z*30.));float ve=smoothstep(.50,.60,vn(vec2(w*210.+vn(vec2(p.z*7.,w*22.))*9.,p.z*4.)));diffuseColor.rgb*=mix(vec3(.30,.24,.21),vec3(.92,.80,.70),smoothstep(.15,.85,g))*(.82+.26*f)*(1.-.45*ve);}
      else {diffuseColor.rgb*=.9+.2*n1;}
      diffuseColor.rgb*=mix(.30,1.,vExt.z);`,
    rough: 'roughnessFactor=mix(.92,.16,vExt.y);if(mid>10.5)roughnessFactor=.30;',
    out: `{float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);vec3 vd=normalize(vWP-cameraPosition);float bk=pow(max(dot(vd,uSun),0.),2.);
      float fz=(mid>.5&&mid<3.)||(mid>4.5&&mid<5.5)||mid==9.?1.:.35;outgoingLight+=diffuseColor.rgb*rim*fz*(uFogCol*.9+uFogSun*bk*2.4);
      if(mid<.5){outgoingLight+=diffuseColor.rgb*vec3(.10,.028,.014)*(1.-rim);}}`,
  });
  m.metalnessMap = null; const c = m.onBeforeCompile; m.onBeforeCompile = (s) => { c(s); s.fragmentShader = s.fragmentShader.replace('#include <metalnessmap_fragment>', 'float metalnessFactor=mid>10.5?.9:0.;'); };
  m.envMap = env; all.push(m); return m;
}
const geos = {}; const geo = (k) => geos[k] ||= decodeMesh(DATA[k]);
let mat; const M = () => mat ||= cloth();

export class Person {
  constructor(kind, o = {}) {
    this.kind = kind; const d = DATA[kind], J = d.joints; this.d = d; this.b = {}; this.t = Math.random() * 20; this.walk = 0; this.ph = 0; this.lookY = 0; this.lookX = 0; this.cheer = 0;
    const list = NAMES.map((n) => { const b = new THREE.Bone(); b.name = n; return this.b[n] = b; });
    for (const n of NAMES) { const p = PAR[n], a = J[n], q = p ? J[p] : [0, 0, 0]; this.b[n].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); if (p) this.b[p].add(this.b[n]); }
    this.root = new THREE.Group(); this.root.add(this.b.hips); const inv = NAMES.map((n) => new THREE.Matrix4().makeTranslation(-J[n][0], -J[n][1], -J[n][2]));
    this.skel = new THREE.Skeleton(list, inv); this.mesh = new THREE.SkinnedMesh(geo(kind), o.mat || M()); this.mesh.bind(this.skel, new THREE.Matrix4()); this.mesh.bindMode = 'detached'; this.mesh.bindMatrixInverse.identity(); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true;
    this.mesh.matrixAutoUpdate = false; this.mesh.matrixWorldAutoUpdate = false; this.mesh.matrixWorld.identity(); this.root.add(this.mesh);
    if (o.gun !== false) { // carabine à la bretelle
      const g = this.gun = makeRifle(kind, false); const C = J.chest; g.scale.setScalar(1.12); g.position.set(-.19 - C[0], 1.36 - C[1], -.20 - C[2]); g.rotation.set(1.45, .10, 0, 'YXZ'); this.b.chest.add(g);
    }
  }
  update(dt) {
    this.t += dt; const t = this.t, b = this.b, br = Math.sin(t * 1.5), w = this.walk;
    b.chest.rotation.set(-.012 * br, Math.sin(t * .37) * .03, 0); b.spine.rotation.set(0, Math.sin(t * .31) * .02, Math.sin(t * .43) * .012);
    b.neck.rotation.set(this.lookX * .4, this.lookY * .4, 0); b.head.rotation.set(.012 * br + this.lookX * .6 + Math.sin(t * .7) * .012, this.lookY * .6 + Math.sin(t * .53) * .05, Math.sin(t * .41) * .025);
    b.armL.rotation.z = .015 * br; b.armR.rotation.z = -.015 * br;
    if (this.kind === 'aymar') { b.foreL.rotation.x = -.04 + Math.sin(t * 2.2) * .03 - this.cheer * .3; }
    if (w > 0) { this.ph += dt * w * 4.4; const s = Math.sin(this.ph), c = Math.cos(this.ph); b.thighL.rotation.x = -s * .5; b.thighR.rotation.x = s * .5; b.shinL.rotation.x = Math.max(0, c) * .8 + .08; b.shinR.rotation.x = Math.max(0, -c) * .8 + .08; b.hips.position.y = .95 - Math.abs(s) * .03 * 1; b.armL.rotation.x = s * .25; }
  }
  dispose() { this.root.parent?.remove(this.root); this.skel.dispose(); }
}

// ---------- carabines
const lathe = (pts, seg = 28) => { const g = new THREE.LatheGeometry(pts.map(([z, r]) => new THREE.Vector2(r, z)), seg); g.rotateX(Math.PI / 2); return g; }; // axe z, points (z, rayon)
const mets = {}; const metal = (c, r, m = .95) => mets[c + r] ||= (() => { const q = patch(new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, envMap: env, envMapIntensity: .75 }), { key: 'metal', rough: 'roughnessFactor*=.85+.4*vn(vWP.xy*0.+gl_FragCoord.xy*.0);' }); all.push(q); return q; })();
/** boîte aux arêtes arrondies, le long de z */
const boite = (w, h, d, r) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.moveTo(a, -b - r / 2); s.absarc(a - r / 2 + r / 2, -b, r / 2, -Math.PI / 2, 0); s.absarc(a, b, r / 2, 0, Math.PI / 2); s.absarc(-a, b, r / 2, Math.PI / 2, Math.PI); s.absarc(-a, -b, r / 2, Math.PI, Math.PI * 1.5); return new THREE.ExtrudeGeometry(s, { depth: d - r, bevelEnabled: true, bevelThickness: r / 2, bevelSize: r / 2, bevelSegments: 4, curveSegments: 6 }).translate(0, 0, -(d - r) / 2); };
/** Fusils de chasse : juxtaposé, superposé, semi-auto, à pompe. */
/** vue de l'œil : la crosse, collée à la joue, s'affine et descend pour ne pas boucher la vue */
const fps = {}; function geoVue(K) { return fps[K] ||= (() => { const G = geo(K), g = new THREE.BufferGeometry(); for (const k in G.attributes) g.setAttribute(k, G.attributes[k]); g.setIndex(G.index); g.boundingSphere = G.boundingSphere; const P = G.attributes.position.clone(); for (let i = 0; i < P.count; i++) { const t = smooth(.05, .26, P.getZ(i)); P.setX(i, P.getX(i) * (1 - .40 * t)); P.setY(i, P.getY(i) - .040 * t); } g.setAttribute('position', P); return g; })(); }
/** sépare la crosse et le devant : sur un fusil qui bascule, le devant part avec les canons */
function coupe(K, z0, vue) { const G = vue ? geoVue(K) : geo(K), P = G.attributes.position, I = G.index, a = [], b = []; for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; (P.getZ(t[0]) + P.getZ(t[1]) + P.getZ(t[2]) < 3 * z0 ? a : b).push(...t); } return [a, b].map((x) => { const g = new THREE.BufferGeometry(); for (const k in G.attributes) g.setAttribute(k, G.attributes[k]); g.setIndex(x); g.boundingSphere = G.boundingSphere; return g; }); }
/** une cartouche : l'étui rouge, le culot de laiton tourné vers l'arrière (+z) */
export function cartouche() { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(.0088, .0088, .050, 18).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xb3201a, roughness: .5 })), b = new THREE.Mesh(new THREE.CylinderGeometry(.0097, .0092, .014, 18).rotateX(Math.PI / 2), metal(0xd9a944, .3)); b.position.z = .031; g.add(a, b); return g; }
function makeFusil(kind, fpsView, o = {}) {
  const g = new THREE.Group(), F = o.fin || {}, acier = F.a ? metal(...F.a) : metal(0x23262b, .46, .8), noir = metal(0x101113, .62, .3), argent = F.a ? acier : metal(0x8d9299, .40), or = metal(0xc79a3e, .28), bois = F.c ? metal(...F.c) : new THREE.MeshStandardMaterial({ color: 0x4a2814, roughness: .42, envMap: env, envMapIntensity: .5 }); if (!F.c) all.push(bois);
  const dbl = kind === 'juxta' || kind === 'superpose', K = kind === 'auto' ? 'sa' : kind === 'pompe' ? 'sg' : kind === 'superpose' ? 'st' : 'sg'; const mc = F.c ? metal(...F.c) : M(), piv = new THREE.Group(); piv.position.set(0, -.022, -.10); g.add(piv); if (dbl) { const [av, ar] = coupe(K, -.056, fpsView), a = new THREE.Mesh(av, mc); a.position.set(0, .022, .10); piv.add(a); g.add(new THREE.Mesh(ar, mc)); } else g.add(new THREE.Mesh(fpsView ? geoVue(K) : geo(K), mc));
  const add = (geom, m, x = 0, y = 0, z = 0, p = piv) => { const q = new THREE.Mesh(geom, m); q.position.set(x, p === piv ? y + .022 : y, p === piv ? z + .10 : z); p.add(q); return q; };
  const mz = kind === 'pompe' ? -.76 : kind === 'auto' ? -.80 : -.84, canon = (x, y) => { add(lathe([[mz, .0001], [mz, .0088], [mz + .003, .0112], [-.45, .0116], [-.20, .0135], [-.05, .0162], [-.045, .0001]]), acier, x, y); add(lathe([[mz - .0006, .0001], [mz - .0006, .0086]], 18), metal(0x040404, 1, 0), x, y); };
  let top = .0125; if (kind === 'juxta') { canon(-.0116, 0); canon(.0116, 0); add(new THREE.BoxGeometry(.0105, .004, Math.abs(mz) - .06), noir, 0, .0095, (mz - .06) / 2); top = .0118; } else if (kind === 'superpose') { canon(0, .002); canon(0, -.0215); for (const s of [-1, 1]) add(new THREE.BoxGeometry(.002, .010, Math.abs(mz) - .1), acier, s * .0098, -.010, (mz - .06) / 2); add(new THREE.BoxGeometry(.0085, .004, Math.abs(mz) - .06), noir, 0, .0155, (mz - .06) / 2); top = .0178; } else { canon(0, .002); add(new THREE.BoxGeometry(.0080, .004, Math.abs(mz) - .06), noir, 0, .0155, (mz - .06) / 2); top = .0178; add(new THREE.CylinderGeometry(.0112, .0112, .46, 20).rotateX(Math.PI / 2), kind === 'pompe' ? noir : acier, 0, -.0235, -.28); add(new THREE.SphereGeometry(.0114, 16, 10), noir, 0, -.0235, -.51); }
  // ligne de mire : l'encoche (mire) et la perle (guidon) sont à la même hauteur yl, l'œil se place exactement dessus
  const yl = kind === 'juxta' ? .0262 : kind === 'superpose' ? .0290 : .0325, zm = dbl ? -.066 : -.050, ym = kind === 'juxta' ? .012 : kind === 'superpose' ? .0165 : .018; add(new THREE.CylinderGeometry(.0022, .0034, yl - top, 10), noir, 0, (yl + top) / 2 - .003, mz + .012); add(new THREE.SphereGeometry(.0086, 18, 12), new THREE.MeshBasicMaterial({ color: 0xffa62e }), 0, yl, mz + .010); g.userData.guidon = new THREE.Vector3(0, yl, mz + .010); g.userData.mire = new THREE.Vector3(0, yl, zm);
  { const p = dbl ? piv : g, h0 = yl - .0058; for (const s of [-1, 1]) add(boite(.0062, yl + .0052 - ym, .006, .0008), noir, s * .0092, (yl + .0052 + ym) / 2, zm, p); add(new THREE.BoxGeometry(.0244, h0 - ym + .002, .0062), noir, 0, (h0 + ym) / 2, zm, p); }
  if (dbl) { add(new THREE.CapsuleGeometry(.0205, .20, 6, 18).rotateX(Math.PI / 2).scale(1.05, .72, 1), bois, 0, kind === 'juxta' ? -.011 : -.032, -.205); const b = add(boite(kind === 'juxta' ? .046 : .038, kind === 'juxta' ? .036 : .050, .105, .009), argent, 0, kind === 'juxta' ? -.005 : -.011, .002, g); b.castShadow = !fpsView; for (const s of [-1, 1]) { const p = add(new THREE.CircleGeometry(.0125, 22), or, s * (kind === 'juxta' ? .0236 : .0196), -.008, .0, g); p.rotation.y = s * Math.PI / 2; } g.userData.canons = piv; }
  else { add(boite(.036, .056, .19, .012), noir, 0, -.009, .02, g); const ft = new THREE.Group(); g.add(ft); if (kind === 'pompe') { add(new THREE.CylinderGeometry(.0215, .0215, .17, 22).rotateX(Math.PI / 2), bois, 0, -.0215, -.33, ft); for (let i = 0; i < 9; i++) add(new THREE.TorusGeometry(.0214, .0016, 6, 22), noir, 0, -.0215, -.265 - i * .0165, ft); g.userData.pompe = ft; } else add(new THREE.CapsuleGeometry(.0215, .22, 6, 18).rotateX(Math.PI / 2).scale(1, .95, 1), bois, 0, -.018, -.24, ft); }
  if (fpsView) { const L = g.userData.cart = []; if (dbl) for (const [x, y] of kind === 'juxta' ? [[-.0116, 0], [.0116, 0]] : [[0, .002], [0, -.0215]]) { const c = cartouche(); c.userData.p = [x, y + .022, .026]; c.visible = false; piv.add(c); L.push(c); add(new THREE.CircleGeometry(.0095, 20), new THREE.MeshBasicMaterial({ color: 0x050505 }), x, y, -.0444); } else { const c = cartouche(); c.visible = false; g.add(c); L.push(c); } }
  const bolt = new THREE.Group(); if (!dbl) { const c = new THREE.Mesh(new THREE.CapsuleGeometry(.004, .012, 4, 10).rotateZ(Math.PI / 2), argent); c.position.set(.022, -.002, .01); bolt.add(c); } g.add(bolt); g.userData.bolt = bolt; g.userData.muzzle = new THREE.Vector3(0, 0, mz - .02); g.userData.eject = new THREE.Vector3(.02, .012, .02);
  g.traverse((q) => { if (q.isMesh) { q.castShadow = !fpsView; q.receiveShadow = false; if (fpsView) q.frustumCulled = false; } }); return g;
}
export function makeRifle(kind, fpsView = true, o = {}) {
  if (o.fusil) return makeFusil(kind, fpsView, o);
  const opt = o.opt || 'approche', dbl = o.dbl;
  const k = kind[0], g = new THREE.Group(), F = o.fin || {}, steel = F.a ? metal(...F.a) : metal(k === 't' ? 0x55585e : 0x1c1e22, k === 'g' ? .42 : .3), black = metal(0x101113, .45, .6), gold = metal(0xc79a3e, .28), silver = metal(0xb8bcc2, .22);
  const st = new THREE.Mesh(fpsView ? geoVue('s' + k) : geo('s' + k), F.c ? metal(...F.c) : M()); g.add(st); const add = (geom, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geom, m); o.position.set(x, y, z); g.add(o); return o; };
  const mz = k === 'a' ? -.74 : k === 't' ? -.80 : -.78;
  for (const bx of dbl ? [-.0098, .0098] : [0]) add(lathe([[mz, .0001], [mz, .0062], [mz + .004, .0085], [mz + .02, .0088], [-.45, .0098], [-.22, .0128], [-.12, .0165], [-.06, .0168]]), steel, bx);
  for (const bx of dbl ? [-.0098, .0098] : [0]) add(lathe([[mz - .0005, .0001], [mz - .0005, .0042]], 14), metal(0x050505, 1, 0), bx);
  if (dbl) { const p = add(new THREE.CapsuleGeometry(.021, .07, 6, 20).rotateX(Math.PI / 2), silver, 0, -.006, -.015); p.scale.set(1.1, 1, 1); add(new THREE.BoxGeometry(.006, .005, .60), steel, 0, .009, -.42); }
  add(new THREE.CapsuleGeometry(.0172, .17, 6, 20).rotateX(Math.PI / 2), k === 't' ? silver : steel, 0, -.001, .02); // boîtier
  if (k === 't') for (const s of [-1, 1]) { const p = add(new THREE.CapsuleGeometry(.0105, .06, 4, 14).rotateX(Math.PI / 2), gold, s * .0082, -.004, .02); p.scale.x = .95; }
  if (opt !== 'point') add(new THREE.BoxGeometry(.004, .012, .018), black, 0, .014, mz + .03); if (opt !== 'point') add(new THREE.SphereGeometry(opt === 'libre' ? .0050 : .0022, 12, 10), k === 'a' || opt === 'libre' ? new THREE.MeshBasicMaterial({ color: 0xff5a10 }) : gold, 0, .021, mz + .024);
  if (opt === 'libre') { g.userData.guidon = new THREE.Vector3(0, .021, mz + .024); g.userData.mire = new THREE.Vector3(0, .021, -.245); }
  // culasse mobile
  const bolt = new THREE.Group(); bolt.add(new THREE.Mesh(lathe([[.025, .0001], [.025, .0085], [.121, .0085], [.1245, .0072], [.1245, .0052], [.1225, .0046], [.1225, .0001]], 40), silver)); bolt.add(new THREE.Mesh(lathe([[.1210, .0001], [.1210, .0028], [.1262, .0024], [.1268, .0001]], 24), black)); const arm = new THREE.Mesh(new THREE.CylinderGeometry(.0042, .0038, .05, 10), silver); arm.position.set(.024, -.010, .098); arm.rotation.z = -2.03; const kn = new THREE.Mesh(new THREE.SphereGeometry(.0098, 16, 12), k === 't' ? metal(0x5a2f16, .4, .1) : steel); kn.position.set(.046, -.023, .100); bolt.add(arm, kn); g.add(bolt); bolt.visible = !dbl;
  // hausse
  if (opt === 'libre') { for (const s of [-1, 1]) add(new THREE.BoxGeometry(.0085, .011, .004), black, s * .0078, .0165, -.245); add(new THREE.BoxGeometry(.024, .006, .006), black, 0, .0125, -.245); }
  // lunette
  const sc = new THREE.Group(), R = o.opt ? (opt === 'approche' ? 1.22 : .66) : k === 'a' ? 1.18 : k === 't' ? 1.05 : .92; sc.position.set(0, .046 + (R - 1) * .02, .03); g.add(sc); const sm = (geom, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geom, m); o.position.set(x, y, z); sc.add(o); return o; };
  sm(lathe([[-.185, .0225 * R], [-.186, .0245 * R], [-.13, .0245 * R], [-.095, .0152], [.075, .0152], [.10, .0205 * R], [.150, .0205 * R], [.152, .0185 * R]], 32), black);
  sm(new THREE.CylinderGeometry(.0125, .0135, .024, 20), black, 0, .022, -.005); sm(new THREE.CylinderGeometry(.0125, .0135, .024, 20).rotateZ(-Math.PI / 2), black, .022, 0, -.005);
  const ln = new THREE.MeshPhysicalMaterial({ color: k === 'a' ? 0x3a1450 : 0x10203a, roughness: .05, metalness: .9, envMap: env, envMapIntensity: 2 }); all.push(ln); sm(new THREE.SphereGeometry(.05, 22, 8, 0, 6.3, 0, .46).rotateX(-Math.PI / 2).scale(R, R, 1), ln, 0, 0, -.135); sm(new THREE.CircleGeometry(.0185 * R, 26), ln, 0, 0, .149);
  if (k === 't') sm(lathe([[-.128, .0252 * R], [-.122, .0252 * R]]), gold);
  if (k === 'a') { sm(new THREE.BoxGeometry(.012, .02, .03), black, -.022, 0, -.01); const led = sm(new THREE.SphereGeometry(.003, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff2010 }), -.029, .006, -.01); g.userData.led = led; const tag = new THREE.Mesh(new THREE.PlaneGeometry(.022, .034), new THREE.MeshStandardMaterial({ color: 0xf4f0e2, side: THREE.DoubleSide, roughness: .8 })); tag.position.set(-.03, -.028, -.10); tag.rotation.set(.2, .5, .1); sc.add(tag); }
  for (const z of [-.05, .045]) { sm(new THREE.TorusGeometry(.0165, .0035, 8, 24), black, 0, 0, z); sm(new THREE.BoxGeometry(.012, .026, .012), black, 0, -.022 * R, z); }
  if (opt === 'libre' || opt === 'point') { sc.clear(); g.userData.led = null; }
  if (opt === 'point') { // viseur ouvert
for (const z of [-.040, -.030]) sm(new THREE.TorusGeometry(.0255, .0022, 10, 48).scale(1, .84, 1), black, 0, 0, z); sm(new THREE.CylinderGeometry(.0268, .0268, .011, 48, 1, true).rotateX(Math.PI / 2).scale(1, .84, 1), black, 0, 0, -.035); sm(new THREE.BoxGeometry(.034, .012, .055), black, 0, -.0265, -.03);
    const gl = new THREE.MeshBasicMaterial({ color: 0x9fc4ff, transparent: true, opacity: .05, depthWrite: false }); sm(new THREE.CircleGeometry(.023, 36).scale(1, .83, 1), gl, 0, 0, -.036);
  }
  g.userData.bolt = bolt; g.userData.muzzle = new THREE.Vector3(0, 0, mz - .02); g.userData.eject = new THREE.Vector3(.02, .012, .05);
  if (k === 'g') { const tape = sm(lathe([[-.03, .0162], [-.012, .0162]]), new THREE.MeshStandardMaterial({ color: 0x4a4a46, roughness: .9 })); tape.visible = false; }
  g.traverse((o) => { if (o.isMesh) { o.castShadow = !fpsView; o.receiveShadow = false; if (fpsView) o.frustumCulled = false; } });
  return g;
}
/** Bras et carabine attachés à la caméra. */
export function makeViewModel(kind, mod = kind, o = {}) {
  const v = new THREE.Group(), r = makeRifle(mod, true, o), G = geo('h' + kind[0]), d = DATA['h' + kind[0]]; v.add(r);
  const part = (q) => { const g = new THREE.BufferGeometry(); for (const k in G.attributes) if (!/skin/.test(k)) g.setAttribute(k, G.attributes[k]); g.setIndex(G.index); g.setDrawRange(...d.g[q]); g.boundingSphere = G.boundingSphere; const m = new THREE.Mesh(g, M()); m.frustumCulled = false; v.add(m); return m; };
  v.userData = { rifle: r, L: part('L'), R: part('R') }; return v;
}
