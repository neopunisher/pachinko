// Smoke and fire in the room: a small fluid simulation on the graphics chip, in the plane of the machine. The cabinet stands in the
// flow, so smoke creeps round it and is dragged along when it turns. haze.js gives the result depth and lights it.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
export const AREA = [112, -58, 62]; // cm: half the width, floor, ceiling
const W = 224, H = 120, FINE = 2, PUFFS = 16; // cells of the flow: one per cm. What it carries is kept twice as fine
export const CABINET = `
  uniform vec4 cab; // how the cabinet stands: cos and sin of its angle, x and y of its middle
  vec2 inCab( vec2 w ) { w -= cab.zw; return vec2( w.x * cab.x + w.y * cab.y, w.y * cab.x - w.x * cab.y ); }
  float cabinet( vec2 w ) { vec2 q = abs( inCab( w ) ) - vec2( 24.5, 42.5 ); return length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - 1.5; }`;
const COMMON = `precision highp float; varying vec2 vUv; const vec2 SIZE = vec2( ${2 * AREA[0]}.0, ${AREA[2] - AREA[1]}.0 ), LOW = vec2( -${AREA[0]}.0, ${AREA[1]}.0 ); ${CABINET}
  uniform sampler2D flow, dye, press; uniform float dt, t; const vec2 px = vec2( 1.0 / ${W}.0, 1.0 / ${H}.0 );
  vec2 world( vec2 uv ) { return LOW + uv * SIZE; }
  float hash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
  float noise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); return mix( mix( hash( i ), hash( i + vec2( 1, 0 ) ), f.x ), mix( hash( i + vec2( 0, 1 ) ), hash( i + 1.0 ), f.x ), f.y ); }`;
const pass = (uniforms, body, pars = '') => new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { flow: { value: null }, dye: { value: null }, press: { value: null }, dt: { value: 0 }, t: { value: 0 }, cab: { value: new THREE.Vector4(1, 0, 0, -10) }, ...uniforms },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: `${COMMON}\n${pars}\nvoid main() {\n${body}\n}` }));

