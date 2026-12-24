import { Sim } from './src/physics.js';
import { MODELS } from './tools/load.mjs';
const L = MODELS.classic.layout(); const sim = new Sim(L);
const a=240*Math.PI/180; sim.spawn(17.0*Math.cos(a), 2.5+17.0*Math.sin(a), 0, 0);
for (let i = 0; i < 4000 && sim.n; i++) { sim.step(1/480); if(i%200==0) console.log((i/480).toFixed(1), sim.x[0].toFixed(2), sim.y[0].toFixed(2), sim.vx[0].toFixed(0), sim.vy[0].toFixed(0)); }
console.log(sim.n, sim.events.length);
