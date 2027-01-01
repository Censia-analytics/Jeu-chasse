// Animaux : maillage sculpté, squelette, allures calculées par cinématique inverse, pelage.
import * as THREE from 'three';
import DATA from './data-animals.js';
import { Chute } from './chute.js';
import { U, patch, decodeMesh, clamp, lerp, smooth } from './fx.js';

const SHELLS = 9;
const srgb = 'diffuseColor.rgb=pow(diffuseColor.rgb,vec3(2.2));';
const vfur = `attribute vec4 ext;varying vec4 vExt;varying vec3 vRest;`;

// robes dessinées dans le nuanceur : ocelles du léopard, raies du koudou
const MOTIF = {
  // sanglier : soies sombres à pointe cendrée, sous-poil brun chaud, nappe plus claire au flanc
  sanglier: `{float fl0=smoothstep(.30,.45,vRest.y)*smoothstep(.82,.62,vRest.y)*(1.-vFl.y);diffuseColor.rgb*=mix(vec3(1.),mix(vec3(1.50,1.44,1.38),vec3(1.58,1.50,1.38),fl0),nu);
    float ce=smoothstep(.50,.90,po.b)*nu*smoothstep(.34,.55,vRest.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.29,.21),ce*(.34+.22*tk)*(1.-.75*vFl.y));}`,
  // marcassin : livrée, des raies crème du garrot à la croupe, qui se cassent en pointillés sur la cuisse
  marcassin: `{float ph=atan(abs(vRest.z)*1.25,max(vRest.y-.545,.0))*1.0+smoothstep(.56,.40,vRest.y)*.55;float on=(vn(vec2(vRest.x*7.,ph*3.))-.5)*.16;float w=ph+on;
    float k=w*5.6-.25;float ra=smoothstep(-.15,.85,sin(k*3.1416-1.1)+(po.r-.5)*.5);ra*=smoothstep(.10,.16,w)*smoothstep(1.62,1.40,w);
    float ca=smoothstep(-.20,-.34,vRest.x);ra*=mix(1.,smoothstep(.34,.52,vn(vec2(vRest.x*19.,floor(k*.5+.3)*7.+3.))),ca);
    ra*=smoothstep(.50,.36,vRest.x)*smoothstep(-.50,-.44,vRest.x)*(1.-smoothstep(.3,.8,vFl.x))*nu;
    vec3 br=diffuseColor.rgb*mix(vec3(.52,.45,.40),vec3(1.),max(smoothstep(.45,.60,vFl.x),smoothstep(1.35,1.75,w)));
    br=mix(diffuseColor.rgb,br,smoothstep(.55,.35,vRest.x)*nu);diffuseColor.rgb=mix(br,vec3(.52,.37,.205)*(.75+.5*po.r),ra*.88);}`,
  // chamois : robe brune, raie du dos et pattes noires, masque clair barré d'un trait sombre
  chamois: `{float g0=dot(diffuseColor.rgb,vec3(.4,.4,.2));vec3 b=vec3(.30,.175,.090)*(.55+g0*3.2);float dos=smoothstep(.725,.775,vRest.y)*smoothstep(.34,.25,vRest.x);b=mix(b,vec3(.030,.020,.015),dos*.85);
    b=mix(b,vec3(.026,.018,.014),smoothstep(.47,.36,vRest.y));b=mix(b,vec3(.05,.032,.022),smoothstep(.555,.515,vRest.y)*.8);b=mix(b,vec3(.06,.04,.028),smoothstep(-.36,-.39,vRest.x));
    float te=smoothstep(.385,.42,vRest.x)*smoothstep(.83,.87,vRest.y);b=mix(b,vec3(.66,.55,.40),te);vec2 e=vRest.xy-vec2(.462,.962),dr=normalize(vec2(.115,-.075));float al=clamp(dot(e,dr),-.045,.13);b=mix(b,vec3(.035,.022,.016),te*smoothstep(.022,.013,length(e-dr*al)));b=mix(b,vec3(.60,.48,.34),smoothstep(.40,.44,vRest.x)*smoothstep(.86,.82,vRest.y)*smoothstep(.72,.78,vRest.y)*.8);diffuseColor.rgb=mix(b,diffuseColor.rgb,vExt.y);}`,
  // léopard : ocelles serrés à cœur fauve sur le tronc, taches pleines sur la tête, les pattes et la queue
  leopard: `{float az=abs(vRest.z);vec3 or=vec3(.56,.335,.120)*mix(.72,1.12,smoothstep(.44,.32,vRest.y));float qu=smoothstep(-.33,-.37,vRest.x)*(1.-vFl.x);diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.86,.74,.60),or,qu*smoothstep(-.9,-.3,vRn.y));
    float lim=max(max(smoothstep(.25,.29,vRest.x),smoothstep(.25,.20,vRest.y)),max(qu,smoothstep(.4,.7,vFl.x)));vec2 q=lim>.5?vec2(vRest.x+az*.8,vRest.y-az*.5)*mix(37.,52.,step(.5,vFl.y)):vec2(vRest.x,atan(az,vRest.y-.37)*.088)*21.;
    vec2 iq=floor(q),fq=fract(q),dv=vec2(0.);float d1=9.,hh=0.;
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){vec2 g=vec2(float(i),float(j)),e=g+vec2(h21(iq+g+1.3),h21(iq+g+7.7))*.62+.19-fq;float dd=dot(e,e);if(dd<d1){d1=dd;dv=e;hh=h21(iq+g+9.);}}
    d1=sqrt(d1);float an=atan(dv.y,dv.x),bo=d1+.05*sin(an*3.+hh*9.)+.05*(po.r-.5);float rg=smoothstep(.12,.06,abs(bo-.33))*smoothstep(-.95,-.45,sin(an*3.+hh*6.28));float pl=smoothstep(.33,.25,bo);float sp=lim>.5?pl:rg;
    if(lim<.5)diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.50,.36),smoothstep(.34,.24,bo));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.014,.009,.006),sp*.95*nu*smoothstep(.485,.455,vRest.x));}`,
  // cerf : roux profond, raie sombre sur l'échine, pattes et encolure plus brunes
  stag: `{diffuseColor.rgb*=mix(vec3(1.05,.97,.92),vec3(.60,.54,.50),dos*.8);diffuseColor.rgb*=mix(vec3(1.),vec3(.66,.64,.64),smoothstep(.35,.9,vFl.x));}`,
  roe: `{diffuseColor.rgb*=mix(vec3(1.04,.98,.92),vec3(.72,.64,.56),dos*.7);}`,
  fox: `{diffuseColor.rgb*=mix(vec3(.94,.90,.86),vec3(.66,.54,.44),dos*.8);}`,
  // mouflon : selle claire fondue dans le poil, échine et bas du flanc presque noirs
  mouflon: `{float co=(1.-vFl.y)*(1.-smoothstep(.3,.8,vFl.x))*smoothstep(-.50,-.42,vRest.x)*smoothstep(.40,.30,vRest.x)*smoothstep(.70,.78,vRest.y);vec3 b=vec3(.150,.066,.032);diffuseColor.rgb=mix(diffuseColor.rgb,b,co);
    vec2 e=(vRest.xy-vec2(-.08+(vRest.y-.94)*.35,.945))/vec2(.17,.125);float se=co*smoothstep(1.30,.20,length(e)+(po.r-.5)*.6+(po.g-.5)*.9+(tk-.5)*.9);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.40,.335,.255),se*.85);diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.40,.40),dos*.8);}`,
  // buffle : cuir presque noir, poil rare, boue séchée au bas du corps
  buffle: `{diffuseColor.rgb=diffuseColor.rgb*1.35+vec3(.014,.011,.008)*nu;float bo=smoothstep(.62,.25,vRest.y+(tk-.5)*.5)*nu;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.115,.080),bo*.45*(.5+po.g));}`,
  wart: `{float l=dot(diffuseColor.rgb,vec3(.3,.6,.1));diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(l),diffuseColor.rgb,.55)*vec3(.92,.86,.76),nu);diffuseColor.rgb*=mix(1.,.45,dos*.8);}`,
  oryx: `{diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.80,.74,.69),vec3(.50,.45,.42),dos*.7),(1.-vFl.x)*(1.-vFl.y)*nu);}`,
  // babouin : poil annelé, olive et paille
  babouin: `{diffuseColor.rgb=mix(diffuseColor.rgb*.85,vec3(.36,.28,.13),smoothstep(.45,.9,po.b)*.5*nu*(1.-vFl.y*.6));}`,
  kudu: `{float yy=vRest.y,ss=0.;for(int i=0;i<8;i++){float a=-.62+float(i)*.125;float w=.011+.004*sin(yy*30.+a*50.);ss=max(ss,smoothstep(w,w*.55,abs(vRest.x-a-.035*sin(yy*7.+a*9.))));}
    ss*=smoothstep(.98,1.06,yy)*smoothstep(.36,.30,vRest.x)*smoothstep(-.70,-.66,vRest.x);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.74,.64),ss*.9);}`,
};
// Onde de choc : un anneau part du point d'impact et court sur la peau, le poil se couche autour du trou.
const ONDV = 'uniform vec4 uOnde;uniform float uOndeK;';
const ONDE = `{ float ot=uOnde.w;if(ot<2.){ vec3 oq=transformed-uOnde.xyz;float od=length(oq),of=ot*2.1;
  float oe=uOndeK*exp(-od*2.6)*exp(-ot*2.4)*smoothstep(of+.02,of-.05,od);
  transformed+=normalize(objectNormal)*oe*(.050*sin((od-of)*30.)-.013*exp(-od*od*420.)*exp(-ot*5.)); } }`;
