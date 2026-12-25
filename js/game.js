/* SoliSolve — game controller: screens, rendering, input, rewards, scoring, shop. */
(function () {
  const SFX = (n, d) => window.Sound && window.Sound.play(n, d);
  const TUT = e => window.Tutorial && window.Tutorial.notify(e);
  const V = window.Solver;
  const C = window.SS_CONFIG, S = window.Solitaire, P = window.Phrase, Cards = window.Cards, Store = window.Store;
  const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
  const board = $('#board'), track = $('#track');

  let profile = Store.load();
  let session = Store.loadSession();
  if (session) {
    const lv = C.levels.find(l => l.id === session.levelId);
    if (lv) session.level = lv.n; else session = null;   // level removed or invalid: drop the stale game
    if (session && session.freeHints === undefined) session.freeHints = C.freeHintsPerDeal;   // games saved before free hints existed
  }
  let cardEls = {}, locById = {}, posById = {};
  let L = null;               // current layout
  let drag = null, autoTimer = null, modalKind = null;

  /* ---------------- helpers ---------------- */
  const levelCfg = () => C.levels.find(l => l.id === session.levelId);
  const fmt = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const roundsUsed = () => session.dealsPlayed + (session.sol.moves > 0 && !session.dealWon ? 1 : 0);
  const save = () => { Store.save(profile); Store.saveSession(session); };
  const modeOf = d => (d === 3 ? 'draw3' : 'draw1');
  const prefMode = () => modeOf(profile.settings.draw);
  // A level is recorded as Draw 3 only if every deal in it was Draw 3; any Draw 1 deal files it under Draw 1.
  const sessionMode = () => modeOf((session.modesUsed || [session.sol.draw]).includes(1) ? 1 : 3);
  const levelRec = (lv, mode) => profile.byMode[mode || prefMode()].levels[lv.id];

  function toast(msg, ms) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms || 2200);
  }
  function addCoins(n) {
    profile.coins += n; if (n > 0) profile.records.totalCoinsEarned += n;
    Store.save(profile); updateCoins(true);
  }
  function spend(n) {
    if (profile.coins < n) { toast(`Not enough coins — you need ${n}.`); return false; }
    profile.coins -= n; Store.save(profile); updateCoins(true); return true;
  }
  function updateCoins(bump) {
    $$('[data-coins]').forEach(e => (e.textContent = profile.coins.toLocaleString()));
    if (bump) $$('.coin-pill').forEach(p => { p.classList.remove('bump'); void p.offsetWidth; p.classList.add('bump'); });
  }
  function applyCosmetics() { document.body.className = `table-${profile.selected.table} back-${profile.selected.back}`; }
  function confetti() {
    const colors = ['#f6d06b', '#ffe7a0', '#6e2fae', '#22935f', '#fbf5e6', '#b3141f'];
    for (let i = 0; i < 70; i++) {
      const d = document.createElement('div'); d.className = 'confetti';
      d.style.left = Math.random() * 100 + 'vw'; d.style.background = colors[i % colors.length];
      d.style.animationDuration = 1.8 + Math.random() * 1.8 + 's'; d.style.animationDelay = Math.random() * .4 + 's';
      document.body.appendChild(d); setTimeout(() => d.remove(), 4200);
    }
  }

  /* ---------------- modal ---------------- */
  function openModal(html, opts) {
    opts = opts || {};
    modalKind = opts.kind || 'info';
    const box = $('#modalBox'); box.className = 'modal' + (opts.wide ? ' wide' : '');
    box.innerHTML = html; $('#modal').hidden = false;
    return box;
  }
  function closeModal() { $('#modal').hidden = true; $('#modalBox').innerHTML = ''; modalKind = null; }
  $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && ['info', 'shop', 'settings', 'scores'].includes(modalKind)) closeModal(); });
  function confirmBox(title, text, yesLabel, onYes) {
    const box = openModal(`<h2>${title}</h2><p>${text}</p><div class="actions"><button class="btn btn-purple" data-x="no">Cancel</button><button class="btn btn-green" data-x="yes">${yesLabel}</button></div>`, { kind: 'confirm' });
    box.querySelector('[data-x=no]').onclick = closeModal;
    box.querySelector('[data-x=yes]').onclick = () => { closeModal(); onYes(); };
  }

  /* ---------------- screens ---------------- */
  function show(id) {
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    if (id === 'menu') refreshMenu();
    if (id === 'levels') renderLevels();
    if (id === 'game') requestAnimationFrame(() => { measure(); render(true); syncHUD(); renderPhrase(); });
  }
  function refreshMenu() {
    updateCoins();
    const btn = $('#continueBtn');
    btn.hidden = !session; if (session) btn.textContent = `Continue Level ${session.level}`;
  }
  function renderLevels() {
    updateCoins();
    prefetchFor(Math.min(profile.unlocked, C.levels.length));
    $('#levelsMode').textContent = `Showing your Draw ${profile.settings.draw} records · change in Settings`;
    const grid = $('#levelGrid');
    grid.innerHTML = C.levels.map(lv => {
      const rec = levelRec(lv), locked = lv.n > profile.unlocked;
      const stars = rec ? '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars) : '☆☆☆';
      const hard = C.difficultyFor(lv) === 'hard';
      return `<button class="level-card${locked ? ' locked' : ''}${hard ? ' is-hard' : ''}" data-level="${lv.n}" ${locked ? 'disabled' : ''}>
        <span class="ln">${locked ? '🔒&#xFE0E;' : lv.n}</span><span class="lc">${lv.category}</span><span class="le">${lv.environment}</span>
        <span class="diff diff-${C.difficultyFor(lv)}">${hard ? '★ HARD' : C.difficultyLabel(C.difficultyFor(lv))}</span>
        <span class="ls">${stars}</span><span class="lb">${rec ? 'Best ' + rec.bestScore.toLocaleString() : (session && session.level === lv.n ? 'In progress' : '&nbsp;')}</span></button>`;
    }).join('') + `<div class="level-card soon"><span class="ln">${C.levels.length + 1}+</span><span class="lc">More levels</span><span class="le">Coming soon</span></div>`;
  }
  $('#levelGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-level]'); if (!b || b.disabled) return;
    const n = +b.dataset.level;
    if (session && session.level === n) return show('game');
    if (session) confirmBox('Start a new level?', `Your Level ${session.level} progress will be lost.`, 'Start Level ' + n, () => startLevel(n));
    else startLevel(n);
  });

  /* ---------------- level / deal lifecycle ---------------- */
  /* ---------------- winnable deals ---------------- */
  // Deals are checked in a background worker; the next deal is prepared while you play.
  const Deals = (() => {
    let worker = null, nextId = 0, cache = null;
    const waiting = new Map();
    const local = (msg) => ({ id: msg.id, ...window.DealGen.find(msg.startSeed, msg.opts, msg.quality) });
    try {
      worker = new Worker('js/dealworker.js');
      worker.onmessage = e => { const f = waiting.get(e.data.id); if (f) { waiting.delete(e.data.id); f(e.data); } };
      worker.onerror = () => { worker = null; waiting.forEach((f, id) => f(local(f.msg))); waiting.clear(); };
    } catch (e) { worker = null; }
    function request(opts, quality) {
      const msg = { id: ++nextId, startSeed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0, opts, quality };
      if (!worker) return new Promise(res => setTimeout(() => res(local(msg)), 30));
      return new Promise(res => { res.msg = msg; waiting.set(msg.id, res); worker.postMessage(msg); });
    }
    const key = (o, q) => `${o.draw}|${o.redeals}|${q}`;
    return {
      prefetch(opts, quality) { if (!cache || cache.key !== key(opts, quality)) cache = { key: key(opts, quality), p: request(opts, quality) }; },
      take(opts, quality) { const p = cache && cache.key === key(opts, quality) ? cache.p : request(opts, quality); cache = null; return p; },
    };
  })();
  const dealOpts = level => { const draw = profile.settings.draw === 3 ? 3 : 1; return { draw, redeals: draw === 1 ? Infinity : C.tierFor(level).draw3Redeals }; };
  const prefetchFor = level => Deals.prefetch(dealOpts(level), C.difficultyFor(level));

  /** Get a checked-winnable deal (or the exact deal to replay). Shows "Shuffling…" only if it takes a moment. */
  async function getDeal(level, replay) {
    if (replay) return { seed: replay.seed, opts: { draw: replay.draw, redeals: replay.redeals }, quality: 'replay' };
    const opts = dealOpts(level), q = C.difficultyFor(level);
    const t = setTimeout(() => ($('#shuffling').hidden = false), 250);
    const r = await Deals.take(opts, q);
    clearTimeout(t); $('#shuffling').hidden = true;
    return { seed: r.seed, opts, quality: r.quality };
  }

  let starting = false;
  async function startLevel(n) {
    if (starting) return; starting = true;
    try {
      const d = await getDeal(n);
      session = { level: n, levelId: C.levels[n - 1].id, phrase: { revealed: [], eliminated: [] }, dealsPlayed: 0, wins: 0, jokers: 0, pendingRewards: 0,
        levelSeconds: 0, roundSeconds: 0, dealWon: false, helpUsed: false, letterBought: false, clueBought: false, hintOk: false,
        wrongGuesses: 0, rewardSeq: 0, pendingAnim: null, view: 'sol' };
      freshDeal(d);
      track.classList.remove('show-board');
      show('game');
      save(); checkStuck();
      if (C.difficultyFor(n) === 'hard') {
        openModal(`<h2>★ Hard Level ★</h2><p>Level ${n} deals a tougher game of solitaire. It can always be won, but it takes some careful play.</p>
          <p>Your free hint and the free new deal when you're stuck still help.</p><div class="actions"><button class="btn btn-green" data-x="ok">Let's Go</button></div>`, { kind: 'info' })
          .querySelector('[data-x=ok]').onclick = closeModal;
      } else toast(`Level ${n} · ${C.difficultyLabel(C.difficultyFor(n))}`);
      if (window.Tutorial && profile.tutorial && !profile.tutorial.done && (n === 1 || profile.tutorial.stage === 'intro')) setTimeout(() => Tutorial.start(), 900);
    } finally { starting = false; }
  }
  function freshDeal(d) {
    const { seed, opts } = d, draw = opts.draw;
    session.dealQuality = d.quality;
    prefetchFor(session.level);
    session.freeHints = C.freeHintsPerDeal;
    session.stuck = false; session.stuckShownAt = -1; session.stuckDismissed = false; $('#stuckPanel').hidden = true;
    session.sol = S.newGame(seed, opts);
    session.modesUsed = Array.from(new Set([...(session.modesUsed || []), draw]));
    session.dealSeed = seed; session.roundSeconds = 0; session.dealWon = false;
    SFX('shuffle');
    Object.values(cardEls).forEach(el => el.remove()); cardEls = {};
    $('#dealWon').hidden = true;
  }
  let dealing = false;
  async function nextDeal(opts) {
    if (!session || dealing) return;
    if (session.pendingRewards > 0) { toast('Choose your letter card first!'); return openReward(); }
    const s = session;
    dealing = true;
    let d; try { d = await getDeal(s.level, opts && opts.replay); } finally { dealing = false; }
    if (session !== s) return;   // player left the level while shuffling
    const free = opts && opts.free;
    if (!session.dealWon) logDeal((opts && opts.logAs) || (free ? 'stuck' : session.sol.moves > 0 ? 'abandoned' : 'skipped'));
    if (session.sol.moves > 0 && !session.dealWon && !free) session.dealsPlayed++;
    stopAuto(); freshDeal(d); render(true); syncHUD(); save(); checkStuck();
  }

  /* ---------------- deal recording ---------------- */
  // Deal ID = draw mode, pass limit (U = unlimited) and shuffle seed. Enough to rebuild the exact deal.
  const dealId = g => `${g.draw}-${g.redeals === Infinity ? 'U' : g.redeals}-${g.seed}`;
  function parseDealId(id) {
    const m = String(id || '').trim().match(/^([13])-(U|\d+)-(\d+)$/i);
    return m ? { draw: +m[1], redeals: m[2].toUpperCase() === 'U' ? Infinity : +m[2], seed: +m[3] >>> 0 } : null;
  }
  function logDeal(result) {
    if (!session) return;
    const g = session.sol;
    profile.dealLog = [{ id: dealId(g), level: levelCfg().id, checked: session.dealQuality || 'unknown', result, moves: g.moves, seconds: session.roundSeconds, at: new Date().toISOString() }, ...(profile.dealLog || [])].slice(0, 50);
    Store.save(profile);
  }

  /* ---------------- stuck detection ---------------- */
  let stuckTimer = null;
  function checkStuck() {
    clearTimeout(stuckTimer);
    if (!session || session.dealWon) return;
    stuckTimer = setTimeout(() => {
      if (!session || session.dealWon || autoTimer || drag) return;
      const r = V.findProgress(session.sol, 30000);
      session.stuck = r.status === 'stuck';
      if (session.stuck && !session.stuckDismissed && session.stuckShownAt !== session.sol.moves) { session.stuckShownAt = session.sol.moves; $('#stuckPanel').hidden = false; SFX('miss'); }
      if (!session.stuck) $('#stuckPanel').hidden = true;
    }, 120);
  }

  /* ---------------- solitaire layout & render ---------------- */
  function measure() {
    const W = board.clientWidth, H = board.clientHeight;
    if (!W || !H) return false;
    const pad = W < 520 ? 6 : 14;
    const gap = Math.max(3, Math.round(W * 0.012));
    const byW = (W - 2 * pad - 6 * gap) / 7;
    const byH = (H - 2 * pad - gap * 2) / (1.4 * 2 + 0.36 * 1.4 * 4);
    const cw = Math.floor(Math.min(byW, byH, 118));
    const ch = Math.round(cw * 1.4);
    const x0 = Math.round((W - (7 * cw + 6 * gap)) / 2);
    const right = profile.settings.deckRight;
    L = { W, H, pad, gap, cw, ch, compact: cw < 66, colX: i => x0 + i * (cw + gap), topY: pad, tabY: pad + ch + Math.max(10, gap * 2), bottom: H - pad,
      stockCol: right ? 6 : 0, wasteCol: right ? 5 : 1, fCol: i => (right ? i : 3 + i), wasteDir: right ? -1 : 1 };
    board.style.setProperty('--cw', cw + 'px'); board.style.setProperty('--ch', ch + 'px');
    board.classList.toggle('compact', L.compact);
    return true;
  }

  function render(dealAnim) {
    if (!session || !L) return;
    const g = session.sol;
    // slots
    let slots = board.querySelector('.slots');
    if (!slots) { slots = document.createElement('div'); slots.className = 'slots'; board.prepend(slots); }
    const stockMark = g.stock.length ? '' : (g.waste.length && S.canRedeal(g) ? '↻' : '');
    let sh = `<div class="slot stock" data-slot="stock" style="transform:translate(${L.colX(L.stockCol)}px,${L.topY}px)">${stockMark}</div>`;
    for (let i = 0; i < 4; i++) sh += `<div class="slot" data-slot="f${i}" style="transform:translate(${L.colX(L.fCol(i))}px,${L.topY}px)">A</div>`;
    for (let c = 0; c < 7; c++) sh += `<div class="slot" data-slot="t${c}" style="transform:translate(${L.colX(c)}px,${L.tabY}px)">K</div>`;
    slots.innerHTML = sh;

    locById = {}; posById = {};
    const place = [];
    g.stock.forEach((c, i) => place.push([c, L.colX(L.stockCol), L.topY, 10 + i, { type: 'stock' }]));
    const wv = g.draw === 3 ? 3 : 1;
    g.waste.forEach((c, i) => {
      const k = Math.max(0, i - (g.waste.length - wv));
      // Fan always opens left-to-right so the ranks of the cards underneath stay readable;
      // with the deck on the right, the fan ends at the waste column instead of starting there.
      const vis = Math.min(g.waste.length, wv), slot = L.wasteDir < 0 ? k - (vis - 1) : k;
      place.push([c, L.colX(L.wasteCol) + (wv > 1 ? slot * L.cw * 0.24 : 0), L.topY, 100 + i, { type: 'waste', top: i === g.waste.length - 1 }]);
    });
    g.foundations.forEach((f, fi) => f.forEach((c, i) => place.push([c, L.colX(L.fCol(fi)), L.topY, 200 + i, { type: 'foundation', idx: fi, top: i === f.length - 1 }])));
    g.tableau.forEach((col, ci) => {
      let d = L.ch * (L.compact ? 0.12 : 0.13), u = L.ch * (L.compact ? 0.31 : 0.27);
      const nd = col.slice(0, -1).filter(c => !c.up).length, nu = Math.max(0, col.length - 1 - nd);
      const need = nd * d + nu * u, avail = L.bottom - L.tabY - L.ch;
      if (need > avail && need > 0) { const f = avail / need; d *= f; u *= f; }
      let y = L.tabY;
      col.forEach((c, i) => { place.push([c, L.colX(ci), Math.round(y), 300 + i, { type: 'tableau', col: ci, index: i }]); y += c.up ? u : d; });
    });

    const fresh = [];
    for (const [card, x, y, z, loc] of place) {
      let el = cardEls[card.id];
      const t = `translate(${x}px,${y}px)`;
      if (!el) {
        el = Cards.makeCardEl(card); cardEls[card.id] = el;
        el.classList.toggle('up', card.up);
        if (dealAnim) { el.style.transition = 'none'; el.style.transform = `translate(${L.colX(L.stockCol)}px,${L.topY}px)`; fresh.push([el, t, loc.type === 'tableau']); }
        board.appendChild(el);
      }
      el.classList.toggle('up', card.up);
      el.classList.remove('dragging', 'hint-glow');
      el.style.zIndex = z;
      if (!fresh.length || fresh[fresh.length - 1][0] !== el) el.style.transform = t;
      locById[card.id] = loc; posById[card.id] = { x, y };
    }
    if (fresh.length) {
      void board.offsetWidth;
      let k = 0;
      fresh.forEach(([el, t, tab]) => { el.style.transition = ''; if (tab) el.style.transitionDelay = (k++ * 28) + 'ms'; el.style.transform = t; });
      setTimeout(() => fresh.forEach(([el]) => (el.style.transitionDelay = '')), 1600);
    }
    $('#moves').textContent = g.moves;
  }

  /* ---------------- input: drag + tap ---------------- */
  function srcFromLoc(loc) {
    if (loc.type === 'waste') return loc.top ? { type: 'waste' } : null;
    if (loc.type === 'foundation') return loc.top ? { type: 'foundation', idx: loc.idx } : null;
    if (loc.type === 'tableau') return { type: 'tableau', col: loc.col, index: loc.index };
    return null;
  }
  board.addEventListener('pointerdown', e => {
    if (!session || session.dealWon || autoTimer || drag) return;
    const cardEl = e.target.closest('.card'), slot = e.target.closest('.slot');
    if (cardEl) {
      const loc = locById[cardEl.dataset.id];
      if (!loc) return;
      if (loc.type === 'stock') return doDraw();
      const src = srcFromLoc(loc); if (!src) return;
      const cards = S.pickCards(session.sol, src); if (!cards.length) return;
      e.preventDefault();
      drag = { src, ids: cards.map(c => c.id), x0: e.clientX, y0: e.clientY, moved: false };
      try { board.setPointerCapture(e.pointerId); } catch (err) {}
    } else if (slot && slot.dataset.slot === 'stock') doDraw();
  });
  board.addEventListener('pointermove', e => {
    if (!drag) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    drag.moved = true; drag.dx = dx; drag.dy = dy;
    drag.ids.forEach((id, i) => {
      const el = cardEls[id], p = posById[id];
      el.classList.add('dragging'); el.style.zIndex = 1000 + i;
      el.style.transform = `translate(${p.x + dx}px,${p.y + dy}px)`;
    });
  });
  const endDrag = e => {
    if (!drag) return;
    const d = drag; drag = null;
    if (e.type === 'pointercancel') return render();
    if (!d.moved) return tapMove(d.src, d.ids);
    dropMove(d);
  };
  board.addEventListener('pointerup', endDrag);
  board.addEventListener('pointercancel', endDrag);

  function tapMove(src, ids) {
    const g = session.sol, dst = S.bestDestination(g, src);
    if (dst && S.move(g, src, dst)) { SFX(dst.type === 'foundation' ? 'foundation' : 'place'); TUT('move'); return afterMove(); }
    shake(ids);
  }
  function dropMove(d) {
    const g = session.sol, p = posById[d.ids[0]];
    const cx = p.x + d.dx + L.cw / 2, cy = p.y + d.dy + L.ch / 2;
    const cands = [];
    if (cy < L.tabY + L.ch * 0.3 && d.ids.length === 1) for (let i = 0; i < 4; i++) cands.push({ dst: { type: 'foundation', idx: i }, dist: Math.abs(cx - (L.colX(L.fCol(i)) + L.cw / 2)) });
    if (cy > L.topY + L.ch * 0.6) for (let c = 0; c < 7; c++) cands.push({ dst: { type: 'tableau', col: c }, dist: Math.abs(cx - (L.colX(c) + L.cw / 2)) });
    cands.sort((a, b) => a.dist - b.dist);
    for (const c of cands) {
      if (c.dist > L.cw * 1.1) break;
      if (S.move(g, d.src, c.dst)) { SFX(c.dst.type === 'foundation' ? 'foundation' : 'place'); TUT('move'); return afterMove(); }
    }
    SFX('thud'); render();
  }
  function shake(ids) {
    SFX('thud');
    (ids || []).forEach(id => { const el = cardEls[id]; if (!el) return; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); });
  }
  function doDraw() {
    if (!session || session.dealWon || autoTimer) return;
    const recycling = !session.sol.stock.length;
    if (S.drawStock(session.sol)) { SFX(recycling ? 'recycle' : 'draw'); TUT('draw'); return afterMove(); }
    if (!session.sol.stock.length && session.sol.waste.length) toast('No passes left through the stock on this level (Draw 3).');
  }
  function afterMove() {
    render(); save();
    const g = session.sol;
    if (S.isWon(g)) return onDealWon();
    if (S.canAutoFinish(g)) return startAuto();
    checkStuck();
  }
  function startAuto() {
    if (autoTimer) return;
    autoTimer = setInterval(() => {
      const g = session && session.sol;
      if (!g || !S.autoStep(g)) return stopAuto();
      SFX('foundation'); render();
      if (S.isWon(g)) { stopAuto(); save(); onDealWon(); }
    }, 110);
  }
  function stopAuto() { clearInterval(autoTimer); autoTimer = null; }

  /* ---------------- winning a deal ---------------- */
  function onDealWon() {
    if (session.dealWon) return;
    const lv = levelCfg();
    logDeal('won'); $('#stuckPanel').hidden = true;
    session.dealWon = true; session.dealsPlayed++; session.wins++; session.pendingRewards++;
    addCoins(C.coins.winSolitaire);
    const fast = session.roundSeconds <= C.jokerThreshold(lv.n);
    const r = profile.byMode[modeOf(session.sol.draw)].records;
    if (fast) {
      session.pendingJoker = true; r.fastWinStreak++;
      r.longestFastWinStreak = Math.max(r.longestFastWinStreak, r.fastWinStreak);
      if (r.fastWinStreak % C.coins.streakLength === 0) { addCoins(C.coins.fastWinStreak); setTimeout(() => toast(`${C.coins.streakLength} fast wins in a row! +${C.coins.fastWinStreak} coins`), 2600); }
    } else r.fastWinStreak = 0;
    save(); syncHUD(); confetti(); SFX('win');
    toast(fast ? `Fast win in ${fmt(session.roundSeconds)}! +${C.coins.winSolitaire} coins — a Joker joins your reward cards` : `Deal won! +${C.coins.winSolitaire} coins`, 2600);
    showDealWon();
    setTimeout(() => { if (session && session.pendingRewards > 0 && !modalKind) openReward(); }, 1100);
  }
  function showDealWon() {
    $('#dealWon').hidden = !session.dealWon;
    $('#claimBtn').hidden = !(session.pendingRewards > 0);
  }

  /* ---------------- letter rewards ---------------- */
  function openReward() {
    if (!session || session.pendingRewards <= 0) return;
    const lv = levelCfg(), tier = C.tierFor(lv.n), ph = session.phrase;
    if (P.isFullyRevealed(lv.phrase, ph.revealed)) {
      session.pendingRewards = 0; save(); showDealWon();
      const box = openModal(`<h2>Every letter is showing!</h2><p>Head to the Phrase Board and solve it.</p><div class="actions"><button class="btn btn-green" data-x="b">Phrase Board</button></div>`, { kind: 'reward' });
      box.querySelector('[data-x=b]').onclick = () => { closeModal(); toBoard(); };
      return;
    }
    const seed = (session.dealSeed ^ Math.imul(session.rewardSeq + 1, 2654435761)) >>> 0;
    const bp = C.beginnerProtection, protectedFan = bp.levelIds.includes(lv.id) && session.rewardSeq < bp.rewards;
    const choices = P.generateChoices(lv.phrase, ph.revealed, ph.eliminated, tier.choices, seed, { allCorrect: protectedFan });
    const joker = !!session.pendingJoker;
    if (joker) choices.push({ joker: true });   // 4th card, dealt face-up
    const nGood = choices.filter(c => c.inPhrase).length, nBad = choices.filter(c => c.letter && !c.inPhrase).length;
    const cardsWord = joker ? 'face-down cards' : 'cards';
    const rule = nGood && nBad ? `${nGood === 1 ? 'One' : nGood === 2 ? 'Two' : nGood} of the ${cardsWord} ${nGood === 1 ? 'holds a letter' : 'hold letters'} in the phrase, ${nBad === 1 ? 'one does not' : nBad + ' do not'}.`
      : `${protectedFan ? '<b>Beginner bonus:</b> e' : 'E'}very ${joker ? 'face-down ' : ''}card here holds a letter in the phrase.`;
    const box = openModal(`<h2>Choose a Card</h2><p>${rule}${joker ? ' Or take the face-up <b>Joker</b> — it always reveals a letter.' : ''}</p>
      <div class="reward-stage" id="stage"></div><p class="msg" id="rmsg">&nbsp;</p><div class="actions" id="racts"></div>`, { kind: 'reward', wide: true });
    const stage = box.querySelector('#stage');
    const els = choices.map((ch, i) => {
      const el = Cards.rewardCardEl(ch);
      const mid = (choices.length - 1) / 2, rot = (i - mid) * 7;
      el.style.setProperty('--rot', rot + 'deg');
      el.style.transform = `translateX(${(mid - i) * 100}%) rotate(0deg)`; el.classList.add('dealing');
      stage.appendChild(el);
      el.onclick = () => chooseReward(ch, el, els);
      return el;
    });
    SFX('deal'); TUT('rewardOpen');
    requestAnimationFrame(() => requestAnimationFrame(() => els.forEach((el, i) => {
      el.style.transitionDelay = i * 90 + 'ms'; el.classList.remove('dealing');
      el.style.transform = `rotate(var(--rot)) translateY(${Math.abs(parseFloat(el.style.getPropertyValue('--rot'))) * 1.2}px)`;
      setTimeout(() => (el.style.transitionDelay = ''), 900);
    })));
  }

  function chooseReward(choice, el, els) {
    if (el.classList.contains('locked')) return;
    els.forEach(e => e.classList.add('locked'));
    session.pendingRewards--; session.rewardSeq++; session.pendingJoker = false; TUT('rewardPicked');
    el.style.transform = 'translateY(-14px) scale(1.06)';
    el.classList.add('flipped', 'chosen');
    els.forEach(e => { if (e !== el) e.classList.add('dim'); });
    const lv = levelCfg(), msg = $('#rmsg');
    SFX('flip');
    if (choice.joker) {
      const jr = useJoker(); SFX(jr ? 'reward' : 'tile', 0.35);
      setTimeout(() => {
        msg.innerHTML = jr ? `The Joker reveals <b>${jr.letter}</b> — it appears ${jr.count === 1 ? 'once' : jr.count + ' times'}!` : 'Every letter is already showing — go solve it!';
        rewardActions();
      }, 650);
      return;
    }
    const res = P.applyLetter(session.phrase, lv.phrase, choice.letter);
    if (res.inPhrase) session.pendingAnim = choice.letter;
    SFX(res.inPhrase ? 'reward' : 'miss', 0.45);
    save(); syncHUD();
    setTimeout(() => {
      msg.innerHTML = res.inPhrase ? `<b>${choice.letter}</b> appears ${res.count === 1 ? 'once' : res.count + ' times'} in the phrase!` : `No <b>${choice.letter}</b> in the phrase — it's been eliminated.`;
      rewardActions();
    }, 650);
  }
  function rewardActions() {
    const acts = $('#racts'); if (!acts) return;
    acts.innerHTML = `<button class="btn btn-green" data-x="board">View Phrase Board</button><button class="btn btn-purple" data-x="deal">Deal Next Game</button>`;
    acts.querySelector('[data-x=board]').onclick = () => { closeModal(); showDealWon(); toBoard(); };
    acts.querySelector('[data-x=deal]').onclick = () => { closeModal(); TUT('dealNext'); nextDeal(); };
    TUT('rewardActions');
  }
  /** Joker effect: reveal one random correct, unrevealed, non-eliminated letter. No choice, no list. */
  function useJoker() {
    const lv = levelCfg(), ph = session.phrase;
    const seed = (session.dealSeed ^ Math.imul(session.rewardSeq + 7, 0x85EBCA6B) ^ Math.floor(Math.random() * 1e9)) >>> 0;
    const letter = P.jokerLetter(lv.phrase, ph.revealed, ph.eliminated, seed);
    if (!letter) { save(); syncHUD(); return null; }
    const res = P.applyLetter(ph, lv.phrase, letter);
    session.pendingAnim = letter; save(); syncHUD();
    return { letter, count: res.count };
  }
  /** Phrase Board "Use Joker" button: spends a held Joker. Never spends one if nothing is left to reveal. */
  function useHeldJoker() {
    if (!session || session.jokers <= 0) return;
    if (P.isFullyRevealed(levelCfg().phrase, session.phrase.revealed)) return toast('Every letter is already showing — solve it!');
    session.jokers--;
    const jr = useJoker();
    toast(`The Joker reveals ${jr.letter}!`);
    toBoard();
  }

  /** Letter picker for the "Choose a Letter" shop purchase. Only offers unrevealed phrase letters. */
  function openLetterPicker(mode, after) {
    const lv = levelCfg(), letters = P.unrevealed(lv.phrase, session.phrase.revealed);
    if (!letters.length) { toast('Every letter is already revealed.'); return; }
    const title = 'Choose a Letter';
    const box = openModal(`<h2>${title}</h2><p>These letters are hidden in the phrase. Pick one to reveal every copy of it.</p>
      <div class="letter-picker">${letters.map(l => `<button data-l="${l}">${l}</button>`).join('')}</div>
      <div class="actions"><button class="btn btn-purple" data-x="cancel">Cancel</button></div>`, { kind: 'picker' });
    box.querySelectorAll('[data-l]').forEach(b => b.onclick = () => {
      const l = b.dataset.l;
      if (mode === 'buy') { if (!spend(C.prices.chooseLetter)) return; session.letterBought = true; session.helpUsed = true; }
      P.applyLetter(session.phrase, lv.phrase, l);
      session.pendingAnim = l;
      save(); syncHUD(); closeModal();
      if (after) after(); else toBoard();
    });
    const c = box.querySelector('[data-x=cancel]'); if (c) c.onclick = closeModal;
  }

  /* ---------------- views ---------------- */
  function toBoard() {
    if (!session) return;
    session.view = 'board'; track.classList.add('show-board'); TUT('boardShown');
    renderPhrase();
    if (session.pendingAnim) { const a = session.pendingAnim; session.pendingAnim = null; save(); setTimeout(() => renderPhrase(a), 380); }
  }
  function toSol() { if (!session) return; if (solving()) closeSolve(); session.view = 'sol'; track.classList.remove('show-board'); }

  /** Shrink text until it fits its box (long categories on small phones). Ellipsis only as a last resort. */
  function fitText(el, minPx) {
    if (!el || !el.clientWidth) return;
    el.style.fontSize = '';
    let size = parseFloat(getComputedStyle(el).fontSize);
    while (el.scrollWidth > el.clientWidth + 1 && size > minPx) { size -= 1; el.style.fontSize = size + 'px'; }
  }

  function syncHUD() {
    if (!session) return;
    const lv = levelCfg();
    $$('[data-level-label]').forEach(e => (e.textContent = 'Level ' + lv.n));
    $$('[data-draw]').forEach(e => (e.textContent = 'Draw ' + session.sol.draw));
    $('#chipHard').hidden = C.difficultyFor(lv) !== 'hard';
    $$('[data-category]').forEach(e => (e.textContent = lv.category.toUpperCase()));
    $$('[data-env]').forEach(e => (e.textContent = lv.environment));
    $('#timer').textContent = fmt(session.roundSeconds);
    $('#moves').textContent = session.sol.moves;
    $('#roundsUsed').textContent = roundsUsed();
    $('#winsUsed').textContent = session.wins;
    $('#jokerCount').textContent = session.jokers;
    $('.board-view').classList.toggle('solving', solving()); $('#solveUI').hidden = !solving();
    if (solving()) renderKB();
    $('#difficulty').textContent = C.difficultyLabel(C.difficultyFor(lv));
    $('#difficulty').className = 'diff-text-' + C.difficultyFor(lv);
    requestAnimationFrame(() => { fitText($('.category-banner strong'), 12); fitText($('.sol-view .chip-cat'), 9); fitText($('.sol-view .level-chip'), 9); });
    const jb = $('#useJokerBtn'); jb.disabled = session.jokers <= 0;
    jb.innerHTML = `Use Joker${session.jokers > 1 ? ' ×' + session.jokers : ''}<small>(Reveals a Letter)</small>`;
    const rec = levelRec(lv, sessionMode());
    $('#pbStars').textContent = rec ? '★'.repeat(rec.stars) + '☆'.repeat(3 - rec.stars) : '☆☆☆';
    const ph = session.phrase;
    $('#revealedList').textContent = ph.revealed.slice().sort().join(' ') || '—';
    const el = $('#eliminatedList'); el.textContent = ph.eliminated.slice().sort().join(' ') || '—'; el.classList.toggle('bad', ph.eliminated.length > 0);
    const clue = $('#clue'); clue.hidden = !session.clueBought; clue.textContent = 'Clue: ' + lv.clue;
    showDealWon();
    updateCoins();
  }

  function renderPhrase(animLetter) {
    if (!session) return;
    const lv = levelCfg(), words = lv.phrase.split(' '), rev = session.phrase.revealed;
    const host = $('#phrase'), inner = host.parentElement;
    const avail = Math.max(200, inner.clientWidth - 24);
    const longest = Math.max(...words.map(w => w.length));
    const totalOneLine = words.join(' ').length;
    const maxTile = window.innerHeight < 700 ? 54 : 68;
    let tile = avail / (totalOneLine * 1.13);
    let lines;
    if (tile >= 38) { lines = [words]; }
    else {
      tile = Math.min(maxTile, avail / (longest * 1.13));
      const perLine = Math.floor(avail / (tile * 1.13));
      lines = []; let cur = [], len = 0;
      words.forEach(w => { const add = (cur.length ? 1 : 0) + w.length; if (cur.length && len + add > perLine) { lines.push(cur); cur = [w]; len = w.length; } else { cur.push(w); len += add; } });
      if (cur.length) lines.push(cur);
    }
    tile = Math.floor(Math.min(tile, maxTile));
    host.style.setProperty('--tile', tile + 'px');
    const sv = session.solve && session.solve.active ? session.solve : null;
    if (sv) { const hid = hiddenIdx(); if (!hid.includes(sv.sel)) sv.sel = hid.find(i => !sv.draft[i]) ?? hid[0]; }
    let pos = 0;   // index of each tile in the phrase string (spaces included), used by tap-to-fill solving
    const wordHTML = w => { const start = pos; pos += w.length + 1; return w.split('').map((ch, k) => {
      const i = start + k, shown = rev.includes(ch), isAnim = shown && ch === animLetter;
      const fill = sv && !shown, d = fill && sv.draft[i] ? sv.draft[i] : '';
      return `<div class="tile${shown && !isAnim ? ' rev' : ''}${isAnim ? ' anim' : ''}${fill ? ' fill' : ''}${fill && sv.sel === i ? ' sel' : ''}" data-i="${i}"><div class="tile-inner"><div class="tile-back">${d ? `<span class="dl">${d}</span>` : ''}</div><div class="tile-front">${shown ? ch : ''}</div></div></div>`;
    }).join(''); };
    host.innerHTML = lines.map(line => `<div class="word" style="gap:${tile * .12}px">${line.map(wordHTML).join(`<div style="width:${tile * .55}px"></div>`)}</div>`).join('');
    host.querySelectorAll('.tile.anim').forEach((t, i) => setTimeout(() => { t.classList.add('rev', 'just'); SFX('tile'); }, 120 + i * 260));
    syncHUD();
  }

  /* ---------------- solving ---------------- */
  /* Tap-to-fill: the board itself becomes the answer sheet. Tap a hidden tile, then a letter.
     Revealed and eliminated letters are greyed out on the keyboard (they can't be in a hidden tile). */
  const KB_ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  const hiddenIdx = () => { const ph = levelCfg().phrase, rev = session.phrase.revealed; const out = []; for (let i = 0; i < ph.length; i++) if (ph[i] !== ' ' && !rev.includes(ph[i])) out.push(i); return out; };
  const solving = () => !!(session && session.solve && session.solve.active);

  function openSolve() {
    if (!session) return;
    const hid = hiddenIdx();
    if (!hid.length) return completeLevel();                 // every letter already showing
    const prev = session.solve || { draft: {} };
    session.solve = { active: true, draft: prev.draft || {}, sel: hid.find(i => !prev.draft[i]) ?? hid[0] };
    if (session.view !== 'board') toBoard();
    $('.board-view').classList.add('solving'); $('#solveUI').hidden = false;
    $('#solveMsg').textContent = 'Tap a tile, then tap a letter.';
    renderKB(); renderPhrase(); save();
    if (window.Tutorial) Tutorial.notify('solveOpen');
  }
  function closeSolve() {
    if (session && session.solve) session.solve.active = false;   // draft is kept for next time
    $('.board-view').classList.remove('solving'); $('#solveUI').hidden = true;
    if (session) { renderPhrase(); save(); }
  }
  function renderKB() {
    const ph = session.phrase;
    $('#kb').innerHTML = KB_ROWS.map((row, r) => `<div class="kb-row">${row.split('').map(l => {
      const cls = ph.revealed.includes(l) ? 'shown' : ph.eliminated.includes(l) ? 'out' : '';
      return `<button data-k="${l}" class="${cls}" ${cls ? 'disabled' : ''} aria-label="${l}">${l}</button>`;
    }).join('')}${r === 2 ? '<button data-k="BACK" class="wide" aria-label="Delete">⌫</button>' : ''}</div>`).join('');
  }
  function solveType(l) {
    const sv = session.solve, hid = hiddenIdx();
    if (session.phrase.revealed.includes(l) || session.phrase.eliminated.includes(l)) return;
    sv.draft[sv.sel] = l; SFX('place');
    const after = hid.slice(hid.indexOf(sv.sel) + 1).concat(hid.slice(0, hid.indexOf(sv.sel) + 1));
    sv.sel = after.find(i => !sv.draft[i]) ?? hid[Math.min(hid.indexOf(sv.sel) + 1, hid.length - 1)];
    $('#solveMsg').textContent = hid.every(i => sv.draft[i]) ? 'All filled in — tap Check Answer.' : '\u00a0';
    renderPhrase(); save();
  }
  function solveBack() {
    const sv = session.solve, hid = hiddenIdx();
    if (sv.draft[sv.sel]) delete sv.draft[sv.sel];
    else { const k = hid.indexOf(sv.sel); if (k > 0) { sv.sel = hid[k - 1]; delete sv.draft[sv.sel]; } }
    SFX('flip'); renderPhrase(); save();
  }
  function solveMove(dir) {
    const sv = session.solve, hid = hiddenIdx(), k = hid.indexOf(sv.sel);
    sv.sel = hid[Math.max(0, Math.min(hid.length - 1, k + dir))]; renderPhrase();
  }
  function solveCheck() {
    const sv = session.solve, ph = levelCfg().phrase, hid = hiddenIdx();
    const empty = hid.filter(i => !sv.draft[i]);
    if (empty.length) {
      $('#solveMsg').textContent = `Fill in ${empty.length === 1 ? 'the last tile' : 'all ' + empty.length + ' empty tiles'} first.`;
      empty.forEach(i => { const t = $(`#phrase .tile[data-i="${i}"]`); if (t) { t.classList.remove('empty-flash'); void t.offsetWidth; t.classList.add('empty-flash'); } });
      SFX('thud'); return;
    }
    const guess = ph.split('').map((ch, i) => (ch === ' ' || session.phrase.revealed.includes(ch) ? ch : sv.draft[i])).join('');
    if (P.isCorrect(guess, ph)) { session.solve = null; $('.board-view').classList.remove('solving'); $('#solveUI').hidden = true; completeLevel(); return; }
    session.wrongGuesses++; SFX('miss');
    const host = $('#phrase'); host.classList.remove('wrong'); void host.offsetWidth; host.classList.add('wrong');
    $('#solveMsg').textContent = "Not quite! Change some letters, or win another deal for more.";
    save();
  }
  $('#kb').addEventListener('click', e => {
    const b = e.target.closest('[data-k]'); if (!b || b.disabled || !solving()) return;
    b.dataset.k === 'BACK' ? solveBack() : solveType(b.dataset.k);
  });
  $('#phrase').addEventListener('click', e => {
    const t = e.target.closest('.tile.fill'); if (!t || !solving()) return;
    session.solve.sel = +t.dataset.i; SFX('flip'); renderPhrase();
  });

  function completeLevel() {
    stopAuto();
    const lv = levelCfg(), sc = C.score, co = C.coins;
    const rounds = Math.max(1, roundsUsed());
    const totalTiles = lv.phrase.replace(/ /g, '').length;
    const hidden = P.hiddenTileCount(lv.phrase, session.phrase.revealed);
    const eff = rounds <= lv.par && !session.helpUsed;
    const speed = session.levelSeconds <= lv.speedTarget;
    const puzzle = hidden / totalTiles >= 0.3;
    const met = (eff ? 1 : 0) + (speed ? 1 : 0) + (puzzle ? 1 : 0);
    const stars = met >= 2 ? 3 : met === 1 ? 2 : 1;

    const coinRows = [['Phrase solved', co.solvePhrase]];
    if (eff) coinRows.push(['Efficiency bonus', co.efficiencyBonus]);
    if (speed) coinRows.push(['Beat speed target', co.speedBonus]);
    if (stars === 3) coinRows.push(['Three stars', co.threeStar]);
    const coins = coinRows.reduce((a, r) => a + r[1], 0);

    const underPar = Math.max(0, lv.par + 1 - rounds);
    const scoreRows = [['Solve', sc.solve], [`Hidden tiles (${hidden})`, hidden * sc.perHiddenTile],
      [`Fewer deals (${rounds} played)`, Math.round(underPar * sc.perRoundUnderPar * (session.helpUsed ? 0.5 : 1))],
      ['Speed', speed ? sc.speed : 0], [`Unused Jokers (${session.jokers})`, session.jokers * sc.perUnusedJoker], [`Stars (${stars})`, stars * sc.perStar]];
    const score = scoreRows.reduce((a, r) => a + r[1], 0);

    addCoins(coins);
    const mode = sessionMode(), md = profile.byMode[mode];
    const prev = md.levels[lv.id];
    md.levels[lv.id] = {
      bestScore: Math.max(score, prev ? prev.bestScore : 0), stars: Math.max(stars, prev ? prev.stars : 0),
      fastestSeconds: Math.min(session.levelSeconds, prev ? prev.fastestSeconds : Infinity), fewestRounds: Math.min(rounds, prev ? prev.fewestRounds : Infinity),
      completions: (prev ? prev.completions : 0) + 1,
    };
    const r = md.records;
    r.highestScore = Math.max(r.highestScore, score);
    r.fastestSolve = r.fastestSolve == null ? session.levelSeconds : Math.min(r.fastestSolve, session.levelSeconds);
    r.fewestRounds = r.fewestRounds == null ? rounds : Math.min(r.fewestRounds, rounds);
    r.levelsCompleted = Object.keys(md.levels).length;
    profile.unlocked = Math.max(profile.unlocked, lv.n + 1);
    const time = session.levelSeconds, n = lv.n;
    session = null; Store.saveSession(null); Store.save(profile);

    confetti(); SFX('fanfare');
    const hasNext = !!C.levels[n];
    const box = openModal(`<h2>Level ${n} Complete!</h2>
      <div class="stars-big">${[0, 1, 2].map(i => `<span class="${i < stars ? '' : 'off'}">★</span>`).join('')}</div>
      <p style="font-family:var(--display);font-size:22px;letter-spacing:.12em;color:var(--gold-300)">${lv.phrase}</p>
      <p>Solved in ${fmt(time)} using ${rounds} deal${rounds === 1 ? '' : 's'} · ${mode === 'draw3' ? 'Draw 3' : 'Draw 1'} record</p>
      <table class="breakdown">${scoreRows.filter(x => x[1]).map(x => `<tr><td>${x[0]}</td><td>${x[1].toLocaleString()}</td></tr>`).join('')}
        <tr><td><b>Score</b></td><td><b>${score.toLocaleString()}</b></td></tr></table>
      <table class="breakdown">${coinRows.map(x => `<tr><td>${x[0]}</td><td>+${x[1]} coins</td></tr>`).join('')}</table>
      <div class="actions"><button class="btn btn-purple" data-x="levels">Levels</button><button class="btn btn-purple" data-x="replay">Replay</button>
      ${hasNext ? `<button class="btn btn-green" data-x="next">Next Level</button>` : ''}</div>
      ${hasNext ? '' : '<p>That\'s every level for now — more are on the way!</p>'}`, { kind: 'complete' });
    box.querySelector('[data-x=levels]').onclick = () => { closeModal(); show('levels'); };
    box.querySelector('[data-x=replay]').onclick = () => { closeModal(); startLevel(n); };
    const nx = box.querySelector('[data-x=next]'); if (nx) nx.onclick = () => { closeModal(); startLevel(n + 1); };
  }

  /* ---------------- hint / undo ---------------- */
  function doHint() {
    if (!session || session.dealWon || autoTimer) return;
    const g = session.sol;
    // Look ahead for the nearest real progress (a card turned over or a card to the foundations)
    // and point at the first move on that path. Never suggests a shuffle that leads nowhere.
    const plan = V.findProgress(g, 40000);
    if (plan.status === 'stuck') { session.stuck = true; session.stuckShownAt = g.moves; $('#stuckPanel').hidden = false; return; }
    if (plan.status !== 'progress') return toast("I can't find a clearly helpful move right now — try drawing from the stock.");
    const step = V.toEngine(g, plan.path[0]);
    const why = plan.kind === 'reveal' ? 'turns over a face-down card' : 'gets a card to the foundations';
    const free = (session.freeHints || 0) > 0;
    const run = () => {
      if (free) session.freeHints--; else if (!spend(C.prices.hint)) return;
      session.hintOk = true; save();
      const clear = () => setTimeout(() => { $$('.hint-glow,.target-hint').forEach(e => e.classList.remove('hint-glow', 'target-hint')); }, 2200);
      if (step.draw) {
        const st = board.querySelector('[data-slot=stock]'), top = g.stock.length ? cardEls[g.stock[g.stock.length - 1].id] : st;
        top.classList.add(top === st ? 'target-hint' : 'hint-glow');
        toast(g.stock.length ? `Draw from the stock — it leads to a move that ${why}.` : `Turn the waste back over — a card in it ${why.replace('turns', 'helps turn').replace('gets', 'helps get')}.`, 3000);
        return clear();
      }
      const ids = S.pickCards(g, step.src).map(c => c.id);
      cardEls[ids[0]].classList.add('hint-glow');
      const dstPile = step.dst.type === 'foundation' ? g.foundations[step.dst.idx] : g.tableau[step.dst.col];
      const dstEl = dstPile.length ? cardEls[dstPile[dstPile.length - 1].id] : board.querySelector(`[data-slot=${step.dst.type === 'foundation' ? 'f' + step.dst.idx : 't' + step.dst.col}]`);
      dstEl.classList.add(dstPile.length ? 'hint-glow' : 'target-hint');
      toast(plan.path.length === 1 ? `This move ${why}.` : `This move sets up one that ${why}.`, 2600);
      clear();
    };
    if (!free && C.prices.hint > 0 && !session.hintOk) confirmBox('Use a Hint?', `A hint highlights a good move for <b>${C.prices.hint} coins</b>. You won't be asked again this level.`, 'Show Hint', run);
    else run();
  }
  function doUndo() {
    if (!session || session.dealWon || autoTimer) return;
    if (!session.sol.history.length) return toast('Nothing to undo.');
    if (C.prices.undo > 0 && !spend(C.prices.undo)) return;
    S.undo(session.sol); SFX('flip'); render(); save(); checkStuck();
  }

  /* ---------------- shop ---------------- */
  const HELP = () => [
    { id: 'randomLetter', name: 'Random Letter', desc: 'Reveals a random hidden letter.', price: C.prices.randomLetter },
    { id: 'chooseLetter', name: 'Choose a Letter', desc: 'Pick any hidden letter to reveal.', price: C.prices.chooseLetter },
    { id: 'clue', name: 'Phrase Clue', desc: 'A helpful clue about the phrase.', price: C.prices.clue },
    { id: 'hint', name: 'Move Hint', desc: 'Highlights a move that makes progress. Your first hint each deal is free.', price: C.prices.hint },
    { id: 'extraRedeal', name: 'Extra Redeal', desc: 'One more pass through the stock.', price: C.prices.extraRedeal },
  ];
  function openShop(tab) {
    tab = tab || (session ? 'help' : 'tables');
    let body = '';
    if (tab === 'help') {
      body = HELP().map(it => {
        let dis = !session, note = '';
        if (session && it.id === 'extraRedeal' && session.sol.redeals === Infinity) { dis = true; note = 'Unlimited passes on this deal'; }
        if (session && it.id === 'clue' && session.clueBought) { dis = true; note = 'Already unlocked'; }
        if (session && (it.id === 'randomLetter' || it.id === 'chooseLetter') && P.isFullyRevealed(levelCfg().phrase, session.phrase.revealed)) { dis = true; note = 'All letters revealed'; }
        return `<div class="shop-item"><span class="nm">${it.name}</span><span class="ds">${note || it.desc}</span>
          <button class="btn btn-gold" data-buy="${it.id}" ${dis ? 'disabled' : ''}><span class="coin"></span>${it.price}</button></div>`;
      }).join('');
      if (!session) body = `<p style="grid-column:1/-1">Start or continue a level to use these.</p>` + body;
      body += `<p style="grid-column:1/-1;font-size:13px;opacity:.8">Bought letters and clues lower your efficiency bonus but never stop you finishing. Undo is free on levels 1–5.</p>`;
    } else {
      const list = tab === 'tables' ? C.shop.tables : C.shop.backs, kind = tab === 'tables' ? 'table' : 'back';
      const owned = profile.owned[tab], sel = profile.selected[kind];
      body = list.map(it => {
        const has = owned.includes(it.id), on = sel === it.id;
        const sw = kind === 'table' ? `<div class="sw table-${it.id}" style="background:var(--felt)"></div>` : `<div class="sw cardsw back-${it.id}"><div class="back"></div></div>`;
        return `<div class="shop-item${on ? ' selected' : ''}">${sw}<span class="nm">${it.name}</span>
          ${has ? `<button class="btn ${on ? 'btn-green' : 'btn-purple'}" data-sel="${kind}:${it.id}" ${on ? 'disabled' : ''}>${on ? 'Selected' : 'Use'}</button>`
                : `<button class="btn btn-gold" data-cos="${tab}:${it.id}:${it.price}"><span class="coin"></span>${it.price}</button>`}</div>`;
      }).join('');
    }
    const box = openModal(`<h2>Shop</h2><div class="coin-pill" style="margin:0 auto 12px"><span class="coin"></span><span data-coins>${profile.coins.toLocaleString()}</span></div>
      <div class="tabs">${[['help', 'Helpers'], ['tables', 'Tables'], ['backs', 'Card Backs']].map(([k, n]) => `<button class="tab${k === tab ? ' on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>
      <div class="shop-grid">${body}</div><div class="actions"><button class="btn btn-purple" data-x="close">Close</button></div>`, { kind: 'shop', wide: true });
    box.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => openShop(b.dataset.tab));
    box.querySelector('[data-x=close]').onclick = closeModal;
    box.querySelectorAll('[data-sel]').forEach(b => b.onclick = () => { const [k, id] = b.dataset.sel.split(':'); profile.selected[k] = id; Store.save(profile); applyCosmetics(); openShop(tab); });
    box.querySelectorAll('[data-cos]').forEach(b => b.onclick = () => {
      const [t, id, price] = b.dataset.cos.split(':');
      if (!spend(+price)) return;
      profile.owned[t].push(id); profile.selected[t === 'tables' ? 'table' : 'back'] = id; Store.save(profile); applyCosmetics(); openShop(tab);
    });
    box.querySelectorAll('[data-buy]').forEach(b => b.onclick = () => buyHelp(b.dataset.buy));
  }
  function buyHelp(id) {
    if (!session) return;
    const lv = levelCfg();
    if (id === 'randomLetter') {
      const pool = P.unrevealed(lv.phrase, session.phrase.revealed);
      if (!pool.length || !spend(C.prices.randomLetter)) return;
      const l = pool[Math.floor(Math.random() * pool.length)];
      P.applyLetter(session.phrase, lv.phrase, l);
      session.letterBought = session.helpUsed = true; session.pendingAnim = l; save(); closeModal(); toBoard();
      toast(`Revealed ${l}!`);
    } else if (id === 'chooseLetter') {
      openLetterPicker('buy');
    } else if (id === 'clue') {
      if (!spend(C.prices.clue)) return;
      session.clueBought = session.helpUsed = true; save(); closeModal(); syncHUD(); toBoard(); toast('Clue unlocked on the Phrase Board.');
    } else if (id === 'hint') {
      session.hintOk = true; closeModal(); toSol(); setTimeout(doHint, 450);
    } else if (id === 'extraRedeal') {
      if (!spend(C.prices.extraRedeal)) return;
      session.sol.redeals++; save(); closeModal(); render(); toast('Extra redeal added.');
    }
  }

  /* ---------------- settings / info ---------------- */
  function openSettings() {
    const inGame = !!session && $('#game').classList.contains('active');
    const box = openModal(`<h2>Settings</h2>
      ${inGame ? `<div class="setting-row"><span>Give up this deal and deal a new one<br><small style="opacity:.75">${session.stuck ? 'Free — this deal is stuck' : 'Counts as a played deal'}</small></span><button class="btn btn-purple" data-x="newdeal">New Deal</button></div>
      <div class="setting-row"><span>Deal ID<br><small style="opacity:.75;font-family:monospace;font-size:13px">${dealId(session.sol)}</small></span><button class="btn btn-purple" data-x="copyid">Copy</button></div>` : ''}
      <div class="setting-row"><span>Draw style<br><small style="opacity:.75">${session && session.sol.draw !== profile.settings.draw ? `Your current deal stays Draw ${session.sol.draw}; the change starts next deal` : 'Changes start with your next deal'}</small></span>
        <span class="seg"><button class="${profile.settings.draw === 1 ? 'on' : ''}" data-x="draw1">Draw 1</button><button class="${profile.settings.draw === 3 ? 'on' : ''}" data-x="draw3">Draw 3</button></span></div>
      <div class="setting-row"><span>Sound effects</span><button class="switch${profile.settings.sound ? ' on' : ''}" data-x="sound" aria-label="Sound effects"></button></div>
      <div class="setting-row"><span>Deck on the right<br><small style="opacity:.75">Stock and waste on the right, foundations on the left</small></span><button class="switch${profile.settings.deckRight ? ' on' : ''}" data-x="deckside" aria-label="Deck on the right"></button></div>
      <div class="setting-row"><span>Test mode<br><small style="opacity:.75">Adds an instant-win button so you can try the letter rewards quickly</small></span><button class="switch${profile.settings.testMode ? ' on' : ''}" data-x="test" aria-label="Test mode"></button></div>
      ${inGame && profile.settings.testMode ? `<div class="setting-row"><span>Win this deal instantly (test)</span><button class="btn btn-green" data-x="win">Instant Win</button></div>
      <div class="setting-row"><span>Replay a deal (test)<br><input type="text" id="replayId" placeholder="1-U-123456789" style="margin-top:6px;font-size:16px;padding:8px;width:100%"></span><button class="btn btn-green" data-x="replay">Load</button></div>` : ''}
      <div class="setting-row"><span>How to play</span><button class="btn btn-purple" data-x="howto">Open</button></div>
      <div class="setting-row"><span>Replay the tutorial<br><small style="opacity:.75">The guided tips show again${inGame ? ' right now' : ' in your next level'}</small></span><button class="btn btn-purple" data-x="tutorial">Replay</button></div>
      <div class="setting-row"><span>Backup code<br><small style="opacity:.75">Save your progress as a code, or restore it on any phone</small></span><button class="btn btn-purple" data-x="backup">Open</button></div>
      <div class="setting-row"><span>Reset all progress<br><small style="opacity:.75">Coins, levels, scores and purchases</small></span><button class="btn btn-purple" data-x="reset">Reset</button></div>
      <div class="actions">${inGame ? '<button class="btn btn-purple" data-x="menu">Main Menu</button>' : ''}<button class="btn btn-green" data-x="close">Close</button></div>`, { kind: 'settings' });
    const on = (k, f) => { const b = box.querySelector(`[data-x=${k}]`); if (b) b.onclick = f; };
    on('close', closeModal);
    on('menu', () => { closeModal(); show('menu'); });
    on('howto', openHowTo);
    on('backup', openBackup);
    on('tutorial', () => { Tutorial.replay(); closeModal(); if (inGame) { toSol(); setTimeout(() => Tutorial.start(), 300); } else toast('The tutorial will play when you start a level.'); });
    const setDraw = d => {
      if (profile.settings.draw === d) return;
      profile.settings.draw = d; Store.save(profile);
      if (session && session.sol.draw !== d) toast(`Draw ${d} starts with your next deal.`); else toast(`Draw ${d} selected.`);
      openSettings(); syncHUD();
    };
    on('draw1', () => setDraw(1)); on('draw3', () => setDraw(3));
    on('sound', () => { profile.settings.sound = !profile.settings.sound; Store.save(profile); window.Sound && window.Sound.setEnabled(profile.settings.sound); if (profile.settings.sound) SFX('place'); openSettings(); });
    on('deckside', () => { profile.settings.deckRight = !profile.settings.deckRight; Store.save(profile); if (measure()) render(); openSettings(); });
    on('test', () => { profile.settings.testMode = !profile.settings.testMode; Store.save(profile); openSettings(); });
    on('win', () => { closeModal(); toSol(); stopAuto(); S.forceWin(session.sol); session.roundSeconds = Math.min(session.roundSeconds, 60); render(); save(); onDealWon(); });
    on('newdeal', () => session.stuck ? (closeModal(), toSol(), nextDeal({ free: true }))
      : confirmBox('Deal a new game?', 'This deal will count as played.', 'New Deal', () => { toSol(); nextDeal(); }));
    on('copyid', () => { const id = dealId(session.sol); try { navigator.clipboard.writeText(id).then(() => toast('Deal ID copied: ' + id), () => toast('Deal ID: ' + id, 4000)); } catch (e) { toast('Deal ID: ' + id, 4000); } });
    on('replay', () => {
      const r = parseDealId(box.querySelector('#replayId').value);
      if (!r) return toast('That doesn\'t look like a deal ID (example: 1-U-123456789).');
      closeModal(); toSol(); nextDeal({ replay: r, free: true, logAs: 'replaced by replay' }).then(() => toast('Replaying deal ' + dealId(session.sol)));
    });
    on('reset', () => confirmBox('Reset everything?', 'All coins, unlocked levels, high scores and purchases will be erased. This cannot be undone.', 'Reset', () => {
      Store.reset(); profile = Store.load(); session = null; stopAuto(); applyCosmetics(); show('menu'); toast('Progress reset.');
    }));
  }
  function openBackup() {
    const code = Store.exportCode(profile);
    const box = openModal(`<h2>Backup Code</h2>
      <p>Keep this code somewhere safe: text it to yourself or email it. It holds your levels, stars, scores and coins.</p>
      <textarea id="myCode" readonly rows="3" style="width:100%;font-family:monospace;font-size:13px;padding:8px;border-radius:10px;border:2px solid var(--gold-500);word-break:break-all">${esc(code)}</textarea>
      <div class="actions" style="margin-top:8px"><button class="btn btn-green" data-x="copy">Copy Code</button></div>
      <hr style="border:0;border-top:1px solid rgba(224,176,74,.4);margin:16px 0">
      <p><b>Restore from a code</b><br><small style="opacity:.8">Paste a code to bring progress back. It only ever adds progress — nothing you have now is lost.</small></p>
      <textarea id="inCode" rows="3" placeholder="SOLI1-…" style="width:100%;font-family:monospace;font-size:16px;padding:8px;border-radius:10px;border:2px solid var(--gold-500)"></textarea>
      <p class="msg" id="bmsg">&nbsp;</p>
      <div class="actions"><button class="btn btn-purple" data-x="close">Close</button><button class="btn btn-green" data-x="restore">Restore</button></div>`, { kind: 'settings' });
    box.querySelector('[data-x=close]').onclick = closeModal;
    box.querySelector('[data-x=copy]').onclick = () => {
      const ta = box.querySelector('#myCode'); ta.select();
      try { navigator.clipboard.writeText(code).then(() => toast('Backup code copied'), () => { document.execCommand('copy'); toast('Backup code copied'); }); }
      catch (e) { try { document.execCommand('copy'); toast('Backup code copied'); } catch (e2) { toast('Press and hold the code to copy it.'); } }
    };
    box.querySelector('[data-x=restore]').onclick = () => {
      const before = profile.unlocked;
      try { Store.applyCode(profile, box.querySelector('#inCode').value); }
      catch (e) { box.querySelector('#bmsg').textContent = e.message; SFX('thud'); return; }
      Store.save(profile); updateCoins(true); SFX('reward'); closeModal();
      const top = Math.min(profile.unlocked, C.levels.length);
      toast(profile.unlocked > before ? `Progress restored — levels 1–${top} unlocked!` : 'Progress restored.', 3500);
      if ($('#levels').classList.contains('active')) renderLevels();
    };
  }

  function openHowTo() {
    openModal(`<h2>How to Play</h2><ol class="howto">
      <li><b>Play Klondike Solitaire.</b> Build the four foundations up by suit from Ace to King. In the columns, stack cards down in alternating colours. Only Kings go in empty columns.</li>
      <li><b>Tap</b> a card to send it to the best spot, or <b>drag</b> it where you want. Tap the stock to draw.</li>
      <li><b>Win a deal → choose a card.</b> Three face-down cards appear: two hold letters in the hidden phrase, one doesn't. Pick one to reveal its letter.</li>
      <li><b>Win fast</b> (under ${Math.round(C.jokerThreshold(1) / 60)} minutes) to earn a <b>Joker</b>. The Joker always reveals a letter that's in the phrase, picked at random.</li>
      <li>Swipe over to the <b>Phrase Board</b> any time. Your cards stay exactly where you left them.</li>
      <li><b>Solve the phrase</b> whenever you think you know it: tap <b>Solve Phrase</b>, tap a tile, then tap letters to fill it in. Fewer deals, more hidden tiles and faster solves mean more stars, coins and points.</li>
      <li>Every deal can be won. Levels are marked <b>Easy</b>, <b>Medium</b> or <b>Hard</b>. Your first <b>Hint</b> on each deal is free, and if a deal gets stuck you get a free new one.</li>
      <li>Spend coins in the <b>Shop</b> on letters, clues, hints and new tables and card backs.</li></ol>
      <div class="actions"><button class="btn btn-green" data-x="ok">Got it</button></div>`, { kind: 'info' }).querySelector('[data-x=ok]').onclick = closeModal;
  }
  function openScores(mode) {
    mode = mode || prefMode();
    const r = profile.byMode[mode].records;
    const rec = (v, l) => `<div class="record"><b>${v}</b><span>${l}</span></div>`;
    const rows = C.levels.map(lv => { const x = levelRec(lv, mode);
      return `<tr><td>${lv.n}</td><td>${lv.category}</td><td style="color:var(--gold-400)">${x ? '★'.repeat(x.stars) + '☆'.repeat(3 - x.stars) : '—'}</td><td>${x ? x.bestScore.toLocaleString() : '—'}</td><td>${x ? fmt(x.fastestSeconds) : '—'}</td><td>${x ? x.fewestRounds : '—'}</td></tr>`; }).join('');
    const box = openModal(`<h2>High Scores</h2>
      <div class="tabs">${[['draw1', 'Draw 1'], ['draw3', 'Draw 3']].map(([k, n]) => `<button class="tab${k === mode ? ' on' : ''}" data-tab="${k}">${n}</button>`).join('')}</div>
      <div class="records">
      ${rec(r.highestScore.toLocaleString(), 'Highest level score')}${rec(r.fastestSolve == null ? '—' : fmt(r.fastestSolve), 'Fastest phrase solve')}
      ${rec(r.fewestRounds == null ? '—' : r.fewestRounds, 'Fewest deals used')}${rec(r.longestFastWinStreak, 'Longest fast-win streak')}
      ${rec(r.levelsCompleted, 'Levels completed')}${rec(profile.records.totalCoinsEarned.toLocaleString(), 'Total coins earned (all modes)')}</div>
      <table class="scores-table"><tr><th>Lvl</th><th>Category</th><th>Stars</th><th>Best</th><th>Fastest</th><th>Deals</th></tr>${rows}</table>
      <div class="actions"><button class="btn btn-green" data-x="ok">Close</button></div>`, { kind: 'scores', wide: true });
    box.querySelector('[data-x=ok]').onclick = closeModal;
    box.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => openScores(b.dataset.tab));
  }

  /* ---------------- action routing ---------------- */
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-action]'); if (!b) return;
    const a = b.dataset.action;
    ({
      play: () => show('levels'),
      continue: () => { if (session) { track.classList.toggle('show-board', session.view === 'board'); show('game'); } },
      menu: () => { window.Tutorial && Tutorial.hide(); show('menu'); },
      howto: openHowTo, shop: () => openShop(), scores: () => openScores(), settings: openSettings,
      toboard: toBoard, tosol: toSol, solve: openSolve, hint: doHint, undo: doUndo,
      usejoker: useHeldJoker,
      claim: openReward, nextdeal: () => nextDeal(),
      solvecancel: closeSolve, solvecheck: () => solving() && solveCheck(),
      stucknew: () => { $('#stuckPanel').hidden = true; nextDeal({ free: true }); toast('Free new deal — your phrase progress is kept.'); },
      // After the panel is dismissed it stays away for this deal; Hint brings it back and Settings > New Deal stays free.
      stuckundo: () => { $('#stuckPanel').hidden = true; session.stuckDismissed = true; doUndo(); toast('Undid a move. New Deal in Settings is free while this deal is stuck.', 3200); },
      stuckclose: () => { $('#stuckPanel').hidden = true; session.stuckDismissed = true; },
    }[a] || (() => {}))();
  });
  document.addEventListener('keydown', e => {
    if (solving() && $('#modal').hidden && $('#game').classList.contains('active') && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const k = e.key;
      if (/^[a-z]$/i.test(k)) { e.preventDefault(); return solveType(k.toUpperCase()); }
      if (k === 'Backspace') { e.preventDefault(); return solveBack(); }
      if (k === 'Enter') { e.preventDefault(); return solveCheck(); }
      if (k === 'Escape') return closeSolve();
      if (k === 'ArrowLeft' || k === 'ArrowRight') { e.preventDefault(); return solveMove(k === 'ArrowLeft' ? -1 : 1); }
    }
    if (e.key === 'Escape' && !$('#modal').hidden && ['info', 'shop', 'settings', 'scores', 'confirm', 'picker'].includes(modalKind)) closeModal();
    if ((e.ctrlKey || e.metaKey) && e.key === 'z' && $('#game').classList.contains('active') && $('#modal').hidden) { e.preventDefault(); doUndo(); }
  });

  /* ---------------- clock ---------------- */
  let saveTick = 0;
  setInterval(() => {
    if (!session || document.hidden || !$('#game').classList.contains('active')) return;
    session.levelSeconds++;
    if (session.sol.moves > 0 && !session.dealWon && !autoTimer) session.roundSeconds++;
    $('#timer').textContent = fmt(session.roundSeconds);
    if (++saveTick % 5 === 0) Store.saveSession(session);
  }, 1000);

  const relayout = () => { if ($('#game').classList.contains('active') && session && measure()) { render(); renderPhrase(); } };
  if (window.ResizeObserver) new ResizeObserver(relayout).observe(board); else window.addEventListener('resize', relayout);
  window.addEventListener('pagehide', () => Store.saveSession(session));

  /* ---------------- boot ---------------- */
  $('#menuAce').innerHTML = Cards.faceHTML({ suit: 'H', rank: 1 });
  window.Sound && window.Sound.setEnabled(profile.settings.sound);
  window.Tutorial && Tutorial.init({ profile: () => profile, save: () => Store.save(profile) });
  Store.askPersistent();
  // Installable app + offline play (GitHub Pages / any https host). Ignored where service workers aren't allowed.
  try { if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}
  applyCosmetics(); show('menu');

  /* Level links: ...#level15 unlocks through level 15 and starts it. Only ever adds progress. */
  function handleLevelLink() {
    const m = C.levelLinks && location.hash.match(/^#level(\d{1,4})$/i);
    if (!m) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) {}   // so a refresh doesn't repeat it
    const n = Math.max(1, Math.min(+m[1], C.levels.length)), had = profile.unlocked >= n;
    profile.unlocked = Math.max(profile.unlocked, n);
    if (n > 1) profile.tutorial = { done: true, stage: 'done' };
    Store.save(profile);
    if (session && session.level === n) { show('game'); return; }
    if (session) { show('levels'); toast(had ? `Tap level ${n} to start it.` : `Levels 1–${n} unlocked! Tap level ${n} to start it.`, 3500); return; }
    toast(had ? `Starting level ${n}` : `Levels 1–${n} unlocked!`, 3000);
    startLevel(n);
  }
  handleLevelLink();
  window.addEventListener('hashchange', handleLevelLink);
  window.__solisolve = { get session() { return session; }, get profile() { return profile; } }; // for testing in the console
})();
