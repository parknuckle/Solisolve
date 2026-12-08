/* SoliSolve — local persistence. Data model kept flat so an online leaderboard can be added later. */
(function (root) {
  const KEY = 'solisolve.profile.v1';
  const SESSION_KEY = 'solisolve.session.v1';
  const C = root.SS_CONFIG;

  function defaults() {
    return {
      version: 1,
      coins: C.startingCoins,
      unlocked: 1,
      levels: {},              // n -> { bestScore, stars, fastestSeconds, fewestRounds, completions }
      records: { highestScore: 0, fastestSolve: null, fewestRounds: null, fastWinStreak: 0, longestFastWinStreak: 0, levelsCompleted: 0, totalCoinsEarned: 0 },
      owned: { tables: ['emerald'], backs: ['solisolve'] },
      selected: { table: 'emerald', back: 'solisolve' },
      settings: { testMode: false, deckRight: true },
    };
  }

  function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* storage unavailable: play continues in memory */ } }
  function safeDel(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function load() {
    const d = defaults();
    try {
      const p = JSON.parse(safeGet(KEY) || 'null');
      if (!p) return d;
      return { ...d, ...p, records: { ...d.records, ...p.records }, owned: { ...d.owned, ...p.owned }, selected: { ...d.selected, ...p.selected }, settings: { ...d.settings, ...p.settings } };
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
    return JSON.parse(JSON.stringify(s), (k, v) => (v === '__inf' ? Infinity : v));
  }

  function reset() { safeDel(KEY); safeDel(SESSION_KEY); }

  root.Store = { load, save, loadSession: () => reviveSession(loadSession()), saveSession, reset, defaults };
})(typeof window !== 'undefined' ? window : globalThis);
