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

  function load() {
    const d = defaults();
    try {
      const p = JSON.parse(safeGet(KEY) || 'null');
      if (!p) return d;
      return migrate(p);
    } catch (e) { return d; }
  }
  const save = profile => safeSet(KEY, JSON.stringify(profile));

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

  function reset() { safeDel(KEY); safeDel(SESSION_KEY); }

  root.Store = { load, save, loadSession: () => reviveSession(loadSession()), saveSession, reset, defaults, migrate };
  if (typeof module !== 'undefined') module.exports = root.Store;
})(typeof window !== 'undefined' ? window : globalThis);
