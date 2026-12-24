/* SoliSolve — local persistence. Data model kept flat so an online leaderboard can be added later. */
(function (root) {
  const KEY = 'solisolve.profile.v1';
  const SESSION_KEY = 'solisolve.session.v1';
  const C = root.SS_CONFIG;

  const modeRecords = () => ({ highestScore: 0, fastestSolve: null, fewestRounds: null, fastWinStreak: 0, longestFastWinStreak: 0, levelsCompleted: 0 });
  const modeData = () => ({ levels: {}, records: modeRecords() });

  function defaults() {
    return {
      version: 3,
      coins: C.startingCoins,
      unlocked: 1,
      // Draw 1 and Draw 3 are recorded separately: levels[levelId] -> { bestScore, stars, fastestSeconds, fewestRounds, completions }
      byMode: { draw1: modeData(), draw3: modeData() },
      records: { totalCoinsEarned: 0 },
      owned: { tables: ['emerald'], backs: ['solisolve'] },
      selected: { table: 'emerald', back: 'solisolve' },
      settings: { testMode: false, deckRight: true, draw: 1, sound: true },
      tutorial: { done: false, stage: 'intro' },   // guided first game
      dealLog: [],   // last 50 deals: { id, level, result, moves, seconds, at } — for reproducing problem games
    };
  }

  /** Upgrade older saves without losing anything. v1 had a single set of records, all earned in Draw 1. */
  function migrate(p) {
    const d = defaults();
    if (!p.version || p.version < 2) {
      const r = p.records || {};
      p.byMode = { draw1: { levels: { ...(p.levels || {}) }, records: { ...modeRecords(), ...pick(r, Object.keys(modeRecords())) } }, draw3: modeData() };
      p.records = { totalCoinsEarned: r.totalCoinsEarned || 0 };
      p.legacyV1 = { levels: p.levels, records: r };   // untouched backup of the old save
      delete p.levels;
      p.version = 2;
    }
    if (p.version < 3) {
      // v2 keyed level records by play number; v3 keys them by permanent level id.
      for (const k of ['draw1', 'draw3']) {
        const lv = (p.byMode && p.byMode[k] && p.byMode[k].levels) || {}, next = {};
        Object.keys(lv).forEach(key => { next[LEGACY_IDS[key] || key] = lv[key]; });
        if (p.byMode && p.byMode[k]) p.byMode[k].levels = next;
      }
      p.version = 3;
    }
    const out = { ...d, ...p, records: { ...d.records, ...p.records }, owned: { ...d.owned, ...p.owned }, selected: { ...d.selected, ...p.selected }, settings: { ...d.settings, ...p.settings } };
    out.byMode = { draw1: { ...modeData(), ...(p.byMode && p.byMode.draw1) }, draw3: { ...modeData(), ...(p.byMode && p.byMode.draw3) } };
    for (const k of ['draw1', 'draw3']) out.byMode[k].records = { ...modeRecords(), ...out.byMode[k].records };
    if (out.settings.draw !== 3) out.settings.draw = 1;
    if (!p.tutorial) {   // players who already have progress don't get the first-game tutorial
      const played = Object.keys(out.byMode.draw1.levels).length + Object.keys(out.byMode.draw3.levels).length > 0 || out.unlocked > 1;
      out.tutorial = { done: played, stage: played ? 'done' : 'intro' };
    }
    return out;
  }
  // Saves made before levels had ids only ever contained these five levels.
  const LEGACY_IDS = { 1: 'L001', 2: 'L002', 3: 'L003', 4: 'L004', 5: 'L005' };
  function pick(o, keys) { const r = {}; keys.forEach(k => { if (o[k] !== undefined) r[k] = o[k]; }); return r; }

  function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable: play continues in memory */ } }
  function safeDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  /* Safer saving: every save also refreshes a backup copy. If the main save ever fails to load,
     the backup is used, and the unreadable data is set aside (never overwritten) so it can be recovered. */
  const BACKUP_KEY = KEY + '.backup';
  function tryLoad(raw) { if (!raw) return null; const p = JSON.parse(raw); if (!p || typeof p !== 'object') throw new Error('bad save'); return migrate(p); }
  function load() {
    const raw = safeGet(KEY);
    try { const p = tryLoad(raw); if (p) return p; } catch (e) { safeSet(KEY + '.unreadable.' + Date.now(), raw); }
    try { const b = tryLoad(safeGet(BACKUP_KEY)); if (b) return b; } catch (e) {}
    return defaults();
  }
  function save(profile) {
    const json = JSON.stringify(profile);
    safeSet(KEY, json);
    safeSet(BACKUP_KEY, json);
  }
  /** Ask the browser to keep this site's data even when the device is low on space (granted for installed or often-used sites). */
  function askPersistent() { try { navigator.storage && navigator.storage.persist && navigator.storage.persist().catch(() => {}); } catch (e) {} }

  /* ---------- Backup codes: progress as text that can be copied, texted to someone, and pasted back ---------- */
  const CODE_PREFIX = 'SOLI1-';
  function b64(str) {
    if (typeof Buffer !== 'undefined') return Buffer.from(str, 'utf8').toString('base64');
    return btoa(String.fromCharCode(...new TextEncoder().encode(str)));
  }
  function unb64(s) {
    if (typeof Buffer !== 'undefined') return Buffer.from(s, 'base64').toString('utf8');
    return new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
  }
  function check(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } return (h % 46656).toString(36).toUpperCase().padStart(3, '0'); }
  const recIn = r => [r.bestScore || 0, r.stars || 0, Number.isFinite(r.fastestSeconds) ? r.fastestSeconds : null, Number.isFinite(r.fewestRounds) ? r.fewestRounds : null, r.completions || 0];
  const recOut = a => ({ bestScore: a[0], stars: a[1], fastestSeconds: a[2] == null ? Infinity : a[2], fewestRounds: a[3] == null ? Infinity : a[3], completions: a[4] });
  const modeRecIn = r => [r.highestScore, r.fastestSolve, r.fewestRounds, r.longestFastWinStreak, r.levelsCompleted];

  function exportCode(p) {
    const lv = m => Object.fromEntries(Object.entries(p.byMode[m].levels).map(([k, r]) => [k, recIn(r)]));
    const payload = JSON.stringify({ c: p.coins, u: p.unlocked, t: p.records.totalCoinsEarned || 0, d1: lv('draw1'), d3: lv('draw3'),
      r1: modeRecIn(p.byMode.draw1.records), r3: modeRecIn(p.byMode.draw3.records), o: p.owned, k: p.tutorial && p.tutorial.done ? 1 : 0 });
    const body = b64(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    return CODE_PREFIX + body + '.' + check(body);
  }
  /** Returns the progress stored in a code, or throws an Error with a friendly message. */
  function readCode(code) {
    const s = String(code || '').replace(/\s+/g, '');
    if (!s.startsWith(CODE_PREFIX)) throw new Error("That doesn't look like a SoliSolve backup code. It should start with SOLI1-");
    const [body, sum] = s.slice(CODE_PREFIX.length).split('.');
    if (!body || !sum || check(body) !== sum.toUpperCase()) throw new Error('This code seems incomplete or mistyped. Try copying the whole code again.');
    let d; try { d = JSON.parse(unb64(body.replace(/-/g, '+').replace(/_/g, '/'))); } catch (e) { throw new Error("This code couldn't be read. Try copying it again."); }
    if (typeof d !== 'object' || !(d.u >= 1)) throw new Error("This code couldn't be read. Try copying it again.");
    return d;
  }
  /** Merge a code into a profile. Only ever ADDS progress: best scores, more unlocked levels, more coins, more items. */
  function applyCode(p, code) {
    const d = readCode(code);
    p.unlocked = Math.max(p.unlocked || 1, d.u | 0);
    p.coins = Math.max(p.coins || 0, d.c | 0);
    p.records.totalCoinsEarned = Math.max(p.records.totalCoinsEarned || 0, d.t | 0);
    const minN = (a, b) => (a == null ? b : b == null ? a : Math.min(a, b));
    for (const [m, key, rk] of [['draw1', 'd1', 'r1'], ['draw3', 'd3', 'r3']]) {
      const mine = p.byMode[m].levels;
      Object.entries(d[key] || {}).forEach(([id, a]) => {
        const o = recOut(a), x = mine[id];
        mine[id] = !x ? o : { bestScore: Math.max(x.bestScore, o.bestScore), stars: Math.max(x.stars, o.stars), fastestSeconds: Math.min(x.fastestSeconds, o.fastestSeconds),
          fewestRounds: Math.min(x.fewestRounds, o.fewestRounds), completions: Math.max(x.completions, o.completions) };
      });
      const r = p.byMode[m].records, c = d[rk] || [];
      r.highestScore = Math.max(r.highestScore || 0, c[0] || 0); r.fastestSolve = minN(r.fastestSolve, c[1]); r.fewestRounds = minN(r.fewestRounds, c[2]);
      r.longestFastWinStreak = Math.max(r.longestFastWinStreak || 0, c[3] || 0); r.levelsCompleted = Object.keys(mine).length;
    }
    if (d.o) for (const t of ['tables', 'backs']) p.owned[t] = Array.from(new Set([...(p.owned[t] || []), ...((d.o[t]) || [])]));
    if (d.k || d.u > 1) p.tutorial = { done: true, stage: 'done' };
    return { unlocked: p.unlocked };
  }

  function loadSession() { try { return JSON.parse(safeGet(SESSION_KEY) || 'null'); } catch (e) { return null; } }
  function saveSession(s) {
    if (!s) return safeDel(SESSION_KEY);
    const copy = { ...s, sol: { ...s.sol, history: s.sol.history.slice(-25) } };
    safeSet(SESSION_KEY, JSON.stringify(copy, (k, v) => (v === Infinity ? '__inf' : v)));
  }
  function reviveSession(s) {
    if (!s) return null;
    s = JSON.parse(JSON.stringify(s), (k, v) => (v === '__inf' ? Infinity : v));
    if (!s.levelId && LEGACY_IDS[s.level]) s.levelId = LEGACY_IDS[s.level];   // in-progress game from before level ids
    if (s.sol && s.sol.draw === 1) s.sol.redeals = Infinity;                   // Draw 1 is now always unlimited passes
    return s;
  }

  function reset() { safeDel(KEY); safeDel(BACKUP_KEY); safeDel(SESSION_KEY); }

  root.Store = { load, save, loadSession: () => reviveSession(loadSession()), saveSession, reset, defaults, migrate, exportCode, readCode, applyCode, askPersistent };
  if (typeof module !== 'undefined') module.exports = root.Store;
})(typeof window !== 'undefined' ? window : globalThis);
