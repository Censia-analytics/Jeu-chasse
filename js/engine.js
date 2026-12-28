// Rendu : scène en HDR, halo, rayons du soleil, étalonnage, lunette de tir.
import * as THREE from 'three';
import { U } from './fx.js';

const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false });

export class Engine {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.info.autoReset = false;
    r.toneMapping = THREE.NoToneMapping; r.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.scene = new THREE.Scene(); this.scene.fog = new THREE.Fog(0, 1, 2);
    this.cam = new THREE.PerspectiveCamera(55, 1, 0.06, 900); this.scene.add(this.cam);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.oc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.ps = new THREE.Scene(); this.ps.add(this.quad);
    const T = (type = THREE.HalfFloatType, o = {}) => new THREE.WebGLRenderTarget(4, 4, { type, depthBuffer: false, ...o });
    this.main = T(THREE.HalfFloatType, { depthBuffer: true, samples: 4 });
    this.a = T(); this.b = T(); this.c = T(); this.d = T();
    this.mBright = mk(`varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0.);
      for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 s=clamp(texture2D(t,vUv+o*px).rgb,vec3(0.),vec3(12.));c+=s;}c*=.25;
      float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.75,2.2,l),1.);}`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.mBlur = mk(`varying vec2 vUv;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,vUv).rgb*.2;
      c+=(texture2D(t,vUv+d*1.4).rgb+texture2D(t,vUv-d*1.4).rgb)*.21;c+=(texture2D(t,vUv+d*3.3).rgb+texture2D(t,vUv-d*3.3).rgb)*.13;c+=(texture2D(t,vUv+d*5.2).rgb+texture2D(t,vUv-d*5.2).rgb)*.06;gl_FragColor=vec4(c,1.);}`, { t: { value: null }, d: { value: new THREE.Vector2() } });
    this.mRays = mk(`varying vec2 vUv;uniform sampler2D t;uniform vec2 s;uniform float k;
      float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 d=(s-vUv)/22.;vec2 p=vUv+d*h(vUv*917.);vec3 c=vec3(0.);float w=1.;for(int i=0;i<22;i++){c+=texture2D(t,p).rgb*w;p+=d*.92;w*=.945;}gl_FragColor=vec4(min(c/14.*k,vec3(4.)),1.);}`, { t: { value: null }, s: { value: new THREE.Vector2() }, k: { value: 0 } });
    this.g = {
      t: { value: null }, bl: { value: null }, bw: { value: null }, ry: { value: null }, time: U.uTime, asp: { value: 1 }, px: { value: new THREE.Vector2() },
      expo: { value: 1 }, sat: { value: 1 }, con: { value: 1 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) },
      scope: { value: 0 }, sc: { value: new THREE.Vector2(.5, .5) }, sr: { value: .42 }, vig: { value: 1 }, fade: { value: 0 }, slow: { value: 0 }, flash: { value: 0 }, lampe: { value: 0 }, bloom: { value: .55 }, drop: { value: 0 },
    };
    this.mOut = mk(`varying vec2 vUv;uniform sampler2D t,bl,bw,ry;uniform float time,asp,expo,sat,con,scope,sr,vig,fade,slow,flash,bloom,drop,lampe;uniform vec3 lift,gain;uniform vec2 sc,px;
      float h(vec2 p){p=fract(p*vec2(443.8975,397.2973));p+=dot(p,p+19.19);return fract(p.x*p.y);}
      vec3 tm(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
      void main(){vec2 uv=vUv;vec2 q=(uv-sc)*(asp>1.?vec2(asp,1.):vec2(1.,1./asp));float r=length(q)/sr;
        vec3 c;float ca=.0009*slow;
        if(scope>.01){float rr=clamp(r,0.,1.);uv=sc+(uv-sc)*(1.-.045*scope*rr*rr*rr*rr);ca+=.0016*scope*rr*rr*rr;}
        vec2 dir=(uv-.5);
        c=ca>0.?vec3(texture2D(t,uv+dir*ca*2.).r,texture2D(t,uv).g,texture2D(t,uv-dir*ca*2.).b):texture2D(t,uv).rgb;
        // légère netteté
        vec3 n=texture2D(t,uv+vec2(px.x,0.)).rgb+texture2D(t,uv-vec2(px.x,0.)).rgb+texture2D(t,uv+vec2(0.,px.y)).rgb+texture2D(t,uv-vec2(0.,px.y)).rgb;
        c=clamp(c,0.,30.);n=clamp(n,0.,120.);c=max(c+clamp(c-n*.25,-.25,.25)*.35,0.);
        vec3 b=texture2D(bl,uv).rgb*.5+texture2D(bw,uv).rgb*.9;
        c+=b*bloom+texture2D(ry,uv).rgb;
        c*=expo;c=tm(c*.86);
        c=pow(c,vec3(1./2.2));
        float l=dot(c,vec3(.299,.587,.114));c=mix(vec3(l),c,sat);
        c=(c-.5)*con+.5;c=c*gain+lift*(1.-l);
        vec2 v=vUv-.5;c*=1.-vig*smoothstep(.45,1.15,length(v)*1.35)*.5;
        if(lampe>.01){float rl=length((vUv-vec2(.5,.52))*(asp>1.?vec2(asp,1.):vec2(1.,1./asp)));float lu=smoothstep(.62,.12,rl)*(.92+.08*smoothstep(.30,.34,rl));lu=mix(lu,1.,scope*.75);c=mix(c,c*mix(vec3(.17,.21,.30),vec3(1.38,1.28,1.02),lu),lampe);}
        if(scope>.01){float e=smoothstep(1.,.975,r);float sh=smoothstep(1.0,.80,r);vec3 inside=c*mix(.25,1.,sh);
          vec3 tube=vec3(.012,.013,.015)+vec3(.05)*smoothstep(.03,0.,abs(r-1.02))+c*.03*smoothstep(1.35,1.05,r);c=mix(c,mix(tube,inside,e),scope);}
        c+=(h(vUv*vec2(731.,911.)+fract(time))-.5)*.026;
        c=mix(c,vec3(1.,.95,.85),flash);c*=1.-fade;
        gl_FragColor=vec4(c,1.);}`, this.g);
    this.rays = 1; this.scale = 1; this.v = new THREE.Vector3();
  }
  resize(w, h, dpr) {
    this.w = w; this.h = h; this.r.setPixelRatio(1); this.r.setSize(Math.round(w * dpr), Math.round(h * dpr), false);
    const W = Math.round(w * dpr), H = Math.round(h * dpr); this.W = W; this.H = H; this.main.setSize(W, H);
    const q = (t, k) => t.setSize(Math.max(8, Math.round(W / k)), Math.max(8, Math.round(H / k))); q(this.a, 4); q(this.b, 4); q(this.c, 12); q(this.d, 12);
    this.e ||= this.a.clone(); this.f ||= this.a.clone(); q(this.e, 5); q(this.f, 5);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.g.asp.value = w / h; this.g.px.value.set(1 / W, 1 / H);
  }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.ps, this.oc); }
  render(cam = this.cam) {
    const r = this.r; r.info.reset();
    r.setRenderTarget(this.main); r.clear(); r.render(this.scene, cam);
    const B = this.mBright.uniforms, L = this.mBlur.uniforms;
    B.t.value = this.main.texture; B.px.value.set(1 / this.W, 1 / this.H); this.pass(this.mBright, this.a);
    // rayons : flou radial de la lumière du ciel depuis le soleil
    const v = this.v.copy(U.uSun.value).multiplyScalar(500).add(cam.getWorldPosition(new THREE.Vector3())); const f = cam.getWorldDirection(new THREE.Vector3()).dot(U.uSun.value);
    v.project(cam); const R = this.mRays.uniforms; R.t.value = this.a.texture; R.s.value.set(v.x * .5 + .5, v.y * .5 + .5);
    R.k.value = f > 0 ? this.rays * Math.max(0, Math.min(1, (f - .25) * 2)) * Math.max(0, 1 - Math.max(0, Math.hypot(v.x, v.y) - 1) * .7) : 0;
    this.pass(this.mRays, this.e); L.t.value = this.e.texture; L.d.value.set(.7 / this.e.width, .7 / this.e.height); this.pass(this.mBlur, this.f);
    const bl = (s, x, y) => { L.t.value = s.texture; L.d.value.set(1 / x.width, 0); this.pass(this.mBlur, x); L.t.value = x.texture; L.d.value.set(0, 1 / x.height); this.pass(this.mBlur, y); };
    bl(this.a, this.b, this.a); bl(this.a, this.c, this.d);
    const g = this.g; g.t.value = this.main.texture; g.bl.value = this.a.texture; g.bw.value = this.d.texture; g.ry.value = this.f.texture;
    this.pass(this.mOut, null);
  }
}
