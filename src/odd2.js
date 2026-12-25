// The second series of board elements no pachinko hall has: a ring in which balls meet head-on, planets and the ships that circle them,
// a lantern for balls that have woken, a crystal that grows out of frozen balls, and a dial that turns time back.
// Built like odd.js: each entry makes one element and returns how it moves. Their light stays below the glow of the lamps.
import * as THREE from 'three';
import { lit, col, inlay, bursts } from './odd.js';
import { spun, sweep, join, barProfile } from './relief.js';
import { BALL_R } from './physics.js';
const TAU = Math.PI * 2, ease = (v, to, dt, k) => v + (to - v) * Math.min(1, dt * k), rgb = v => new THREE.Color(v);

// light that balls leave behind: n soft dots, each fading in `life` seconds
function motes(c, n = 360, life = 0.5, z = 0.7) {
  const geo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)), at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(1), 4), tint = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); geo.setAttribute('at', at); geo.setAttribute('tint', tint); geo.instanceCount = n; geo.userData.live = true; // its own: alike() would give every such plane one geometry
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { z: { value: z } },
    vertexShader: 'attribute vec4 at; attribute vec3 tint; uniform float z; varying vec2 p; varying float a; varying vec3 k;\nvoid main() { p = position.xy * 2.0; a = at.w; k = tint; gl_Position = a >= 1.0 ? vec4( 2.0, 2.0, 2.0, 1.0 ) : projectionMatrix * modelViewMatrix * vec4( at.xy + position.xy * at.z * ( 1.0 - 0.45 * a ), z, 1.0 ); }',
    fragmentShader: 'varying vec2 p; varying float a; varying vec3 k;\nvoid main() { float r = dot( p, p ); if ( r > 1.0 ) discard; gl_FragColor = vec4( k * exp( - r * 3.4 ) * ( 1.0 - a ) * ( 1.0 - a ), 1.0 ); }' });
  const q = new THREE.Mesh(geo, m); q.frustumCulled = false; q.renderOrder = 6; c.group.add(q); let k = 0, busy = false; const last = new Map(); let tick = 0;
  return {
    add(x, y, size, col, gain = 1) { at.setXYZW(k, x, y, size, 0); tint.setXYZ(k, col.r * gain, col.g * gain, col.b * gain); k = (k + 1) % n; at.needsUpdate = tint.needsUpdate = busy = true; },
    // a ball draws a line of them behind it
    trail(sim, i, size, col, gain = 1, gap = 0.34) { const id = sim.bid[i], x = sim.x[i], y = sim.y[i], o = last.get(id); if (!o) { last.set(id, [x, y, tick]); return; } o[2] = tick; const d = Math.hypot(x - o[0], y - o[1]); if (d < gap) return; if (d < 6) { const m = Math.min(8, Math.floor(d / gap)); for (let j = 1; j <= m; j++) this.add(o[0] + (x - o[0]) * j / m, o[1] + (y - o[1]) * j / m, size, col, gain); } o[0] = x; o[1] = y; },
    spray(x, y, m, size, col, reach = 1.6) { for (let j = 0; j < m; j++) { const a = Math.random() * TAU, d = Math.random() * reach; this.add(x + Math.cos(a) * d, y + Math.sin(a) * d, size * (0.5 + Math.random()), col, 0.6 + Math.random() * 0.6); } },
    clear() { for (let i = 0; i < n; i++) at.setW(i, 1); at.needsUpdate = true; last.clear(); },
    update(dt) { if (++tick % 240 === 0) for (const [id, o] of last) if (tick - o[2] > 60) last.delete(id); if (!busy) return; busy = false; const A = at.array, s = dt / life; for (let i = 3; i < n * 4; i += 4) if (A[i] < 1) { A[i] = Math.min(1, A[i] + s); busy = true; } at.needsUpdate = true; },
  };
}
// a ball of the board's own steel that only stands there (in a shaft, in ice): n of them
const idle = (c, n, mat = c.S.chrome) => { const m = new THREE.InstancedMesh(c.ballGeo, mat, n); m.count = 0; m.frustumCulled = false; m.castShadow = true; c.group.add(m); return m; };
const M4 = new THREE.Matrix4(), Q4 = new THREE.Quaternion(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
const place = (mesh, i, x, y, z, sx = 1, sy = sx, sz = sx, a = 0) => { Q4.setFromAxisAngle(Z, a); M4.compose(P3.set(x, y, z), Q4, S3.set(sx, sy, sz)); mesh.setMatrixAt(i, M4); };
// clear glass that only shows its edges and what it mirrors
const glassy = (c, tint = 0xffffff, opacity = 0.2) => c.P({ color: tint, transparent: true, opacity, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.7, depthWrite: false, side: THREE.DoubleSide });

export const ODD2 = {
  // ---------------------------------------------------------------- the ring
  // A round dais of dark enamel with a circle let into it in brass: seven lamps at the points of its star, one for each metal. On its rim a pipe of glass,
  // in which the balls ride. Where two meet, the circle flashes
  ring(d, c) {
    const { x, y, r, wall } = d, need = d.lamps ?? 7, top = 0.5, u = { r: { value: r }, wall: { value: wall }, n: { value: 0 }, need: { value: need }, flash: { value: 0 }, at: { value: new THREE.Vector2() }, hot: { value: 0 }, live: { value: 0 }, balls: { value: [0, 1, 2, 3].map(() => new THREE.Vector3(0, 0, 0)) }, ca: col(null, c.pal.a), cb: col(null, c.pal.b), cc: col(null, c.pal.c) };
    c.add(spun([[0, 0], [wall, 0], [wall, top - 0.1], [wall - 0.1, top], [0, top]], 72), c.S.brass, true, true).position.set(x, y, 0);
    const q = lit(c, new THREE.CircleGeometry(wall - 0.1, 96), u, `
      float d = length( p ), a = atan( p.y, p.x ), R = r * 0.74; vec3 c = vec3( 0.022, 0.016, 0.012 ) * ( 1.0 + 0.5 * fbm( p * 2.3 ) ); float L = 0.0;
      L += ln( d - R, 0.035 ) + ln( d - R * 1.07, 0.02 ) + ln( d - r * 0.34, 0.03 ) + ln( d - r * 0.27, 0.018 );
      for ( int i = 0; i < 7; i ++ ) { float a0 = 1.5708 - float( i ) * 0.8976, a1 = a0 - 2.6928; L += seg( p, vec2( cos( a0 ), sin( a0 ) ) * R, vec2( cos( a1 ), sin( a1 ) ) * R, 0.022 ); }
      float turn = a + t * 0.12 * ( 1.0 + hot * 5.0 + live * 1.5 ), m = d / r; L += smoothstep( 0.42, 0.435, m ) * smoothstep( 0.5, 0.485, m ) * step( 0.7, fract( turn / 6.28319 * 24.0 ) ) * 0.8;
      L += smoothstep( 0.05, 0.0, abs( m - 0.56 ) - 0.012 ) * step( 0.5, fract( - turn / 6.28319 * 7.0 + 0.5 ) ) * 0.0;
      float power = 0.24 + 0.3 * live + 0.5 * hot + 0.3 * n / need; c += mix( ca, cc, hot * ( 0.5 + 0.5 * sin( d * 3.0 - t * 6.0 ) ) ) * min( L, 1.4 ) * power;
      // the seven lamps
      for ( int i = 0; i < 7; i ++ ) { float a0 = 1.5708 - float( i ) * 0.8976; vec2 q = p - vec2( cos( a0 ), sin( a0 ) ) * R; float e = length( q ), on = clamp( n - float( i ), 0.0, 1.0 ), body = smoothstep( 0.5, 0.46, e ); vec3 mc = metal( i );
        c = mix( c, mc * ( 0.07 + on * ( 0.75 + 0.2 * sin( t * 3.0 + float( i ) ) ) ) * ( 0.55 + 0.45 * smoothstep( 0.46, 0.0, e ) ), body ); c += mc * on * exp( - e * e * 1.6 ) * 0.22; c += vec3( 0.9, 0.75, 0.45 ) * ln( e - 0.5, 0.03 ) * 0.5; }
      // the stone in the middle
      float core = smoothstep( r * 0.27, 0.0, d ), k = n / need; c += mix( cb, vec3( 1.0, 0.86, 0.5 ), k ) * core * core * ( 0.1 + 0.55 * k + 0.5 * hot ) * ( 0.85 + 0.15 * sin( t * 2.0 ) );
      // light under the pipe, and a tail behind every ball that rides in it
      float lane = exp( - pow( ( d - r ) / 0.5, 2.0 ) ); c += ca * lane * 0.05;
      for ( int i = 0; i < 4; i ++ ) { vec3 b = balls[ i ]; if ( b.z < 0.5 ) continue; float back = mod( ( a - b.x ) * - b.y + 6.28319, 6.28319 ); c += mix( cb, cc, b.y * 0.5 + 0.5 ) * lane * exp( - back * 2.2 ) * 0.9; }
      // two have met
      float fd = length( p - at ); c += vec3( 1.0, 0.9, 0.62 ) * flash * ( exp( - pow( ( fd - ( 1.0 - flash ) * 7.0 ) / 0.5, 2.0 ) ) * 0.8 + exp( - fd * fd * 0.3 ) * flash * 0.7 + min( L, 1.0 ) * 0.6 );
      gl_FragColor = vec4( c, 1.0 );`, { pars: `uniform float r, wall, n, need, flash, hot, live; uniform vec2 at; uniform vec3 balls[ 4 ]; uniform vec3 ca, cb, cc;
      float ln( float x, float w ) { return smoothstep( w, w * 0.35, abs( x ) ); }
      float seg( vec2 p, vec2 a, vec2 b, float w ) { vec2 e = b - a; return ln( length( p - a - e * clamp( dot( p - a, e ) / dot( e, e ), 0.0, 1.0 ) ), w ); }
      vec3 metal( int i ) { return i == 0 ? vec3( 0.42, 0.5, 0.62 ) : i == 1 ? vec3( 0.78, 0.82, 0.8 ) : i == 2 ? vec3( 0.85, 0.3, 0.16 ) : i == 3 ? vec3( 1.0, 0.52, 0.22 ) : i == 4 ? vec3( 0.55, 0.9, 0.95 ) : i == 5 ? vec3( 0.95, 0.96, 1.0 ) : vec3( 1.0, 0.8, 0.3 ); }` });
    q.position.set(x, y, top + 0.004); q.renderOrder = 3;
    // the pipe, its brass hoops and the two mouths that feed it
    const zr = top + BALL_R + 0.03, pipe = new THREE.Mesh(new THREE.TorusGeometry(r, 0.66, 14, 96), glassy(c)); pipe.position.set(x, y, zr); pipe.renderOrder = 4; c.group.add(pipe);
    const hoops = []; for (let i = 0; i < 14; i++) { const a = (i + 0.5) / 14 * TAU, g = new THREE.TorusGeometry(0.69, 0.045, 6, 20).rotateX(Math.PI / 2).rotateZ(a + Math.PI / 2).translate(x + Math.cos(a) * r, y + Math.sin(a) * r, zr); hoops.push(g); } c.add(join(hoops), c.S.brass, false, false);
    const wings = [], dark = new THREE.MeshBasicMaterial({ color: 0x050403 }); for (const k of [-1, 1]) {
      const mx = x + k * (wall + d.hw + d.gap), my = y + d.drop, a = Math.atan2(my - y, mx - x), ex = x + Math.cos(a) * r, ey = y + Math.sin(a) * r;
      c.add(spun([[d.hw * 0.5, 0], [d.hw + 0.22, 0], [d.hw + 0.22, 0.42], [d.hw + 0.1, 0.52], [d.hw * 0.62, 0.52], [d.hw * 0.5, 0.3]], 24), c.S.brass, true, false).position.set(mx, my - 0.75, 0); c.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(mx - k * (d.hw + 0.1), my - 0.75, 0.3), new THREE.Vector3(mx - k * (d.hw + 0.55), my - 0.7, zr - 0.2), new THREE.Vector3(ex + k * 0.35, ey - 0.3, zr), new THREE.Vector3(ex, ey, zr)]), 12, 0.3, 8), c.S.brass, true, false); // the drain a ball drops into, and the brass elbow that takes it up to the pipe
      c.add(new THREE.CircleGeometry(d.hw * 0.62, 20).translate(mx, my - 0.75, 0.31), dark, false, false);
      const hx = mx + k * d.hw, hy = my + 0.2, wx = k * 2.6, wy = 2.9, len = Math.hypot(wx, wy), flap = c.cast(new THREE.Mesh(sweep([[0, 0], [len, 0]], barProfile(0.2, 0, 1.1, 0.085, 4)), c.railMat)); flap.position.set(hx, hy, 0); c.group.add(flap); wings.push({ flap, open: Math.atan2(wy, wx), shut: Math.atan2(1.1, k * 0.7), a: 0 }); flap.visible = false;
    }
    const sparks = motes(c, 420, 0.6, zr), dust = motes(c, 700, 0.5, 0.7), boom = bursts(c, 6), gold = rgb('#ffcf6a'), cold = rgb(c.pal.c), warm = rgb(c.pal.b); let lamps = 0, open = 0, want = false;
    return {
      update(dt, sim, fx, t) {
        const f = sim.field(d.id), B = u.balls.value; let k = 0, live = 0; for (const b of B) b.z = 0;
        for (let i = 0; i < sim.n; i++) { const fl = sim.fly[i]; if (fl) { live++; if (k < 4) B[k++].set(Math.atan2(sim.y[i] - y, sim.x[i] - x), fl > 0 ? 1 : -1, 1); } else if (sim.curl[i] !== 0 && sim.age[i] < 1.6) dust.trail(sim, i, 0.5, gold, 0.8 * (1 - sim.age[i] / 1.6), 0.2); }
        u.t.value = t % 600; u.n.value = ease(u.n.value, lamps, dt, 5); u.live.value = ease(u.live.value, Math.min(2, live) / 2, dt, 6); u.hot.value = ease(u.hot.value, f?.auto ? 1 : 0, dt, 4); u.flash.value = Math.max(0, u.flash.value - dt * 1.7);
        open = ease(open, want ? 1 : 0, dt, 9); for (const w of wings) { w.flap.visible = open > 0.02; w.flap.rotation.z = w.shut + (w.open - w.shut) * open; w.flap.scale.x = 0.3 + 0.7 * open; }
        sparks.update(dt); dust.update(dt); boom.update(dt);
      },
      signal(name, e) {
        if (name === 'lamps') lamps = e.n; else if (name === 'door') want = e.open; else if (name === 'over') want = false;
        else if (name === 'smash') { u.flash.value = 1; u.at.value.set(e.x - x, e.y - y); boom.add(e.x, e.y, e.big ? 1 : 1.5); sparks.spray(e.x, e.y, e.big ? 12 : 26, 0.9, gold, 2.4); }
      },
      fresh() { lamps = 0; want = false; open = 0; u.flash.value = 0; sparks.clear(); dust.clear(); boom.clear(); },
    };
  },

  // ---------------------------------------------------------------- planets
  // A planet stands out of the board like a boss: banded or cratered, lit from the upper left, with the lines of its pull drawn round it
  planet(d, c) {
    const { x, y, r } = d, zs = Math.min(1, 1.45 / r), u = { t: { value: 0 }, ca: col(d.color, c.pal.a), boost: { value: 0 }, rock: { value: d.look === 'rock' ? 1 : 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec3 n; varying vec3 o;\nvoid main() { n = normalize( position ); o = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `uniform float t, boost, rock; uniform vec3 ca; varying vec3 n; varying vec3 o;
      float hash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
      float noise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
      float fbm( vec2 p ) { return noise( p ) * 0.55 + noise( p * 2.1 + 7.3 ) * 0.28 + noise( p * 4.3 + 1.9 ) * 0.17; }
      void main() { vec3 N = normalize( n ); float lat = N.y, lon = atan( N.x, N.z ) + t * 0.05, sw = fbm( vec2( lon * 1.5, lat * 4.0 ) ) - 0.5;
        float bands = fbm( vec2( lon * 0.9 + sw * 0.8, lat * 7.0 + sw * 1.5 ) ), craters = smoothstep( 0.62, 0.7, fbm( vec2( lon * 3.0, lat * 6.0 ) + 4.0 ) );
        vec3 base = mix( ca * 0.5, mix( ca, vec3( 1.0, 0.95, 0.85 ), 0.45 ), smoothstep( 0.25, 0.75, bands ) ); base = mix( base, base * mix( 1.0, 0.45, craters ), rock );
        float lam = clamp( dot( N, normalize( vec3( - 0.55, 0.6, 0.6 ) ) ), 0.0, 1.0 ), rim = pow( 1.0 - clamp( N.z, 0.0, 1.0 ), 2.5 );
        gl_FragColor = vec4( base * ( 0.1 + 0.95 * lam ) + ca * rim * ( 0.35 + 0.4 * boost ), 1.0 ); }` });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 20, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), m); ball.scale.z = zs; ball.position.set(x, y, 0); ball.castShadow = true; c.group.add(ball);
    const w = { r: { value: r }, reach: { value: d.reach }, boost: { value: 0 }, n: { value: 0 }, ca: col(d.color, c.pal.a), rings: { value: d.rings ? 1 : 0 } }, halo = lit(c, new THREE.CircleGeometry(d.reach, 72), w, `
      float q = length( p ), a = atan( p.y, p.x ); if ( q < r * 0.96 ) discard; float e = smoothstep( reach, reach - 1.6, q ) * smoothstep( r, r + 0.5, q ), wave = pow( 0.5 + 0.5 * sin( log( q ) * 16.0 + t * ( 1.4 + boost * 3.0 ) ), 10.0 );
      vec3 c = ca * e * wave * ( 0.1 + 0.05 * min( n, 3.0 ) + 0.22 * boost ); c += ca * exp( - pow( ( q - r - 0.12 ) / 0.16, 2.0 ) ) * 0.3;
      if ( rings > 0.5 ) { vec2 s = vec2( p.x * 0.94 + p.y * 0.34, ( p.y * 0.94 - p.x * 0.34 ) * 2.9 ); float k = length( s ) / r, band = smoothstep( 1.3, 1.36, k ) * smoothstep( 2.05, 1.95, k ); c += mix( ca, vec3( 1.0, 0.9, 0.7 ), 0.5 ) * band * ( 0.18 + 0.2 * noise( vec2( k * 24.0, 1.0 ) ) ); }
      gl_FragColor = vec4( c, 1.0 );`, { add: true, pars: 'uniform float r, reach, boost, n, rings; uniform vec3 ca;' });
    halo.position.set(x, y, 0.016); inlay(c, x, y, r + 0.12, 0.2);
    return { update(dt, sim, fx, t) { const f = sim.field(d.id); u.t.value = w.t.value = t % 600; const b = f && f.k > 1 ? 1 : 0; u.boost.value = w.boost.value = ease(w.boost.value, b, dt, 4); w.n.value = ease(w.n.value, f?.n ?? 0, dt, 6); }, fresh() { w.boost.value = u.boost.value = 0; } };
  },
  // the pull over the jackpot door: seen only while it is on, as light that streams inward
  lens(d, c) {
    const u = { r: { value: d.r }, on: { value: 0 }, ca: col(d.color, c.pal.c), cb: col(null, c.pal.a) }, q = lit(c, new THREE.CircleGeometry(d.r, 64), u, `
      float q = length( p ), a = atan( p.y, p.x ), e = smoothstep( r, r * 0.55, q ) * smoothstep( 0.3, 1.6, q ), f = fbm( vec2( a * 5.0, log( q + 0.3 ) * 5.0 + t * 3.0 ) ), s = pow( 0.5 + 0.5 * sin( a * 16.0 + f * 5.0 ), 6.0 );
      gl_FragColor = vec4( mix( cb, ca, f ) * e * ( s * 0.34 + pow( f, 3.0 ) * 0.4 ) * on, 1.0 );`, { add: true, pars: 'uniform float r, on; uniform vec3 ca, cb;' });
    q.position.set(d.x, d.y, 0.02); return { update(dt, sim, fx, t) { u.t.value = t % 600; u.on.value = ease(u.on.value, sim.field(d.id)?.on ? 1 : 0, dt, 4); q.visible = u.on.value > 0.01; }, fresh() { u.on.value = 0; } };
  },
  // a ship: a hull bent of one bar round its hold, two engines whose flames stand against the way it goes, and a lamp that blinks
  ship(d, c) {
    const { hw, funnel: f } = d, g = new THREE.Group(), paint = c.P({ color: d.color ?? c.pal.a, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 });
    const hull = new THREE.Mesh(sweep([[-hw - f, 1.2], [-hw, 0.2], [-hw, -0.85], [0, -1.25], [hw, -0.85], [hw, 0.2], [hw + f, 1.2]], barProfile(0.3, 0, 1.0, 0.12, 4)), paint); hull.castShadow = true; g.add(hull);
    const pods = new THREE.Mesh(join([-1, 1].flatMap(k => [new THREE.CylinderGeometry(0.2, 0.26, 1.1, 10).translate(k * (hw + 0.38), -0.5, 0.45), new THREE.ConeGeometry(0.2, 0.4, 10).translate(k * (hw + 0.38), 0.25, 0.45)])), c.S.trim); pods.castShadow = true; g.add(pods);
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2 - 0.2, 1.3).translate(0, -0.35, 0.03), new THREE.MeshBasicMaterial({ color: 0x05060a })); g.add(dark);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6).translate(0, -1.2, 0.95), c.lampMat(c.pal.c, 1)); g.add(lamp); c.group.add(g);
    // under the hold, the ship itself: two tail fins, a long nose and a cockpit. It lies flat on the board, so balls pass over it, and turns about with its course
    const body = new THREE.Group(), out = new THREE.Shape([[-(hw + 1.75), 0.75], [-(hw + 1.05), 0.7], [-(hw + 0.3), -0.65], [-hw, -1.15], [hw + 0.45, -1.1], [hw + 2.05, -1.55], [hw + 0.7, -2.02], [-hw * 0.4, -2.18], [-(hw + 0.8), -2.02], [-(hw + 1.9), -2.5], [-(hw + 1.25), -1.45]].map(p => new THREE.Vector2(p[0], p[1])));
    const plate = new THREE.Mesh(new THREE.ExtrudeGeometry(out, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.06, bevelSize: 0.07, bevelSegments: 2 }).translate(0, 0, 0.05), paint); plate.castShadow = true; body.add(plate);
    const cockpit = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 12, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(0.62, 0.3, 0.34).translate(hw + 0.62, -1.53, 0.25), c.P({ color: c.pal.c, metalness: 0.2, roughness: 0.08, clearcoat: 1, emissive: c.pal.c, emissiveIntensity: 0.25 })); body.add(cockpit);
    body.add(new THREE.Mesh(join([new THREE.BoxGeometry(hw * 2 + 1.1, 0.12, 0.05).translate(-0.1, -1.78, 0.27), ...[-1, 0, 1].map(k => new THREE.CircleGeometry(0.11, 10).translate(k * 0.55 - hw * 0.3, -1.45, 0.28))]), c.lampMat(c.pal.b, 0.9))); g.add(body); let face = 1;
    const u = { v: { value: new THREE.Vector2(0, 1) }, hw: { value: hw + 0.38 }, hit: { value: 0 }, ca: col(null, c.pal.b), cb: col(null, c.pal.c) }, jet = lit(c, new THREE.PlaneGeometry(9, 9), u, `
      vec3 c = vec3( 0.0 ); for ( int i = 0; i < 2; i ++ ) { vec2 q = p - vec2( ( float( i ) * 2.0 - 1.0 ) * hw, - 0.6 ); float along = dot( q, - v ), side = dot( q, vec2( - v.y, v.x ) ); if ( along > 0.0 ) { float w = 0.13 + along * 0.1, k = exp( - pow( side / w, 2.0 ) ) * exp( - along * 1.1 ) * ( 0.7 + 0.3 * noise( vec2( along * 5.0 - t * 22.0, float( i ) * 9.0 ) ) ); c += mix( vec3( 1.0, 0.95, 0.85 ), ca, smoothstep( 0.0, 1.2, along ) ) * k; } }
      float d = length( p ); c += cb * hit * exp( - pow( ( d - ( 1.0 - hit ) * 4.0 ) / 0.3, 2.0 ) ) * 0.9;
      gl_FragColor = vec4( c * 0.8, 1.0 );`, { add: true, order: 3, pars: 'uniform vec2 v; uniform float hw, hit; uniform vec3 ca, cb;' });
    const dust = motes(c, 90, 0.9, 0.5), tint = rgb(c.pal.b); let blink = 0;
    return {
      update(dt, sim, fx, t) { const m = sim.mover(d.id + 'Hull'); if (!m) return; g.position.set(m.x, m.y, 0); jet.position.set(m.x, m.y, 0.5); if (Math.abs(m.vx) > 0.6) face = ease(face, Math.sign(m.vx), dt, 5); body.scale.x = Math.sign(face || 1) * Math.max(0.15, Math.abs(face)); const s = Math.hypot(m.vx, m.vy) || 1; u.v.value.set(m.vx / s, m.vy / s); u.t.value = t % 600; u.hit.value = Math.max(0, u.hit.value - dt * 1.6); blink = (blink + dt) % 1.2; lamp.visible = blink < 0.18 || u.hit.value > 0;
        if (Math.random() < dt * 14) dust.add(m.x - m.vx / s * 1.2 + (Math.random() - 0.5) * hw * 2, m.y - m.vy / s * 1.2 - 0.6, 0.5, tint, 0.35); dust.update(dt); },
      poke(id) { if (id === d.id) u.hit.value = 1; }, fresh() { u.hit.value = 0; dust.clear(); },
    };
  },
  // how many are in, as a row of lamps let into the board (rules send `signal` with n)
  tally(d, c) {
    const n = d.of, W = (n - 1) * d.dx + 1.2, u = { n: { value: 0 }, of: { value: n }, dx: { value: d.dx }, ca: col(d.color, c.pal.c), blink: { value: 0 } }, q = lit(c, new THREE.PlaneGeometry(W, 1.2), u, `
      float i = floor( ( p.x + of * dx * 0.5 ) / dx ); vec2 e = vec2( p.x + of * dx * 0.5 - ( i + 0.5 ) * dx, p.y ); float r = length( e ), on = clamp( n - i, 0.0, 1.0 ), body = smoothstep( 0.4, 0.36, r ), last = step( of - 1.5, i ) * blink;
      vec3 c = ca * ( 0.07 + on * 0.85 + last * 0.4 * ( 0.5 + 0.5 * sin( t * 9.0 ) ) ) * ( 0.5 + 0.5 * smoothstep( 0.4, 0.0, r ) ) * body + vec3( 0.8, 0.7, 0.5 ) * smoothstep( 0.05, 0.02, abs( r - 0.43 ) ) * 0.45;
      gl_FragColor = vec4( c, max( body, smoothstep( 0.08, 0.03, abs( r - 0.43 ) ) ) );`, { pars: 'uniform float n, of, dx, blink; uniform vec3 ca;' });
    q.position.set(d.x, d.y, 0.014); let on = 0; return { update(dt, sim, fx, t) { u.t.value = t % 600; u.n.value = ease(u.n.value, on, dt, 8); u.blink.value = on >= n - 1 ? 1 : 0; }, signal(name, e) { if (name === d.signal) on = e.of ? e.n * n / e.of : e.n; else if (name === 'win') on = n; else if (name === 'over') on = 0; }, fresh() { on = 0; u.n.value = 0; } };
  },

  // ---------------------------------------------------------------- the lantern of balls that have woken
  // A shaft of glass between two brass rails, a lantern on top of it. Woken balls fly to the lantern and stand in the shaft, one more each time; the flame
  // inside stands as high as they do. A ring of light shows where the ones in the air will come down
  beacon(d, c) {
    const { x, y, hw, top, foot } = d, H = top - foot, need = c.model.rules.need ?? 9, tint = rgb(d.color ?? c.layout.glow ?? c.pal.a);
    c.add(join([-1, 1].map(k => new THREE.BoxGeometry(0.22, H + 0.3, 1.25).translate(x + k * (hw + 0.05), (top + foot) / 2, 0.62)).concat([new THREE.BoxGeometry(hw * 2 + 0.5, 0.3, 1.3).translate(x, foot - 0.1, 0.65)])), c.S.brass, true, true);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, H).translate(x, (top + foot) / 2, 1.24), glassy(c, 0xffffff, 0.1)); front.renderOrder = 6; c.group.add(front);
    c.add(new THREE.PlaneGeometry(hw * 2, H).translate(x, (top + foot) / 2, 0.02), new THREE.MeshBasicMaterial({ color: 0x04070a }), false, false);
    c.add(join(Array.from({ length: need }, (_, i) => new THREE.BoxGeometry(0.34, 0.07, 0.1).translate(x + hw - 0.12, foot + 0.75 + i * 0.62, 1.2)).concat(Array.from({ length: need }, (_, i) => new THREE.BoxGeometry(0.34, 0.07, 0.1).translate(x - hw + 0.12, foot + 0.75 + i * 0.62, 1.2)))), c.S.brass, false, false); // one notch for every ball it takes
    const cap = c.add(spun([[0, 0], [hw + 0.55, 0], [hw + 0.6, 0.12], [hw * 0.7, 0.55], [hw * 0.25, 1.0], [0, 1.12]], 7), c.S.brass, true, false); cap.position.set(x, top + 0.2, 0.3);
    const u = { hw: { value: hw }, H: { value: H }, k: { value: 0 }, air: { value: 0 }, kick: { value: 0 }, ca: col(d.color, c.pal.a), cb: col(null, c.pal.b), cc: col(null, c.pal.c) }, fire = lit(c, new THREE.PlaneGeometry(hw * 2 + 3, H + 4.4), u, `
      float yy = p.y + H * 0.5, e = smoothstep( hw, hw - 0.35, abs( p.x ) ) * step( 0.0, yy ) * step( yy, H ), lvl = k * H, n1 = fbm( vec2( p.x * 1.6, yy * 0.8 - t * 2.4 ) ), n2 = fbm( vec2( p.x * 3.4 + 4.0, yy * 1.7 - t * 4.2 ) );
      float body = smoothstep( lvl + 0.9 * n1 + 0.3, lvl - 1.2, yy ) * ( 0.3 + 0.7 * n2 ); vec3 c = mix( ca, cb, smoothstep( 0.0, 1.0, yy / max( lvl, 0.6 ) ) ) * body * e * ( 0.22 + 0.5 * k + 0.5 * kick );
      // the lantern itself, over the shaft
      vec2 q = p - vec2( 0.0, H * 0.5 + 0.75 ); float r = length( q ), glow = exp( - r * r * 0.9 ) * ( 0.25 + 0.5 * air + 0.7 * kick ) + exp( - pow( ( r - ( 1.0 - kick ) * 2.4 ) / 0.2, 2.0 ) ) * kick * 0.8; c += mix( ca, cc, 0.35 ) * glow * 0.6;
      gl_FragColor = vec4( c, 1.0 );`, { add: true, order: 5, pars: 'uniform float hw, H, k, air, kick; uniform vec3 ca, cb, cc;' });
    fire.position.set(x, (top + foot) / 2, 1.1);
    const w = { on: { value: 0 }, ca: col(d.color, c.pal.a) }, mark = lit(c, new THREE.CircleGeometry(2.4, 40), w, `
      float r = length( p ), a = atan( p.y, p.x ); gl_FragColor = vec4( ca * on * ( exp( - pow( ( r - 1.35 - 0.2 * sin( t * 5.0 ) ) / 0.12, 2.0 ) ) * ( 0.6 + 0.4 * step( 0.5, fract( a / 6.28319 * 8.0 + t * 0.6 ) ) ) + exp( - r * r * 1.4 ) * 0.25 ), 1.0 );`, { add: true, order: 5, pars: 'uniform float on; uniform vec3 ca;' });
    mark.position.set(x, y, 1.3);
    const stack = idle(c, 24), air = motes(c, 700, 0.42, 1.25), boom = bursts(c, 8), seat = i => [x + (i % 2 ? 0.58 : -0.58) * Math.min(1, hw - 0.6), foot + 0.75 + i * 0.62]; let n = 0, drops = [];
    return {
      update(dt, sim, fx, t) {
        const f = sim.field(d.id); let up = 0; for (let i = 0; i < sim.n; i++) if (sim.fly[i]) { up++; air.trail(sim, i, 1.15, tint, 0.7, 0.3); }
        u.t.value = w.t.value = t % 600; u.k.value = ease(u.k.value, Math.min(1, n / need), dt, 3); u.air.value = ease(u.air.value, Math.min(1, up / 3), dt, 5); u.kick.value = Math.max(0, u.kick.value - dt * 1.4);
        if (f) { const away = Math.hypot(f.x - x, f.y - y) > 1; mark.position.x = ease(mark.position.x, f.x, dt, 6); mark.position.y = ease(mark.position.y, f.y, dt, 6); w.on.value = ease(w.on.value, up || away ? 1 : 0.0, dt, 5); mark.visible = w.on.value > 0.01; }
        const shown = Math.min(n, 24); for (let i = 0; i < shown; i++) { const [sx, sy] = seat(i), dr = drops.find(q => q.i === i); place(stack, i, sx, dr ? sy + (y - 0.6 - sy) * (1 - dr.u) ** 2 : sy, 0.62); } stack.count = shown; stack.instanceMatrix.needsUpdate = true;
        for (const q of drops) q.u = Math.min(1, q.u + dt / 0.35); drops = drops.filter(q => q.u < 1); air.update(dt); boom.update(dt);
      },
      poke(id, e) { if (id === d.id + 'Up' && e.x !== undefined) { boom.add(e.x, e.y, 1.1); air.spray(e.x, e.y, 10, 1, tint, 1.3); } else if (id === d.id + 'In') u.kick.value = 1; },
      signal(name, e) { if (name === 'crest') { if (e.n > n) drops.push({ i: e.n - 1, u: 0 }); n = e.n; } else if (name === 'win') { n = 0; u.kick.value = 1; } },
      fresh() { n = 0; drops = []; air.clear(); boom.clear(); u.k.value = 0; },
    };
  },

  // ---------------------------------------------------------------- the crystal
  // Every ball that froze stands in it, in a spar of ice that reaches back to the one it froze to. New ones flash. The line it has to reach is a thread
  // of light across the board, brighter the nearer the crystal comes. When it breaks, the spars fly apart as splinters
  seed(d, c) {
    const { x, y, r, w, h, line } = d, MAX = 260, balls = idle(c, MAX, c.P({ color: 0xe4f3ff, metalness: 0.75, roughness: 0.3, envMapIntensity: 1.2, emissive: 0x3f7fb8, emissiveIntensity: 0.45, clearcoat: 1, clearcoatRoughness: 0.35 }));
    const ice = c.P({ color: 0xcfeaff, transparent: true, opacity: 0.62, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.8, emissive: 0x6fb8ff, emissiveIntensity: 0.42, depthWrite: false, flatShading: true });
    const spar = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), ice, MAX + 1); spar.count = 0; spar.frustumCulled = false; spar.renderOrder = 4; spar.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array((MAX + 1) * 3).fill(1), 3); c.group.add(spar);
    c.add(new THREE.ConeGeometry(0.5, 2.2, 6).rotateX(-Math.PI / 2).rotateX(Math.PI / 2).translate(x, y - r - 1.0, 0.45).rotateZ(0), c.S.trim, true, true).rotation.set(0, 0, 0);
    const heart = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), ice); heart.position.set(x, y, 0.7); heart.scale.set(r * 1.25, r * 1.7, 0.6); heart.renderOrder = 4; c.group.add(heart);
    const u = { w: { value: w }, k: { value: 0 }, flash: { value: 0 }, ca: col(null, c.pal.a), cb: col(null, c.pal.c) }, bar = lit(c, new THREE.PlaneGeometry(w + 2, 2.4), u, `
      float e = smoothstep( w * 0.5 + 0.6, w * 0.5 - 0.4, abs( p.x ) ), dash = 0.55 + 0.45 * step( 0.4, fract( p.x * 0.7 - t * 0.3 ) ), l = exp( - pow( p.y / 0.07, 2.0 ) ) * dash + exp( - pow( p.y / ( 0.3 + 0.5 * k ), 2.0 ) ) * ( 0.1 + 0.4 * k * ( 0.6 + 0.4 * sin( t * ( 2.0 + 6.0 * k ) ) ) );
      gl_FragColor = vec4( mix( ca, vec3( 0.9, 0.97, 1.0 ), k * k ) * l * e * ( 0.4 + 0.6 * k + flash ), 1.0 );`, { add: true, pars: 'uniform float w, k, flash; uniform vec3 ca, cb;' });
    bar.position.set(x, line, 0.02);
    const f = { k: { value: 0 }, w: { value: w }, h: { value: h }, ca: col(null, c.pal.a) }, frost = lit(c, new THREE.PlaneGeometry(w + 3, h + 3), f, `
      vec2 q = vec2( p.x, p.y + h * 0.5 ); float up = q.y / h, n1 = fbm( q * 0.9 ), fern = pow( fbm( q * 2.6 + n1 * 2.0 ), 3.0 ), wide = ( 0.22 + 0.78 * smoothstep( 0.0, 0.5, up ) ) * w * 0.5, reach = smoothstep( k + 0.12, k - 0.2, up + ( n1 - 0.5 ) * 0.5 ) * smoothstep( wide, wide - 3.0, abs( p.x ) + n1 * 2.0 ) * smoothstep( - 0.03, 0.1, up );
      gl_FragColor = vec4( ca * fern * reach * 0.42, 1.0 );`, { add: true, order: 1, pars: 'uniform float k, w, h; uniform vec3 ca;' });
    frost.position.set(x, y + h / 2, 0.012);
    const dust = motes(c, 420, 0.8, 1.0), boom = bursts(c, 8), cold = rgb(c.pal.a), white = rgb('#ffffff'), born = [], C3 = new THREE.Color();
    // splinters: small shards that fly off and fall
    const NS = 220, sh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.34, 0), ice, NS); sh.count = NS; sh.frustumCulled = false; sh.renderOrder = 5; c.group.add(sh); const S = Array.from({ length: NS }, () => ({ t: 9 })); let sk = 0, any = false; for (let i = 0; i < NS; i++) place(sh, i, 0, 0, -50, 0.001);
    let seen = 0, now = 0, top = 0;
    return {
      update(dt, sim, fx, t) {
        now += dt; const N = sim.nodes, G = sim.grow; if (N.length < seen) { seen = 0; born.length = 0; } for (let i = seen; i < N.length; i++) born[i] = now; seen = N.length;
        let k = 0, hi = y; for (let i = 0; i < N.length && k < MAX; i++) { const q = N[i]; if (q.gone) continue; if (q.y > hi) hi = q.y; const age = now - born[i], pop = Math.min(1, age / 0.22), s = pop * (1 + 0.35 * Math.sin(pop * Math.PI)), p = q.parent >= 0 ? N[q.parent] : G.seed, dx = q.x - p.x, dy = q.y - p.y, len = Math.hypot(dx, dy);
          place(balls, k, q.x, q.y, 0.62, s * q.r / BALL_R); place(spar, k, (q.x + p.x) / 2 + dx * 0.12, (q.y + p.y) / 2 + dy * 0.12, 0.66, (len * 0.5 + 0.78) * s, 0.74 * s, 0.6, Math.atan2(dy, dx)); const glow = 1 + 2.4 * Math.max(0, 1 - age / 0.7); C3.setRGB(glow, glow, glow).toArray(spar.instanceColor.array, k * 3); k++; }
        balls.count = spar.count = k; balls.instanceMatrix.needsUpdate = spar.instanceMatrix.needsUpdate = spar.instanceColor.needsUpdate = true;
        top = G ? Math.min(1, (hi + 0.55 - y) / (line - y)) : 0; u.t.value = f.t.value = t % 600; u.k.value = ease(u.k.value, k ? top : 0, dt, 4); f.k.value = ease(f.k.value, k ? top * (line - y) / h + 0.08 : 0.04, dt, 1.5); u.flash.value = Math.max(0, u.flash.value - dt * 1.2);
        heart.rotation.z = Math.sin(t * 0.7) * 0.08; heart.scale.z = 0.6 + 0.05 * Math.sin(t * 2.1);
        if (any) { any = false; for (let i = 0; i < NS; i++) { const o = S[i]; if (o.t > 1.4) continue; any = true; o.t += dt; o.vy -= 60 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.t > 1.4) place(sh, i, 0, 0, -50, 0.001); else place(sh, i, o.x, o.y, Math.min(1.7, Math.max(0.2, o.z)), o.s * (1 - o.t / 1.4), o.s * 1.8 * (1 - o.t / 1.4), o.s, o.a + o.t * o.w); } sh.instanceMatrix.needsUpdate = true; }
        dust.update(dt); boom.update(dt);
      },
      signal(name, e) {
        if (name === 'freeze') { dust.spray(e.x, e.y, e.graft ? 9 : 6, 0.7, e.graft ? white : cold, 0.9); if (e.graft) boom.add(e.x, e.y, 0.7); }
        else if (name === 'shard') { for (let j = 0; j < 3; j++) { const o = S[sk = (sk + 1) % NS], a = Math.random() * TAU, v = 8 + Math.random() * 22; Object.assign(o, { t: 0, x: e.x, y: e.y, z: 0.7, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 10, vz: (Math.random() - 0.3) * 3, s: 0.6 + Math.random() * 1.1, a, w: (Math.random() - 0.5) * 14 }); } any = true; dust.spray(e.x, e.y, 3, 0.8, white, 0.8); }
        else if (name === 'shatter') { u.flash.value = 1.5; boom.add(x, y + h * 0.4, 2.2); }
        else if (name === 'chill') { u.flash.value = Math.max(u.flash.value, 0.6); }
      },
      fresh() { seen = 0; born.length = 0; dust.clear(); boom.clear(); u.flash.value = 0; },
    };
  },

  // ---------------------------------------------------------------- time
  // a bubble in which time runs slowly: a lens with the marks of a clock face round its rim, and rings that creep inward
  chrono(d, c) {
    const { x, y, r } = d, u = { r: { value: r }, n: { value: 0 }, back: { value: 0 }, turn: { value: 0 }, ca: col(d.color, c.pal.a), cb: col(null, c.pal.b) }, q = lit(c, new THREE.CircleGeometry(r + 0.4, 72), u, `
      float d = length( p ) / r, a = atan( p.y, p.x ); float rim = exp( - pow( ( d - 1.0 ) / 0.022, 2.0 ) ), inside = smoothstep( 1.0, 0.94, d );
      float rings = pow( 0.5 + 0.5 * sin( d * 15.0 + turn * 2.0 ), 12.0 ) * inside * ( 0.12 + 0.1 * min( n, 3.0 ) );
      float marks = smoothstep( 0.86, 0.87, d ) * smoothstep( 0.965, 0.955, d ) * smoothstep( 0.42, 0.47, abs( fract( a / 6.28319 * 12.0 ) - 0.5 ) ) + smoothstep( 0.91, 0.92, d ) * smoothstep( 0.965, 0.955, d ) * smoothstep( 0.4, 0.47, abs( fract( a / 6.28319 * 60.0 ) - 0.5 ) ) * 0.5;
      float h1 = a + turn * 0.5236, h2 = a + turn * 0.04363, hand = exp( - pow( sin( h1 * 0.5 ) * 60.0, 2.0 ) ) * step( cos( h1 * 0.5 ), 0.0 ) * smoothstep( 0.8, 0.7, d ) * smoothstep( 0.05, 0.1, d ) + exp( - pow( sin( h2 * 0.5 ) * 44.0, 2.0 ) ) * step( cos( h2 * 0.5 ), 0.0 ) * smoothstep( 0.55, 0.45, d ) * smoothstep( 0.05, 0.1, d );
      float lens = inside * ( 0.03 + 0.05 * d * d ) + smoothstep( 0.1, 0.0, d ) * 0.4;
      gl_FragColor = vec4( mix( ca, cb, back ) * ( rim * 0.6 + rings + marks * 0.5 + hand * 0.55 + lens ) * ( 1.0 + back * 0.8 ), 1.0 );`, { add: true, pars: 'uniform float r, n, back, turn; uniform vec3 ca, cb;' });
    q.position.set(x, y, 0.02); inlay(c, x, y, r + 0.12, 0.22); let turn = 0, back = 0;
    return { update(dt, sim, fx, t) { u.t.value = t % 600; u.n.value = ease(u.n.value, sim.field(d.id)?.n ?? 0, dt, 6); back = ease(back, sim.rw ? 1 : 0, dt, 8); turn += dt * (1 - back * 14) * 0.3; u.turn.value = turn; u.back.value = back; }, fresh() { back = 0; } };
  },
  // The dial of the spell, let into the board: round its rim one mark for every page still to turn, inside it a ring of lights for the memories. While
  // time runs back its hands spin the wrong way, and the whole board is seen through rings of light that close in on it
  dial(d, c) {
    const { x, y, r } = d, R = c.model.rules, u = { r: { value: r }, n: { value: 0 }, of: { value: R.wind ?? 9 }, m: { value: 0 }, need: { value: R.need ?? 10 }, back: { value: 0 }, turn: { value: 0 }, kick: { value: 0 }, ca: col(null, c.pal.a), cb: col(null, c.pal.b), cc: col(null, c.pal.c) }, q = lit(c, new THREE.CircleGeometry(r, 96), u, `
      float d = length( p ) / r, a = atan( p.x, p.y ), k = fract( a / 6.28319 + 1.0 ); vec3 c = vec3( 0.014, 0.018, 0.04 ) * ( 1.0 + fbm( p * 2.0 ) );
      // the pages: marks round the rim, lit clockwise from the top
      float i = floor( k * of ), cell = fract( k * of ), on = clamp( n - i, 0.0, 1.0 ), page = smoothstep( 0.08, 0.14, cell ) * smoothstep( 0.92, 0.86, cell ) * smoothstep( 0.8, 0.82, d ) * smoothstep( 0.97, 0.95, d ); c = mix( c, cb * ( 0.1 + 0.9 * on ) * ( 0.8 + 0.2 * sin( t * 4.0 + i ) ), page );
      // the memories: small lights on an inner ring
      float j = floor( k * need ), ang = ( j + 0.5 ) / need * 6.28319; vec2 g = p / r - vec2( sin( ang ), cos( ang ) ) * 0.62; float e = length( g ), lit2 = clamp( m - j, 0.0, 1.0 ); c = mix( c, cc * ( 0.08 + 0.95 * lit2 ), smoothstep( 0.075, 0.06, e ) ); c += cc * lit2 * exp( - e * e * 160.0 ) * 0.35;
      c += ca * ( smoothstep( 0.02, 0.008, abs( d - 0.74 ) ) + smoothstep( 0.012, 0.004, abs( d - 0.5 ) ) + smoothstep( 0.012, 0.004, abs( d - 0.985 ) ) ) * 0.4;
      // the hands
      float h1 = atan( p.y, p.x ) + turn, h2 = atan( p.y, p.x ) + turn / 12.0; c += mix( ca, vec3( 1.0 ), 0.5 ) * ( exp( - pow( sin( h1 * 0.5 ) * 70.0, 2.0 ) ) * step( cos( h1 * 0.5 ), 0.0 ) * smoothstep( 0.46, 0.42, d ) + exp( - pow( sin( h2 * 0.5 ) * 46.0, 2.0 ) ) * step( cos( h2 * 0.5 ), 0.0 ) * smoothstep( 0.32, 0.28, d ) ) * ( 0.55 + 0.45 * back );
      c += cb * smoothstep( 0.06, 0.0, d ) + mix( cb, vec3( 1.0 ), 0.4 ) * kick * exp( - pow( ( d - ( 1.0 - kick ) ) / 0.08, 2.0 ) ) * 0.8;
      gl_FragColor = vec4( c, smoothstep( 1.0, 0.985, d ) );`, { pars: 'uniform float r, n, of, m, need, back, turn, kick; uniform vec3 ca, cb, cc;' });
    q.position.set(x, y, 0.014); inlay(c, x, y, r + 0.1, 0.26, c.S.brass);
    // what the whole board looks like while time runs back
    const v = { k: { value: 0 }, u: { value: 0 }, at: { value: new THREE.Vector2(x, y) }, ca: col(null, c.pal.b), cb: col(null, c.pal.a) }, veil = lit(c, new THREE.PlaneGeometry(39, 47), v, `
      vec2 q = p - at; float d = length( q ), a = atan( q.y, q.x ), rings = pow( 0.5 + 0.5 * sin( d * 1.7 + t * 16.0 ), 10.0 ) * ( 0.1 + d * 0.012 ), hand = exp( - pow( sin( ( a - u * 18.85 ) * 0.5 ) * 9.0, 2.0 ) ) * step( cos( ( a - u * 18.85 ) * 0.5 ), 0.0 ) * 0.16;
      float lines = step( 0.93, fract( p.y * 0.8 + t * 5.0 ) ) * noise( vec2( p.y * 3.0, floor( t * 24.0 ) ) ) * 0.16, edge = smoothstep( 9.0, 26.0, d ) * 0.14;
      gl_FragColor = vec4( ( ca * ( rings + hand + edge ) + cb * lines ) * k, 1.0 );`, { add: true, order: 8, pars: 'uniform float k, u; uniform vec2 at; uniform vec3 ca, cb;' });
    veil.position.set(0, 0, 1.86); veil.visible = false;
    const tail = motes(c, 1800, 0.4, 0.7), gold = rgb(c.pal.b), blue = rgb(c.pal.a).lerp(rgb('#ffffff'), 0.35), boom = bursts(c, 8), echo = Math.max(0, (c.layout.matter || []).findIndex(m => m.id === 'echo')); let n = 0, m = 0, turn = 0, back = 0, T = 1, run = 0;
    return {
      update(dt, sim, fx, t) {
        const rw = !!sim.rw; back = ease(back, rw ? 1 : 0, dt, 9); if (rw) run += dt; turn += dt * (0.5 - back * 16); u.t.value = v.t.value = t % 600; u.turn.value = turn; u.back.value = back; u.n.value = ease(u.n.value, n, dt, 9); u.m.value = ease(u.m.value, m, dt, 6); u.kick.value = Math.max(0, u.kick.value - dt * 1.5);
        v.k.value = back; v.u.value = Math.min(1, run / T); veil.visible = back > 0.01;
        for (let i = 0; i < sim.n; i++) { if (rw) tail.trail(sim, i, 1.1, blue, 0.75, 0.34); else if (echo && sim.form[i] === echo) tail.trail(sim, i, 0.7, gold, 0.4, 0.26); }
        tail.update(dt); boom.update(dt);
      },
      signal(name, e) {
        if (name === 'spring') { n = e.n; if (e.x !== undefined) u.kick.value = Math.max(u.kick.value, 0.5); } else if (name === 'memory') { m = e.n; if (e.x !== undefined) { boom.add(e.x, e.y, 1); tail.spray(e.x, e.y, 10, 0.9, gold, 1.2); } }
        else if (name === 'rewind') { T = e.time; run = 0; u.kick.value = 1; } else if (name === 'rewound') { u.kick.value = 1; }
      },
      fresh() { n = m = 0; back = 0; tail.clear(); boom.clear(); veil.visible = false; },
    };
  },
  // ---------------------------------------------------------------- five freedoms
  // A great bell of cast bronze, flattened to fit under the glass, on a headstock of dark oak. It hangs where the engine has it (sim.swing) and its
  // clapper lags behind. When it rings, its sound is seen: a ring of light that runs over the board with the push the balls feel
  greatbell(d, c) {
    const { x, y, len } = d, s = len / 4.6, zs = 0.34, z0 = 0.95, bronze = c.P({ color: 0xc48a3c, metalness: 1, roughness: 0.3, envMapIntensity: 1.25, emissive: 0xffb040, emissiveIntensity: 0 }), g = new THREE.Group();
    const prof = [[0.0, -0.5], [0.5, -0.56], [0.9, -0.85], [1.1, -1.3], [1.2, -2.2], [1.42, -3.1], [1.8, -3.9], [2.3, -4.48], [2.4, -4.6], [2.22, -4.64], [0.0, -4.64]], rad = v => { for (let i = 1; i < prof.length; i++) if (v >= prof[i][1]) { const [r0, v0] = prof[i - 1], [r1, v1] = prof[i]; return r0 + (r1 - r0) * (v - v0) / (v1 - v0 || 1); } return 2.3; };
    const body = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([r, v]) => new THREE.Vector2(r * s, v * s)), 44), bronze); body.scale.z = zs; body.position.z = z0; body.castShadow = true; g.add(body);
    for (const v of [-1.55, -1.75, -4.2]) body.add(new THREE.Mesh(new THREE.TorusGeometry((rad(v) + 0.03) * s, 0.06 * s, 6, 44).rotateX(Math.PI / 2).translate(0, v * s, 0), bronze));
    // the crack: it runs up from the lip, as on the bell everyone knows
    const crack = [[0.34, -4.6], [0.2, -3.95], [0.38, -3.45], [0.14, -2.95], [0.24, -2.6]].map(([u, v]) => new THREE.Vector3(u * s, v * s, z0 + Math.sqrt(Math.max(0, rad(v) ** 2 - u * u)) * s * zs + 0.012));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(crack), 14, 0.035 * s, 5), new THREE.MeshBasicMaterial({ color: 0x120a04 })));
    const oak = c.P({ color: 0x4a2c17, roughness: 0.72, metalness: 0 }), stock = new THREE.Mesh(new THREE.BoxGeometry(3.7 * s, 0.85 * s, 1.15).translate(0, -0.05 * s, z0), oak); stock.castShadow = true; g.add(stock);
    g.add(new THREE.Mesh(join([-1, 1].map(k => new THREE.BoxGeometry(0.22 * s, 1.0 * s, 1.25).translate(k * 1.2 * s, -0.08 * s, z0))), c.S.brass));
    const clap = new THREE.Group(); clap.position.set(0, -1.4 * s, z0); clap.add(new THREE.Mesh(join([new THREE.CylinderGeometry(0.07 * s, 0.07 * s, 3.3 * s, 8).translate(0, -1.65 * s, 0), new THREE.SphereGeometry(0.4 * s, 16, 12).translate(0, -3.5 * s, 0)]), c.S.trim)); g.add(clap);
    g.position.set(x, y, 0); c.group.add(g);
    c.add(new THREE.CylinderGeometry(0.3, 0.3, 1.8, 18).rotateX(Math.PI / 2).translate(x, y, 0.9), c.S.brass, true, false);
    const W = [0, 1, 2].map(() => new THREE.Vector4()), u = { w: { value: W }, ca: col(null, c.pal.a) }, air = lit(c, new THREE.PlaneGeometry(46, 54), u, `
      vec3 c = vec3( 0.0 ); for ( int i = 0; i < 3; i ++ ) { vec4 q = w[ i ]; if ( q.w <= 0.0 ) continue; float e = length( p - q.xy ) - q.z;
        c += mix( ca, vec3( 1.0 ), 0.45 ) * q.w * ( exp( - pow( e / 0.2, 2.0 ) ) * 0.75 + exp( - pow( ( e + 1.3 ) / 0.3, 2.0 ) ) * 0.28 + exp( - pow( ( e + 2.5 ) / 0.3, 2.0 ) ) * 0.12 + smoothstep( - 5.0, 0.0, e ) * step( e, 0.0 ) * 0.05 ); }
      gl_FragColor = vec4( c, 1.0 );`, { add: true, order: 8, pars: 'uniform vec4 w[ 3 ]; uniform vec3 ca;' });
    air.position.set(0, 0, 1.7); air.visible = false; let phi = 0, glow = 0;
    return {
      update(dt, sim, fx, t) {
        const b = sim.swing; if (!b) return; g.rotation.z = b.a; phi = ease(phi, -b.a * 0.7 - b.w * 0.12, dt, 9); clap.rotation.z = phi; glow = Math.max(0, glow - dt * 1.6); bronze.emissiveIntensity = glow * 0.5;
        const L = sim.waves; for (let i = 0; i < 3; i++) { const q = L[L.length - 1 - i]; if (q) W[i].set(q.x, q.y, q.r, 1 - q.r / q.max); else W[i].w = 0; } air.visible = L.length > 0;
      },
      signal(name) { if (name === 'toll') glow = 1; }, fresh() { glow = 0; air.visible = false; },
    };
  },
  // five lamps, a star in each: one for every freedom. A lamp that is lit stays lit. With all five they run, and after the jackpot they are dark again
  freedoms(d, c) {
    const tints = [c.pal.c, c.pal.b, '#ffffff', c.pal.a, c.pal.b], L = d.pts.map(([x, y], i) => {
      const u = { R: { value: d.r }, on: { value: 0 }, flash: { value: 0 }, ca: col(tints[i], '#ffffff') }, q = lit(c, new THREE.CircleGeometry(d.r, 40), u, `
        float d = length( p ) / R, a = atan( p.x, p.y ), m = abs( mod( a + 0.62832, 1.25664 ) - 0.62832 ), edge = 0.2469 / ( sin( m ) + 0.42 * sin( 0.62832 - m ) ) * 0.78, star = smoothstep( edge + 0.03, edge - 0.03, d );
        vec3 c = vec3( 0.02, 0.025, 0.05 ) * ( 1.0 + fbm( p * 3.0 ) ); c = mix( c, ca * ( 0.1 + on * ( 0.95 + 0.1 * sin( t * 3.0 ) ) ), star ); c += ca * on * exp( - d * d * 2.2 ) * 0.28;
        c += vec3( 1.0, 0.86, 0.5 ) * smoothstep( 0.035, 0.012, abs( d - 0.92 ) ) * 0.55 + vec3( 1.0 ) * flash * ( exp( - pow( ( d - ( 1.0 - flash ) ) / 0.12, 2.0 ) ) * 0.7 + star * 0.5 );
        gl_FragColor = vec4( c, smoothstep( 1.0, 0.96, d ) );`, { pars: 'uniform float R, on, flash; uniform vec3 ca;' });
      q.position.set(x, y, 0.014); inlay(c, x, y, d.r + 0.08, 0.16, c.S.brass); return { u, on: 0 };
    }); let run = false;
    const set = mask => L.forEach((l, i) => { l.on = mask >> i & 1; });
    return {
      update(dt, sim, fx, t) { L.forEach((l, i) => { const u = l.u; u.t.value = t % 600; u.on.value = ease(u.on.value, run ? 0.55 + 0.45 * Math.sin(t * 9 - i * 1.26) : l.on, dt, 8); u.flash.value = Math.max(0, u.flash.value - dt * 1.5); }); },
      signal(name, e) { if (name === 'freedom') { set(e.mask ?? 0); if (e.i !== undefined) L[e.i].u.flash.value = 1; } else if (name === 'win') { run = true; for (const l of L) l.u.flash.value = 1; } else if (name === 'over') { run = false; set(0); } },
      fresh() { run = false; set(0); },
    };
  },
  // the green: balls that came stand there and wait for the others. When enough have assembled they go on together, and the plate flashes
  commons(d, c) {
    const { x, y, hw, need } = d, u = { w: { value: hw * 2 }, k: { value: 0 }, flash: { value: 0 }, ca: col(null, c.pal.a) }, q = lit(c, new THREE.PlaneGeometry(hw * 2, 2.0), u, `
      float n = fbm( p * vec2( 5.0, 1.4 ) ), blade = pow( fbm( vec2( p.x * 14.0, p.y * 2.0 + n ) ), 2.0 ); vec3 c = vec3( 0.03, 0.16, 0.07 ) * ( 0.55 + 0.9 * blade ) * ( 0.75 + 0.6 * k );
      c += ca * ( k * 0.1 + flash * 0.8 ) * smoothstep( 1.0, - 0.6, p.y ); gl_FragColor = vec4( c, 1.0 );`, { pars: 'uniform float w, k, flash; uniform vec3 ca;' });
    q.position.set(x, y - 0.1, 0.014); const stand = idle(c, need), boom = bursts(c, 4), dust = motes(c, 60, 0.6, 1.0), gold = rgb(c.pal.a), seat = i => x + (i - (need - 1) / 2) * 1.16; let n = 0;
    c.add(join([-1, 1].map(k => new THREE.CylinderGeometry(0.07, 0.07, 1.5, 8).rotateX(Math.PI / 2).translate(x + k * (hw + 0.05), y - 0.9, 0.75))), c.S.brass, true, false);
    // tufts of grass, a brass ring where each of them stands (lit while it is taken) and a string of bunting from post to post
    const tuft = new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.07, 0, 0, 0.07, 0, 0, 0.01, 0.34, 0.05], 3)), new THREE.MeshBasicMaterial({ color: 0x2f8a4a, side: THREE.DoubleSide }), 70); tuft.geometry.computeVertexNormals(); tuft.geometry.userData.live = true;
    for (let i = 0; i < 70; i++) place(tuft, i, x + (((i * 0.7549) % 1) - 0.5) * (hw * 2 - 0.2), y - 1.05 + ((i * 0.5698) % 1) * 1.5, 0.03, 0.7 + (i % 5) * 0.14, 0.7 + (i % 3) * 0.3, 1, Math.sin(i * 2.4) * 0.45); c.group.add(tuft);
    const rings = Array.from({ length: need }, (_, i) => { const m = new THREE.MeshBasicMaterial({ color: 0x3a2e10 }), r = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 28), m); r.position.set(seat(i), y - 0.32, 0.04); c.group.add(r); return m; }), lit0 = new THREE.Color(c.pal.a), off = new THREE.Color(0x3a2e10);
    const flags = new THREE.InstancedMesh(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-0.13, 0, 0, 0.13, 0, 0, 0, -0.34, 0], 3)), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), 9); flags.geometry.userData.live = true; flags.frustumCulled = false; c.group.add(flags); let wave = 0;
    for (let i = 0; i < 9; i++) flags.setColorAt(i, new THREE.Color([c.pal.b, '#ffffff', c.pal.c][i % 3]));
    return {
      update(dt, sim, fx, t) { wave = Math.max(0, wave - dt * 1.2); rings.forEach((m, i) => m.color.copy(i < n ? lit0 : off)); for (let i = 0; i < 9; i++) { const q = (i + 0.5) / 9; place(flags, i, x - hw + q * hw * 2, y - 0.92 - 0.2 * Math.sin(q * Math.PI), 1.42 + Math.sin(t * 12 + i) * wave * 0.22, 1, 1, 1, Math.sin(t * 2.2 + i * 0.9) * (0.12 + wave)); } flags.instanceMatrix.needsUpdate = true; u.t.value = t % 600; u.k.value = ease(u.k.value, n / need, dt, 6); u.flash.value = Math.max(0, u.flash.value - dt * 1.4); for (let i = 0; i < n; i++) place(stand, i, seat(i), y - 0.32, 0.62); stand.count = n; stand.instanceMatrix.needsUpdate = true; boom.update(dt); dust.update(dt); },
      signal(name, e) { if (name !== 'assemble') return; n = Math.min(need, e.n); if (e.go) { u.flash.value = 1; wave = 1; boom.add(x, y - 1.2, 1.2); dust.spray(x, y - 0.4, 18, 0.8, gold, hw); } },
      fresh() { n = 0; u.flash.value = 0; boom.clear(); dust.clear(); },
    };
  },
  // the press: two posts, a beam over the mouth and a platen on a screw. A ball that goes in is printed: the platen comes down, and sheets fly
  press(d, c) {
    const { x, y, hw } = d, yy = y - 0.25, iron = c.P({ color: 0x23252b, metalness: 0.85, roughness: 0.42 });
    c.add(join([...[-1, 1].map(k => new THREE.CylinderGeometry(0.13, 0.15, 1.72, 10).rotateX(Math.PI / 2).translate(x + k * (hw + 0.02), yy, 0.86)), new THREE.BoxGeometry(hw * 2 + 0.5, 0.5, 0.2).translate(x, yy, 1.66)]), iron, true, false);
    const head = new THREE.Group(), plate = new THREE.Mesh(new THREE.BoxGeometry(hw * 2 - 0.16, 1.05, 0.16), c.S.brass), screw = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.9, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5), c.S.trim); plate.castShadow = true; head.add(plate, screw); head.position.set(x, yy, 1.28); c.group.add(head);
    const sheets = motes(c, 120, 0.7, 0.9), boom = bursts(c, 4), white = rgb('#fff1cf'); let k = 1;
    const wheel = new THREE.Mesh(join([new THREE.TorusGeometry(0.62, 0.08, 8, 30), ...[0, 1, 2].map(i => new THREE.BoxGeometry(1.2, 0.09, 0.08).rotateZ(i * Math.PI / 3)), new THREE.CylinderGeometry(0.16, 0.16, 0.22, 12).rotateX(Math.PI / 2)]), c.S.brass); wheel.position.set(x + hw + 0.45, yy + 0.35, 1.5); c.group.add(wheel); let spin = 0, run = 0;
    const roll = c.P({ color: 0x0c0d12, metalness: 0.3, roughness: 0.18, clearcoat: 1 }); c.add(join([-0.28, 0.28].map(j => new THREE.CylinderGeometry(0.2, 0.2, hw * 1.5, 16).rotateZ(Math.PI / 2).translate(x, yy + 0.95 + j * 1.0, 0.24))), roll, true, true); c.add(join([-1, 1].map(s => new THREE.BoxGeometry(0.14, 1.0, 0.5).translate(x + s * hw * 0.82, yy + 0.95, 0.25))), iron, true, false);
    const paper = new THREE.InstancedMesh(new THREE.BoxGeometry(1.15, 0.85, 0.04), c.P({ color: 0xf1e6c6, roughness: 0.75, metalness: 0 }), 10); paper.geometry.userData.live = true; paper.count = 0; paper.frustumCulled = false; c.group.add(paper); let pile = 0;
    return {
      update(dt) { k = Math.min(1, k + dt / 0.34); head.position.z = 1.28 - 0.5 * Math.sin(Math.min(1, k * 1.6) * Math.PI); run = Math.max(0, run - dt * 0.7); spin += dt * (0.25 + run * 9); wheel.rotation.z = spin; sheets.update(dt); boom.update(dt); },
      signal(name, e) { if (name === 'press') { k = 0; run = 1; boom.add(e.x, e.y, 0.8); sheets.spray(e.x, e.y, 16, 0.8, white, 1.6); pile = pile % 10 + 1; place(paper, pile - 1, x - hw - 1.05 + Math.sin(pile * 7.3) * 0.14, y - 0.75, 0.03 + pile * 0.042, 1, 1, 1, Math.sin(pile * 3.7) * 0.16); paper.count = pile; paper.instanceMatrix.needsUpdate = true; } }, fresh() { k = 1; run = 0; pile = 0; paper.count = 0; sheets.clear(); boom.clear(); },
    };
  },
  // the petition: a sheet of parchment between two rolls. Every ball that is lost signs it; when it is full its seal lights, and it is cleared
  scroll(d, c) {
    const { x, y, w, h } = d, u = { w: { value: w }, h: { value: h }, k: { value: 0 }, grant: { value: 0 }, flash: { value: 0 } }, q = lit(c, new THREE.PlaneGeometry(w, h), u, `
      vec2 q = p / vec2( w, h ); vec3 c = vec3( 0.62, 0.54, 0.36 ) * ( 0.55 + 0.3 * fbm( p * 2.2 ) ) * ( 1.0 - 0.45 * smoothstep( 0.4, 0.5, abs( q.x ) ) );
      vec2 g = vec2( ( q.x + 0.43 ) / 0.74 * 10.0, ( 0.3 - q.y ) / 0.68 * 4.0 ), id = floor( g ), f = fract( g ); float inside = step( 0.0, g.x ) * step( g.x, 10.0 ) * step( 0.0, g.y ) * step( g.y, 4.0 ), on = step( id.y * 10.0 + id.x + 0.5, k * 40.0 ) * inside;
      float r1 = h2( id ), r2 = h2( id + 7.3 ), wav = 0.5 + ( 0.16 + 0.1 * r2 ) * sin( f.x * ( 9.0 + r1 * 12.0 ) + r2 * 6.0 ) * smoothstep( 0.1, 0.3, f.x ) * smoothstep( 0.9, 0.7, f.x ), ink = smoothstep( 0.11, 0.03, abs( f.y - wav ) ) * step( 0.1, f.x ) * step( f.x, 0.1 + 0.5 + 0.3 * r1 );
      c = mix( c, vec3( 0.05, 0.04, 0.1 ), ink * on * 0.9 ); c *= 1.0 - 0.14 * smoothstep( 0.05, 0.0, abs( f.y - 0.1 ) ) * inside;
      c = mix( c, vec3( 0.07, 0.05, 0.1 ), smoothstep( 0.02, 0.008, abs( q.y - 0.37 ) ) * step( abs( q.x ), 0.3 ) * 0.8 );
      float sd = length( ( p - vec2( w * 0.385, - h * 0.24 ) ) / 0.46 ); c = mix( c, mix( vec3( 0.3, 0.04, 0.04 ), vec3( 1.0, 0.22, 0.16 ), grant ) * ( 0.7 + 0.3 * smoothstep( 1.0, 0.2, sd ) ), smoothstep( 1.0, 0.92, sd ) ); c += vec3( 1.0, 0.5, 0.3 ) * grant * exp( - sd * sd * 0.6 ) * 0.5 + vec3( 1.0, 0.92, 0.7 ) * flash * 0.45;
      gl_FragColor = vec4( c, 1.0 );`, { pars: 'uniform float w, h, k, grant, flash; float h2( vec2 v ) { return fract( sin( dot( v, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }' });
    q.position.set(x, y, 0.014); const vellum = c.P({ color: 0xb9a070, roughness: 0.8, metalness: 0 });
    c.add(join([-1, 1].map(k => new THREE.CylinderGeometry(0.24, 0.24, h + 0.36, 14).translate(x + k * (w / 2 + 0.06), y, 0.24))), vellum, true, true); c.add(join([-1, 1].flatMap(k => [-1, 1].map(j => new THREE.SphereGeometry(0.2, 10, 8).translate(x + k * (w / 2 + 0.06), y + j * (h / 2 + 0.22), 0.24)))), c.S.brass, true, false);
    let n = 0, of = 1, held = 0;
    return {
      update(dt, sim, fx, t) { u.t.value = t % 600; held = Math.max(0, held - dt); u.k.value = ease(u.k.value, held > 0 ? 1 : n / of, dt, held > 0 ? 9 : 5); u.grant.value = ease(u.grant.value, held > 0 ? 1 : 0, dt, 4); u.flash.value = Math.max(0, u.flash.value - dt * 1.2); },
      signal(name, e) { if (name !== 'petition') return; of = e.of || 1; n = e.n; if (e.granted) { held = 3; u.flash.value = 1; } }, fresh() { n = 0; held = 0; u.k.value = 0; },
    };
  },
};
