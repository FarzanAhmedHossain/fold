#!/usr/bin/env node
// FOLD command-line interface.
//   node fold-cli.js play <level> [seed]           print a puzzle as text (on a timed level this starts its clock, like start)
//   node fold-cli.js stats [maxLevel] [seeds]      difficulty curve across levels
// Development tools: only on levels already passed, and timed ones need --dev too (they show a puzzle without its clock):
//   node fold-cli.js answer <level> <seed>         print the solution (spoiler!)
//   node fold-cli.js check <level> <seed> <file>   grade an answer grid ('-' = stdin), no clock
//   node fold-cli.js batch <from> <to> <seed>      JSON puzzles + answers (harness use)
// Timed sessions. The clock is the real wall clock; one start, one submission:
//   node fold-cli.js start <level> <seed>          show the puzzle and start its clock; showing it again never resets it
//   node fold-cli.js submit <level> <seed> <file>  hand in an answer grid ('-' = stdin); says only when it arrived (a wrongly shaped grid is refused and doesn't count)
//   node fold-cli.js result <level> <seed>         grade a session: pass = every hole exact AND inside the time limit
//   node fold-cli.js progress                      which level is open: you may only play the lowest level not yet passed
// Progression: a level opens only once the one before it is passed. 'start' and 'play' work only on that level;
// already-passed levels are closed (no replaying 17 alongside 18), and so are the ones above it.
const fs = require('fs');
const path = require('path');
const F = require('./fold.js');

const argv = process.argv.slice(2);
const dev = argv.includes('--dev');
const [cmd, ...a] = argv.filter((x) => x !== '--dev');
const now = () => Date.now(); // the real clock only: there is no override
const SESS = process.env.FOLD_SESSIONS || path.join(__dirname, 'selfplay', 'sessions');

// Levels and seeds must be plain whole numbers, so one puzzle has exactly one clock
// (generate() floors the level and wraps the seed, so 16.5 or seed+2^32 would otherwise alias).
function intArg(v, name, min, max) {
  if (!/^\d+$/.test(String(v)) || Number(v) < min || Number(v) > max) {
    console.log(`Bad ${name}: ${v} (a whole number from ${min} to ${max}).`);
    process.exit(2);
  }
  return Number(v);
}
const lvl = (v, d = 1) => intArg(v === undefined ? d : v, 'level', 1, 999);
const sd = (v, d = 1) => intArg(v === undefined ? d : v, 'seed', 0, 4294967295);
// Development tools show a puzzle with no session and no clock, so they only work on levels already passed.
function guardDev(L, what) {
  if (!passedLevels().has(L)) {
    console.log(`Level ${L} isn't passed yet, so '${what}' won't show it. Development tools only work on passed levels.`);
    process.exit(3);
  }
}
function guardTimed(L, what) {
  if (F.timeLimit(L) && !dev) {
    console.log(`Level ${L} is timed: '${what}' would show it without its clock. Play it with 'start ${L} <seed>' (add --dev only for development).`);
    process.exit(2);
  }
}
const readText = (f) => (f === '-' || f === undefined ? fs.readFileSync(0, 'utf8') : fs.readFileSync(f, 'utf8'));

