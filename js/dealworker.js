/* SoliSolve — background deal checking, so the game never freezes while a winnable deal is found. */
importScripts('solitaire.js', 'solver.js', 'dealgen.js');
self.onmessage = e => {
  const { id, startSeed, opts, quality } = e.data;
  const r = self.DealGen.find(startSeed, opts, quality);
  self.postMessage({ id, ...r });
};
