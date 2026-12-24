# SoliSolve

Klondike Solitaire meets a hidden-phrase word puzzle. Win a deal, pick a face-down card, reveal letters, solve the phrase.

Plain HTML/CSS/JS — no build step, no dependencies. Works on GitHub Pages: just serve the repo root.

## Play locally
Open `index.html` in a browser, or run `python3 -m http.server` in this folder and visit http://localhost:8000.

## What's in the game (levels 1–45)
- Opening screen, level select, How to Play, Shop, High Scores, Settings
- Klondike, Draw 1, unlimited redeals, undo, hints, auto-finish, win detection
- Drag **or tap** cards (tap sends a card to its best spot). Mouse and touch.
- Phrase Board on a second view with a horizontal slide; switching never resets anything
- Reward fan after every win: 2 letters in the phrase + 1 that isn't; never repeats known letters
- Fast win (under 5 min on levels 1–5) adds a face-up Joker as a 4th reward card; it reveals one random correct letter (no letter list)
- Level 1 beginner protection: the first reward fan of each Level 1 game holds only correct letters
- Draw 1 / Draw 3 setting (Settings), applied from the next deal; high scores kept separately per mode
- Solve any time; stars, score, coins, efficiency/speed bonuses
- Shop: random letter, choose letter, clue, hint, extra redeal; table backgrounds and card backs
- Everything saved in localStorage; reset in Settings
- Settings → **Test mode** adds an "Instant Win" button so you can try rewards without playing a full deal

## Where things live
| File | Responsibility |
|---|---|
| `js/config.js` | **All tunable numbers**: coin values, prices, Joker speed thresholds, difficulty tiers, beginner protection |
| `js/levels.js` | **Level library (data only)**: id, category, phrase, environment, clue. Validated on load; invalid levels are skipped with a console warning |
| `js/solitaire.js` | Klondike engine (pure logic) |
| `js/phrase.js` | Phrase engine + letter-reward generator (pure, seeded, deterministic) |
| `js/storage.js` | Local save data |
| `js/cards.js` | Playing-card and reward-card components |
| `js/game.js` | Screens, rendering, input, scoring, shop |
| `assets/` | Approved card back and Joker art (cropped from the supplied concept) |
| `tests/engine.test.js` | `node tests/engine.test.js` — engine and reward-rule tests |

## First game & solving
- New players get a guided first game (`js/tutorial.js`): tips point at the real controls and wait for a real move,
  draw and card pick, then walk through the Phrase Board. Skippable; replay from Settings. Players with existing progress skip it.
- Solving is tap-to-fill: tap a hidden tile, tap a letter (revealed/eliminated letters are greyed out). Desktop keyboard works too.

## Deals are always winnable
Every deal is checked before it is dealt (`js/dealgen.js`, run in the background by `js/dealworker.js`):
**Easy** levels 1–10 (a simple no-tricks player wins it), **Medium** from 11 (a player looking a few moves ahead wins it),
with a **Hard** level (the full search in `js/solver.js` proves a win) slipped in at 30 and every 10th level after.
Hard levels are marked on level select, with a pop-up when they start and a HARD tag on the solitaire screen.
Every level offers 3 reward cards (two right, one wrong).
Set by `difficulty` in `config.js`; any level can override it in `js/levels.js`. Difficulty is shown on level select and the Phrase Board.
Draw 1 always has unlimited passes; pass limits apply to Draw 3 only. The first hint on each deal is free.
Hints look ahead for real progress; a stuck deal gets a free redeal. Deal IDs (Settings) reproduce any deal.
Tools: `node tools/measure.js` (deal-quality report), `node tools/rulescheck.js` (rules cross-check).

## Adding a level
Add one line to `js/levels.js` with a new, never-reused `id`. Phrases are CAPITAL letters and single spaces. Run `node tests/engine.test.js`: it validates the whole library.

## Saves
Safer saving: each save also writes a backup copy; if the main save can't be read, the backup is loaded and the unreadable data is kept aside, never overwritten. The game asks the browser to keep its data permanently.
Backup codes (Settings > Backup code): progress as a `SOLI1-…` code that can be texted and pasted on any device. Restoring only ever adds progress.
Save format v3. Older saves upgrade automatically: scores made before Draw 3 existed are filed as Draw 1, and v1 data is kept as `legacyV1`.

## Open decisions for the owner
- Undo is free for now (`prices.undo = 0`); the brief lists both an Undo button and a 50-coin Undo purchase.
- "Five-level streak" is implemented as 5 fast wins in a row (+500 coins).
- Stars: 3 criteria — deals ≤ par with no bought help, beat the speed target, ≥30% tiles still hidden. Meet 2+ → ★★★, 1 → ★★, 0 → ★.
- The opening screen and redesigned solitaire screen reference images weren't supplied yet; current screens follow the brand palette and the phrase-board reference.