// Progression. A level counts as passed when one of its sessions passes (graded from the session files),
// or when progress.json's baseline covers it (levels 1-15 were passed in self-play rounds 1-6, before sessions existed).
const PROG = path.join(SESS, 'progress.json');
function readJSON(f) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return null; } }
function passedLevels() {
  const done = new Set();
  const prog = fs.existsSync(PROG) ? readJSON(PROG) : null;
  const base = prog && Number.isInteger(prog.baseline) ? prog.baseline : 0;
  for (let L = 1; L <= base; L++) done.add(L);
  let files = [];
  try { files = fs.readdirSync(SESS); } catch (e) { /* no sessions yet */ }
  for (const f of files) {
    const m = /^L(\d+)-s(\d+)\.json$/.exec(f);
    if (!m || done.has(+m[1])) continue;
    const o = readJSON(path.join(SESS, f)); // an unreadable or half-written file counts for nothing; it never blocks play
    // the level comes from the file name and must match the contents
    if (!o || o.level !== +m[1] || o.seed !== +m[2] || typeof o.grid !== 'string' || typeof o.startedAt !== 'number') continue;
    try { if (sessionResult(o).pass) done.add(o.level); } catch (e) { /* malformed: ignore */ }
  }
  return done;
}
function openLevel() { const d = passedLevels(); let L = 1; while (d.has(L)) L++; return L; }
function guardOpen(L) {
  const prog = fs.existsSync(PROG) ? readJSON(PROG) : null;
  if (prog && Number.isInteger(prog.hold) && L >= prog.hold) { // a pause the owner set: nothing at or above 'hold' starts
    console.log(`Level ${L} is on hold: play is paused before level ${prog.hold} until the owner lifts the hold.`);
    process.exit(3);
  }
  const open = openLevel();
  if (L === open) return;
  console.log(L < open
    ? `Level ${L} is already passed. Only level ${open} is open: you play one level at a time, in order.`
    : `Level ${L} is locked. Pass level ${open} first: a level opens only once the one before it is passed.`);
  process.exit(3);
}
function sessionResult(ses) {
  if (!ses.submittedAt) return { pass: false };
  const p = F.generate(ses.level, ses.seed);
  const g = F.grade(F.solve(p).holes, F.parseGrid(p.N, ses.grid));
  const elapsed = (ses.submittedAt - ses.startedAt) / 1000;
  const inTime = !ses.timeLimit || elapsed <= ses.timeLimit;
  return { g, elapsed, inTime, pass: g.correct && inTime };
}

const sessFile = (L, s) => path.join(SESS, `L${L}-s${s}.json`);
const readSess = (L, s) => {
  if (!fs.existsSync(sessFile(L, s))) return null;
  const o = readJSON(sessFile(L, s));
  if (!o) { console.log(`Session file for level ${L} seed ${s} is unreadable; play another seed.`); process.exit(2); }
  return o;
};
const writeSess = (o) => { // write-then-rename, so an interrupted write never leaves a half file
  fs.mkdirSync(SESS, { recursive: true });
  const f = sessFile(o.level, o.seed), tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(o, null, 1)); fs.renameSync(tmp, f);
};

function startSession(L, seed) {
  const p = F.generate(L, seed);
  let ses = readSess(L, seed);
  if (!ses) guardOpen(L); // re-showing a running session is fine; opening a new one needs the level open
  if (!ses) { ses = { level: L, seed, startedAt: now(), timeLimit: F.timeLimit(L) }; writeSess(ses); }
  console.log(F.toText(p));
  const el = (now() - ses.startedAt) / 1000;
  console.log('');
  console.log(ses.timeLimit
    ? `Clock: started ${F.fmtUsed(el)} ago, ${F.fmtLeft(ses.timeLimit - el)} left. Hand in with: node fold-cli.js submit ${L} ${seed} -   (grid on stdin). One submission only.`
    : `Untimed level. Hand in with: node fold-cli.js submit ${L} ${seed} -   (grid on stdin). One submission only.`);
}

