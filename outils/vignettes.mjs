// vignettes.mjs [ids] : photographie une scène par mode pour le menu -> /tmp/vig/<id>.jpg (puis vignettes.py -> js/vignettes.js)
import {open} from './shot.mjs';import fs from 'fs';fs.mkdirSync('/tmp/vig',{recursive:true});
// b: sangliers [x,z,cap°,échelle,phase,(chute ms)] ; c: caméra [x,h,z, visée x,h,z, champ] ; d: chiens
const S={
 ruee:{m:'soir',b:[[1,-24,-70,1.15,.1],[-1.6,-26,-75,1,.35],[3.4,-26.5,-72,1,.6],[.6,-29,-70,1.05,.8],[-3.6,-29,-78,.95,.2],[5.6,-30,-66,1,.45],[-.8,-33,-74,1,.7],[2.8,-34,-70,1,.15]],c:[1.2,.85,-18,.8,1.0,-26,38]},
 folie:{m:'plainesoir',b:[[.2,-30,-60,2.6,.15],[-2.2,-24.2,-70,.62,.3],[-1.2,-23.2,-65,.6,.7],[3,-24,-75,.62,.5],[4,-25.4,-70,.6,.1],[2.6,-23,-70,.58,.9]],c:[.6,.5,-18.6,.5,1.35,-28,38]},
 domino:{m:'neige',b:[[-3.6,-24,0,1.15,.1,520],[-5.8,-24.1,0,1,.3,300],[-7.8,-24,0,1,.5,120],[-10.2,-24,0,1,.7],[-12.4,-24.1,0,1.05,.2],[-14.6,-24,0,1,.9],[-16.8,-24,0,1,.4]],c:[.6,1.5,-17.2,-6.2,.6,-24,42]},
 poursuite:{m:'champ',car:1,b:[],c:[0,0,0,0,0,0,46]},
 noires:{m:'matin',b:[[-3,-25,5,1.15,.1],[-6,-26,3,1,.4],[-8.4,-24.6,6,1,.7],[1,-27,2,1,.2],[-11,-26.5,4,1.05,.55]],c:[-1.5,1.1,-17.5,-4,.95,-26,40]},
 plaine:{m:'plaine',b:[[2,-26,188,1.15,.1],[6,-27,186,1,.4],[-3,-46,184,1,.6],[1,-47,184,1,.2],[9,-25.6,190,1,.75],[2.6,-24.2,186,.44,.3],[4.0,-24.0,189,.42,.8],[5.2,-24.3,186,.44,.55]],c:[1,1.3,-18,1.6,1.05,-30,42]},
 saut:{m:'layon',b:[[-1.4,-30,0,1.15,.12],[-4.4,-30.4,0,1,.45],[1.8,-30.2,0,1,.8]],c:[.2,1.2,-20,-.6,1.3,-34,38]},
 lune:{m:'lune',b:[[2,-25,182,1.15,.1],[5,-26,180,1,.4],[-1.4,-26.4,184,1,.7],[8,-25,180,1,.2]],c:[1.5,1.2,-19.2,2,1.0,-27,42],expo:1.7},
 jabalies:{m:'sierra',b:[[2,-34,8,1.15,.1],[-1.6,-35,8,1,.4],[-5,-34.4,8,1,.7],[6,-36,8,1,.2]],c:[1.4,1.3,-27.5,.6,.9,-36,42]},
 chrono:{m:'plaine',b:[[.4,-25,-20,1.1,.1,260],[-3,-26,-10,1,.4],[4,-28,-15,1,.7]],c:[1,1,-18.5,.8,.9,-26,40]},
 siege:{m:'plainesoir',mir:.16,b:[[2.6,-1.2,160,1.2,.1],[5.4,2,200,1.05,.4],[-3.4,-3.6,-30,1.05,.7],[-6,1.4,10,1,.2],[4.6,-5,130,1,.55]],c:[3.2,1.1,-13.5,.2,2.5,0,46]},
 sniper:{m:'montagne',b:[],e:[['chamois',.9,-6.2,164,1.05,.1]],c:[.1,1.15,-2.2,.45,1.35,-6.2,46]},
 hardes:{m:'montagne',b:[],r:[['mouflon',2.6,-9.5,172,.84,.1],['mouflon',.2,-10.2,170,.74,.45],['mouflon',-2.4,-9.9,172,.72,.7],['mouflon',5.0,-10.4,172,.80,.3],['mouflon',-.6,-7.0,176,.84,.2,330]],c:[.5,1.25,-3.6,.6,-.35,-9.6,46]},
 etang:{m:'etang',b:[],o:[['colvert',.6,3.3,-14,28,38,.9],['cane',-1.3,2.6,-15,24,34,-.4],['colvert',3.0,4.6,-17,30,40,.2],['colvert',-3.2,3.6,-18,150,36,.7],['cane',4.6,2.8,-19,34,30,-.3]],c:[0,1.4,-9.6,.5,3.0,-15,42]},
 passee:{m:'passee',b:[],o:[['colvert',0,9,-13,200,2,.8],['cane',1.9,9.5,-14.4,200,2,-.3],['colvert',-1.9,8.9,-15,200,2,.3],['colvert',3.8,9.9,-16,200,2,.9],['cane',-3.9,8.8,-17,200,2,-.4]],c:[.6,5.4,-6,-.1,8.6,-14,46]},
 perdreaux:{m:'plaine',b:[],o:[['perdrix',.4,2.0,-23,250,4,.7],['perdrix',-1.0,2.3,-24,255,4,-.3],['perdrix',1.9,2.5,-24.5,248,4,.2],['perdrix',3.0,1.9,-25.5,250,2,.9],['perdrix',-2.4,1.9,-25.6,254,2,.1],['perdrix',.7,2.8,-27,250,3,-.4]],c:[.6,1.5,-19.6,.3,2.05,-24,42]},
 faisans:{m:'bois',b:[],o:[['faisan',.5,4.0,-40,22,42,.75],['poule',-2.2,3.2,-43,30,34,-.3],['becasse',2.8,2.6,-40.6,170,10,.6]],c:[0,2.1,-35.6,.35,3.4,-40,42]},
 palombes:{m:'palombe',b:[],o:[['palombe',.4,14.3,-14,196,3,.8],['palombe',-1.5,14.8,-15.4,196,3,-.3],['palombe',2.2,15.0,-15.8,194,2,.3],['palombe',3.9,14.2,-17,196,2,.9],['palombe',-3.2,14.0,-17.4,198,2,.2]],c:[.4,13.6,-9.4,.3,14.3,-15,44]},
 grands:{m:'savaneor',b:[],e:[['elephant',-1.9,-22.5,-58,1,.1],['elephant',2.2,-28,-64,.85,.4]],r:[['buffle',4.2,-23.5,-50,1,.3]],c:[.2,1.6,-13.5,.2,.75,-23,34]},
 point:{m:'savanejour',b:[],r:[['kudu',-1.9,-23,12,1,.1],['oryx',2.6,-24,8,1,.5],['oryx',5.6,-26,8,.95,.8]],c:[.6,1.5,-14.4,.4,.35,-23,34]},
 monstre:{m:'orage',b:[[1,-27,-68,2.5,.1],[-4.2,-29,-72,.95,.4],[5.6,-30,-66,.95,.7]],c:[.9,.55,-19,1,1.45,-27,44]},
 mais:{m:'mais',b:[[1.4,-20.4,-80,1.2,.1],[-2.8,-21.2,-100,1.05,.5]],c:[.6,1.1,-13.5,.4,1.25,-22,42],lampe:1},
 ferme:{m:'aube',b:[[0,-26,-74,1.35,0]],d:[[-2.4,-24.6,20],[2.6,-24.4,160],[3.2,-26.6,190]],c:[.4,1.0,-19.6,.2,.75,-26,36]},
};
const L=(process.argv[2]||Object.keys(S).join()).split(',');const {p,close}=await open('index.html?test&q=haut',{w:760,h:460,dpr:1});await p.waitForFunction('window.__g',null,{timeout:60000});await p.evaluate(()=>{document.querySelectorAll('.scr').forEach(s=>s.style.display='none')});
for(const id of L){await p.evaluate(async([o])=>{const {Creature,ajouter}=await import('./js/creatures.js');if(!window.AFOK&&/savane/.test(o.m)){window.AFOK=1;ajouter((await import('./js/data-afrique.js')).default)}const W=await import('./js/world.js'),{MODES}=await import('./js/modes.js');const G=__g.game,E=__g.eng,T=__g.THREE;G.clear();G.mode='idle';window.V?.forEach(c=>c.dispose());window.V=[];__g.world.setMood(o.m);const h=W.height;let X=[...o.c],bx=[];
  if(o.car){const {Poursuite}=await import('./js/modes.js');G.M=null;G.hunt={};const M=new Poursuite(G);G.level='facile';G.poste={x:0,y:0,z:0};M.debut();M.s=92;for(let i=0;i<30;i++)M.roule(.02);M.chien.update(.02,0);const P=M.car.matrixWorld,at=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(P);const t=M.t3,cap=Math.atan2(-t.z,t.x)*180/Math.PI;const {Person}=await import('./js/people.js');const q=new Person('gaspard');q.root.position.set(0,.92,-.35);q.root.rotation.y=Math.PI;M.car.add(q.root);q.update(.02);window.V.push(q);
   bx=[[-3.0,-3.6,.1],[-5.6,-6.4,.4],[2.6,-5.2,.7],[-3.6,-6.6,.2],[4.4,-7,.55]].map(([a,b,f])=>{const v=at(a,0,b);return [v.x,v.z,cap,1.12,f]});const c=at(-1.2,1.5,-10.4),l=at(-.9,1.1,-1.5);X=[c.x,c.y-h(c.x,c.z),c.z,l.x,l.y-h(l.x,l.z),l.z,42]}
  const mk=(k,[x,z,cap,s,f=0,ch],v=8)=>{const c=new Creature(k,{scale:s,stripes:k==='boar'&&s<.6,antlers:k==='boar'?s>1.02:undefined});E.scene.add(c.root);c.root.position.set(x,h(x,z),z);c.root.rotation.order='YZX';c.root.rotation.y=cap*Math.PI/180;for(let i=0;i<40+f*22;i++)c.update(.02,v);if(ch){const a=cap*Math.PI/180;c.kill({sty:'culbute',n:3,vel:new T.Vector3(Math.cos(a)*7,0,-Math.sin(a)*7),coup:new T.Vector3(0,0,-1),side:1,sol:h,troncs:[]});for(let i=0;i<ch/10;i++)c.update(.01,0)}window.V.push(c);return c};
  for(const b of [...o.b,...bx])mk('boar',b,o.b.length===1?0:8);for(const d of o.d||[])mk('hound',[...d,1.05,.3],0);
  for(const [k,...e] of o.e||[])mk(k,e,0);for(const [k,...e] of o.r||[])mk(k,e,7);window.NU?.dispose();window.NU=null;if(o.o){const {Nuee}=await import('./js/oiseaux.js');const N=window.NU=new Nuee(E.scene);const {SPECIES}=await import('./js/data-game.js');if(__g.world.birds)__g.world.birds.visible=false;if(__g.world.mirador)__g.world.mirador.visible=false;for(const [k,x,y,z,yaw,pit,f] of o.o){const s=SPECIES[k].scale*.95,M=new T.Matrix4().compose(new T.Vector3(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(.15,yaw*Math.PI/180,pit*Math.PI/180,'YZX')),new T.Vector3(s,s,s));N.pose(k,N.prend(k),M,f,f*.5-.12,0)}}
  if(o.mir){const m=__g.world.mirador;m.rotation.z=o.mir;}
  const c=G.cam;c.clearViewOffset();const H=o.o?()=>0:h;c.position.set(X[0],H(X[0],X[2])+X[1],X[2]);c.lookAt(X[3],H(X[3],X[5])+X[4],X[5]);c.fov=X[6];c.updateProjectionMatrix();c.updateMatrixWorld();__g.world.focus(X[3],X[5],12);const g=E.g;const e0=g.expo.value;if(o.expo)g.expo.value=o.expo;if(g.lampe){g.lampe.value=o.lampe||0}G.fx.update(.02);__g.world.update(.02);E.render();E.render();g.expo.value=e0;},[S[id]]);await p.waitForTimeout(200);await p.screenshot({path:`/tmp/vig/${id}.jpg`,type:'jpeg',quality:95});await p.evaluate(()=>{const m=__g.world.mirador;if(m)m.rotation.z=0})}
await close();
