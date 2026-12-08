/* SoliSolve — Klondike engine. Pure logic, no DOM. */
(function (root) {
  const SUITS = ['S', 'H', 'D', 'C'];
  const RED = { H: true, D: true };

  function rng(seed) {             // mulberry32 — deterministic, testable
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rand) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  const isRed = c => !!RED[c.suit];

  function newGame(seed, opts) {
    opts = opts || {};
    const rand = rng(seed);
    const deck = [];
    for (const s of SUITS) for (let r = 1; r <= 13; r++) deck.push({ id: s + r, suit: s, rank: r, up: false });
    shuffle(deck, rand);
    const g = {
      seed, draw: opts.draw || 1,
      redeals: opts.redeals === undefined ? Infinity : opts.redeals,
      redealsUsed: 0,
      stock: [], waste: [], foundations: [[], [], [], []], tableau: [[], [], [], [], [], [], []],
      moves: 0, history: [],
    };
    for (let c = 0; c < 7; c++) {
      for (let k = 0; k <= c; k++) {
        const card = deck.pop();
        card.up = k === c;
        g.tableau[c].push(card);
      }
    }
    g.stock = deck.reverse(); // top of stock = last element
    g.stock.forEach(c => (c.up = false));
    return g;
  }

  function snapshot(g) {
    return JSON.stringify({ stock: g.stock, waste: g.waste, foundations: g.foundations, tableau: g.tableau, moves: g.moves, redealsUsed: g.redealsUsed });
  }
  function pushHistory(g) {
    g.history.push(snapshot(g));
    if (g.history.length > 300) g.history.shift();
  }
  function undo(g) {
    const s = g.history.pop();
    if (!s) return false;
    Object.assign(g, JSON.parse(s));
    g.moves += 1; // undo still counts as a move
    return true;
  }

  function canRedeal(g) { return g.redealsUsed < g.redeals; }

  /** Draw from stock, or recycle waste when stock is empty. Returns false if nothing happened. */
  function drawStock(g) {
    if (g.stock.length) {
      pushHistory(g);
      const n = Math.min(g.draw, g.stock.length);
      for (let i = 0; i < n; i++) { const c = g.stock.pop(); c.up = true; g.waste.push(c); }
      g.moves++;
      return true;
    }
    if (g.waste.length && canRedeal(g)) {
      pushHistory(g);
      g.stock = g.waste.reverse().map(c => ({ ...c, up: false }));
      g.waste = [];
      g.redealsUsed++;
      g.moves++;
      return true;
    }
    return false;
  }

  /** Source descriptor -> array of cards that would move. */
  function pickCards(g, src) {
    if (src.type === 'waste') return g.waste.length ? [g.waste[g.waste.length - 1]] : [];
    if (src.type === 'foundation') { const f = g.foundations[src.idx]; return f.length ? [f[f.length - 1]] : []; }
    if (src.type === 'tableau') {
      const col = g.tableau[src.col];
      if (src.index < 0 || src.index >= col.length || !col[src.index].up) return [];
      return col.slice(src.index);
    }
    return [];
  }

  function validRun(cards) {
    for (let i = 1; i < cards.length; i++) {
      const a = cards[i - 1], b = cards[i];
      if (!b.up || isRed(a) === isRed(b) || a.rank !== b.rank + 1) return false;
    }
    return true;
  }

  function canPlace(g, cards, dst) {
    if (!cards.length || !validRun(cards)) return false;
    const lead = cards[0];
    if (dst.type === 'foundation') {
      if (cards.length !== 1) return false;
      const f = g.foundations[dst.idx];
      if (!f.length) return lead.rank === 1;
      const top = f[f.length - 1];
      return top.suit === lead.suit && lead.rank === top.rank + 1;
    }
    if (dst.type === 'tableau') {
      const col = g.tableau[dst.col];
      if (!col.length) return lead.rank === 13;
      const top = col[col.length - 1];
      return top.up && isRed(top) !== isRed(lead) && top.rank === lead.rank + 1;
    }
    return false;
  }

  function samePile(src, dst) {
    return src.type === dst.type && ((src.type === 'tableau' && src.col === dst.col) || (src.type === 'foundation' && src.idx === dst.idx));
  }

  function move(g, src, dst) {
    if (samePile(src, dst)) return false;
    const cards = pickCards(g, src);
    if (!canPlace(g, cards, dst)) return false;
    pushHistory(g);
    // remove
    if (src.type === 'waste') g.waste.pop();
    else if (src.type === 'foundation') g.foundations[src.idx].pop();
    else g.tableau[src.col].splice(src.index);
    // add
    const target = dst.type === 'foundation' ? g.foundations[dst.idx] : g.tableau[dst.col];
    target.push(...cards);
    // flip newly exposed
    if (src.type === 'tableau') {
      const col = g.tableau[src.col];
      if (col.length && !col[col.length - 1].up) col[col.length - 1].up = true;
    }
    g.moves++;
    return true;
  }

  /** Best destination for a tap: foundation first, then a non-empty tableau, then an empty column. */
  function bestDestination(g, src) {
    const cards = pickCards(g, src);
    if (!cards.length) return null;
    if (cards.length === 1 && src.type !== 'foundation') {
      for (let i = 0; i < 4; i++) if (canPlace(g, cards, { type: 'foundation', idx: i })) return { type: 'foundation', idx: i };
    }
    let empty = null;
    for (let c = 0; c < 7; c++) {
      const dst = { type: 'tableau', col: c };
      if (samePile(src, dst) || !canPlace(g, cards, dst)) continue;
      if (g.tableau[c].length) return dst;
      // moving a king that already sits at the bottom of a column to another empty column is pointless
      if (!(src.type === 'tableau' && src.index === 0)) empty = empty || dst;
    }
    return empty;
  }

  /** All "useful" moves, ranked. Used for hints. */
  function findMoves(g) {
    const out = [];
    const srcs = [];
    if (g.waste.length) srcs.push({ type: 'waste' });
    g.tableau.forEach((col, c) => col.forEach((card, i) => { if (card.up) srcs.push({ type: 'tableau', col: c, index: i }); }));
    for (const src of srcs) {
      const cards = pickCards(g, src);
      if (!validRun(cards)) continue;
      if (cards.length === 1) for (let i = 0; i < 4; i++) {
        const dst = { type: 'foundation', idx: i };
        if (canPlace(g, cards, dst)) out.push({ src, dst, score: 100 });
      }
      for (let c = 0; c < 7; c++) {
        const dst = { type: 'tableau', col: c };
        if (samePile(src, dst) || !canPlace(g, cards, dst)) continue;
        let score = 10;
        if (src.type === 'tableau') {
          const below = g.tableau[src.col][src.index - 1];
          if (below && !below.up) score = 80;          // uncovers a face-down card
          else if (src.index === 0) score = g.tableau[c].length ? 5 : -1; // pointless shuffles
          else score = 3;
        } else score = 50;                               // waste to tableau
        if (score > 0) out.push({ src, dst, score });
      }
    }
    out.sort((a, b) => b.score - a.score);
    return out;
  }

  const isWon = g => g.foundations.every(f => f.length === 13);
  const canAutoFinish = g => !g.stock.length && !g.waste.length && g.tableau.every(col => col.every(c => c.up)) && !isWon(g);

  /** One automatic step toward the foundations. Returns true if a card moved. */
  function autoStep(g) {
    let best = null;
    g.tableau.forEach((col, c) => {
      if (!col.length) return;
      const card = col[col.length - 1];
      for (let i = 0; i < 4; i++) {
        if (canPlace(g, [card], { type: 'foundation', idx: i }) && (!best || card.rank < best.rank)) best = { rank: card.rank, src: { type: 'tableau', col: c, index: col.length - 1 }, dst: { type: 'foundation', idx: i } };
      }
    });
    return best ? move(g, best.src, best.dst) : false;
  }

  /** Test helper: put every card on the foundations. */
  function forceWin(g) {
    pushHistory(g);
    g.stock = []; g.waste = []; g.tableau = [[], [], [], [], [], [], []];
    g.foundations = SUITS.map(s => Array.from({ length: 13 }, (_, i) => ({ id: s + (i + 1), suit: s, rank: i + 1, up: true })));
  }

  const API = { SUITS, rng, shuffle, isRed, newGame, drawStock, pickCards, canPlace, move, undo, bestDestination, findMoves, isWon, canAutoFinish, autoStep, canRedeal, forceWin };
  root.Solitaire = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);

/* ---- Deal difficulty: a simple greedy player. If it can win a deal without
   any clever play, the deal is "easy" and suits the starter levels. ---- */
(function (root) {
  const S = root.Solitaire;
  function greedyWins(seed, opts) {
    const g = S.newGame(seed, opts);
    let sinceProgress = 0;
    for (let step = 0; step < 3000; step++) {
      if (S.isWon(g)) return true;
      const m = S.findMoves(g).find(x => x.score >= 50);
      if (m) { S.move(g, m.src, m.dst); sinceProgress = 0; continue; }
      if (sinceProgress > g.stock.length + g.waste.length + 1) return false;
      if (!S.drawStock(g)) return false;
      sinceProgress++;
    }
    return false;
  }
  /** Find a seed whose deal the greedy player can win. Falls back to any deal after maxTries. */
  function easySeed(startSeed, opts, maxTries) {
    let s = startSeed >>> 0;
    for (let i = 0; i < (maxTries || 400); i++, s = (s + 0x9E3779B9) >>> 0) if (greedyWins(s, opts)) return s;
    return startSeed >>> 0;
  }
  S.greedyWins = greedyWins; S.easySeed = easySeed;
})(typeof window !== 'undefined' ? window : globalThis);
