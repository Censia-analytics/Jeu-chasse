// planche.mjs <nom> <vue: cote|face|arr|3q|tete> k1,k2,... [v] [ph] : animaux immobiles rendus avec le vrai pelage → /tmp/pl_<nom>.jpg
import {open} from './shot.mjs';const [,,nom,vue,ks,v='0',ph='0',cols='3']=process.argv;const K=ks.split(','),C=+cols,R=Math.ceil(K.length/C),w=620,h=470;
const {p,close}=await open('viewer.html',{w,h});await p.waitForFunction('window.ready',null,{timeout:60000});await p.evaluate(async()=>{const m=await import('./js/creatures.js'),a=(await import('./js/data-afrique.js')).default;m.ajouter(a);window.SP=m.SPEC;window.process_SF=0});
if(process.env.NU)await p.evaluate(()=>{window.process_SF=1});const fs=await import('fs');const F=[];for(const k of K){await p.evaluate(([k,vue,v,ph])=>{const VA={laie:['boar',{antlers:false}],marcassin:['boar',{stripes:true,antlers:false}]}[k]||[k,{}];k=VA[0];const H=SP[k].h,A={cote:[0,.62,7],face:[6.5,.7,1.2],arr:[-5.5,1.1,3.5],'3q':[4.4,1.0,5.4],tete:[1.0,1.05,6.8]}[vue],t=vue==='tete';const s=H;shot([{...VA[1],k,p:[0,0,0],v,ph,fur:k!=='elephant'&&!process_SF}],[A[0]*s+(t?.5*s:0),A[1]*s*1.2,A[2]*s],[t?.72*s:.08*s,(t?1.0:.62)*s,0],t?9:20)},[k,vue,+v,+ph]);const f=`/tmp/_pl_${nom}_${k}.png`;await p.screenshot({path:f});F.push(f)}
await close();const {execFileSync}=await import('child_process');execFileSync('python3',['-c',`
import sys
from PIL import Image
o,c,*f=sys.argv[1:];c=int(c);I=[Image.open(x).convert('RGB') for x in f];w,h=I[0].size;W=Image.new('RGB',(w*c,h*((len(I)+c-1)//c)))
for i,a in enumerate(I):W.paste(a,(i%c*w,i//c*h))
W.save(o,quality=88)`,`/tmp/pl_${nom}.jpg`,cols,...F]);
