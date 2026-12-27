// Animaux : maillage sculpté, squelette, allures calculées par cinématique inverse, pelage.
import * as THREE from 'three';
import DATA from './data-animals.js';
import { U, patch, decodeMesh, clamp, lerp, smooth } from './fx.js';

const SHELLS = 9;
const srgb = 'diffuseColor.rgb=pow(diffuseColor.rgb,vec3(2.2));';
const vfur = `attribute vec4 ext;varying vec4 vExt;varying vec3 vRest;`;

// robes dessinées dans le nuanceur : ocelles du léopard, raies du koudou
const MOTIF = {
  leopard: `{vec3 q=vRest*vec3(20.,20.,17.);float lim=smoothstep(.31,.35,vRest.x)+smoothstep(.27,.22,vRest.y)+smoothstep(-.33,-.36,vRest.x);if(lim>.5)q*=1.75;vec3 iq=floor(q),fq=fract(q);float d1=9.,hh=0.;vec3 dv=vec3(0.);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)for(int k=-1;k<=1;k++){vec3 g=vec3(float(i),float(j),float(k));vec3 o=vec3(h31(iq+g+1.3),h31(iq+g+7.7),h31(iq+g+4.1))*.7+.15;vec3 e=g+o-fq;float dd=dot(e,e);if(dd<d1){d1=dd;dv=e;hh=h31(iq+g+9.);}}
    d1=sqrt(d1);float an=atan(dv.y,dv.x+dv.z*.6);float rg=smoothstep(.13,.05,abs(d1-.33))*smoothstep(-.75,-.35,sin(an*3.+hh*6.));float pl=smoothstep(.34,.26,d1);float sp=lim>.5?pl:rg;
    if(lim<.5)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.62,.50,.38),smoothstep(.34,.22,d1)*.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012,.008,.006),sp*(1.-vExt.y)*smoothstep(.485,.455,vRest.x));}`,
  kudu: `{float yy=vRest.y,ss=0.;for(int i=0;i<8;i++){float a=-.62+float(i)*.125;float w=.011+.004*sin(yy*30.+a*50.);ss=max(ss,smoothstep(w,w*.55,abs(vRest.x-a-.035*sin(yy*7.+a*9.))));}
    ss*=smoothstep(.98,1.06,yy)*smoothstep(.36,.30,vRest.x)*smoothstep(-.70,-.66,vRest.x);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.74,.64),ss*.9);}`,
};
function skinMaterial(scale, motif = '') {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), {
    key: 'skin' + scale + motif, uniforms: { uFs: { value: scale }, uTint: { value: new THREE.Color(1, 1, 1) } },
    vpars: vfur, vert: 'vExt=ext;vRest=position;',
    fpars: `uniform float uFs;uniform vec3 uTint;varying vec4 vExt;varying vec3 vRest;
      float strand(vec3 p){return vn(vec2(p.x*22.+p.y*9.,p.y*120.+p.z*90.)/uFs);}`,
    color: `${srgb}${MOTIF[motif] || ''}
      float st=strand(vRest);float cl=vn(vRest.xy*vec2(28.,22.)/uFs+vRest.z*15.);
      diffuseColor.rgb*=mix(1.,.62+.62*st+.22*(cl-.5),1.-vExt.y);
      diffuseColor.rgb*=mix(.35,1.,vExt.z);`,
    rough: 'roughnessFactor=mix(.82,.12,vExt.y);',
    out: `{ float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.)*pow(1.-vExt.y,4.);
      vec3 vdir=normalize(vWP-cameraPosition);float back=pow(max(dot(vdir,uSun),0.),2.);
      outgoingLight+=diffuseColor.rgb*rim*(uFogCol*.8+uFogSun*back*2.2*treeShade(vWP)); }`,
  });
}
function furMaterial(scale, motif = '') {
  const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, alphaTest: 0.5 }), {
    key: 'fur' + scale + motif, uniforms: { uFs: { value: scale } },
    vpars: vfur + 'attribute float shell;varying float vSh;uniform float uFs;',
    vert: `vExt=ext;vRest=position;vSh=shell;
      transformed+=normal*shell*ext.x*.034*uFs+vec3(-.030,-.016,0.)*shell*shell*ext.x*uFs;`,
    fpars: 'uniform float uFs;varying vec4 vExt;varying vec3 vRest;varying float vSh;',
    color: `${srgb}${MOTIF[motif] || ''}
      vec3 hp=vRest*vec3(110.,190.,190.)/uFs;vec3 ic=floor(hp),fc=fract(hp)-.5;
      float hh=h31(ic+3.7);float len=.25+.75*hh;
      vec3 of=(vec3(h31(ic+11.),h31(ic+27.),h31(ic+5.))-.5)*.5;
      float rr=length(fc-of);
      if(vExt.x<.06||vSh>len||rr>.52*(1.-.75*vSh/len))discard;
      diffuseColor.a=1.;
      diffuseColor.rgb*=(.78+.5*vSh)*(.8+.45*hh)*mix(.45,1.,vExt.z);`,
    out: `{ float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.);
      vec3 vdir=normalize(vWP-cameraPosition);float back=pow(max(dot(vdir,uSun),0.),2.);
      outgoingLight+=diffuseColor.rgb*rim*(uFogCol*.9+uFogSun*back*3.2*treeShade(vWP)); }`,
  });
  return m;
}

