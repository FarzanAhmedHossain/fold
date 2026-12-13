// Tests for the compulsory clock in the CLI. Run: node test-timer.js
// Elapsed time is simulated by moving a session's startedAt back (the CLI itself has no clock override).
const { execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const F = require('./fold.js');

const DIR = fs.mkdtempSync(path.join(os.tmpdir(), 'fold-timer-'));
const env = { ...process.env, FOLD_SESSIONS: DIR };
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } else console.log('ok  ', m); };
function cli(args, input, extraEnv) {
  try { return { code: 0, out: execFileSync('node', [path.join(__dirname, 'fold-cli.js'), ...args], { env: { ...env, ...extraEnv }, input: input || '', encoding: 'utf8' }) }; }
  catch (e) { return { code: e.status, out: String(e.stdout) }; }
}
const age = (L, s, sec) => { const f = path.join(DIR, `L${L}-s${s}.json`); const o = JSON.parse(fs.readFileSync(f, 'utf8')); o.startedAt -= sec * 1000; fs.writeFileSync(f, JSON.stringify(o)); };
const key = (L, s) => { const p = F.generate(L, s); return F.holesToGrid(p.N, F.solve(p).holes); };
const result = (L, s) => JSON.parse(cli(['result', L, s]).out);

// limits
ok(F.timeLimit(15) === null && F.timeLimit(16) === 300 && F.timeLimit(40) === 300, 'levels below 16 untimed, 16 and up 5:00');
ok(F.fmtLeft(0.4) === '0:01' && F.fmtLeft(0) === '0:00' && F.fmtUsed(299.6) === '4:59' && F.fmtUsed(300.4) === '5:00', 'time left rounds up, time used rounds down');


const progress = (b) => fs.writeFileSync(path.join(DIR, 'progress.json'), JSON.stringify({ baseline: b }));
progress(15); // levels 1-15 passed, so 16 is the open level
let r;

// late, even if correct, fails
cli(['start', '16', '12']); age(16, 12, 301);
ok(/TOO LATE/.test(cli(['submit', '16', '12', '-'], key(16, 12)).out), 'late submission flagged');
r = result(16, 12); ok(!r.pass && r.correct && !r.inTime, 'correct but late: fail');

// showing the puzzle again never resets the clock
cli(['start', '16', '13']); age(16, 13, 200);
ok(/started 3:2\d ago, 1:[34]\d left/.test(cli(['start', '16', '13']).out), 're-running start keeps the original clock');
ok(/started 3:2\d ago/.test(cli(['play', '16', '13']).out), 'play on a timed level shows the same running clock');

// play on a timed level starts the clock; dev tools refuse timed levels
cli(['play', '16', '14']);
ok(fs.existsSync(path.join(DIR, 'L16-s14.json')), 'play on a timed level starts its clock');
for (const c of [['answer', '16', '15'], ['check', '16', '15', '-'], ['batch', '15', '16', '15']]) ok(cli(c, '').code === 2, `${c[0]} refuses a timed level without --dev`);
ok(cli(['answer', '16', '15', '--dev']).code === 3 && cli(['play', '16', '15', '--dev']).code === 3, '--dev refuses a level not yet passed');
ok(!fs.existsSync(path.join(DIR, 'L16-s15.json')), 'dev tools never create a session');

// no clock override, no aliases
cli(['start', '16', '16'], '', { FOLD_NOW: '1' }); age(16, 16, 400);
cli(['submit', '16', '16', '-'], key(16, 16), { FOLD_NOW: String(Date.now() - 400000 + 60000) });
ok(!result(16, 16).pass, 'FOLD_NOW is ignored: a late answer stays late');
for (const [L, s] of [['16.5', '17'], ['16', '4294967313'], ['16', '1.5'], ['16', '-3'], ['1e1', '2'], ['16', '0x10']]) ok(cli(['start', L, s]).code === 2, `rejects level ${L} seed ${s}`);

// a correct answer inside the limit passes
cli(['start', '16', '11']); age(16, 11, 290);
ok(/Answer received 4:5\d/.test(cli(['submit', '16', '11', '-'], key(16, 11)).out), 'submission reports the time it arrived');
r = result(16, 11); ok(r.pass && r.inTime && r.correct, 'correct and in time: pass');
ok(cli(['submit', '16', '11', '-'], key(16, 11)).code === 2, 'second submission refused');