if (cmd === 'play') {
  const L = lvl(a[0]), seed = sd(a[1]);
  if (dev) guardDev(L, 'play --dev'); else if (!readSess(L, seed)) guardOpen(L);
  if (F.timeLimit(L) && !dev) startSession(L, seed); // opening a timed puzzle is the first move
  else console.log(F.toText(F.generate(L, seed)));
} else if (cmd === 'start') {
  startSession(lvl(a[0]), sd(a[1]));
} else if (cmd === 'submit') {
  const L = lvl(a[0]), seed = sd(a[1]);
  const ses = readSess(L, seed);
  if (!ses) { console.log('No clock running for this level: run start first.'); process.exit(2); }
  if (ses.submittedAt) { console.log(`Already submitted ${F.fmtUsed((ses.submittedAt - ses.startedAt) / 1000)} after the start; one submission only.`); process.exit(2); }
  const txt = readText(a[2]);
  const shape = F.gridShapeError(F.generate(L, seed).N, txt);
  if (shape) { console.log(`Not accepted: ${shape}. Your attempt is not used up; fix the grid and submit again (the clock keeps running).`); process.exit(2); }
  ses.submittedAt = now(); ses.grid = txt; writeSess(ses);
  const el = (ses.submittedAt - ses.startedAt) / 1000;
  console.log(`Answer received ${F.fmtUsed(el)} after the clock started` + (ses.timeLimit ? ` (limit ${F.fmtLeft(ses.timeLimit)}${el > ses.timeLimit ? ': TOO LATE' : ''}).` : '.'));
} else if (cmd === 'result') {
  const L = lvl(a[0]), seed = sd(a[1]);
  const ses = readSess(L, seed);
  if (!ses || !ses.submittedAt) { console.log(JSON.stringify({ level: L, seed, status: ses ? 'running' : 'not started' })); process.exit(2); }
  const { g, elapsed, inTime } = sessionResult(ses);
  const out = { level: L, seed, pass: g.correct && inTime, correct: g.correct, inTime, elapsed: F.fmtUsed(elapsed), elapsedSeconds: +elapsed.toFixed(1), timeLimit: ses.timeLimit ? F.fmtLeft(ses.timeLimit) : null, found: `${g.truePositive}/${g.total}`, wrong: g.falsePositive };
  console.log(JSON.stringify(out));
  process.exit(out.pass ? 0 : 1);
} else if (cmd === 'progress') {
  const d = [...passedLevels()].sort((x, y) => x - y);
  console.log(JSON.stringify({ passed: d, open: openLevel() }));
} else if (cmd === 'answer') {
  const L = lvl(a[0]); guardTimed(L, 'answer'); guardDev(L, 'answer');
  const p = F.generate(L, sd(a[1]));
  console.log(F.holesToGrid(p.N, F.solve(p).holes));
} else if (cmd === 'check') {
  const L = lvl(a[0]); guardTimed(L, 'check'); guardDev(L, 'check');
  const p = F.generate(L, sd(a[1]));
  const g = F.grade(F.solve(p).holes, F.parseGrid(p.N, readText(a[2])));
  console.log(JSON.stringify(g));
  process.exit(g.correct ? 0 : 1);
} else if (cmd === 'batch') {
  const from = lvl(a[0]), to = lvl(a[1], 10), seed = sd(a[2]);
  for (let L = from; L <= to; L++) { guardTimed(L, 'batch'); guardDev(L, 'batch'); }
  const out = [];
  for (let L = from; L <= to; L++) {
    const p = F.generate(L, seed);
    out.push({ level: L, seed, N: p.N, text: F.toText(p), answer: F.holesToGrid(p.N, F.solve(p).holes), metrics: F.metrics(p) });
  }
  console.log(JSON.stringify(out));
} else if (cmd === 'stats') {
  const maxL = lvl(a[0], 15), seeds = intArg(a[1] === undefined ? 5 : a[1], 'seeds', 1, 1000);
  console.log('level  N  steps folds diag punches  holes  maxLayers   work');
  for (let L = 1; L <= maxL; L++) {
    const ms = [];
    for (let s = 1; s <= seeds; s++) ms.push(F.metrics(F.generate(L, s)));
    const avg = (k) => (ms.reduce((t, m) => t + m[k], 0) / ms.length);
    console.log(
      [L, avg('N'), avg('steps'), avg('folds'), avg('diagonalFolds'), avg('punches'), avg('holes'), avg('maxLayers'), avg('work')]
        .map((v, i) => (i === 0 ? String(v).padStart(5) : v.toFixed(1).padStart(i === 8 ? 8 : 6)))
        .join(' '),
    );
  }
} else {
  console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 15).join('\n'));
}
