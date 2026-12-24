// Node: register every machine under machines/ (no art is decoded; headless tools only need the layout and rules).
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { modelFromManifest, register, MODELS, ORDER } from '../src/models.js';
export const ROOT = new URL('../machines/', import.meta.url);
export function machineIds() { return readdirSync(ROOT, { withFileTypes: true }).filter(d => d.isDirectory() && existsSync(new URL(d.name + '/machine.json', ROOT))).map(d => d.name); }
export function readManifest(id) { return JSON.parse(readFileSync(new URL(id + '/machine.json', ROOT), 'utf8')); }
// order in the hall: machines/order.json if present, then anything else alphabetically
export function hallOrder() { const ids = machineIds(), f = new URL('order.json', ROOT), want = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []; return [...want.filter(i => ids.includes(i)), ...ids.filter(i => !want.includes(i)).sort()]; }
// one broken machine.json is named and left out; the others still load
export function loadMachines() { for (const id of hallOrder()) if (!MODELS[id]) try { register(modelFromManifest(readManifest(id))); } catch (e) { console.error(`! ${id} left out: ${e.message.replace(`machine "${id}": `, '')}`); } return MODELS; }
loadMachines();
// the machine a tool was asked for; without one, how to call the tool and what there is
export function machine(id, usage) { if (MODELS[id]) return MODELS[id]; console.error((id ? `no machine "${id}"` : 'usage: ' + usage) + '\nmachines: ' + Object.keys(MODELS).join(' ')); process.exit(1); }
export { MODELS, ORDER };
