/* SoliSolve — guided first game.
 * Short tips that point at the real controls. Some wait for the player to actually do the thing
 * (make a move, draw, pick a card). The rest of the screen stays playable the whole time.
 * Progress is saved, can be skipped at any step, and replayed from Settings.
 */
(function (root) {
  const $ = s => document.querySelector(s);
  let host, ring, bubble, step = null, stepIdx = 0, flow = null, timer = null, api = null;

  // stage -> list of steps. target: CSS selector (or function returning a rect), wait: game event that completes the step.
  const FLOWS = {
    intro: [
      { text: '<b>Welcome to SoliSolve!</b><br>Win games of solitaire to earn letters, then solve the hidden phrase.', next: "Let's Start" },
      { target: '.sol-view .level-chip', text: 'Every level hides a phrase. The <b>category</b> is your first clue.', next: 'Next' },
      { target: '#board', area: 'tableau', text: 'Stack cards <b>down in alternating colors</b> — red on black, black on red. <b>Tap</b> a card to send it to its best spot, or <b>drag</b> it. Try a move!', wait: 'move', next: 'Next' },
      { target: '[data-slot=stock]', text: 'Out of moves? <b>Tap the deck</b> to draw a card. Try it!', wait: 'draw', next: 'Next' },
      { target: 'foundations', text: 'Build each suit here from <b>Ace up to King</b>. Fill all four piles to win the deal.', next: 'Next' },
      { target: '.controls [data-action=hint]', text: 'Stuck? <b>Hint</b> shows a move that helps — your first one each deal is free.<br>Now win this deal to earn your first letter!', next: "Let's Play", then: 'awaitWin' },
    ],
    reward: [
      { target: '#stage', text: () => (/Beginner bonus/.test(($('#modalBox p') || {}).textContent || '')
          ? '<b>You won the deal!</b> Pick a card to reveal its letter. Usually two cards are in the phrase and one isn\'t — but this first time, <b>every card is a winner!</b>'
          : '<b>You won the deal!</b> Two of these cards hold letters in the phrase, one doesn\'t. Pick one!'), wait: 'rewardPicked' },
      { target: '#racts [data-x=board]', text: 'Tap <b>View Phrase Board</b> to see your letter on the board.', wait: 'boardShown', then: 'board' },
    ],
    board: [
      { target: '.marquee', text: 'This is the <b>hidden phrase</b>. Every letter you find lights up here.', next: 'Next' },
      { target: '.letters-panel', text: 'Letters that aren\'t in the phrase get <b>crossed off</b> here, so you know what\'s left.', next: 'Next' },
      { target: '.pb-buttons [data-action=solve]', text: 'Think you know it? Tap <b>Solve Phrase</b> and fill in the tiles. Not sure yet? Go back and win more deals for more letters!', next: 'Got It!', then: 'done' },
    ],
  };

  function build() {
    host = document.createElement('div'); host.className = 'coach'; host.hidden = true;
    host.innerHTML = '<div class="coach-ring"></div><div class="coach-bubble" role="dialog" aria-live="polite"></div>';
    document.getElementById('app').appendChild(host);
    ring = host.querySelector('.coach-ring'); bubble = host.querySelector('.coach-bubble');
    bubble.addEventListener('click', e => {
      if (e.target.closest('[data-c=next]')) advance();
      if (e.target.closest('[data-c=skip]')) finish();
    });
    window.addEventListener('resize', place);
  }

  function rectFor(t) {
    if (!t) return null;
    if (t === 'foundations') {
      const els = [0, 1, 2, 3].map(i => $(`[data-slot=f${i}]`)).filter(Boolean);
      if (!els.length) return null;
      const rs = els.map(e => e.getBoundingClientRect());
      return { left: Math.min(...rs.map(r => r.left)), top: Math.min(...rs.map(r => r.top)), right: Math.max(...rs.map(r => r.right)), bottom: Math.max(...rs.map(r => r.bottom)) };
    }
    const el = $(t); if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    if (step && step.area === 'tableau') {   // just the seven columns, not the stock/foundation row
      const slot = $('[data-slot=t0]'); if (slot) return { left: r.left, top: slot.getBoundingClientRect().top - 6, right: r.right, bottom: r.bottom };
    }
    return r;
  }

  function place() {
    if (!step || host.hidden) return;
    const vw = innerWidth, vh = innerHeight, pad = 6;
    const r = rectFor(step.target);
    if (r) {
      Object.assign(ring.style, { display: 'block', left: r.left - pad + 'px', top: r.top - pad + 'px', width: (r.right - r.left) + pad * 2 + 'px', height: (r.bottom - r.top) + pad * 2 + 'px' });
      host.classList.remove('center');
    } else { ring.style.display = 'none'; host.classList.add('center'); }
    const bw = Math.min(330, vw - 24); bubble.style.width = bw + 'px';
    const bh = bubble.offsetHeight;
    let top, left;
    if (!r) { top = (vh - bh) / 2; left = (vw - bw) / 2; }
    else {
      const below = vh - r.bottom - pad - 14, above = r.top - pad - 14;
      if (below >= bh) top = r.bottom + pad + 12;
      else if (above >= bh) top = r.top - pad - 12 - bh;
      else top = Math.max(12, Math.min(vh - bh - 12, r.bottom - bh - 14));   // tall target (the card columns): sit in its empty lower part, off the cards
      left = Math.max(12, Math.min(vw - bw - 12, (r.left + r.right) / 2 - bw / 2));
    }
    bubble.style.top = top + 'px'; bubble.style.left = left + 'px';
  }

  function show() {
    step = flow[stepIdx];
    bubble.innerHTML = `<div class="coach-text">${typeof step.text === 'function' ? step.text() : step.text}</div><div class="coach-actions">
      <button class="coach-skip" data-c="skip">Skip tutorial</button>
      ${step.next ? `<button class="btn btn-green coach-next" data-c="next">${step.next}</button>` : '<span class="coach-wait">Your turn!</span>'}</div>`;
    host.hidden = false;
    bubble.classList.remove('pop'); void bubble.offsetWidth; bubble.classList.add('pop');
    place();
    clearInterval(timer); timer = setInterval(place, 300);   // follow cards and screens as they move
  }
  function hide() { host.hidden = true; step = null; clearInterval(timer); }

  function setStage(stage) { const p = api.profile(); p.tutorial = { done: stage === 'done', stage }; api.save(); }

  function run(stage) {
    if (!FLOWS[stage]) return;
    flow = FLOWS[stage]; stepIdx = 0; setStage(stage);
    show();
  }
  function advance() {
    const then = step && step.then;
    stepIdx++;
    if (then === 'done' || (then && !FLOWS[then] && then !== 'awaitWin')) return finish();
    if (then === 'awaitWin') { setStage('awaitWin'); return hide(); }
    if (then && FLOWS[then]) { setStage('awaitBoard'); return hide(); }   // next flow starts on its own event
    if (stepIdx >= flow.length) return finish();
    show();
  }
  function finish() { setStage('done'); hide(); }

  const Tutorial = {
    init(a) { api = a; build(); },
    get active() { return !!step; },
    stage() { const t = api.profile().tutorial; return t && !t.done ? t.stage : 'done'; },
    /** Start (or restart) the guided game from the first tip. */
    start() { run('intro'); },
    replay() { const p = api.profile(); p.tutorial = { done: false, stage: 'intro' }; api.save(); },
    /** Game events: move, draw, rewardOpen, rewardPicked, rewardActions, boardShown, dealNext. */
    notify(evt) {
      if (!api) return;
      const st = Tutorial.stage();
      if (st === 'done') return;
      if (step && step.wait === evt) {
        if (evt === 'boardShown') return setTimeout(() => { stepIdx = 0; flow = FLOWS.board; setStage('board'); show(); }, 650);
        return advance();
      }
      if (evt === 'rewardOpen' && (st === 'awaitWin' || st === 'intro')) { if (step) hide(); return setTimeout(() => run('reward'), 900); }
      if (evt === 'rewardPicked' && st === 'reward' && step) return advance();
      if (evt === 'rewardActions' && st === 'reward' && flow === FLOWS.reward && stepIdx === 1) return show();
      if (evt === 'dealNext' && st === 'reward') { setStage('awaitBoard'); return hide(); }
      if (evt === 'boardShown' && st === 'awaitBoard') return setTimeout(() => { flow = FLOWS.board; stepIdx = 0; setStage('board'); show(); }, 650);
    },
    hide,
  };
  root.Tutorial = Tutorial;
})(window);