const PARENT = {
  loin: 'pelvis', chest: 'loin', neck1: 'chest', neck2: 'neck1', head: 'neck2', jaw: 'head', earL: 'head', earR: 'head', tail1: 'pelvis', tail2: 'tail1',
};
for (const s of 'LR') Object.assign(PARENT, { ['FU' + s]: 'chest', ['FL' + s]: 'FU' + s, ['FC' + s]: 'FL' + s, ['FH' + s]: 'FC' + s, ['HU' + s]: 'pelvis', ['HL' + s]: 'HU' + s, ['HC' + s]: 'HL' + s, ['HH' + s]: 'HC' + s });
const JK = { FU: 'S', FL: 'E', FC: 'K', FH: 'F', HU: 'HS', HL: 'HE', HC: 'HK', HH: 'HF' };

// phases : [arrière G, arrière D, avant G, avant D]
const GAIT = {
  stand: { ph: [0, .5, .25, .75], duty: 1, lift: 0, bob: 0, pitch: 0, flex: 0, T: 2, leap: 0, neck: 0 },
  walk: { ph: [0, .5, .25, .75], duty: .64, lift: .10, bob: .012, pitch: .01, flex: .02, T: 1.05, leap: 0, neck: .05 },
  trot: { ph: [0, .5, .5, 0], duty: .42, lift: .16, bob: .03, pitch: .01, flex: .03, T: .62, leap: .02, neck: .03 },
  gallop: { ph: [0, .11, .47, .60], duty: .27, lift: .26, bob: .06, pitch: .10, flex: .30, T: .44, leap: .05, neck: .16 },
  amble: { ph: [0, .5, .25, .75], duty: .56, lift: .13, bob: .02, pitch: .012, flex: .01, T: .8, leap: 0, neck: .05 },
  bound: { ph: [0, .05, .40, .46], duty: .20, lift: .34, bob: .08, pitch: .20, flex: .30, T: .56, leap: .30, neck: .12 },
};
export const SPEC = {
  stag: { data: 'stag', fs: 1, vit: [.30, .98, .24], vit2: [.18, 1.0, .20], run: 'gallop', T: 1.0, mass: 170, body: [-.55, 1.03, .45, .24], h: 1.25 },
  roe: { data: 'roe', fs: .6, vit: [.155, .575, .13], run: 'bound', T: .85, mass: 24, body: [-.28, .62, .25, .125], h: .68 },
  boar: { data: 'boar', fs: 1.15, vit: [.27, .60, .21], run: 'gallop', T: .82, mass: 85, body: [-.48, .64, .5, .23], h: .85, stiff: .35 },
  fox: { data: 'fox', fs: .55, vit: [.10, .325, .085], run: 'gallop', T: .78, mass: 7, body: [-.21, .335, .22, .075], h: .38 },
  mouflon: { data: 'mouflon', fs: .9, vit: [.30, .87, .24], run: 'gallop', T: .95, mass: 40, body: [-.55, .92, .45, .235], h: 1.12 },
  kudu: { data: 'kudu', motif: 'kudu', fs: .8, vit: [.30, 1.09, .24], run: 'gallop', T: 1.08, mass: 240, body: [-.55, 1.14, .45, .23], h: 1.35 },
  oryx: { data: 'oryx', fs: .8, vit: [.30, .93, .24], run: 'gallop', T: 1.0, mass: 200, body: [-.55, .98, .45, .24], h: 1.2 },
  buffle: { data: 'buffle', fs: .9, vit: [.30, .80, .28], run: 'gallop', T: 1.0, mass: 650, body: [-.55, .84, .5, .31], h: 1.1, stiff: .3, cou: .12 },
  wart: { data: 'wart', fs: 1.5, vit: [.25, .62, .18], run: 'gallop', T: .8, mass: 80, body: [-.46, .66, .45, .185], h: .82, stiff: .3, cou: .1 },
  leopard: { data: 'leopard', motif: 'leopard', fs: .4, vit: [.13, .36, .09], run: 'gallop', T: .85, mass: 60, body: [-.27, .375, .26, .085], h: .44 },
  babouin: { data: 'babouin', fs: .6, vit: [.12, .38, .09], run: 'gallop', T: .75, mass: 30, body: [-.20, .36, .22, .085], h: .48 },
  elephant: { data: 'elephant', fs: .7, vit: [.26, 1.02, .30], run: 'amble', T: 1.5, mass: 5000, body: [-.58, 1.08, .42, .34], h: 1.5, stiff: .6, cou: .06 },
  hound: { data: 'hound', fs: .42, vit: [.10, .325, .08], run: 'gallop', T: .8, mass: 28, body: [-.21, .335, .22, .075], h: .6 },
};
const cache = {};
/** Ajoute des animaux chargés à part. */
export const ajouter = (d) => Object.assign(DATA, d);
function assets(kind) {
  if (cache[kind]) return cache[kind];
  const d = DATA[SPEC[kind].data], g = decodeMesh(d);
  const mk = (withAnt) => {
    const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]);
    h.setIndex(g.index); h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox;
    h.setDrawRange(0, withAnt && d.g.antler ? d.g.main[1] + d.g.antler[1] : d.g.main[1]);
    // les yeux sont dans « main »
    return h;
  };
  const fur = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) fur.setAttribute(k, g.attributes[k]);
  fur.setIndex(g.index); fur.setDrawRange(0, d.g.main[1]); fur.instanceCount = SHELLS;
  fur.setAttribute('shell', new THREE.InstancedBufferAttribute(new Float32Array([...Array(SHELLS)].map((_, i) => (i + 1) / SHELLS)), 1));
  fur.boundingSphere = g.boundingSphere; fur.boundingBox = g.boundingBox;
  return cache[kind] = { d, plain: mk(false), full: mk(true), fur, mat: skinMaterial(SPEC[kind].fs, SPEC[kind].motif), furMat: furMaterial(SPEC[kind].fs, SPEC[kind].motif) };
}

