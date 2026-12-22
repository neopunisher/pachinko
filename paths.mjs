// node paths.mjs [balls=1000] [models=neon,ocean,sakura,classic]
// Path study: shoots N balls at once with ball-to-ball collisions off (pull power spread evenly over the
// playable range), then writes reports/paths.html: a visit heat map per machine, the most and least taken
// paths, what every ball passed through, nails that were never touched, and every place the simulator had to
// step in (anti-stall bumps, stalls over 1 s, speed clamps, balls that left the board or never finished).
import { writeFileSync, mkdirSync } from 'node:fs';
import { Sim } from './src/physics.js';
import { MODELS, ORDER } from './tools/load.mjs';
import { launchSpin, launchSpeed, PULL_MIN } from './src/game.js';

const N = +process.argv[2] || 1000, ids = (process.argv[3] || ORDER.join(',')).split(',');
const X0 = -22, X1 = 22, Y0 = -26, Y1 = 24, CELL = 0.25, GW = Math.round((X1 - X0) / CELL), GH = Math.round((Y1 - Y0) / CELL);
const COLS = ['far left', 'left', 'centre', 'right', 'far right'], col = x => COLS[Math.max(0, Math.min(4, Math.floor((x + 19) / 7.6)))];
const GATES = [12, 0, -12]; // heights where a ball's column is noted to build its path name
const r1 = n => Math.round(n * 10) / 10;

