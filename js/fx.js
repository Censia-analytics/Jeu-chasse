// Lumière, brouillard et uniformes partagés par tous les matériaux du jeu.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 },
  uSun: { value: new THREE.Vector3(0.3, 0.25, -0.9).normalize() },
  uSunCol: { value: new THREE.Color(1, 0.8, 0.55) },
  uFogCol: { value: new THREE.Color(0.6, 0.65, 0.7) },
  uFogSun: { value: new THREE.Color(1.6, 1.1, 0.6) },
  uFogD: { value: new THREE.Vector4(0.004, 0.03, 0.35, 0.0) }, // densité air, densité brume basse, décroissance en hauteur, sol
  uSnow: { value: 0 },
  uWind: { value: 1 },
  uClear: { value: new THREE.Vector4(0, 0, 0, 0) }, // caméra de balle : cible et force du dégagement des herbes
  uOnde: { value: new THREE.Vector4(0, 0, 0, 99) }, // onde de choc sur la peau : point d'impact et temps écoulé
  uOndeK: { value: 1 },
  uShadeMap: { value: null }, // carte d'ombre fixe des arbres, vue de dessus
  uShadeBox: { value: new THREE.Vector4(-80, -110, 160, 160) }, // x0, z0, largeur, profondeur
};

export const NOISE = /* glsl */`
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float h31(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .5*vn(p)+.27*vn(p*2.03+7.1)+.15*vn(p*4.1+3.7)+.08*vn(p*8.3+1.3);}
`;

THREE.ShaderChunk.fog_pars_vertex = `#ifdef USE_FOG
varying vec3 vWP;
#endif`;
THREE.ShaderChunk.fog_vertex = `#ifdef USE_FOG
{ vec4 wp_ = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
wp_ = instanceMatrix * wp_;
#endif
vWP = ( modelMatrix * wp_ ).xyz; }
#endif`;
export const FOGFN = /* glsl */`
uniform vec3 uSun,uFogCol,uFogSun;uniform vec4 uFogD;uniform float uTime;
vec3 applyFog(vec3 c,vec3 wp,vec3 cam){
  vec3 d=wp-cam;float L=length(d);vec3 r=d/L;
  float b=uFogD.z,k=r.y*b*L;
  float integ=abs(k)<1e-3?L:L*(1.-exp(-k))/k;
  float w=.72+.38*sin(wp.x*.045+uTime*.07+sin(wp.z*.06))*sin(wp.z*.052-uTime*.05);
  float o=uFogD.x*L+uFogD.y*exp(-max(cam.y,0.)*b)*integ*w;
  float f=1.-exp(-o);
  float s=max(dot(r,uSun),0.);
  vec3 fc=uFogCol+uFogSun*(.22*pow(s,3.)+.55*pow(s,14.)+.5*pow(s,90.));
  return mix(c,fc,f);
}`;
THREE.ShaderChunk.fog_pars_fragment = `#ifdef USE_FOG
varying vec3 vWP;
${FOGFN}
#endif`;
THREE.ShaderChunk.fog_fragment = `#ifdef USE_FOG
gl_FragColor.rgb = applyFog( gl_FragColor.rgb, vWP, cameraPosition );
#endif`;

// Ombre des arbres projetée sur tout ce qui bouge ou pousse dans la clairière.
export const SHADEFN = /* glsl */`
uniform sampler2D uShadeMap;uniform vec4 uShadeBox;uniform float uSnow,uWind;
float treeShade(vec3 wp){
  vec2 q=wp.xz-uSun.xz/max(uSun.y,.12)*wp.y;
  vec2 u=(q-uShadeBox.xy)/uShadeBox.zw;
  vec2 e=smoothstep(vec2(0.),vec2(.04),u)*smoothstep(vec2(0.),vec2(.04),1.-u);
  return mix(.55,texture2D(uShadeMap,u).r,e.x*e.y);
}`;

let uid = 0;
/** Ajoute les uniformes communs et du GLSL maison à un matériau standard. */
export function patch(mat, o = {}) {
  mat.fog = true;
  const id = 'p' + (o.key || uid++);
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nuniform float uTime,uWind,uSnow;\n${o.noiseV ? NOISE : ''}\n${o.vpars || ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${o.vert || ''}`)
      .replace('#include <skinning_vertex>', `#include <skinning_vertex>\n${o.peau || ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${o.vnormal || ''}`);
    let f = s.fragmentShader
      .replace('#include <fog_pars_fragment>', '')
      .replace('#include <common>', `#include <common>\n#include <fog_pars_fragment>\n${SHADEFN}\n${NOISE}\n${o.fpars || ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${o.color || ''}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${o.rough || ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${o.normal || ''}`)
      .replace('#include <opaque_fragment>', `${o.out || ''}\n#include <opaque_fragment>`);
    if (o.shade !== false) {
      f = f.replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(
        'getDirectionalLightInfo( directionalLight, directLight );',
        'getDirectionalLightInfo( directionalLight, directLight ); if(UNROLLED_LOOP_INDEX==0) directLight.color*=treeShade(vWP);'));
    }
    s.fragmentShader = f;
    mat.userData.shader = s;
  };
  mat.customProgramCacheKey = () => id;
  return mat;
}

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const b64 = (s) => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };

/** Transforme un maillage compact (data-*.js) en BufferGeometry. */
export function decodeMesh(d) {
  const q = new Uint16Array(b64(d.p)), n = d.nv, P = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) P[i * 3 + k] = d.o[k] + (q[i * 4 + k] / 65535) * d.s;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  const N4 = new Int8Array(b64(d.n)), N = new Int8Array(n * 4); N.set(N4);
  const ib = new THREE.InterleavedBuffer(N, 4);
  g.setAttribute('normal', new THREE.InterleavedBufferAttribute(ib, 3, 0, true));
  g.setAttribute('color', new THREE.BufferAttribute(new Uint8Array(b64(d.c)), 4, true));
  g.setAttribute('ext', new THREE.BufferAttribute(new Uint8Array(b64(d.x)), 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(b64(d.si)), 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(b64(d.sw)), 4, true));
  g.setIndex(new THREE.BufferAttribute(new Uint16Array(b64(d.i)), 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, d.s * 0.3, 0), d.s * 1.6);
  g.boundingBox = new THREE.Box3(new THREE.Vector3(-d.s, -d.s, -d.s), new THREE.Vector3(d.s, d.s, d.s));
  return g;
}
