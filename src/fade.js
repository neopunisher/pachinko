// How the hall gives way to one machine. The machine the player is at stands at the centre of the world, and the materials themselves
// fade everything outside its box into the backdrop. This takes the place of three's fog, which every material already asks for.
import * as THREE from 'three';
export const ISLANDS = [0, -340]; // where the two islands of machines stand (z in the hall); each has a row of machines on either side
// read by every material: how far the hall has faded (0 … 1) · height of the picture in pixels · depth in the hall = [2] × depth in the world + [3]
export const HALL = new Float32Array([0, 1, 1, 0]);
export const SKY = 'vec3 sky( vec3 c, float t ) { return c * ( t > 0.45 ? mix( 1.0, 0.07, ( t - 0.45 ) / 0.55 ) : mix( 0.09, 1.0, t / 0.45 ) ); }'; // the backdrop. t: height in the picture, 0 to 1
for (const k of ['basic', 'standard', 'physical', 'sprite']) THREE.ShaderLib[k].uniforms.uHall = { value: HALL }; // a typed array is handed on as it is, so all materials share this one
const C = THREE.ShaderChunk, swap = (chunk, a, b) => { if (C[chunk].split(a).length !== 2) throw new Error(`three has changed: ${chunk} has no single "${a}"`); C[chunk] = C[chunk].replace(a, b); };
const PARS = '#if defined( USE_FOG ) && ! defined( HALL_PARS )\n #define HALL_PARS\n uniform vec4 uHall; varying vec3 vRoom;\n#endif\n';
C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vRoom;\n#endif'; C.fog_vertex = '#ifdef USE_FOG\n vRoom = cameraPosition + mvPosition.xyz * mat3( viewMatrix );\n#endif';
C.fog_pars_fragment = `${PARS}#ifdef USE_FOG\n uniform vec3 fogColor; ${SKY}\n#endif`;
C.fog_fragment = `#ifdef USE_FOG
  float room = uHall.x * smoothstep( 0.0, 4.0, length( max( abs( vRoom - vec3( 0.0, -9.5, 0.0 ) ) - vec3( 25.6, 45.2, 42.0 ), 0.0 ) ) );
  #ifdef FADES
    gl_FragColor.rgb *= 1.0 - room;
  #else
    gl_FragColor.rgb = mix( gl_FragColor.rgb, sky( fogColor, gl_FragCoord.y / uHall.y ), room );
  #endif
#endif`;
// for materials that only add light (glass, glows): they fade to nothing instead
export const fades = m => { m.defines = { ...m.defines, FADES: '' }; return m; };
// for the surfaces of the room: the key light belongs to the machines, and throws no shadows on the walls
export const roomy = m => { if (m.isMeshStandardMaterial) m.defines = { ...m.defines, ROOM: '' }; return m; };
swap('lights_fragment_begin', '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )', '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct ) && ! defined( ROOM )');
// what a machine mirrors stands in front of it, whichever way it faces: on the far side of an island the reflections are turned round
C.envmap_physical_pars_fragment = `${PARS}#if defined( USE_FOG ) && ! defined( ROOM )
  vec3 faced( vec3 v ) { float z = uHall.z * vRoom.z + uHall.w; return uHall.z * ( z - ( z > ${((ISLANDS[0] + ISLANDS[1]) / 2).toFixed(1)} ? ${ISLANDS[0].toFixed(1)} : ${ISLANDS[1].toFixed(1)} ) ) < 0.0 ? vec3( - v.x, v.y, - v.z ) : v; }
#else
  #define faced( v ) v
#endif
` + C.envmap_physical_pars_fragment;
for (const v of ['worldNormal', 'reflectVec', 'retroVec']) swap('envmap_physical_pars_fragment', `envMapRotation * ${v}`, `faced( envMapRotation * ${v} )`);
