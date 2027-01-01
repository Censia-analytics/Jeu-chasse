// Personnages, mains en vue subjective et carabines.
import * as THREE from 'three';
import DATA from './data-people.js';
import { makeArme, cartoucheDe, setEnvArmes } from './armes3d.js';
import { U, patch, decodeMesh, clamp, lerp, smooth } from './fx.js';

export const NAMES = DATA.gaspard.names;
const PAR = { spine: 'hips', chest: 'spine', neck: 'chest', head: 'neck', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', thighR: 'hips', shinR: 'thighR' };

let env = null; export const setEnv = (t) => { env = t; setEnvArmes(t); for (const m of all) { m.envMap = t; m.needsUpdate = true; } };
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
      const g = this.gun = makeArme(o.arme || PORTE[kind] || PORTE.gaspard, false); const C = J.chest; g.scale.setScalar(1.12); g.position.set(-.19 - C[0], 1.36 - C[1], -.20 - C[2]); g.rotation.set(1.45, .10, 0, 'YXZ'); this.b.chest.add(g);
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

// Les armes viennent de js/armes3d.js.
/** armes de départ de chaque chasseur, quand ce n'est pas celle du joueur */
const PORTE = { gaspard: { id: 'verrou', visee: 'mire', crosse: 'origine', bretelle: 'ficelle' }, thibault: { id: 'lineaire', visee: 'lun2', crosse: 'select', bretelle: 'cuir', mag: 'c3' }, aymar: { id: 'semi', visee: 'pr1', crosse: 'noir', bretelle: 'neo', mag: 'c5' } };
/** une cartouche de chasse vide, pour l'éjection */
export const cartouche = () => cartoucheDe('plomb');
/** Bras et carabine attachés à la caméra. */
export function makeViewModel(kind, c) {
  const v = new THREE.Group(), r = makeArme({ ...c, bretelle: 'sans' }, true), G = geo('h' + kind[0]), d = DATA['h' + kind[0]]; v.add(r);
  const part = (q) => { const g = new THREE.BufferGeometry(); for (const k in G.attributes) if (!/skin/.test(k)) g.setAttribute(k, G.attributes[k]); g.setIndex(G.index); g.setDrawRange(...d.g[q]); g.boundingSphere = G.boundingSphere; const m = new THREE.Mesh(g, M()); m.frustumCulled = false; v.add(m); return m; };
  v.userData = { rifle: r, L: part('L'), R: part('R') }; return v;
}