export function makeSmoke(renderer) {
  const target = (w, h) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter }), two = (w, h) => ({ a: target(w, h), b: target(w, h), flip() { [this.a, this.b] = [this.b, this.a]; } });
  const flow = two(W, H), dye = two(W * FINE, H * FINE), press = two(W, H), curl = target(W, H), div = target(W, H);
  // puffs: where something streams into the room. at: x, y, radius, how much sideways room · push: speed added · what: smoke, heat, second colour
  const at = Array.from({ length: PUFFS }, () => new THREE.Vector4()), push = Array.from({ length: PUFFS }, () => new THREE.Vector4()), what = Array.from({ length: PUFFS }, () => new THREE.Vector4()), puffs = { at: { value: at }, push: { value: push }, what: { value: what }, n: { value: 0 } }, PARS = `uniform vec4 at[${PUFFS}], push[${PUFFS}], what[${PUFFS}]; uniform int n; float puff( vec4 a, vec2 w ) { vec2 d = ( w - a.xy ) / vec2( a.z * max( a.w, 1.0 ), a.z ); return exp( - dot( d, d ) ); }`;
  const spin = { value: 0 }, law = { value: new THREE.Vector4(420, 30, 0.35, 1.2) }, pull = { value: new THREE.Vector4() }; // law: lift of heat, weight of smoke, how fast smoke thins, how fast fire cools · pull: a point that draws the smoke in: x, y, strength, reach
  const steps = {
    move: pass({ ...puffs, spin, law, pull, vort: { value: null } }, `
      vec2 v = texture2D( flow, vUv ).xy, back = vUv - dt * v / SIZE, w = world( vUv ); v = texture2D( flow, back ).xy * exp( - 0.25 * dt ); vec4 d = texture2D( dye, vUv );
      v.y += dt * ( d.g * law.x - d.r * law.y ); v.x += dt * d.g * 260.0 * ( noise( vec2( w.x * 0.13, w.y * 0.13 - t * 5.0 ) ) - 0.5 );
      float l = abs( texture2D( vort, vUv - vec2( px.x, 0 ) ).x ), r = abs( texture2D( vort, vUv + vec2( px.x, 0 ) ).x ), b = abs( texture2D( vort, vUv - vec2( 0, px.y ) ).x ), a = abs( texture2D( vort, vUv + vec2( 0, px.y ) ).x ), c = texture2D( vort, vUv ).x; vec2 e = vec2( a - b, l - r ); v += normalize( e + 1e-4 ) * c * 7.0 * dt;
      for ( int i = 0; i < ${PUFFS}; i ++ ) { if ( i >= n ) break; v += push[ i ].xy * puff( at[ i ], w ) * dt; }
      vec2 q = pull.xy - w; float k = pull.z * exp( - dot( q, q ) / ( pull.w * pull.w + 1.0 ) ); v += ( normalize( q + 1e-3 ) * 0.6 + vec2( - q.y, q.x ) / ( length( q ) + 1.0 ) ) * k * dt;
      float s = cabinet( w ); vec2 rel = w - cab.zw, wall = vec2( - rel.y, rel.x ) * spin; v = mix( wall, v, smoothstep( - 0.6, 0.6, s ) ); if ( vUv.y < px.y * 1.5 ) v.y = max( v.y, 0.0 );
      gl_FragColor = vec4( clamp( v, -400.0, 400.0 ), 0.0, 1.0 );`, `${PARS} uniform sampler2D vort; uniform vec4 law, pull; uniform float spin;`),
    curl: pass({}, `gl_FragColor = vec4( ( texture2D( flow, vUv + vec2( px.x, 0 ) ).y - texture2D( flow, vUv - vec2( px.x, 0 ) ).y - texture2D( flow, vUv + vec2( 0, px.y ) ).x + texture2D( flow, vUv - vec2( 0, px.y ) ).x ) * 0.5 );`),
    div: pass({}, `vec2 c = texture2D( flow, vUv ).xy; float l = texture2D( flow, vUv - vec2( px.x, 0 ) ).x, r = texture2D( flow, vUv + vec2( px.x, 0 ) ).x, b = texture2D( flow, vUv - vec2( 0, px.y ) ).y, a = texture2D( flow, vUv + vec2( 0, px.y ) ).y; if ( vUv.y < px.y ) b = - c.y; gl_FragColor = vec4( ( r - l + a - b ) * 0.5 );`),
    press: pass({ div: { value: null } }, `float c = texture2D( press, vUv ).x, s = cabinet( world( vUv ) ); vec4 k = vec4( cabinet( world( vUv - vec2( px.x, 0 ) ) ), cabinet( world( vUv + vec2( px.x, 0 ) ) ), cabinet( world( vUv - vec2( 0, px.y ) ) ), cabinet( world( vUv + vec2( 0, px.y ) ) ) );
      vec4 q = vec4( texture2D( press, vUv - vec2( px.x, 0 ) ).x, texture2D( press, vUv + vec2( px.x, 0 ) ).x, texture2D( press, vUv - vec2( 0, px.y ) ).x, texture2D( press, vUv + vec2( 0, px.y ) ).x ); q = mix( q, vec4( c ), step( k, vec4( 0.0 ) ) ); if ( vUv.x < px.x || vUv.x > 1.0 - px.x || vUv.y > 1.0 - px.y ) { gl_FragColor = vec4( 0.0 ); return; }
      gl_FragColor = vec4( ( q.x + q.y + q.z + q.w - texture2D( div, vUv ).x ) * 0.25 );`, 'uniform sampler2D div;'),
    grad: pass({}, `vec2 g = vec2( texture2D( press, vUv + vec2( px.x, 0 ) ).x - texture2D( press, vUv - vec2( px.x, 0 ) ).x, texture2D( press, vUv + vec2( 0, px.y ) ).x - texture2D( press, vUv - vec2( 0, px.y ) ).x ) * 0.5; float s = smoothstep( - 0.6, 0.6, cabinet( world( vUv ) ) ); gl_FragColor = vec4( texture2D( flow, vUv ).xy - g * s, 0.0, 1.0 );`),
    carry: pass({ ...puffs, law }, `
      vec2 w = world( vUv ), v = texture2D( flow, vUv ).xy, mid = vUv - 0.5 * dt * v / SIZE; v = texture2D( flow, mid ).xy; vec4 d = texture2D( dye, vUv - dt * v / SIZE );
      d.r *= exp( - law.z * dt ); d.g = max( 0.0, d.g * exp( - law.w * dt ) - 0.28 * dt * step( 0.0001, d.g ) ); d.b *= exp( - 0.2 * dt );
      for ( int i = 0; i < ${PUFFS}; i ++ ) { if ( i >= n ) break; vec4 q = what[ i ]; if ( q.x + q.y <= 0.0 ) continue; float k = puff( at[ i ], w ) * ( 0.45 + 1.1 * noise( w * 0.45 + vec2( t * 9.0, - t * 13.0 + float( i ) * 7.0 ) ) ); d.b = mix( d.b, q.z, min( 1.0, k * ( q.x + q.y ) * dt * 1.5 ) ); d.r += q.x * k * dt; d.g += q.y * k * dt; }
      float s = cabinet( w ); d.rg *= smoothstep( - 1.2, 0.4, s ); vec2 e = min( vUv, 1.0 - vUv ) * vec2( ${W}.0, ${H}.0 ); d *= smoothstep( 0.0, 7.0, min( e.x, vUv.y > 0.5 ? e.y : 9.0 ) );
      gl_FragColor = min( d, vec4( 4.0, 2.4, 1.0, 1.0 ) );`, `${PARS} uniform vec4 law;`),
  };
  const run = (step, to, u = {}) => { const U = step.material.uniforms; U.flow.value = flow.a.texture; U.dye.value = dye.a.texture; U.press.value = press.a.texture; for (const k in u) U[k].value = u[k]; renderer.setRenderTarget(to); step.render(renderer); };
  let time = 0, dirty = false;
  return {
    get texture() { return dye.a.texture; }, quads: Object.values(steps), puffs: 0, law: law.value, pull: pull.value,
    // for this frame: something streams in at (x, y)
    puff(x, y, r, { vx = 0, vy = 0, smoke = 0, heat = 0, mix = 0, wide = 1 } = {}) { const i = this.puffs; if (i >= PUFFS) return; at[i].set(x, y, r, wide); push[i].set(vx, vy, 0, 0); what[i].set(smoke, heat, mix, 0); this.puffs++; },
    // stand: { c, s, x, y } of the cabinet, turning at w rad/s
    step(dt, stand, w = 0) {
      dt = Math.min(dt, 1 / 30); if (dt <= 0) { this.puffs = 0; return; } time = (time + dt) % 900; dirty = true; puffs.n.value = this.puffs; spin.value = w; const was = renderer.getRenderTarget();
      for (const k in steps) { const U = steps[k].material.uniforms; U.dt.value = dt; U.t.value = time; U.cab.value.set(stand.c, stand.s, stand.x, stand.y); }
      run(steps.curl, curl); run(steps.move, flow.b, { vort: curl.texture }); flow.flip(); run(steps.div, div); for (let i = 0; i < 18; i++) { run(steps.press, press.b, { div: div.texture }); press.flip(); } run(steps.grad, flow.b); flow.flip(); run(steps.carry, dye.b); dye.flip();
      renderer.setRenderTarget(was); this.puffs = 0;
    },
    clear() { if (!dirty) return; dirty = false; const was = renderer.getRenderTarget(), c = renderer.getClearColor(new THREE.Color()), a = renderer.getClearAlpha(); renderer.setClearColor(0, 0); for (const r of [flow.a, flow.b, dye.a, dye.b, press.a, press.b]) { renderer.setRenderTarget(r); renderer.clear(); } renderer.setClearColor(c, a); renderer.setRenderTarget(was); },
  };
}