// progression: passing 16 opens 17 and closes 16
ok(JSON.parse(cli(['progress']).out).open === 17, 'passing level 16 opens level 17');
ok(cli(['start', '16', '30']).code === 3 && !fs.existsSync(path.join(DIR, 'L16-s30.json')), 'a passed level cannot be started again');
ok(cli(['start', '18', '30']).code === 3 && cli(['play', '18', '30']).code === 3, 'a level two ahead is locked');
ok(/started/.test(cli(['start', '16', '13']).out), 'a session already running on a closed level can still be shown');
cli(['start', '17', '31']); age(17, 31, 100);
ok(cli(['start', '18', '31']).code === 3, 'level 18 stays locked while 17 is only being attempted');
ok(cli(['play', '16', '40']).code === 3 && cli(['play', '18', '40']).code === 3, 'play refuses passed and locked levels too');
cli(['submit', '17', '31', '-'], '.'.repeat(16));
ok(cli(['start', '18', '31']).code === 3, 'a failed attempt does not open the next level');
cli(['start', '17', '32']); age(17, 32, 250); cli(['submit', '17', '32', '-'], key(17, 32));
ok(JSON.parse(cli(['progress']).out).open === 18 && cli(['start', '18', '33']).code === 0, 'passing 17 in time opens 18');
cli(['start', '18', '34']); age(18, 34, 400); cli(['submit', '18', '34', '-'], key(18, 34));
ok(JSON.parse(cli(['progress']).out).open === 18, 'a correct but late answer does not open the next level');
ok(cli(['answer', '16', '1', '--dev']).code === 0 && cli(['check', '16', '1', '-', '--dev'], key(16, 1)).code === 0, '--dev works on a passed level');
for (const c of [['answer', '19', '1', '--dev'], ['play', '19', '1', '--dev'], ['batch', '18', '18', '1', '--dev'], ['start', '19', '1', '--dev'], ['answer', '18', '1', '--dev']]) ok(cli(c).code === 3, `${c.join(' ')} refused: not passed`);

// bad files in the sessions dir never block play or count as passes
fs.writeFileSync(path.join(DIR, 'L18-s90.json'), '{bad'); fs.writeFileSync(path.join(DIR, 'L18-s91.json'), ''); fs.mkdirSync(path.join(DIR, 'L18-s92.json'));
ok(JSON.parse(cli(['progress']).out).open === 18 && cli(['start', '18', '93']).code === 0, 'corrupt, empty or directory session files are ignored');
{ const p20 = F.generate(20, 7); fs.writeFileSync(path.join(DIR, 'L18-s94.json'), JSON.stringify({ level: 20, seed: 7, startedAt: Date.now(), submittedAt: Date.now() + 1000, timeLimit: 300, grid: key(20, 7) })); }
ok(!JSON.parse(cli(['progress']).out).passed.includes(20), 'a file whose name and contents disagree counts for nothing');
fs.writeFileSync(path.join(DIR, 'progress.json'), 'x');
ok(cli(['progress']).code === 0, 'an unreadable progress.json does not crash');
fs.writeFileSync(path.join(DIR, 'progress.json'), JSON.stringify({ baseline: 16, hold: 18 }));
ok(cli(['start', '18', '95']).code === 3 && !fs.existsSync(path.join(DIR, 'L18-s95.json')), 'a hold stops the open level from starting');
progress(16); // restore

// a wrongly shaped grid is refused and does not use up the attempt (level 18 is open here)
cli(['start', '18', '21']);
ok(/Not accepted: the grid has 1 rows; it needs 16/.test(cli(['submit', '18', '21', '-'], '##').out), 'too few rows refused');
ok(/row y=2 has 15 cells/.test(cli(['submit', '18', '21', '-'], key(18, 21).split('\n').map((l, i) => (i === 2 ? l.slice(1) : l)).join('\n')).out), 'short row refused');
ok(/Answer received/.test(cli(['submit', '18', '21', '-'], key(18, 21)).out) && result(18, 21).pass, 'a refused grid leaves the attempt open');

// untimed levels behave as before
progress(14); // reopen level 15 for these

cli(['start', '15', '18']); age(15, 18, 100000);
cli(['submit', '15', '18', '-'], F.holesToGrid(F.generate(15, 18).N, F.solve(F.generate(15, 18)).holes));
r = result(15, 18); ok(r.pass && r.timeLimit === null, 'untimed level passes however long it takes');
fs.unlinkSync(path.join(DIR, 'L15-s18.json')); // un-pass 15 so it is open again
ok(/Untimed level/.test(cli(['start', '15', '19']).out), 'untimed level says so');
ok(!/TIME LIMIT/.test(cli(['play', '15', '19']).out) && /TIME LIMIT: 5:00, compulsory/.test(F.toText(F.generate(16, 19))), 'only timed puzzles carry the TIME LIMIT line');

fs.rmSync(DIR, { recursive: true, force: true });
console.log(fails ? `${fails} failures` : 'all timer tests passed');
process.exit(fails ? 1 : 0);
