// Summarise timed play by level from a folder of session files.
//   node tools/level-summary.js [sessionsDir]
// Default folder: selfplay/sessions (your own play). Claude's are in playlog/sessions.
const fs = require('fs');
const path = require('path');
const F = require('../fold.js');

const dir = path.resolve(process.argv[2] || path.join(__dirname, '..', 'selfplay', 'sessions'));
if (!fs.existsSync(dir)) { console.log(`No sessions folder at ${dir}. Play with 'node fold-cli.js start <level> <seed>' first.`); process.exit(0); }
const byLevel = {};
for (const f of fs.readdirSync(dir)) {
  const m = /^L(\d+)-s(\d+)\.json$/.exec(f);
  if (!m) continue;
  let o; try { o = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch (e) { continue; }
  if (!o || o.level !== +m[1] || o.seed !== +m[2]) continue;
  const row = { seed: o.seed, startedAt: o.startedAt };
  if (o.submittedAt && typeof o.grid === 'string') {
    const p = F.generate(o.level, o.seed);
    const g = F.grade(F.solve(p).holes, F.parseGrid(p.N, o.grid));
    const el = (o.submittedAt - o.startedAt) / 1000;
    const inTime = !o.timeLimit || el <= o.timeLimit;
    Object.assign(row, { done: true, pass: g.correct && inTime, found: g.truePositive, total: g.total, wrong: g.falsePositive, el });
  }
  (byLevel[o.level] = byLevel[o.level] || []).push(row);
}
const levels = Object.keys(byLevel).map(Number).sort((a, b) => a - b);
if (!levels.length) { console.log('No sessions yet.'); process.exit(0); }
console.log('| Level | Sheet | Attempts | Passed on attempt | Winning seed | Holes | Time | Best failed attempt |');
console.log('|---:|---|---:|---:|---:|---|---|---|');
for (const L of levels) {
  const rows = byLevel[L].filter((r) => r.done).sort((a, b) => a.startedAt - b.startedAt);
  const N = F.config(L).N;
  const i = rows.findIndex((r) => r.pass);
  const win = rows[i];
  const fails = rows.filter((r) => !r.pass).sort((a, b) => (b.found - b.wrong) / b.total - (a.found - a.wrong) / a.total);
  const best = fails[0] ? `${fails[0].found}/${fails[0].total}, ${fails[0].wrong} wrong` : '–';
  console.log(`| ${L} | ${N}×${N} | ${rows.length} | ${win ? i + 1 : 'not yet'} | ${win ? win.seed : '–'} | ${win ? `${win.found}/${win.total}` : '–'} | ${win ? F.fmtUsed(win.el) : '–'} | ${best} |`);
}