const ONDF = `{ float ot=uOnde.w;if(ot<2.){ vec3 oq=vWP-uOnde.xyz;float od=length(oq),of=ot*2.1;
  float oe=uOndeK*exp(-od*2.3)*exp(-ot*2.2)*smoothstep(of+.02,of-.05,od);
  normal=normalize(normal+(viewMatrix*vec4(oq/max(od,.01),0.)).xyz*oe*1.15*cos((od-of)*30.)); } }`;

// Texture de poil, fabriquée une fois : mèches couchées dans le sens de la hauteur. R : relief du poil, V : mèche, B : tirage propre à chaque poil.
let POIL = null;
function poil() {
  if (POIL) return POIL;
  const n = 512, m = n - 1, A = new Float32Array(n * n).fill(.3), B = new Float32Array(n * n).fill(.5), C = new Float32Array(n * n); let s = 7;
  const R = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const trait = (L, W, f) => { const x0 = R() * n, y0 = R() * n, a = (R() - .5) * .34, c = (R() - .5) * .5; for (let i = 0; i < L; i++) { const u = i / L, w = W * (1 - u * u * .85), x = x0 + a * i + c * i * u, y = (y0 + i) & m; for (let j = Math.floor(x - w); j <= x + w; j++) { const e = Math.abs(j - x) / w; if (e <= 1) f(y * n + (j & m), u, e); } } };
  for (let k = 0; k < 420; k++) { const t = .35 + R() * .5; trait(120 + R() * 90, 13 + R() * 12, (q, u, e) => { C[q] = (t + .25 * u) * (1 - .55 * e * e); }); }
  for (let p = 0; p < 2; p++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const q = y * n + x; C[q] = (C[q] * 2 + C[y * n + ((x + 2) & m)] + C[y * n + ((x - 2) & m)] + C[((y + 3) & m) * n + x] + C[((y - 3) & m) * n + x]) / 6; }
  for (let k = 0; k < 11000; k++) { const t = .55 + R() * .45, r = R(); trait(46 + R() * 50, 1.3 + R() * 1.1, (q, u, e) => { A[q] = t * (.45 + .55 * Math.sqrt(u)) * (1 - .6 * e * e); B[q] = r; }); }
  const D = new Uint8Array(n * n * 4), moy = (T) => { let v = 0; for (const x of T) v += x; return .5 / (v / T.length); }, ka = moy(A), kc = moy(C);
  for (let q = 0; q < n * n; q++) { D[q * 4] = Math.min(255, A[q] * ka * 255); D[q * 4 + 1] = Math.min(255, C[q] * kc * 255); D[q * 4 + 2] = B[q] * 255; D[q * 4 + 3] = 255; }
  POIL = new THREE.DataTexture(D, n, n); POIL.wrapS = POIL.wrapT = THREE.RepeatWrapping; POIL.magFilter = THREE.LinearFilter; POIL.minFilter = THREE.LinearMipmapLinearFilter; POIL.generateMipmaps = true; POIL.anisotropy = 4; POIL.needsUpdate = true;
  return POIL;
}
// sens du poil : couché vers l'arrière sur le corps, vers le bas sur les pattes, du nez vers la nuque sur la tête
const SENS = `{ vec4 si=skinIndex,sw=skinWeight;vec4 pa=step(12.5,si)*(1.-step(18.5,si)*(1.-step(20.5,si))*.45)+step(10.5,si)*(1.-step(12.5,si))*.35;vec4 te=step(4.5,si)*(1.-step(6.5,si));
  vFl=vec2(clamp(dot(pa,sw),0.,1.),dot(te,sw));vRn=objectNormal; }
  vec3 fl=normalize(mix(mix(vec3(-.94,-.34,0.),vec3(-.12,-1.,0.),vFl.x),vec3(-.84,.52,0.),vFl.y));`;
