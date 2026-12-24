// What the player keeps between visits: the tray, the money, and a record for every machine they have played.
const KEY = 'pachinko.save.v1', num = v => (Number.isFinite(v) ? v : 0);
const blank = () => ({ shots: 0, hits: 0, won: 0, best: 0, since: 0 }); // balls shot, jackpots, balls won, biggest jackpot, balls shot since the last one

export const save = {
  machines: {}, flags: {}, // machine id → record · small choices: 'plain' = no room effects
  of(id) { return this.machines[id] ||= blank(); },
  flag(k, on) { if (on !== undefined) this.flags[k] = on; return !!this.flags[k]; },
  load(player) {
    let s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { /* unreadable: start afresh */ }
    if (!s || typeof s !== 'object') return false;
    player.tray = Math.min(99999, Math.max(0, Math.floor(num(s.tray)))); player.spent = num(s.spent); player.bank = num(s.bank); player.shots = num(s.shots); player.won = num(s.won);
    for (const k in s.flags || {}) this.flags[k] = !!s.flags[k];
    for (const id in s.machines || {}) { const r = blank(); for (const k in r) r[k] = num(s.machines[id]?.[k]); this.machines[id] = r; }
    return true;
  },
  // loose: balls still on a board or on their way to the tray; they are the player's too
  store(player, loose = 0) {
    try { localStorage.setItem(KEY, JSON.stringify({ tray: player.tray + player.pourQ + loose, spent: player.spent, bank: player.bank, shots: player.shots, won: player.won, machines: this.machines, flags: this.flags })); } catch { /* storage full or switched off */ }
  },
};
