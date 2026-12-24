import { Sim } from './src/physics.js';
import { MODELS } from './tools/load.mjs';
const L = MODELS.neon.layout(); const sim = new Sim(L); const lc = L.launch;
let hits=0; sim.spawn(lc.x, lc.y, 0, lc.diry*300);
const tr=[];
for (let i = 0; i < 6000 && sim.n; i++) { sim.step(1/600); hits+=sim.hits.length; sim.hits.length=0; if(i%30==0) tr.push(sim.x[0].toFixed(1)+','+sim.y[0].toFixed(1)); }
console.log('hits',hits, tr.join(' '));