const PEAUV = ONDE + `vTg=(modelViewMatrix*vec4((bindMatrixInverse*(skinMatrix*(bindMatrix*vec4(fl,0.)))).xyz,0.)).xyz;`;
const PEL = `uniform sampler2D uPoil;varying vec2 vFl;varying vec3 vRn,vTg;
  vec4 pelage(float e){ vec3 p=vRest/e;vec3 n=normalize(vRn);float z=abs(p.z);
    float h=smoothstep(.25,.75,vFl.y),l=max(smoothstep(.25,.75,vFl.x),smoothstep(.62,.88,abs(n.x)))*(1.-h),t=smoothstep(.60,.88,n.y)*(1.-l)*(1.-h);
    vec4 a=texture2D(uPoil,vec2(dot(p.xy,vec2(.34,-.94))+z*.35,dot(p.xy,vec2(-.94,-.34)))),b=texture2D(uPoil,vec2(p.x+z*.9,-p.y)),c=texture2D(uPoil,vec2(z,-p.x)),d=texture2D(uPoil,vec2(dot(p.xy,vec2(.52,.84))+z*.6,dot(p.xy,vec2(-.84,.52)))*1.35);
    return mix(mix(mix(a,c,t),b,l),d,h); }`;
// robe grise (animaux blancs ou roux) et teinte
const TEINTE = 'if(uGris>.5)diffuseColor.rgb=pow(vec3(dot(diffuseColor.rgb,vec3(.45,.4,.15))),vec3(.6));diffuseColor.rgb*=uTint;';
const teinte = (o) => ({ uTint: { value: new THREE.Color(...(o?.tint || [1, 1, 1])) }, uGris: { value: o?.gris ? 1 : 0 } });