function study(id) {
  const L = MODELS[id].layout(), sim = new Sim(L, { cap: N + 8, noBB: true }), lc = L.launch, dt = 1 / 720;
  const heat = new Uint32Array(GW * GH), balls = new Map(), pinHits = new Uint32Array(L.circs.length);
  const pinAt = new Map(sim.circs.map((c, i) => [c, i]));
  for (let k = 0; k < N; k++) {
    const p = PULL_MIN + 0.005 + (1 - PULL_MIN - 0.005) * k / (N - 1), v = launchSpeed(L, p);
    const i = sim.spawn(lc.x, lc.y, lc.dirx * v, lc.diry * v, launchSpin(L, v));
    balls.set(sim.bid[i], { p, sig: [], gate: 0, lastY: lc.y, cleared: false, pts: [], ev: [], bumps: [], end: null });
  }
  // count nail hits by wrapping the nail collision
  const circ = sim._circ.bind(sim); sim._circ = (i, c) => { const v0 = sim.vx[i], v1 = sim.vy[i]; circ(i, c); if (sim.vx[i] !== v0 || sim.vy[i] !== v1) pinHits[pinAt.get(c) ?? 0]++; };
  let t = 0, step = 0; const T_MAX = 60, stats = { bumps: [], stuck: [], escaped: [], alive: [] };
  while ((sim.n > 0 || sim.pending.length) && t < T_MAX) {
    sim.step(dt); t += dt; step++;
    const sample = step % 12 === 0;
    for (let i = 0; i < sim.n; i++) {
      const b = balls.get(sim.bid[i]), x = sim.x[i], y = sim.y[i];
      const gx = Math.floor((x - X0) / CELL), gy = Math.floor((y - Y0) / CELL); if (gx >= 0 && gy >= 0 && gx < GW && gy < GH) heat[gy * GW + gx]++;
      if (!b.cleared && sim.life[i] > 0.05 && (Math.abs(x - lc.x) > 2.5 || y > 16)) b.cleared = true;
      if (b.cleared) while (b.gate < GATES.length && y < GATES[b.gate] && b.lastY >= GATES[b.gate]) b.sig.push(col(x)), b.gate++;
      b.lastY = y; if (sample) b.pts.push(r1(x), r1(y));
    }
    for (const e of sim.events) {
      const b = balls.get(e.ball); if (!b) continue;
      if (e.t === 'bump') { b.bumps.push([r1(e.x), r1(e.y)]); stats.bumps.push([e.x, e.y]); }
      else if (e.t === 'stuck') stats.stuck.push([e.x, e.y]);
      else if (e.t === 'out') { b.end = e.y < L.outY + 0.5 ? 'out (bottom)' : 'left the board'; if (b.end !== 'out (bottom)') stats.escaped.push([r1(e.x), r1(e.y)]); b.life = e.life; b.pts.push(r1(e.x), r1(e.y)); }
      else if (e.end) { b.end = e.id; b.life = e.life; b.pts.push(r1(e.x), r1(e.y)); }
      else b.ev.push(e.accept === undefined ? e.id : e.id + (e.accept ? ' (accepted)' : ' (rejected)'));
    }
    sim.events.length = 0; sim.hits.length = 0;
  }
  for (let i = 0; i < sim.n; i++) { const b = balls.get(sim.bid[i]); b.end = 'never finished'; stats.alive.push([r1(sim.x[i]), r1(sim.y[i])]); }
  // roll up
  const all = [...balls.values()], ends = {}, visited = {}, paths = new Map();
  for (const b of all) {
    b.end ??= 'lost in a warp'; ends[b.end] = (ends[b.end] || 0) + 1;
    for (const e of new Set(b.ev)) visited[e] = (visited[e] || 0) + 1;
    const name = b.end === 'return' ? 'fell back down the lane' : [...b.sig, '→ ' + b.end].join(' · ');
    const g = paths.get(name) || paths.set(name, []).get(name); g.push(b);
  }
  const ranked = [...paths.entries()].sort((a, b) => b[1].length - a[1].length);
  const pick = list => list.map(([name, g]) => ({ name, n: g.length, pmin: Math.min(...g.map(b => b.p)), pmax: Math.max(...g.map(b => b.p)), tracks: g.slice(0, 8).map(b => b.pts) }));
  // lodged = the same ball bumped 3+ times within one unit of the same spot
  const lodged = {}; for (const b of all) { const c = {}; for (const [x, y] of b.bumps) { const k = Math.round(x) + ',' + Math.round(y); c[k] = (c[k] || 0) + 1; } for (const k in c) if (c[k] >= 3) lodged[k] = (lodged[k] || 0) + 1; }
  const bumpSpots = {}; for (const [x, y] of stats.bumps) { const k = Math.round(x) + ',' + Math.round(y); bumpSpots[k] = (bumpSpots[k] || 0) + 1; }
  const sensorsNever = L.sensors.map(s => s.id).filter(s => s !== 'return' && !ends[s] && !visited[s] && !Object.keys(visited).some(v => v.startsWith(s + ' ')));
  const pins = L.circs.map((c, i) => ({ x: c.x, y: c.y, r: c.r, n: pinHits[i] }));
  return {
    id, name: MODELS[id].name, N, seconds: r1(t), ends, visited, sensorsNever,
    top: pick(ranked.slice(0, 6)), rare: pick(ranked.slice(-6).reverse()), nPaths: ranked.length,
    pins, neverHit: pins.filter(p => !p.n).length, lodged, bumpSpots, bumpsTotal: stats.bumps.length, bumpedBalls: all.filter(b => b.bumps.length).length,
    stuck: stats.stuck.map(s => s.map(r1)), escaped: stats.escaped, alive: stats.alive, clamps: sim.clamps,
    lives: (() => { const l = all.filter(b => b.life).map(b => b.life).sort((a, b) => a - b); return { median: r1(l[l.length >> 1] || 0), max: r1(l[l.length - 1] || 0) }; })(),
    heat: Array.from(heat), GW, GH, X0, Y0, CELL,
    segs: L.segs.filter(s => !s.need).map(s => [s.ax, s.ay, s.bx, s.by, s.group ? 1 : 0].map(r1)),
    sensors: L.sensors.map(s => ({ id: s.id, x: s.x, y: s.y, w: s.hw ?? s.r, h: s.hh ?? s.r })),
  };
}

const out = ids.map(id => { const r = study(id); const top = r.top[0];
  console.log(`${r.name}: ${N} balls, ${r.seconds}s sim | ends ${Object.entries(r.ends).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + ' ' + n).join(', ')}`);
  console.log(`  ${r.nPaths} distinct paths; most taken "${top.name}" x${top.n}; rarest "${r.rare[0].name}" x${r.rare[0].n}`);
  console.log(`  bumps ${r.bumpsTotal} on ${r.bumpedBalls} balls; lodged spots ${JSON.stringify(r.lodged)}; busiest bump spots ${Object.entries(r.bumpSpots).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `(${k})x${n}`).join(' ')}`);
  console.log(`  stalled >1s ${r.stuck.length}; left the board ${r.escaped.length}; never finished ${r.alive.length} ${JSON.stringify(r.alive.slice(0, 5))}; speed clamps ${r.clamps}; nails never hit ${r.neverHit}/${r.pins.length}; sensors never reached: ${r.sensorsNever.join(', ') || 'none'}`);
  return r; });

