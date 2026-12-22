// Node: register every machine under machines/ (no art is decoded; headless tools only need the layout and rules).
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { modelFromManifest, register, MODELS, ORDER } from '../src/models.js';
export const ROOT = new URL('../machines/', import.meta.url);
export function machineIds() { return readdirSync(ROOT, { withFileTypes: true }).filter(d => d.isDirectory() && existsSync(new URL(d.name + '/machine.json', ROOT))).map(d => d.name); }
export function readManifest(id) { return JSON.parse(readFileSync(new URL(id + '/machine.json', ROOT), 'utf8')); }
// order in the hall: machines/order.json if present, then anything else alphabetically
export function hallOrder() { const ids = machineIds(), f = new URL('order.json', ROOT), want = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : []; return [...want.filter(i => ids.includes(i)), ...ids.filter(i => !want.includes(i)).sort()]; }
export function loadMachines() { for (const id of hallOrder()) if (!MODELS[id]) register(modelFromManifest(readManifest(id))); return MODELS; }
loadMachines();
export { MODELS, ORDER };