function skinMaterial(scale, motif = '', o = null) {
  return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), {
    key: 'skin' + motif, uniforms: { uFs: { value: scale }, uPoil: { value: poil() }, ...teinte(o) },
    vpars: vfur + ONDV + 'varying vec2 vFl;varying vec3 vRn,vTg;', vert: 'vExt=ext;vRest=position;' + SENS, peau: PEAUV,
    fpars: `${ONDV}uniform float uFs,uGris;uniform vec3 uTint;varying vec4 vExt;varying vec3 vRest;${PEL}`,
    color: `${srgb}float nu=1.-vExt.y,ras=nu*mix(1.,.55,max(vFl.x,vFl.y));vec4 po=pelage(.30*uFs);float tk=vn(vRest.xy*vec2(5.,7.)/uFs+vRest.z*3.);float dos=smoothstep(.90,.99,normalize(vRn).y)*(1.-vFl.x)*(1.-vFl.y);
      ${MOTIF[motif] || ''}
      diffuseColor.rgb*=1.+ras*(1.15*(po.r-.5)+.75*(po.g-.5)+.22*(tk-.5));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.012,smoothstep(.72,.95,po.b)*ras*.55*(1.-.7*vFl.y));
      ${TEINTE}diffuseColor.rgb*=mix(.35,1.,vExt.z);float bh=(po.r*.5+po.g*.9)*ras;`,
    normal: `{ vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),R1=cross(sy,normal),R2=cross(normal,sx);float dt=dot(sx,R1)*faceDirection;
      vec3 g=sign(dt)*(dFdx(bh)*R1+dFdy(bh)*R2)*.0065*uFs*smoothstep(.12,.50,dot(normal,normalize(vViewPosition)));normal=normalize(abs(dt)*normal-g); }` + ONDF,
    rough: 'roughnessFactor=mix(.86,.12,vExt.y);',
    out: `{ vec3 V=normalize(vViewPosition);float rim=pow(1.-saturate(dot(normal,V)),3.)*pow(1.-vExt.y,4.);
      vec3 vdir=normalize(vWP-cameraPosition);float back=pow(max(dot(vdir,uSun),0.),2.);
      vec3 T=normalize(normalize(vTg)+normal*(po.r-.5)*.5),Hh=normalize(V+(viewMatrix*vec4(uSun,0.)).xyz);float th=dot(T,Hh),lu=pow(sqrt(max(0.,1.-th*th)),34.)*ras;
      outgoingLight+=reflectedLight.directDiffuse*lu*.85+vec3(dot(reflectedLight.directDiffuse,vec3(.33)))*lu*.22;
      outgoingLight+=diffuseColor.rgb*rim*(uFogCol*.8+uFogSun*back*2.2*treeShade(vWP))+uFogCol*rim*rim*.05; }`,
  });
}
function furMaterial(scale, motif = '', o = null) {
  const m = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, alphaTest: 0.5 }), {
    key: 'fur' + motif, uniforms: { uFs: { value: scale }, ...teinte(o) },
    vpars: vfur + ONDV + 'attribute float shell;varying float vSh;uniform float uFs;varying vec2 vFl;varying vec3 vRn;', peau: ONDE, normal: ONDF,
    vert: `vExt=ext;vRest=position;vSh=shell;${SENS}
      transformed+=(normal*shell*.034+fl*shell*shell*.036)*ext.x*uFs;`,
    fpars: ONDV + 'uniform float uFs,uGris;uniform vec3 uTint;varying vec4 vExt;varying vec3 vRest;varying float vSh;varying vec2 vFl;varying vec3 vRn;',
    color: `${srgb}
      vec2 ax=vFl.y>.5?vec2(-.84,.52):vFl.x>.5?vec2(-.12,-.99):vec2(-.94,-.34);vec3 hp=vec3(dot(vRest.xy,ax)*78.,dot(vRest.xy,vec2(-ax.y,ax.x))*215.,vRest.z*215.)/uFs;
      hp.x+=h21(floor(hp.yz)+2.3)*13.;vec3 ic=floor(hp),fc=fract(hp)-.5;
      float hh=h31(ic+3.7),me=vn(vec2(vRest.x*17.-vRest.y*6.,vRest.y*30.+abs(vRest.z)*22.)/uFs);float len=.15+.55*hh+.45*me;
      vec3 of=(vec3(h31(ic+11.),h31(ic+27.),h31(ic+5.))-.5)*.5;
      float rr=length(fc-of);
      if(vExt.x<.06||vSh>len||rr>.52*(1.-.75*vSh/len))discard;
      diffuseColor.a=1.;float nu=1.-vExt.y,ras=nu*mix(1.,.55,max(vFl.x,vFl.y));vec4 po=vec4(.5,me,h31(ic+17.),1.);float tk=.5;float dos=smoothstep(.90,.99,normalize(vRn).y)*(1.-vFl.x)*(1.-vFl.y);
      ${MOTIF[motif] || ''}
      diffuseColor.rgb*=(.55+.75*vSh)*(.78+.44*hh)*(.84+.32*me);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.012,smoothstep(.72,.95,po.b)*smoothstep(.3,.8,vSh)*.6);
      ${TEINTE}diffuseColor.rgb*=mix(.45,1.,vExt.z);`,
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

// phases : [arrière G, arrière D, avant G, avant D]. duty : part de la foulée où le pied porte.
// a1/c1/w1 et a2/c2/w2 : envols (hauteur, instant, demi-durée) ; tuck : rein qui se ramasse puis se détend ; over : pied lancé au-delà de l'appui.
const Z = { a1: 0, c1: .93, w1: .2, a2: 0, c2: .43, w2: .13 };
const GAIT = {
  stand: { ...Z, ph: [0, .5, .25, .75], duty: 1, lift: 0, bob: 0, pitch: 0, tuck: 0, T: 2, neck: 0, over: 0, gal: 0, vig: 0 },
  walk: { ...Z, ph: [0, .5, .25, .75], duty: .64, lift: .09, bob: .012, pitch: .008, tuck: .01, T: 1.05, neck: .05, over: .1, gal: 0, vig: .2 },
  trot: { ...Z, ph: [0, .5, .52, .02], duty: .40, lift: .17, bob: .035, pitch: .008, tuck: .02, T: .60, neck: .02, over: .35, gal: 0, vig: .6 },
  gallop: { ...Z, ph: [0, .10, .46, .59], duty: .27, lift: .24, bob: 0, pitch: .11, tuck: .24, T: .50, neck: .13, over: .55, gal: 1, vig: 1, a1: .10, a2: .035 },
  amble: { ...Z, ph: [0, .5, .25, .75], duty: .60, lift: .085, bob: .015, pitch: .012, tuck: .01, T: .8, neck: .05, over: .12, gal: 0, vig: .15 },
  bound: { ...Z, ph: [0, .05, .50, .57], duty: .20, lift: .32, bob: 0, pitch: .20, tuck: .30, T: .60, neck: .12, over: .6, gal: 1, vig: 1, a1: .08, c1: .92, w1: .15, a2: .36, c2: .375, w2: .20 },
};
// ce que chaque espèce a de particulier : colonne souple des carnivores (deux envols), course tendue du sanglier, lourdeur du buffle
const AL = {
  boar: { gallop: { pitch: .10, tuck: .20, lift: .20, a1: .055, a2: .02, over: .45 }, trot: { lift: .14, bob: .028 }, walk: { lift: .075 } },
  wart: { gallop: { pitch: .10, lift: .20, a1: .06, a2: .02 }, trot: { lift: .20 } },
  buffle: { gallop: { pitch: .10, tuck: .16, lift: .19, a1: .035, a2: .01, duty: .31 } },
  fox: { gallop: { tuck: .36, pitch: .085, a1: .085, a2: .11, w2: .17, c2: .42 } }, hound: { gallop: { tuck: .36, pitch: .085, a1: .085, a2: .10, w2: .16, c2: .42 } },
  leopard: { gallop: { tuck: .46, pitch: .08, a1: .07, a2: .12, w2: .18, c2: .42, duty: .25 }, walk: { lift: .07, neck: .03 } },
  babouin: { gallop: { tuck: .32, pitch: .14, a1: .08, a2: .05 } },
  oryx: { gallop: { pitch: .09 } }, mouflon: { gallop: { a1: .09, a2: .05, lift: .26 } }, chamois: { gallop: { a1: .09, a2: .07, lift: .28, tuck: .28 } },
};
const ALL = {}; const allure = (k, n) => ALL[k + n] ||= { ...GAIT[n], ...AL[k]?.[n] };
// resserrement des pieds vers la ligne de marche, selon l'espèce
const SERRE = { boar: .45, wart: .45, buffle: .4, elephant: .25 };
// tête au sol : encolure basse, encolure haute, tête, et l'avant-main qui s'abaisse
const BROUTE = { stag: [-1.62, -.62, .85, -.20], roe: [-1.55, -.62, .85, -.20], chamois: [-1.50, -.60, .80, -.20], mouflon: [-1.45, -.60, .70, -.20], kudu: [-1.75, -.62, .95, -.22], oryx: [-1.50, -.65, .75, -.20], buffle: [-1.0, -.50, .25, -.10], boar: [-.40, -.34, -.24, -.06], wart: [-.38, -.32, -.18, -.08], elephant: [-.15, -.1, .1, 0], fox: [-.95, -.65, .55, -.20], hound: [-.90, -.62, .50, -.16], leopard: [-.85, -.6, .45, -.16], babouin: [-1.05, -.7, .4, -.14] };
// part d'appui la plus courte permise : les petits coureurs volent plus longtemps entre deux appuis au lieu de mouliner
const DM = { fox: .50, hound: .52, leopard: .52, babouin: .55, roe: .62, chamois: .60 };
const GK = Object.keys(GAIT.stand).filter((q) => q !== 'ph');
export const SPEC = {
  stag: { data: 'stag', fs: 1, vit: [.30, .98, .24], vit2: [.18, 1.0, .20], run: 'gallop', T: 1.0, mass: 170, body: [-.55, 1.03, .45, .24], h: 1.25 },
  roe: { data: 'roe', fs: .6, vit: [.155, .575, .13], run: 'bound', T: .85, mass: 24, body: [-.28, .62, .25, .125], h: .68 },
  chamois: { data: 'chamois', motif: 'chamois', cornes: 1, fs: .8, vit: [.155, .575, .13], run: 'gallop', T: .85, mass: 38, body: [-.28, .62, .25, .13], h: .70 },
  boar: { data: 'boar', motif: 'sanglier', fs: 1.15, vit: [.27, .60, .21], run: 'gallop', T: .82, mass: 85, body: [-.48, .64, .5, .23], h: .85, stiff: .35 },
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
// cornes du chamois : droites, puis crochet vers l'arrière
const CORNE = (() => { const pts = [[0, -.01], [.010, .05], [.016, .10], [.013, .145], [-.004, .172], [-.028, .172], [-.040, .150]].map(([x, y]) => new THREE.Vector3(x, y, 0)), g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, .0095, 8), P = g.attributes.position, c = new THREE.CatmullRomCurve3(pts); for (let i = 0; i < P.count; i++) { const u = (i / 9 | 0) / 22, q = c.getPointAt(Math.min(1, u)), k = 1 - .82 * u; P.setXYZ(i, q.x + (P.getX(i) - q.x) * k, q.y + (P.getY(i) - q.y) * k, P.getZ(i) * k); } g.computeVertexNormals(); return { g, m: patch(new THREE.MeshStandardMaterial({ color: 0x15110e, roughness: .45 }), { key: 'corne' }) }; })();
const cache = {};
/** Ajoute des animaux chargés à part. */
export const ajouter = (d) => Object.assign(DATA, d);
// le sanglier a trois corps : mâle, laie, marcassin (mêmes réglages, mêmes articulations pour les adultes)
function assets(kind, corps = kind) {
  if (cache[corps]) return cache[corps];
  const d = DATA[corps === kind ? SPEC[kind].data : corps], g = decodeMesh(d);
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
  const motif = corps === 'marcassin' ? corps : SPEC[kind].motif || kind;
  return cache[corps] = { d, motif, plain: mk(false), full: mk(true), fur, mat: skinMaterial(SPEC[kind].fs, motif), furMat: furMaterial(SPEC[kind].fs, motif) };
}

const rotp = (x, y, a) => { const c = Math.cos(a), s = Math.sin(a); return [x * c - y * s, x * s + y * c]; };

export class Creature {
  /** kind: stag|roe|boar|fox|hound. o: {scale, antlers, tint, fur} */
  constructor(kind, o = {}) {
    this.kind = kind; this.spec = SPEC[kind]; this.scale = o.scale || 1; this.o = o;
    let corps = kind;
    if (kind === 'boar') { if (o.stripes) { corps = 'marcassin'; o = this.o = { ...o, stripes: false, tint: null }; } else if (o.antlers === false || (o.antlers == null && !o.tint && this.scale < .95 && Math.random() < .4)) corps = 'laie'; }
    this.corps = corps;
    const A = assets(kind, corps), J = A.d.joints; this.J = J;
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
    const mat = o.tint ? skinMaterial(this.spec.fs, A.motif, o) : A.mat, furMat = o.tint ? furMaterial(this.spec.fs, A.motif, o) : A.furMat;
    this.mesh = new THREE.SkinnedMesh(o.antlers === false ? A.plain : A.full, mat);
    this.mesh.bind(this.skel, new THREE.Matrix4()); this.mesh.castShadow = true; this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.mesh.bindMode = 'detached'; this.mesh.bindMatrixInverse.identity();
    this.root.add(this.mesh);
    this.fur = new THREE.SkinnedMesh(A.fur, furMat); this.fur.bind(this.skel, new THREE.Matrix4()); this.fur.bindMode = 'detached'; this.fur.bindMatrixInverse.identity(); this.fur.frustumCulled = false; this.fur.receiveShadow = true;
    this.fur.visible = !!o.fur; this.root.add(this.fur);
    // Le maillage suit les os en coordonnées monde : sa propre matrice reste neutre.
    for (const m of [this.mesh, this.fur]) { m.matrixAutoUpdate = false; m.matrixWorldAutoUpdate = false; m.matrixWorld.identity(); }
    if (this.spec.cornes) for (const z of [-1, 1]) { const h = new THREE.Mesh(CORNE.g, CORNE.m); h.position.set(.450 - J.head[0], 1.005 - J.head[1], .019 * z); h.rotation.set(z * .16, z > 0 ? 0 : 0, 0); this.bones.head.add(h); }
    this.phase = Math.random(); this.g = { ...GAIT.stand, ph: [...GAIT.stand.ph] }; this.speed = 0; this.alert = 0; this.graze = 0; this.look = 0; this.dead = 0; this.t = Math.random() * 100;
    this.principal = A.d.g.main[1]; this.rx = null; // réactions détaillées (js/juste.js) : avant et arrière fléchis, tête basse, dos rond, patte tenue…
    this.elan = this.elan1 = 1; this.cad = .95 + Math.random() * .1; this.main = Math.random() < .5 ? 1 : -1; this.earT = 0; this.lean = 0; this.side = Math.random() < .5 ? 1 : -1; this.limp = 0;
    // appuis au repos : jamais les quatre pieds au carré
    const q = () => .03 + Math.random() * .06, h = this.side; this.app = [h * q(), -h * q(), -h * q() * .7, h * q() * .7]; this.virage = 0; this.ry0 = null; this.reg = 0; this.regC = 0; this.regT = 1 + Math.random() * 3; this.or = [0, 0]; this.orC = [0, 0]; this.fouet = 0;
  }
  gaitFor(v) {
    const s = this.spec, k = Math.sqrt(this.spec.h / 1.1 * this.scale);
    if (v < .15) return 'stand'; if (v < 2.0 * k) return 'walk'; if (v < 3.6 * k) return 'trot'; return s.run;
  }
  /** Avance l'animation. v = vitesse au sol en m/s. */
  update(dt, v) {
    this.t += dt; this.speed = v; if (this.fige) return;
    if (this.chute) { this.chute.step(dt); return; }
    const name = this.gaitFor(v), G = allure(this.kind, name), g = this.g, sp = this.spec, k = 1 - Math.exp(-dt * 7);
    for (const q of GK) g[q] = lerp(g[q], G[q], k);
    for (let i = 0; i < 4; i++) { let d = G.ph[i] - g.ph[i]; d -= Math.round(d); g.ph[i] += d * k; }
    // un pied posé ne glisse jamais : si la foulée dépasse ce que la patte peut couvrir, il porte moins longtemps, puis la cadence monte
    const LL = this.J.S[1], vm = v / this.scale, reach = LL * (g.gal > .5 ? 1.02 : this.kind === 'elephant' ? .56 : 1.1); let T = g.T * sp.T * this.cad, duty = g.duty;
    if (name !== 'stand' && vm * T * duty > reach) { duty = Math.max(g.duty * (DM[this.kind] ?? .72), reach / (vm * T)); if (vm * T * duty > reach) T = reach / (vm * duty); }
    this.TT = T; this.du = duty; const p0 = this.phase; this.phase = (this.phase + dt / T) % 1; if (this.phase < p0) this.elan = .62 + .38 * Math.abs(Math.sin(this.t * 7.3)); this.elan1 = lerp(this.elan1, this.elan, 1 - Math.exp(-dt * 6));
    this.vie(dt, v); this.pose(vm, T, LL, duty, dt); if (this.wound || this.stag) this.poseHurt(dt);
  }
  /** Ce qui vit sans qu'on le demande : le corps s'incurve dans les virages, la tête et les oreilles cherchent, la queue chasse. */
  vie(dt, v) {
    const y = this.root.rotation.y; if (dt > .0005) { let w = this.ry0 == null ? 0 : y - this.ry0; w = Math.atan2(Math.sin(w), Math.cos(w)) / dt; if (Math.abs(w) > 7) w = 0; this.virage = lerp(this.virage, clamp(w * .30, -.55, .55), 1 - Math.exp(-dt * 5)); } this.ry0 = y;
    if ((this.regT -= dt) < 0) { this.regT = 1.2 + Math.random() * 3.6; const r = Math.random; this.regC = r() < .35 ? 0 : (r() - .5) * 1.5; this.orC = [r() * 1.1 - .45, r() * 1.1 - .45]; if (r() < .4) this.fouet = 1; }
    this.reg = lerp(this.reg, this.regC, 1 - Math.exp(-dt * 7)); for (const i of [0, 1]) this.or[i] = lerp(this.or[i], this.orC[i], 1 - Math.exp(-dt * 12)); this.fouet = Math.max(0, this.fouet - dt * 1.1);
  }
  pose(v, T, LL, duty, dt) {
    const g = this.g, J = this.J, B = this.bones, vif = clamp(duty * T / .10, .45, 1), ph0 = this.phase, P = ph0 * Math.PI * 2, st = this.spec.stiff ? 1 - this.spec.stiff : 1, tt = this.t, k = this.kind;
    const amp = smooth(1, .72, g.duty), gal = clamp(g.gal), breathe = Math.sin(tt * 1.7) * .004;
    const air = (c, w) => { let d = ph0 - c; d -= Math.round(d); d = Math.abs(d) / w; return d < 1 ? Math.cos(d * Math.PI / 2) ** 2 : 0; }, C = (c, n = 1) => Math.cos(P * n - c * n * Math.PI * 2);
    // le corps : il s'envole, retombe et s'écrase un peu sur l'appui
    const e1 = this.elan1, up = LL * (g.a1 * air(g.c1, g.w1) + g.a2 * e1 * air(g.c2, g.w2) + g.bob * C(.08, 2)) - LL * gal * (.045 + .03 * C(.17) * st + .02 * C(.13, 2));
    // l'avant monte quand l'arrière pousse, plonge quand l'avant reçoit
    const rx = this.rx, av = rx?.av || 0, ar = rx?.ar || 0, bas = LL * (k === 'boar' ? .56 : .70), bq = rx?.boite || 0, bav = bq && this.boiteQ?.[0] === 'F', bon = bq * (.5 + .5 * Math.sin(P)) * amp;
    const pitch = g.pitch * (k === 'boar' || k === 'wart' ? 1 : st) * C(.17) * (.8 + .2 * e1) + BROUTE[k][3] * this.graze * (1 - amp) + (rx ? (ar - av) * bas / (J.S[0] - J.HS[0]) * .92 + (rx.cabre || 0) + bon * (bav ? -.10 : .10) : 0), tuck = g.tuck * st * C(.965) + (rx ? .20 * (rx.dos || 0) : 0);
    const mid0 = J.loin[0] - J.pelvis[0] + .1 * LL, aP = pitch * .9 + tuck * .75, aL = pitch + tuck * .12, aC = pitch - tuck * .38;
    const px = J.pelvis[0], py = J.pelvis[1] + up - (av + ar) * .5 * bas - bon * .05 * LL - Math.sin(aP) * mid0 + breathe * .3;
    B.pelvis.position.set(px, py, 0); B.pelvis.rotation.set(0, 0, aP);
    B.loin.rotation.set(0, 0, aL - aP); B.chest.rotation.set(0, 0, aC - aL);
    const vir = this.virage * (this.spec.stiff ? .6 : 1), pas = amp * (1 - gal), lac = .055 * pas * Math.sin(P - .6), rou = .050 * pas * Math.sin(P + .3) + (1 - amp) * .012 * Math.sin(tt * .45) + gal * .03 * C(.05) * this.main;
    B.pelvis.rotation.x = rou; B.pelvis.rotation.y = lac - vir * .22; B.loin.rotation.x = -rou * .7; B.loin.rotation.y = -lac * .9 + vir * .30; B.chest.rotation.x = -rou * .8; B.chest.rotation.y = -lac * 1.1 + vir * .32;
    B.loin.scale.setScalar(1 + breathe * 2);
    const c1 = rotp(J.loin[0] - J.pelvis[0], J.loin[1] - J.pelvis[1], aP), lx = px + c1[0], ly = py + c1[1];
    const c2 = rotp(J.chest[0] - J.loin[0], J.chest[1] - J.loin[1], aL), cx = lx + c2[0], cy = ly + c2[1];
    // encolure et tête : elles amortissent, avec un temps de retard sur le garrot
    const sp_ = this.spec, stretch = k === 'stag' ? -.36 : k === 'roe' || k === 'chamois' ? -.26 : sp_.cou ? sp_.cou : k === 'boar' ? .10 : k === 'kudu' ? -.50 : k === 'elephant' ? .06 : k === 'leopard' || k === 'babouin' ? -.10 : k === 'hound' ? -.25 : -.28;
    const nod = g.neck * (gal > .5 ? C(.27) : C(.1, 2)), gz = this.graze, al = this.alert * (k === 'boar' ? .18 : .12), BR = BROUTE[k];
    const n1 = lerp(stretch * gal * .7 + nod * .55 + al, BR[0], gz), n2 = lerp(stretch * gal * .4 + nod * .35 + al * .5, BR[1], gz);
    { const e = 1 + (k === 'boar' || k === 'wart' || k === 'elephant' ? 0 : .20) * gz; B.neck2.position.copy(B.neck2.userData.rest).multiplyScalar(e); B.head.position.copy(B.head.userData.rest).multiplyScalar(e); } // l'encolure s'allonge pour atteindre l'herbe
    B.neck1.rotation.set(0, this.look * .35, n1 - aC * .55); B.neck2.rotation.set(0, this.look * .35, n2);
    B.head.rotation.set(0, this.look * .5, lerp(-(n1 + n2) * .72 - aC * .35 - al * .5 + gal * .05 * C(.42), BR[2] + .05 * Math.sin(tt * 2.3), gz) + Math.sin(tt * .9) * .02);
    B.jaw.rotation.set(0, 0, -(gz > .5 ? .06 + .06 * Math.sin(tt * 9) : gal * (.09 + .04 * C(.2))));
    const rg = (Math.abs(this.look) < .02 ? this.reg : 0) * (1 - amp) * (1 - gz) * (k === 'boar' || k === 'wart' || k === 'buffle' || k === 'elephant' ? .4 : .8); // il regarde autour de lui, puis devant lui dans le virage
    B.neck1.rotation.y += vir * .40 + rg * .30; B.neck2.rotation.y += vir * .30 + rg * .35; B.head.rotation.y += vir * .20 + rg * .40 + lac * .5;
    if (rx) { const te = (rx.tete || 0) * (1 - gz), se = rx.secoue || 0; B.neck1.rotation.z -= te * (k === 'boar' ? .38 : .95); B.neck2.rotation.z -= te * (k === 'boar' ? .25 : .55); B.head.rotation.z += te * .35; if (se > .01) { B.head.rotation.x += Math.sin(tt * 27) * .62 * se; B.neck2.rotation.y += Math.sin(tt * 27 + .7) * .30 * se; B.head.rotation.y += Math.sin(tt * 13) * .25 * se; } }
    // oreilles et queue battent à contretemps
    const ea = Math.max(0, Math.sin(tt * 2.1 + 1.3) - .86) * 3, flap = gal * .22 * C(.36);
    B.earL.rotation.set(0, gal * .5 + ea, gal * .45 + flap); B.earR.rotation.set(0, -gal * .5 - ea * .6, gal * .45 + flap * .8);
    const wag = k === 'hound' ? Math.sin(tt * 14) * .5 : Math.sin(P) * .16 * gal + .05 * Math.sin(tt * 5), tz = k === 'fox' ? gal * -.42 + .55 : k === 'boar' ? -gal * 1.7 : k === 'wart' ? -gal * 2.9 : k === 'hound' ? .1 : k === 'leopard' ? -.5 * gal : 0, tb = gal * .20 * C(.52);
    B.tail1.rotation.set(0, wag, k === 'fox' ? -(tz - .55) + tb - .1 : tz + tb); B.tail2.rotation.set(0, wag * .8, k === 'fox' ? gal * .22 * C(.68) - .25 * (1 - gal) : gal * .25 * C(.66));
    if (k !== 'elephant' && k !== 'hound') { const o = (1 - gal) * (k === 'boar' ? .6 : 1); B.earL.rotation.y += this.or[0] * o; B.earR.rotation.y -= this.or[1] * o; const fo = Math.sin(Math.PI * this.fouet) * (1 - gal); B.tail1.rotation.y += Math.sin(tt * 17) * .55 * fo; B.tail1.rotation.z -= .25 * fo; }
    B.tail1.rotation.y -= vir * .8; B.tail2.rotation.y -= vir * .5;
    if (k === 'elephant') { const f = Math.sin(tt * 1.6); B.jaw.rotation.z = .10 * Math.sin(tt * 1.1) + .16 * Math.sin(P) * amp + this.alert * .7; B.jaw.rotation.x = .10 * Math.sin(tt * .8); B.earL.rotation.set(0, -.25 * f - .5 * Math.max(this.alert, amp * .5), 0); B.earR.rotation.set(0, .25 * f + .5 * Math.max(this.alert, amp * .5), 0); }
    // pattes : le pied posé recule exactement à la vitesse du sol, puis il est lancé vers l'avant
    const Lc = v * T * duty, fold = g.lift / .24, vig = g.vig;
    for (let i = 0; i < 4; i++) {
      const hind = i < 2, o = hind ? 'H' : '', S0 = J[o + 'S'], T0 = J[o + 'T'], pli = hind ? ar : av, tenue = bq && this.boiteQ === (hind ? 'H' : 'F') + (i % 2 ? 'R' : 'L') ? bq : 0;
      const T0x = T0[0] + LL * (this.app[i] * (1 - amp) * (rx ? .5 : 1) + (hind ? 0 : (i % 2 ? 1 : -1) * this.side * .09 * gz * (1 - amp)));
      const base = hind ? [px, py, aP, J.pelvis] : [cx, cy, aC, J.chest];
      const ph = (ph0 - g.ph[i] + 2) % 1, mid = T0[0] + LL * (gal * (hind ? .24 : .10)), xf = mid + Lc * .5, xb = mid - Lc * .5; let fx, fy, sw = 0, pat;
      if (ph < duty) { const u = ph / duty; fx = lerp(xf, xb, u); fy = T0[1]; pat = (.10 + .24 * gal) * Math.sin(Math.PI * u) * smooth(1, .8, u) - .75 * vif * vig * smooth(.62, 1, u); } else {
        const u = (ph - duty) / (1 - duty), m = -Math.min(v * T * (1 - duty) * g.over, LL * (hind ? 1.7 : 1.5)), u2 = u * u, u3 = u2 * u;
        fx = (2 * u3 - 3 * u2 + 1) * xb + (u3 - 2 * u2 + u) * m + (-2 * u3 + 3 * u2) * xf + (u3 - u2) * m * 1.15;
        const h = Math.sin(Math.PI * Math.pow(u, .82)); fy = T0[1] + LL * g.lift * (hind ? 1.0 : 1.45) * h * (1 + .25 * h * gal) + up * .8 * h; sw = Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(u, hind ? .92 : .80))), 1.25);
        pat = -.75 * vif * vig * smooth(.3, 0, u) - 1.0 * fold * sw + .12 * smooth(.8, 1, u);
      }
      fx = lerp(T0x, fx, amp); fy = lerp(T0[1], fy, amp);
      // l'omoplate pivote sous le garrot : la pointe de l'épaule avance avec la patte et recule avec elle
      let ox = 0, oy = 0; if (!hind) { const th = clamp((fx - T0[0]) / LL, -.8, .8) * .24 * (1 - pli), w = rotp(.08 * LL, -.28 * LL, th); ox = w[0] - .08 * LL; oy = w[1] + .28 * LL + (sw > 0 ? .012 * LL * sw : -.008 * LL * amp); const q = B['FU' + (i % 2 ? 'R' : 'L')], r0 = q.userData.rest; q.position.set(r0.x + ox, r0.y + oy, r0.z); }
      const sv = rotp(S0[0] + ox - base[3][0], S0[1] + oy - base[3][1], base[2]), Sx = base[0] + sv[0], Sy = base[1] + sv[1]; pat *= amp; sw *= amp;
      const ang = Math.atan2(fx - Sx, Sy - fy) - Math.atan2(T0[0] - S0[0], S0[1] - T0[1]);
      if (tenue) { fx = lerp(fx, T0[0] + LL * (hind ? -.02 : .06) + .05 * LL * Math.sin(P + 1), tenue); fy = lerp(fy, T0[1] + LL * .20 + .03 * LL * Math.sin(P * 2), tenue); }
      let can = ang * (hind ? .95 : 1.02) - sw * fold * (hind ? .95 : 1.55) - (hind ? .22 * vig * amp * smooth(duty * .55, duty, ph) * smooth(duty + .25, duty, ph) : 0);
      if (tenue) can += (hind ? .55 : -.75) * tenue; let ch = lerp(0, sw > 0 ? can * .55 + pat : pat, 1); if (tenue) ch = lerp(ch, can - .55, tenue); const F0 = J[o + 'F'], a = rotp(F0[0] - T0[0], F0[1] - T0[1], ch); let Fx = fx + a[0], Fy = fy + a[1];
      if (pli > .01) { // il s'agenouille ou s'assoit : le canon se couche au sol, le genou en avant, le jarret en arrière
        const K0 = J[o + 'K'], e = smooth(.12, .95, pli), q = rotp(F0[0] - K0[0], F0[1] - K0[1], hind ? 1.28 : -1.32), Kx = Sx + LL * (hind ? -.10 : .16), Ky = T0[1] + LL * .07; can = lerp(can, hind ? 1.28 : -1.32, e); ch = lerp(ch, hind ? 1.15 : -1.9, e); Fx = lerp(Fx, Kx + q[0], e); Fy = lerp(Fy, Math.max(T0[1] + .03, Ky + q[1]), e) + LL * .10 * Math.sin(Math.PI * e); }
      this.legIK(hind, i % 2 ? 'R' : 'L', base[2], Sx, Sy, Fx, Fy, can, ch, pli, ph < duty ? 1 : Math.max(smooth(.30, 0, (ph - duty) / (1 - duty)), smooth(.86, 1, (ph - duty) / (1 - duty))));
      const zz = J.legz[hind ? 1 : 0], cv = Math.atan((SERRE[k] ?? .7) * amp * (.35 + .25 * vig + .4 * gal) * zz / LL) * (1 - pli), U_ = B[(hind ? 'HU' : 'FU') + (i % 2 ? 'R' : 'L')].rotation; U_.x = (i % 2 ? -cv : cv) - (hind ? rou : -.5 * rou); U_.y = hind ? -lac : lac;
    }
    this.tilt.rotation.set(this.lean + gal * .035 * st * C(.05) * this.main, 0, 0); this.tilt.position.set(0, rx?.saut ? rx.saut / this.scale : 0, 0); if (rx) { this.roll.rotation.x = rx.roule || 0; }
  }
  /** Pose une patte : boulet en (Fx, Fy), canon incliné de can, paturon de ch (angles dans le plan du corps). */
  legIK(hind, s, b, Sx, Sy, Fx, Fy, can, ch, pli = 0, tient = 1) {
    const J = this.J, B = this.bones, o = hind ? 'H' : '', S0 = J[o + 'S'], E0 = J[o + 'E'], K0 = J[o + 'K'], F0 = J[o + 'F'], w = (x) => Math.atan2(Math.sin(x), Math.cos(x));
    const l1 = Math.hypot(E0[0] - S0[0], E0[1] - S0[1]), l2 = Math.hypot(K0[0] - E0[0], K0[1] - E0[1]), mx = (l1 + l2) * .985, mn = Math.max(Math.abs(l1 - l2) * 1.15 + .02, hind ? (1 - pli) * (this.spec.h < .6 ? .80 : .74) * Math.hypot(K0[0] - S0[0], K0[1] - S0[1]) : 0);
    let q = rotp(K0[0] - F0[0], K0[1] - F0[1], can), dx = Fx + q[0] - Sx, dy = Fy + q[1] - Sy, D = Math.hypot(dx, dy);
    // trop loin ou trop plié : c'est le canon qui cède d'abord, le pied garde sa place au sol
    // (en l'air, rien à tenir : la patte se replie simplement, et on passe de l'un à l'autre en douceur)
    const R = D > mx ? mx : D < mn ? mn : 0; if (R) { const L = Math.hypot(q[0], q[1]), fx = Fx - Sx, fy = Fy - Sy, H = Math.hypot(fx, fy) || 1e-3, tk = R === mx ? 1 : tient; let ux = dx * R / D, uy = dy * R / D;
      if (tk > .001 && H >= Math.abs(R - L)) { const base = Math.atan2(fy, fx), up = Math.atan2(dy, dx), s1 = hind && R === mn ? -1 : w(up - base) >= 0 ? 1 : -1, t = base + s1 * Math.acos(clamp((H * H + R * R - L * L) / (2 * H * R), -1, 1)), c2 = H <= R + L ? w(Math.atan2(Sy + Math.sin(t) * R - Fy, Sx + Math.cos(t) * R - Fx) - Math.atan2(K0[1] - F0[1], K0[0] - F0[0])) : can; ux = lerp(ux, Math.cos(t) * R, tk); uy = lerp(uy, Math.sin(t) * R, tk); can += w(c2 - can) * tk; }
      dx = ux; dy = uy; D = clamp(Math.hypot(dx, dy), Math.abs(l1 - l2) * 1.05, mx); }
    const A = Math.acos(clamp((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1)), a1 = Math.atan2(dy, dx) + (hind ? A : -A); // grasset vers l'avant, coude vers l'arrière
    const a2 = Math.atan2(dy - Math.sin(a1) * l1, dx - Math.cos(a1) * l1), r1 = w(a1 - Math.atan2(E0[1] - S0[1], E0[0] - S0[0])), r2 = w(a2 - Math.atan2(K0[1] - E0[1], K0[0] - E0[0])), p = hind ? 'H' : 'F';
    B[p + 'U' + s].rotation.set(0, 0, w(r1 - b)); B[p + 'L' + s].rotation.set(0, 0, w(r2 - r1)); B[p + 'C' + s].rotation.set(0, 0, w(can - r2)); B[p + 'H' + s].rotation.set(0, 0, w(ch - can));
  }
  /** Blessure : trébuche, puis boite ou se voûte. */
  hurt(kind) { this.stag = .001; this.wound = kind; }
  poseHurt(dt) {
    const B = this.bones, R = this.roll; let z = 0, y = 0; if (this.stag) { this.stag += dt / .62; const u = this.stag; if (u >= 1) this.stag = 0; else { const k = Math.sin(Math.PI * Math.min(1, u * 1.15)); const back = this.wound === 'arriere'; z = (back ? .30 : -.34) * k; y = -.20 * k * this.spec.body[1]; B.neck1.rotation.z += (back ? .3 : -.3) * k; R.rotation.x = this.side * .22 * k; } } else R.rotation.x = 0;
    const s = Math.sin(this.phase * Math.PI * 2); if (this.wound === 'corps') { B.loin.rotation.z -= .22; B.chest.rotation.z -= .16; B.neck1.rotation.z -= .35; } else if (this.wound) { const f = this.wound === 'arriere' ? 'H' : 'F'; z += (f === 'H' ? .07 : -.07) * (s * .5 + .5); y -= .05 * (s * .5 + .5) * this.spec.body[1]; B[f + 'U' + 'L'].rotation.z += f === 'H' ? .35 : -.25; B[f + 'L' + 'L'].rotation.z += f === 'H' ? -.5 : .7; }
    R.rotation.z = z; R.position.y = y;
  }
  /** Mort : le squelette passe à la physique (voir chute.js). */
  kill(o = {}) { if (this.dead) return; this.dead = .001; this.wound = null; this.stag = 0; this.tb = { sty: o.sty || 'pose', p: 0 }; for (const n of ['FUL', 'FUR', 'neck2', 'head']) { const b = this.bones[n]; b.position.copy(b.userData.rest); } this.chute = new Chute(this, o); }
  dispose() { this.root.parent?.remove(this.root); this.skel.dispose(); }
}