const rotp = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };

export class Creature {
  /** kind: stag|roe|boar|fox|hound. o: {scale, antlers, tint, fur} */
  constructor(kind, o = {}) {
    this.kind = kind; this.spec = SPEC[kind]; this.scale = o.scale || 1; this.o = o;
    const A = assets(kind), J = A.d.joints; this.J = J;
    this.bones = {}; const list = A.d.names.map((n) => { const b = new THREE.Bone(); b.name = n; return this.bones[n] = b; });
    const pos = {};
    for (const n of A.d.names) {
      const s = n.slice(-1), base = n.slice(0, -1), sg = s === 'L' ? 1 : -1;
      if (JK[base]) pos[n] = [...J[JK[base]], (base[0] === 'F' ? J.legz[0] : J.legz[1]) * sg];
      else if (base === 'ear') pos[n] = [J.ear[0], J.ear[1], J.earz[0] * sg];
      else pos[n] = [J[n][0], J[n][1], 0];
    }
    this.pos = pos;
    for (const n of A.d.names) {
      const p = PARENT[n], a = pos[n], b = p ? pos[p] : [0, 0, 0];
      this.bones[n].position.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]); if (p) this.bones[p].add(this.bones[n]);
      this.bones[n].userData.rest = this.bones[n].position.clone();
    }
    this.root = new THREE.Group(); this.tilt = new THREE.Group(); this.roll = new THREE.Group(); this.root.add(this.roll); this.roll.add(this.tilt); this.tilt.add(this.bones.pelvis);
    this.root.scale.setScalar(this.scale);
    this.root.updateMatrixWorld(true);
    const inv = list.map((b) => { const p = pos[b.name]; return new THREE.Matrix4().makeTranslation(-p[0], -p[1], -p[2]); });
    this.skel = new THREE.Skeleton(list, inv);
    let mat = A.mat;
    if (o.tint) { mat = skinMaterial(this.spec.fs, this.spec.motif); const c = mat.onBeforeCompile; const tint = new THREE.Color(...o.tint); mat.onBeforeCompile = (s) => { c(s); s.uniforms.uTint.value = tint; s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb*=mix(.35,1.,vExt.z);', (o.gris ? 'diffuseColor.rgb=pow(vec3(dot(diffuseColor.rgb,vec3(.45,.4,.15))),vec3(.6))*mix(.35,1.,vExt.z)*uTint;' : 'diffuseColor.rgb*=mix(.35,1.,vExt.z)*uTint;') + (o.stripes ? 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.55,.36,.18),smoothstep(.2,.7,sin(vRest.y*62.+sin(vRest.x*9.)*.8))*smoothstep(.45,.55,vRest.y)*smoothstep(.62,.5,vRest.x)*.8);' : '')); }; mat.customProgramCacheKey = () => 'tint' + kind + (o.gris ? 'g' : '') + (o.stripes ? 's' : ''); }
    this.mesh = new THREE.SkinnedMesh(o.antlers === false ? A.plain : A.full, mat);
    this.mesh.bind(this.skel, new THREE.Matrix4()); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.mesh.bindMode = 'detached'; this.mesh.bindMatrixInverse.identity();
    this.root.add(this.mesh);
    this.fur = new THREE.SkinnedMesh(A.fur, A.furMat); this.fur.bind(this.skel, new THREE.Matrix4()); this.fur.bindMode = 'detached'; this.fur.bindMatrixInverse.identity(); this.fur.frustumCulled = false; this.fur.receiveShadow = true;
    this.fur.visible = !!o.fur; this.root.add(this.fur);
    // Le maillage suit les os en coordonnées monde : sa propre matrice reste neutre.
    for (const m of [this.mesh, this.fur]) { m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.matrixWorld.identity(); }
    this.phase = Math.random(); this.g = { ...GAIT.stand, ph: [...GAIT.stand.ph] }; this.speed = 0; this.alert = 0; this.graze = 0; this.look = 0; this.dead = 0; this.t = Math.random() * 100;
    this.earT = 0; this.lean = 0; this.side = Math.random() < .5 ? 1 : -1; this.limp = 0;
  }
  gaitFor(v) {
    const s = this.spec, k = Math.sqrt(this.spec.h / 1.1 * this.scale);
    if (v < .15) return 'stand'; if (v < 2.2 * k) return 'walk'; if (v < 5.2 * k) return 'trot'; return s.run;
  }
  /** Avance l'animation. v = vitesse au sol en m/s. */
  update(dt, v) {
    this.t += dt; this.speed = v;
    const name = this.gaitFor(v), G = GAIT[name], g = this.g, sp = this.spec, k = 1 - Math.exp(-dt * 7);
    for (const q of ['duty', 'lift', 'bob', 'pitch', 'flex', 'T', 'leap', 'neck']) g[q] = lerp(g[q], G[q], k);
    for (let i = 0; i < 4; i++) { let d = G.ph[i] - g.ph[i]; d -= Math.round(d); g.ph[i] += d * k; }
    const LL = this.J.S[1]; // longueur de patte
    let T = g.T * sp.T * (name === 'stand' ? 1 : 1);
    // la foulée ne dépasse pas ce que la patte peut parcourir
    const vm = v / this.scale; if (name !== 'stand') { const maxC = LL * 1.18; if (vm * T * g.duty > maxC) T = maxC / (vm * g.duty); }
    if (!this.dead) this.phase = (this.phase + dt / T) % 1;
    this.pose(vm, T, LL);
    if (this.dead) this.poseDead(dt); else if (this.wound) this.poseHurt(dt);
  }
  pose(v, T, LL) {
    const g = this.g, J = this.J, B = this.bones, P = this.phase * Math.PI * 2, st = this.spec.stiff ? 1 - this.spec.stiff : 1, tt = this.t;
    const amp = g.duty > .98 ? 0 : 1;
    const breathe = Math.sin(tt * 1.7) * .004;
    const leap = g.leap * LL * 1.4 * Math.max(0, Math.sin(P - 1.05 * Math.PI * 2 * .62)) + g.bob * LL * Math.sin((g.ph[2] < .3 || g.ph[3] < .1 ? 2 : 1) * P + 2.4);
    const pitch = g.pitch * Math.sin(P + 2.6) * st, flex = g.flex * Math.sin(P + .5) * st;
    const crouch = amp * .035 * LL * (g.duty < .5 ? 1 : 0);
    const px = J.pelvis[0], py = J.pelvis[1] + leap - crouch + breathe * .3;
    const aP = pitch - flex * .55, aL = pitch + flex * .1, aC = pitch + flex * .35;
    B.pelvis.position.set(px, py, 0); B.pelvis.rotation.set(0, 0, aP);
    B.loin.rotation.z = aL - aP; B.chest.rotation.z = aC - aL;
    B.loin.scale.setScalar(1 + breathe * 2);
    // position monde (2D) des articulations du tronc
    const c1 = rotp(J.loin[0] - J.pelvis[0], J.loin[1] - J.pelvis[1], aP), lx = px + c1[0], ly = py + c1[1];
    const c2 = rotp(J.chest[0] - J.loin[0], J.chest[1] - J.loin[1], aL), cx = lx + c2[0], cy = ly + c2[1];
    // encolure et tête
    const gal = clamp((g.flex - .05) / .2), k = this.kind, sp_ = this.spec;
    const stretch = k === 'stag' ? -.42 : k === 'roe' ? -.30 : sp_.cou ? sp_.cou : k === 'boar' ? .10 : k === 'kudu' ? -.55 : k === 'elephant' ? .06 : k === 'leopard' || k === 'babouin' ? -.10 : k === 'hound' ? -.25 : -.28;
    const nod = g.neck * Math.sin(P + 3.4);
    const gz = this.graze, al = this.alert * (k === 'boar' ? .18 : .12);
    const gzA = k === 'boar' ? -.45 : k === 'fox' || k === 'hound' ? -.9 : -1.35;
    const n1 = lerp(stretch * gal * .7 + nod * .5 + al, gzA * .8, gz), n2 = lerp(stretch * gal * .4 + nod * .4 + al * .5, gzA * .55, gz);
    B.neck1.rotation.set(0, this.look * .35, n1 - aC * .6); B.neck2.rotation.set(0, this.look * .35, n2);
    B.head.rotation.set(0, this.look * .5, lerp(-(n1 + n2) * .72 - aC * .3 - al * .5, gzA * -.35, gz) + Math.sin(tt * .9) * .02);
    B.jaw.rotation.z = -(gz > .5 ? .06 + .06 * Math.sin(tt * 9) : gal * .10);
    const ea = Math.max(0, Math.sin(tt * 2.1 + 1.3) - .86) * 3;
    B.earL.rotation.set(0, gal * .5 + ea, gal * .5); B.earR.rotation.set(0, -gal * .5 - ea * .6, gal * .5);
    const wag = k === 'hound' ? Math.sin(tt * 14) * .5 : Math.sin(P) * .1 * gal;
    const tz = k === 'fox' ? gal * -.42 + .55 : k === 'boar' ? -gal * 1.7 : k === 'wart' ? -gal * 2.9 : k === 'hound' ? .1 : 0; // queue
    B.tail1.rotation.set(0, wag, k === 'fox' ? -(tz - .55) + Math.sin(P + 1) * .16 * gal - .1 : tz); B.tail2.rotation.set(0, wag * .8, k === 'fox' ? Math.sin(P) * .2 * gal - .25 * (1 - gal) : 0);
    if (k === 'elephant') { const f = Math.sin(tt * 1.6); B.jaw.rotation.z = .10 * Math.sin(tt * 1.1) + .16 * Math.sin(P) * amp + this.alert * .7; B.jaw.rotation.x = .10 * Math.sin(tt * .8); B.earL.rotation.set(0, -.25 * f - .5 * Math.max(this.alert, amp * .5), 0); B.earR.rotation.set(0, .25 * f + .5 * Math.max(this.alert, amp * .5), 0); }
    // pattes
    const Lc = v * T * g.duty;
    for (let i = 0; i < 4; i++) {
      const hind = i < 2, s = i % 2 ? 'R' : 'L', o = hind ? 'H' : '';
      const S0 = J[o + 'S'], E0 = J[o + 'E'], K0 = J[o + 'K'], F0 = J[o + 'F'], T0 = J[o + 'T'];
      const base = hind ? [px, py, aP, J.pelvis] : [cx, cy, aC, J.chest];
      const sv = rotp(S0[0] - base[3][0], S0[1] - base[3][1], base[2]); const Sx = base[0] + sv[0], Sy = base[1] + sv[1];
      const ph = (this.phase - g.ph[i] + 2) % 1; let fx, fy, can, hoof;
      const mid = T0[0] + (hind ? .02 : -.02) * LL + gal * (hind ? .22 : .04) * LL;
      if (amp === 0) { fx = T0[0]; fy = T0[1]; can = 0; hoof = 0; } else if (ph < g.duty) {
        const u = ph / g.duty; fx = mid + Lc * (.5 - u); fy = T0[1]; const lean = Lc * (.5 - u) / LL;
        can = lean * (hind ? .75 : 1.0) - (hind ? smooth(.6, 1, u) * .45 : smooth(.75, 1, u) * .3); hoof = -can * .9 - smooth(.75, 1, u) * .7 + smooth(.25, 0, u) * .15;
      } else {
        const u = (ph - g.duty) / (1 - g.duty), e = u * u * (3 - 2 * u);
        fx = mid + Lc * (-.5 + e * 1.06 - .06 * smooth(.85, 1, u)); fy = T0[1] + g.lift * LL * 1.5 * Math.sin(Math.PI * Math.pow(u, .85));
        const fl = Math.sin(Math.PI * Math.pow(u, hind ? .8 : .7)), lean = Lc * (-.5 + e) / LL;
        can = lean * (hind ? .75 : 1) - fl * (hind ? 2.6 : 4.4) * g.lift * (1 + gal * .15) - (1 - smooth(0, .3, u)) * (hind ? .45 : .3); hoof = -can * .15 - fl * .9 - (1 - smooth(0, .3, u)) * .5;
      }
      // boulet puis jarret/genou à partir du sabot
      const ch = can + hoof, a = rotp(F0[0] - T0[0], F0[1] - T0[1], ch); let Fx = fx + a[0], Fy = fy + a[1];
      const b = rotp(K0[0] - F0[0], K0[1] - F0[1], can); let Kx = Fx + b[0], Ky = Fy + b[1];
      const l1 = Math.hypot(E0[0] - S0[0], E0[1] - S0[1]), l2 = Math.hypot(K0[0] - E0[0], K0[1] - E0[1]);
      let dx = Kx - Sx, dy = Ky - Sy, D = Math.hypot(dx, dy); const mx = (l1 + l2) * .985, mn = Math.abs(l1 - l2) * 1.15 + .02;
      if (D > mx || D < mn) { const q = clamp(D, mn, mx) / D; Kx = Sx + dx * q; Ky = Sy + dy * q; dx *= q; dy *= q; D *= q; }
      const A = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), dir = Math.atan2(dy, dx);
      const a1 = dir + (hind ? A : -A); // grasset vers l'avant, coude vers l'arrière
      const Ex = Sx + Math.cos(a1) * l1, Ey = Sy + Math.sin(a1) * l1, a2 = Math.atan2(Ky - Ey, Kx - Ex);
      const w = (x) => Math.atan2(Math.sin(x), Math.cos(x));
      const r1 = w(a1 - Math.atan2(E0[1] - S0[1], E0[0] - S0[0])), r2 = w(a2 - Math.atan2(K0[1] - E0[1], K0[0] - E0[0]));
      const p = hind ? 'H' : 'F';
      B[p + 'U' + s].rotation.z = r1 - base[2]; B[p + 'L' + s].rotation.z = w(r2 - r1); B[p + 'C' + s].rotation.z = w(can - r2); B[p + 'H' + s].rotation.z = hoof;
    }
    this.tilt.rotation.x = this.lean; this.tilt.position.y = 0;
  }
  poseDead(dt) {
    if (this.tb) return this.poseTumble(dt);
    this.limp1(dt / .75);
  }
  limp1(dd) {
    this.dead = Math.min(1, this.dead + dd); const d = this.dead, B = this.bones, s = this.side, e = smooth(0, 1, d);
    const w = this.spec.body[3];
    this.tilt.rotation.x = s * 1.50 * e * (1 + .06 * Math.sin(d * 9) * (1 - d));
    this.tilt.position.y = w * .92 * e - (1 - e) * .0 - Math.sin(Math.PI * d) * w * .35; this.tilt.position.z = -s * this.spec.body[1] * .75 * e;
    const L = (b, z, k = e) => { B[b].rotation.z = lerp(B[b].rotation.z, z, k); };
    for (const q of ['L', 'R']) { const u = q === 'L' ? .12 : -.10; L('FU' + q, -.25 + u); L('FL' + q, .35 - u); L('FC' + q, -.7 + u); L('FH' + q, -.5); L('HU' + q, .05 + u); L('HL' + q, -.2); L('HC' + q, .1 - u); L('HH' + q, -.5); }
    const boar = this.kind === 'boar';
    L('neck1', boar ? -.05 : -.45); L('neck2', boar ? 0 : -.15); L('head', boar ? 0 : .15); B.neck1.rotation.y = B.neck2.rotation.y = s * (boar ? .05 : .10) * e; B.head.rotation.y = s * .1 * e;
    L('loin', 0); L('chest', 0); B.pelvis.rotation.z = lerp(B.pelvis.rotation.z, 0, e); B.pelvis.position.y = lerp(B.pelvis.position.y, this.J.pelvis[1], e);
    B.jaw.rotation.z = -.12 * e;
  }
  /** Chute d'un animal touché en pleine course. sty : roule, culbute, vrille, foudre, assis. */
  poseTumble(dt) {
    const q = this.tb, B = this.bones, sp = this.spec, [x0, , x1, w] = sp.body, sty = q.sty, boar = this.kind === 'boar'; q.t += dt; const p = clamp(q.t / q.dur); q.p = p;
    const from = sty === 'foudre' ? .05 : sty === 'assis' ? .55 : .5, to = sty === 'foudre' ? .45 : 1;
    this.dead = .001; this.limp1(clamp((p - from) / (to - from)) - .001); this.dead = Math.max(this.dead, .001);
    const e = smooth(0, 1, this.dead), cx = (x0 + x1) / 2, cy = lerp(sp.body[1], w * .95, e), T = q.t * 17, R = this.roll;
    const flail = (k) => { for (const [s, o] of [['L', 0], ['R', 1.3]]) { B['FU' + s].rotation.z += (-.75 + .35 * Math.sin(T + o)) * k; B['FL' + s].rotation.z += (.85 + .4 * Math.sin(T * 1.1 + o + 1)) * k; B['FC' + s].rotation.z += -.9 * k; B['HU' + s].rotation.z += (.35 + .45 * Math.sin(T * .9 + o + 2)) * k; B['HL' + s].rotation.z += (-.45 + .4 * Math.sin(T + o + 3)) * k; B['HC' + s].rotation.z += .45 * k; } B.tail1.rotation.z += .8 * Math.sin(T * .7) * k; };
    const curlBy = (k) => { B.loin.rotation.z -= .30 * k; B.chest.rotation.z -= .34 * k; B.neck1.rotation.z -= (boar ? .35 : .95) * k; B.neck2.rotation.z -= (boar ? .1 : .55) * k; B.head.rotation.z -= .25 * k; B.neck1.rotation.y += .35 * this.side * k; };
    R.rotation.set(0, 0, 0); R.position.set(0, 0, 0);
    if (sty === 'foudre') { // les quatre pattes fauchées : il laboure le sol du menton en pivotant
      const k = smooth(0, .10, p), dip = Math.sin(Math.PI * clamp(p / .5)) * .30; R.rotation.y = this.side * 1.5 * (1 - Math.pow(1 - p, 2)) * q.n; R.rotation.z = -dip; R.position.y = -(1 - e) * k * (sp.body[1] - w) * .8 + dip * .12; q.turn = p > .12 ? .5 : 0; B.neck1.rotation.z -= .55 * k * (1 - e); B.head.rotation.z += .5 * k * (1 - e);
      for (const s of ['L', 'R']) { B['FU' + s].rotation.z += -.9 * k * (1 - e); B['FL' + s].rotation.z += 1.5 * k * (1 - e); B['HU' + s].rotation.z += -.5 * k * (1 - e); B['HL' + s].rotation.z += .5 * k * (1 - e); }
    } else if (sty === 'assis') { // l'arrière-train tombe d'abord, puis le reste
      const k = smooth(0, .16, p) * smooth(1, .62, p), a = .62 * k; R.rotation.z = a; const hx = x0; R.position.set(hx - hx * Math.cos(a), -hx * Math.sin(a) - k * (sp.body[1] - w) * .92, 0); q.turn = p > .1 ? p > .72 ? 1 : .5 : 0; for (const [s, o] of [['L', 0], ['R', 2]]) { B['HU' + s].rotation.z += 1.1 * k; B['HL' + s].rotation.z += -.7 * k; B['FU' + s].rotation.z += (-.35 + .4 * Math.sin(T * .8 + o)) * k; } B.neck1.rotation.z += .45 * k; B.head.rotation.z += .3 * k * Math.sin(T * .5);
    } else if (sty === 'vrille') { // roule sur le côté comme un tonneau
      const curl = smooth(0, .16, p) * smooth(1, .75, p), ph = this.side * Math.PI * 2 * q.n * (1 - Math.pow(1 - p, 1.6)), m = smooth(0, .16, p); curlBy(curl * .7); flail(smooth(0, .1, p) * smooth(1, .45, p)); q.turn = Math.abs(ph) / (Math.PI * 2);
      const tz = 0, Y = lerp(cy, w * 1.35 + Math.abs(Math.sin(ph)) * w * .9 * (1 - p), m * smooth(1, .86, p)), c = Math.cos(ph), s = Math.sin(ph); R.rotation.x = ph; R.position.set(0, Y - cy * c, -cy * s + tz); R.rotation.z = -.35 * Math.sin(Math.PI * clamp(p / .35)) * smooth(.4, .1, p);
    } else { // roulé-boulé, cul par-dessus tête
      const curl = smooth(0, .16, p) * smooth(1, .72, p), phi = -Math.PI * 2 * q.n * (1 - Math.pow(1 - p, 1.55)); q.turn = -phi / (Math.PI * 2); curlBy(curl); flail(smooth(0, .1, p) * smooth(1, .45, p));
      const a = (x1 - x0) * .5 + w * .7, s2 = Math.sin(phi) ** 2, r0 = w * (boar ? 1.25 : 1.75), sup = Math.sqrt(a * a * .84 * s2 + r0 * r0 * (1 - s2)), hop = Math.abs(Math.sin(phi * .5)) * w * (sty === 'culbute' ? 2.6 : 1.5) * (1 - p), m = smooth(0, .20, p) * smooth(1, .86, p), Y = lerp(cy, sup + hop, m), c = Math.cos(phi), s = Math.sin(phi);
      R.rotation.z = phi; R.position.set(cx - (cx * c - cy * s), Y - (cx * s + cy * c), 0);
      const tw = this.side * .5 * Math.sin(Math.PI * p) * m * (1 - e); this.tilt.rotation.x += tw; this.tilt.position.y += sp.body[1] * (1 - Math.cos(tw)); this.tilt.position.z -= sp.body[1] * Math.sin(tw);
    }
    if (p >= 1) { this.tb = null; this.dead = 1; if (sty !== 'foudre') R.rotation.set(0, 0, 0); R.position.set(0, 0, 0); if (sty === 'foudre') R.rotation.z = 0; }
  }
  /** Blessure : trébuche, puis boite ou se voûte. */
  hurt(kind) { this.stag = .001; this.wound = kind; }
  poseHurt(dt) {
    const B = this.bones, R = this.roll; let z = 0, y = 0; if (this.stag) { this.stag += dt / .62; const u = this.stag; if (u >= 1) this.stag = 0; else { const k = Math.sin(Math.PI * Math.min(1, u * 1.15)); const back = this.wound === 'arriere'; z = (back ? .30 : -.34) * k; y = -.20 * k * this.spec.body[1]; B.neck1.rotation.z += (back ? .3 : -.3) * k; R.rotation.x = this.side * .22 * k; } } else R.rotation.x = 0;
    const s = Math.sin(this.phase * Math.PI * 2); if (this.wound === 'corps') { B.loin.rotation.z -= .22; B.chest.rotation.z -= .16; B.neck1.rotation.z -= .35; } else if (this.wound) { const f = this.wound === 'arriere' ? 'H' : 'F'; z += (f === 'H' ? .07 : -.07) * (s * .5 + .5); y -= .05 * (s * .5 + .5) * this.spec.body[1]; B[f + 'U' + 'L'].rotation.z += f === 'H' ? .35 : -.25; B[f + 'L' + 'L'].rotation.z += f === 'H' ? -.5 : .7; }
    R.rotation.z = z; R.position.y = y;
  }
  kill(tumble = null) { if (!this.dead) { this.dead = .001; this.wound = null; this.stag = 0; this.roll.rotation.set(0, 0, 0); this.roll.position.set(0, 0, 0); this.tb = tumble && { sty: 'roule', ...tumble, t: 0, p: 0, turn: 0 }; } }
  dispose() { this.root.parent?.remove(this.root); this.skel.dispose(); }
}
