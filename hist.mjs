import { Sim } from './src/physics.js';
import { MODELS } from './tools/load.mjs';
const id=process.argv[2], Y=+process.argv[3];
const L = MODELS[id].layout(); const lc=L.launch;
for (const pw of [0.15,0.3,0.5,0.7,1]) {
  const sim=new Sim(L); const h=new Array(10).fill(0); const v=lc.vmin+(lc.vmax-lc.vmin)*pw;
  const prev=new Map(); let shots=0,t=0;
  const lastY=[];
  while(shots<300||sim.n>0){ if(shots<300&&t>shots*0.2){const i=sim.spawn(lc.x,lc.y,lc.dirx*v,lc.diry*v); lastY[i]=lc.y; shots++;}
    const before=Array.from(sim.y.slice(0,sim.n));
    sim.step(1/600); t+=1/600;
    for(let i=0;i<Math.min(sim.n,before.length);i++){ if(before[i]>=Y&&sim.y[i]<Y&&sim.age[i]>1){const b=Math.floor((sim.x[i]+20)/4); if(b>=0&&b<10)h[b]++;}}
    sim.events.length=0;sim.hits.length=0; if(t>300)break; }
  console.log(pw,h.join(' '));
}
