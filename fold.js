// FOLD — mental paper-folding puzzle engine.
// Works in Node (module.exports) and the browser (window.FOLD).
//
// Coordinates: x grows to the right, y grows downward. A sheet of size N
// occupies cells x,y in [0, N). The table is infinite, so after folds the
// paper may sit at negative coordinates. Every fold is an exact reflection
// that maps cell centres to cell centres, so the solver is exact.
(function (root) {
  'use strict';

  // ---------- seeded RNG (mulberry32) ----------
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const randInt = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1)); // inclusive

  // ---------- difficulty schedule ----------
  // Work to solve grows ~ N^2 * steps (polynomial), and the number of layers a
  // single punch goes through grows up to 2^folds (exponential) until the
  // paper area caps it. New mechanics unlock as levels go up.
  // Constraints on top of the puzzle itself. Level 16 is the first timed level: 5 minutes.
  // Generation never reads these, so adding a constraint never changes a level's puzzle.
  const TIME_FROM_LEVEL = 16;
  function timeLimit(L) { return L >= TIME_FROM_LEVEL ? 300 : null; }
  // m:ss. Time LEFT rounds up and time USED rounds down, so the two always add up to the limit
  // and a countdown never shows 0:00 while answers are still accepted.
  function mmss(s) { return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
  function fmtLeft(sec) { return mmss(Math.max(0, Math.ceil(sec - 1e-9))); }
  function fmtUsed(sec) { return mmss(Math.max(0, Math.floor(sec + 1e-9))); }
  const fmtTime = fmtLeft;

  function config(level) {
    const L = Math.max(1, Math.floor(level));
    return {
      level: L,
      N: Math.min(4 + Math.floor((L - 1) * 0.75), 24),
      folds: Math.min(L, 16),
      types: L >= 5 ? ['H', 'V', 'D', 'A'] : ['H', 'V'],
      offCentre: L >= 3,
      rotations: L >= 4,
      flips: L >= 6,
      interleave: L >= 7,
      slideAll: L >= 8,   // paper re-slides to the origin after every fold: coordinates are relative to the stack
      shallow: L >= 9,    // punches that only go through the top k layers: needs full layer-order tracking
      trapWeight: L >= 8 ? 8 * (L - 7) : 0, // favour near-empty edges before slides, more as levels rise
      punches: 1 + Math.floor((L - 1) / 3),
      timeLimit: timeLimit(L), // seconds, or null: the level must be solved before the clock runs out
      candidates: 400,
    };
  }

  // ---------- geometry ----------
  function initState(N) {
    const cells = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) cells.push({ ox: x, oy: y, x, y, z: 0 });
    return cells;
  }
  const clone = (cells) => cells.map((c) => ({ ...c }));

  function bounds(cells) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const c of cells) {
      if (c.x < minX) minX = c.x;
      if (c.x > maxX) maxX = c.x;
      if (c.y < minY) minY = c.y;
      if (c.y > maxY) maxY = c.y;
    }
    return { minX, minY, maxX, maxY };
  }

  // Which side of a fold line a cell is on: -1 / +1, or 0 for "on the line".
  function sideOf(step, c) {
    switch (step.axis) {
      case 'H': return c.y <= step.c ? -1 : 1;          // line y = c + 0.5
      case 'V': return c.x <= step.c ? -1 : 1;          // line x = c + 0.5
      case 'D': { const d = c.y - c.x; return d === step.c ? 0 : d < step.c ? -1 : 1; } // y - x = c
      case 'A': { const d = c.x + c.y; return d === step.c ? 0 : d < step.c ? -1 : 1; } // x + y = c
    }
  }
  function reflect(step, c) {
    const k = step.c;
    switch (step.axis) {
      case 'H': return { x: c.x, y: 2 * k + 1 - c.y };
      case 'V': return { x: 2 * k + 1 - c.x, y: c.y };
      case 'D': return { x: c.y - k, y: c.x + k };
      case 'A': return { x: k - c.y, y: k - c.x };
    }
  }

  function normalise(cells) {
    const b = bounds(cells);
    for (const c of cells) { c.x -= b.minX; c.y -= b.minY; }
  }

  // Apply a step in place. Returns list of original cells holed (punch only).
  function apply(cells, step) {
    if (step.type === 'fold') {
      // The flap folds over ON TOP: its layers land above everything, in reverse order.
      const moving = step.side; // -1 or +1
      let zmax = -Infinity;
      for (const c of cells) if (c.z > zmax) zmax = c.z;
      for (const c of cells) {
        if (sideOf(step, c) === moving) { const p = reflect(step, c); c.x = p.x; c.y = p.y; c.z = 2 * zmax + 1 - c.z; }
      }
      if (step.slide) normalise(cells);
      return null;
    }
    if (step.type === 'rotate') {
      for (const c of cells) {
        const { x, y } = c;
        if (step.dir === 'cw') { c.x = -y; c.y = x; }
        else if (step.dir === 'ccw') { c.x = y; c.y = -x; }
        else { c.x = -x; c.y = -y; }
      }
      normalise(cells);
      return null;
    }
    if (step.type === 'flip') {
      const b = bounds(cells);
      for (const c of cells) {
        if (step.dir === 'lr') c.x = b.minX + b.maxX - c.x;
        else c.y = b.minY + b.maxY - c.y;
        c.z = -c.z; // turning over reverses every stack
      }
      return null;
    }
    if (step.type === 'punch') {
      let hit = cells.filter((c) => c.x === step.x && c.y === step.y);
      if (step.depth) hit = hit.sort((a, b) => b.z - a.z).slice(0, step.depth);
      return hit.map((c) => [c.ox, c.oy]);
    }
    throw new Error('unknown step ' + step.type);
  }

  function layerMap(cells) {
    const m = new Map();
    for (const c of cells) {
      const k = c.x + ',' + c.y;
      m.set(k, (m.get(k) || 0) + 1);
    }
    return m;
  }

  // Run a full puzzle; returns the set of holed original cells and per-step snapshots.
  function solve(puzzle, keepSnapshots) {
    const cells = initState(puzzle.N);
    const holes = new Set();
    const snaps = keepSnapshots ? [clone(cells)] : null;
    for (const s of puzzle.steps) {
      const h = apply(cells, s);
      if (h) for (const [x, y] of h) holes.add(x + ',' + y);
      if (snaps) snaps.push(clone(cells));
    }
    return { holes, snaps };
  }

  // ---------- generator ----------
  function genFold(r, cells, cfg) {
    const b = bounds(cells);
    for (let tries = 0; tries < 60; tries++) {
      const axis = pick(r, cfg.types);
      let c;
      if (axis === 'H' || axis === 'V') {
        const lo = axis === 'H' ? b.minY : b.minX;
        const hi = axis === 'H' ? b.maxY : b.maxX;
        if (hi <= lo) continue;
        if (cfg.offCentre) c = randInt(r, lo, hi - 1);
        else c = Math.floor((lo + hi - 1) / 2) + (((hi - lo) % 2 === 0) && r() < 0.5 ? 1 : 0);
      } else if (axis === 'D') {
        c = randInt(r, b.minY - b.maxX + 1, b.maxY - b.minX - 1);
      } else {
        c = randInt(r, b.minX + b.minY + 1, b.maxX + b.maxY - 1);
      }
      const step = { type: 'fold', axis, c, side: r() < 0.5 ? -1 : 1 };
      let mov = 0, stay = 0;
      const stayPos = new Set();
      for (const cell of cells) {
        const sd = sideOf(step, cell);
        if (sd === step.side) mov++; else { stay++; stayPos.add(cell.x + ',' + cell.y); }
      }
      if (!mov || !stay) continue;
      // require the flap to land on paper at least somewhere (a real fold, not a slide)
      let overlap = false;
      for (const cell of cells) {
        if (sideOf(step, cell) === step.side) {
          const p = reflect(step, cell);
          if (stayPos.has(p.x + ',' + p.y)) { overlap = true; break; }
        }
      }
      if (!overlap) continue;
      return step;
    }
    return null;
  }

  function genCandidate(r, cfg) {
    const cells = initState(cfg.N);
    const steps = [];
    let punchesLeft = cfg.punches;
    for (let i = 0; i < cfg.folds; i++) {
      // optional manipulation before the fold
      if (cfg.rotations && i > 0 && r() < 0.3) {
        const s = { type: 'rotate', dir: pick(r, ['cw', 'ccw', '180']) };
        apply(cells, s); steps.push(s);
      }
      if (cfg.flips && i > 0 && r() < 0.25) {
        const s = { type: 'flip', dir: pick(r, ['lr', 'tb']) };
        apply(cells, s); steps.push(s);
      }
      const f = genFold(r, cells, cfg);
      if (!f) break;
      if (cfg.slideAll) f.slide = true;
      apply(cells, f); steps.push(f);
      // interleaved punch mid-sequence
      if (cfg.interleave && punchesLeft > 1 && i >= 1 && i < cfg.folds - 1 && r() < 0.35) {
        steps.push(genPunch(r, cells, null, cfg)); punchesLeft--;
      }
    }
    if (cfg.rotations && r() < 0.4) {
      const s = { type: 'rotate', dir: pick(r, ['cw', 'ccw', '180']) };
      apply(cells, s); steps.push(s);
    }
    const used = new Set();
    while (punchesLeft > 0) {
      const p = genPunch(r, cells, used, cfg);
      used.add(p.x + ',' + p.y);
      steps.push(p); punchesLeft--;
    }
    return steps;
  }

  // Punch where many layers are stacked (weighted by layer count squared).
  function genPunch(r, cells, used, cfg) {
    const p = genPunchPos(r, cells, used);
    if (cfg && cfg.shallow && r() < 0.6) {
      const n = cells.filter((c) => c.x === p.x && c.y === p.y).length;
      if (n >= 2) p.depth = randInt(r, 1, n - 1);
    }
    return p;
  }
  function genPunchPos(r, cells, used) {
    const m = layerMap(cells);
    const entries = [...m.entries()].filter(([k]) => !used || !used.has(k) || m.size <= used.size);
    const w = entries.map(([, n]) => n * n);
    const tot = w.reduce((a, b) => a + b, 0);
    let t = r() * tot;
    for (let i = 0; i < entries.length; i++) {
      t -= w[i];
      if (t <= 0) { const [x, y] = entries[i][0].split(',').map(Number); return { type: 'punch', x, y }; }
    }
    const [x, y] = entries[entries.length - 1][0].split(',').map(Number);
    return { type: 'punch', x, y };
  }

  // Is the hole pattern invariant under any non-trivial symmetry of the square?
  // (If so, a solver could shortcut half the work by symmetry.)
  function isSymmetric(N, holes) {
    const maps = [
      (x, y) => [N - 1 - x, y], (x, y) => [x, N - 1 - y], (x, y) => [y, x], (x, y) => [N - 1 - y, N - 1 - x],
      (x, y) => [N - 1 - x, N - 1 - y], (x, y) => [N - 1 - y, x], (x, y) => [y, N - 1 - x],
    ];
    for (const f of maps) {
      let same = true;
      for (const k of holes) {
        const [x, y] = k.split(',').map(Number);
        const [a, b] = f(x, y);
        if (!holes.has(a + ',' + b)) { same = false; break; }
      }
      if (same) return true;
    }
    return false;
  }

  // An "edge trap": a slide whose offset is set by an almost-empty edge row or column
  // (2 or fewer occupied cells along a side at least 4 long). Missing such a sliver
  // shifts every later coordinate; it is what beat Claude in self-play round 2.
  function edgeTraps(cells) {
    const b = bounds(cells);
    const left = new Set(), top = new Set();
    for (const c of cells) { if (c.x === b.minX) left.add(c.y); if (c.y === b.minY) top.add(c.x); }
    let t = 0;
    if (b.maxY - b.minY >= 3 && left.size <= 2) t++;
    if (b.maxX - b.minX >= 3 && top.size <= 2) t++;
    return t;
  }
  const slides = (s) => (s.type === 'fold' && s.slide) || s.type === 'rotate';
  function countTraps(puzzle) {
    const cells = initState(puzzle.N);
    let traps = 0;
    for (const s of puzzle.steps) {
      if (slides(s)) {
        // measure the edge as it will be just before the slide (after the fold/turn itself)
        const tmp = clone(cells);
        apply(tmp, { ...s, slide: false, type: s.type === 'rotate' ? 'rotate' : 'fold' });
        if (s.type === 'fold') traps += edgeTraps(tmp);
        else traps += edgeTraps(tmp); // rotate already normalises; edges are the same cells
      }
      apply(cells, s);
    }
    return traps;
  }

  // Difficulty score of a candidate: total layers pierced (deep stacks = exponential
  // work), with hard constraints that keep the answer an informative pattern.
  function scoreCandidate(puzzle, cfg) {
    const cells = initState(puzzle.N);
    const holes = new Set();
    let pierced = 0, wasted = 0;
    for (const s of puzzle.steps) {
      const h = apply(cells, s);
      if (h) {
        let fresh = 0;
        for (const [x, y] of h) { const k = x + ',' + y; if (!holes.has(k)) { holes.add(k); fresh++; } }
        pierced += h.length;
        if (fresh === 0) wasted++;
      }
    }
    const area = puzzle.N * puzzle.N;
    const frac = holes.size / area;
    let penalty = 0;
    if (wasted) penalty += 1e6;
    if (holes.size < 2 || frac > 0.45) penalty += 1e6;
    if (frac < 0.12 && cfg.level >= 3) penalty += 1e5 * (0.12 - frac);
    if (cfg.level >= 3 && isSymmetric(puzzle.N, holes)) penalty += 5e5;
    const diag = puzzle.steps.filter((s) => s.type === 'fold' && (s.axis === 'D' || s.axis === 'A')).length;
    const shallow = puzzle.steps.filter((s) => s.type === 'punch' && s.depth).length;
    if (cfg.shallow && shallow === 0) penalty += 2e5;
    const traps = cfg.trapWeight ? countTraps(puzzle) : 0;
    return pierced * 10 + diag * 15 + shallow * 120 + traps * cfg.trapWeight + puzzle.steps.length - penalty;
  }

  function generate(level, seed) {
    const cfg = config(level);
    const r = rng((seed >>> 0) ^ Math.imul(level, 0x9e3779b1));
    let best = null, bestScore = -Infinity;
    for (let i = 0; i < cfg.candidates; i++) {
      const steps = genCandidate(r, cfg);
      const puzzle = { level: cfg.level, seed, N: cfg.N, steps };
      const score = scoreCandidate(puzzle, cfg);
      if (score > bestScore) { bestScore = score; best = puzzle; }
    }
    return best;
  }

  // ---------- difficulty metrics ----------
  function metrics(puzzle) {
    const { holes } = solve(puzzle);
    const folds = puzzle.steps.filter((s) => s.type === 'fold');
    const punches = puzzle.steps.filter((s) => s.type === 'punch');
    // max layers ever reached
    const cells = initState(puzzle.N);
    let maxLayers = 1;
    for (const s of puzzle.steps) {
      apply(cells, s);
      for (const n of layerMap(cells).values()) if (n > maxLayers) maxLayers = n;
    }
    return {
      N: puzzle.N,
      steps: puzzle.steps.length,
      folds: folds.length,
      diagonalFolds: folds.filter((f) => f.axis === 'D' || f.axis === 'A').length,
      punches: punches.length,
      shallowPunches: punches.filter((p) => p.depth).length,
      edgeTraps: countTraps(puzzle),
      holes: holes.size,
      holeFraction: +(holes.size / (puzzle.N * puzzle.N)).toFixed(2),
      symmetric: isSymmetric(puzzle.N, holes),
      maxLayers,
      // rough work estimate: every cell must be tracked through every step
      work: puzzle.N * puzzle.N * puzzle.steps.length,
    };
  }

  // ---------- text rendering ----------
  function describeFold(s) {
    const k = s.c;
    if (s.axis === 'H') return s.side < 0
      ? `Fold along the horizontal line between rows y=${k} and y=${k + 1}: everything ABOVE the line (y ≤ ${k}) flips DOWN over it.`
      : `Fold along the horizontal line between rows y=${k} and y=${k + 1}: everything BELOW the line (y ≥ ${k + 1}) flips UP over it.`;
    if (s.axis === 'V') return s.side < 0
      ? `Fold along the vertical line between columns x=${k} and x=${k + 1}: everything LEFT of the line (x ≤ ${k}) flips RIGHT over it.`
      : `Fold along the vertical line between columns x=${k} and x=${k + 1}: everything RIGHT of the line (x ≥ ${k + 1}) flips LEFT over it.`;
    if (s.axis === 'D') return `Fold along the diagonal through the cell centres where y − x = ${k} (runs top-left → bottom-right): the part where y − x ${s.side < 0 ? '<' : '>'} ${k} (${s.side < 0 ? 'upper-right' : 'lower-left'} side) flips over onto the other side. Cells on the line stay put.`;
    return `Fold along the anti-diagonal through the cell centres where x + y = ${k} (runs bottom-left → top-right): the part where x + y ${s.side < 0 ? '<' : '>'} ${k} (${s.side < 0 ? 'upper-left' : 'lower-right'} side) flips over onto the other side. Cells on the line stay put.`;
  }

  function describe(s) {
    if (s.type === 'fold') return describeFold(s) + (s.slide ? ' Then slide the paper so its leftmost occupied column is x=0 and its topmost occupied row is y=0.' : '');
    if (s.type === 'rotate') {
      const what = s.dir === 'cw' ? '90° clockwise' : s.dir === 'ccw' ? '90° counter-clockwise' : '180°';
      return `Rotate the folded paper ${what}, then slide it so its leftmost occupied column is x=0 and its topmost occupied row is y=0.`;
    }
    if (s.type === 'flip') {
      return s.dir === 'lr'
        ? 'Turn the folded paper over left-to-right, in place: its bounding box stays where it is, the column at its left edge swaps with the column at its right edge, and every stack is now upside down.'
        : 'Turn the folded paper over top-to-bottom, in place: its bounding box stays where it is, the row at its top edge swaps with the row at its bottom edge, and every stack is now upside down.';
    }
    if (s.type === 'punch') return s.depth
      ? `PUNCH a shallow hole at cell (x=${s.x}, y=${s.y}) that goes through only the TOP ${s.depth} layer${s.depth > 1 ? 's' : ''} stacked there.`
      : `PUNCH a hole straight through every layer at cell (x=${s.x}, y=${s.y}).`;
  }

  const RULES = [
    'Coordinates: x grows to the right, y grows DOWN. The table is infinite, so after folding the paper may sit at negative coordinates.',
    'Every fold is an exact mirror reflection of the moving part across the fold line; the other part does not move.',
    'Diagonal fold lines pass through cell centres; a cell exactly on the line folds onto itself and stays where it is.',
    'A punch goes through every layer of paper stacked at that cell at that moment, unless it says it is shallow.',
    'Layer order: a folded flap always lands ON TOP of the paper beneath it, so its own layers end up in reverse order. Rotating keeps the order; turning the paper over turns every stack upside down.',
    'At the end the paper is unfolded back to the original sheet. Report every cell of the original sheet that has a hole.',
  ];

  function toText(puzzle) {
    const lines = [];
    lines.push(`FOLD — level ${puzzle.level} (seed ${puzzle.seed})`);
    lines.push(`Start: a ${puzzle.N}×${puzzle.N} sheet covering cells x=0..${puzzle.N - 1}, y=0..${puzzle.N - 1}.`);
    const tl = timeLimit(puzzle.level);
    if (tl) lines.push(`TIME LIMIT: ${fmtTime(tl)}, compulsory. The clock starts with your first move (in this text version: opening the puzzle), and an answer handed in after it runs out fails, however correct.`);
    lines.push('');
    lines.push('Rules:');
    RULES.forEach((r) => lines.push('  - ' + r));
    lines.push('');
    lines.push('Steps:');
    puzzle.steps.forEach((s, i) => lines.push(`  ${i + 1}. ${describe(s)}`));
    lines.push('');
    lines.push(`Answer: ${[8, 11, 18].includes(puzzle.N) ? 'an' : 'a'} ${puzzle.N}-line grid of the unfolded sheet, row y=0 first, '#' for a hole and '.' for intact paper.`);
    return lines.join('\n');
  }

  function holesToGrid(N, holes) {
    const rows = [];
    for (let y = 0; y < N; y++) {
      let row = '';
      for (let x = 0; x < N; x++) row += holes.has(x + ',' + y) ? '#' : '.';
      rows.push(row);
    }
    return rows.join('\n');
  }

  // Is an answer exactly N rows of N cells (after the same clean-up parseGrid does)? Returns null if fine, else why not.
  function gridShapeError(N, text) {
    const rows = String(text).split(/\r?\n/).map((l) => l.replace(/[^#.xXoO1-9]/g, '')).filter((l) => l.length > 0);
    if (rows.length !== N) return `the grid has ${rows.length} rows; it needs ${N}`;
    const bad = rows.findIndex((r) => r.length !== N);
    if (bad >= 0) return `row y=${bad} has ${rows[bad].length} cells; every row needs ${N}`;
    return null;
  }

  function parseGrid(N, text) {
    const rows = String(text).split(/\r?\n/).map((l) => l.replace(/[^#.xXoO1-9]/g, '')).filter((l) => l.length > 0);
    const holes = new Set();
    for (let y = 0; y < Math.min(N, rows.length); y++)
      for (let x = 0; x < Math.min(N, rows[y].length); x++)
        if (rows[y][x] !== '.') holes.add(x + ',' + y);
    return holes;
  }

  function grade(truth, guess) {
    let tp = 0;
    for (const k of guess) if (truth.has(k)) tp++;
    const fp = guess.size - tp, fn = truth.size - tp;
    return { correct: fp === 0 && fn === 0, truePositive: tp, falsePositive: fp, missed: fn, total: truth.size };
  }

  const FOLD = { timeLimit, fmtTime, fmtLeft, fmtUsed, TIME_FROM_LEVEL, countTraps, isSymmetric, scoreCandidate, rng, config, initState, bounds, apply, solve, generate, metrics, describe, toText, holesToGrid, parseGrid, gridShapeError, grade, layerMap, RULES };
  if (typeof module !== 'undefined' && module.exports) module.exports = FOLD;
  else root.FOLD = FOLD;
})(typeof window !== 'undefined' ? window : globalThis);