mkdirSync(new URL('./reports/', import.meta.url), { recursive: true });
const page = `<!doctype html><meta charset="utf-8"><title>Pachinko path study</title>
<style>body{font:14px/1.5 -apple-system,Helvetica,Arial,sans-serif;background:#0d0f1a;color:#dfe6ff;margin:0;padding:24px}h1{font-size:22px;margin:0 0 4px}h2{font-size:18px;margin:36px 0 6px;border-top:1px solid #2a3050;padding-top:20px}
.row{display:flex;gap:20px;flex-wrap:wrap;align-items:flex-start}.fig{background:#131629;border:1px solid #262c4a;border-radius:10px;padding:10px}.fig b{display:block;margin-bottom:6px}canvas{display:block;border-radius:6px}
table{border-collapse:collapse;font-size:13px}td,th{padding:3px 10px;border-bottom:1px solid #262c4a;text-align:left}td.n{text-align:right}.sw{display:inline-block;width:10px;height:10px;border-radius:2px;margin-right:6px}
.note{color:#9aa6d6;max-width:900px}.bad{color:#ff8f7a}.ok{color:#7fe3a8}</style>
<h1>Pachinko path study</h1><p class="note">${N} balls per machine, all shot at once with ball-to-ball collisions off, pull power spread evenly from ${Math.round(PULL_MIN * 100)}% to 100%. Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC by <code>node paths.mjs</code>. Path names read top to bottom: the column the ball was in as it fell past three heights, then where it ended.</p>
<div id="root"></div><script>const DATA=${JSON.stringify(out)};
const S=13,PAL=['#4cc9f0','#f72585','#ffd166','#06d6a0','#b388ff','#ff9f1c'];
function board(r,draw){const c=document.createElement('canvas');const W=(r.GW*r.CELL)*S,H=(r.GH*r.CELL)*S;c.width=W;c.height=H;const g=c.getContext('2d');g.fillStyle='#070912';g.fillRect(0,0,W,H);
const X=x=>(x-r.X0)*S,Y=y=>H-(y-r.Y0)*S;draw(g,X,Y,W,H);
g.strokeStyle='rgba(255,255,255,.55)';g.lineWidth=1.4;for(const s of r.segs){g.globalAlpha=s[4]?.35:1;g.beginPath();g.moveTo(X(s[0]),Y(s[1]));g.lineTo(X(s[2]),Y(s[3]));g.stroke();}g.globalAlpha=1;
g.font='10px sans-serif';g.fillStyle='#9fb4ff';for(const s of r.sensors){g.strokeStyle='rgba(120,160,255,.7)';g.strokeRect(X(s.x-s.w),Y(s.y+s.h),s.w*2*S,s.h*2*S);g.fillText(s.id,X(s.x-s.w),Y(s.y+s.h)-2);}return c;}
function fig(title,c,leg){const d=document.createElement('div');d.className='fig';d.innerHTML='<b>'+title+'</b>';d.appendChild(c);if(leg){const p=document.createElement('div');p.innerHTML=leg;p.style.marginTop='6px';d.appendChild(p);}return d;}
const pct=(n,d)=>(n/d*100).toFixed(n/d<0.1?1:0)+'%';
for(const r of DATA){const root=document.getElementById('root');const h=document.createElement('h2');h.textContent=r.name;root.appendChild(h);
const mx=Math.max(...r.heat);const heat=board(r,(g,X,Y)=>{for(let y=0;y<r.GH;y++)for(let x=0;x<r.GW;x++){const v=r.heat[y*r.GW+x];if(!v)continue;const k=Math.pow(Math.log(1+v)/Math.log(1+mx),1.4);g.fillStyle='hsl('+(250-250*k)+',90%,'+(18+42*k)+'%)';g.fillRect(X(r.X0+x*r.CELL),Y(r.Y0+(y+1)*r.CELL),r.CELL*S+.5,r.CELL*S+.5);}
const pm=Math.max(...r.pins.map(p=>p.n));for(const p of r.pins){g.beginPath();g.arc(X(p.x),Y(p.y),p.n?2:3.2,0,7);if(p.n){g.fillStyle='rgba(255,255,255,'+(0.25+0.75*p.n/pm)+')';g.fill();}else{g.strokeStyle='#39a0ff';g.lineWidth=1.5;g.stroke();}}
for(const k in r.bumpSpots){const[x,y]=k.split(',').map(Number);g.strokeStyle=r.lodged[k]?'#ff3b30':'#ff9f1c';g.lineWidth=2;const q=4+Math.min(8,r.bumpSpots[k]);g.beginPath();g.moveTo(X(x)-q,Y(y)-q);g.lineTo(X(x)+q,Y(y)+q);g.moveTo(X(x)+q,Y(y)-q);g.lineTo(X(x)-q,Y(y)+q);g.stroke();}});
const paths=(list,title)=>fig(title,board(r,(g,X,Y)=>{for(const p of r.pins){g.fillStyle='rgba(255,255,255,.25)';g.fillRect(X(p.x)-1,Y(p.y)-1,2,2);}list.forEach((p,i)=>{g.strokeStyle=PAL[i];g.globalAlpha=.75;g.lineWidth=1.3;for(const t of p.tracks){g.beginPath();for(let k=0;k<t.length;k+=2)k?g.lineTo(X(t[k]),Y(t[k+1])):g.moveTo(X(t[0]),Y(t[1]));g.stroke();}});g.globalAlpha=1;}),'<table>'+list.map((p,i)=>'<tr><td><span class="sw" style="background:'+PAL[i]+'"></span>'+p.name+'</td><td class="n">'+p.n+' balls ('+pct(p.n,r.N)+')</td><td>pull '+Math.round(p.pmin*100)+'–'+Math.round(p.pmax*100)+'%</td></tr>').join('')+'</table>');
const row=document.createElement('div');row.className='row';row.appendChild(fig('Where balls went (brighter = more visits)',heat,'White dots: nails, brighter = hit more. <span style="color:#39a0ff">Blue rings</span>: nails never touched. <span style="color:#ff9f1c">Orange ✕</span>: anti-stall bump fired. <span style="color:#ff3b30">Red ✕</span>: a ball was lodged there (bumped 3+ times in one spot).'));
row.appendChild(paths(r.top,'Most taken paths (up to 8 balls drawn each)'));row.appendChild(paths(r.rare,'Least taken paths'));root.appendChild(row);
const ends=Object.entries(r.ends).sort((a,b)=>b[1]-a[1]),vis=Object.entries(r.visited).sort((a,b)=>b[1]-a[1]),lod=Object.entries(r.lodged),bs=Object.entries(r.bumpSpots).sort((a,b)=>b[1]-a[1]).slice(0,8);
const d=document.createElement('div');d.className='row';d.style.marginTop='14px';d.innerHTML='<div class="fig"><b>Where balls ended</b><table>'+ends.map(([k,n])=>'<tr><td>'+k+'</td><td class="n">'+n+'</td><td class="n">'+pct(n,r.N)+'</td></tr>').join('')+'</table></div>'
+'<div class="fig"><b>Passed through on the way</b><table>'+vis.map(([k,n])=>'<tr><td>'+k+'</td><td class="n">'+n+'</td><td class="n">'+pct(n,r.N)+'</td></tr>').join('')+'</table><p>Never reached: '+(r.sensorsNever.join(', ')||'nothing')+'</p></div>'
+'<div class="fig"><b>Where the simulator stepped in</b><table>'
+'<tr><td>Anti-stall bumps</td><td class="n">'+r.bumpsTotal+' on '+r.bumpedBalls+' balls</td></tr>'
+'<tr><td>Lodged spots (3+ bumps, same ball, same spot)</td><td class="n '+(lod.length?'bad':'ok')+'">'+(lod.map(([k,n])=>'('+k+') ×'+n).join(' ')||'none')+'</td></tr>'
+'<tr><td>Busiest bump spots (x, y)</td><td class="n">'+(bs.map(([k,n])=>'('+k+') ×'+n).join(' ')||'none')+'</td></tr>'
+'<tr><td>Stalled over 1 s without a bump freeing it</td><td class="n">'+r.stuck.length+'</td></tr>'
+'<tr><td>Left the board other than through the bottom</td><td class="n '+(r.escaped.length?'bad':'ok')+'">'+r.escaped.length+(r.escaped.length?' at '+r.escaped.slice(0,6).map(e=>'('+e+')').join(' '):'')+'</td></tr>'
+'<tr><td>Never finished in '+r.seconds+' s</td><td class="n '+(r.alive.length?'bad':'ok')+'">'+r.alive.length+(r.alive.length?' at '+r.alive.slice(0,6).map(e=>'('+e+')').join(' '):'')+'</td></tr>'
+'<tr><td>Speed clamp fired</td><td class="n">'+r.clamps+'</td></tr>'
+'<tr><td>Nails never touched</td><td class="n">'+r.neverHit+' of '+r.pins.length+'</td></tr>'
+'<tr><td>Distinct paths</td><td class="n">'+r.nPaths+'</td></tr>'
+'<tr><td>Ball life</td><td class="n">median '+r.lives.median+' s, longest '+r.lives.max+' s</td></tr></table></div>';root.appendChild(d);}
</script>`;
writeFileSync(new URL('./reports/paths.html', import.meta.url), page);
console.log('wrote reports/paths.html');
