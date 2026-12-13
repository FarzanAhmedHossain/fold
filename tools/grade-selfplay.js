// Grade a self-play results file: node tools/grade-selfplay.js results.json [engine.js]
if (!process.argv[2]) { console.log('Usage: node tools/grade-selfplay.js results.json [engine.js]'); process.exit(2); }
// results.json: [{level, seed, grid, confidence, hardest_part}]
const F = require(process.argv[3] ? require('path').resolve(process.argv[3]) : '../fold.js');
const res = JSON.parse(require('fs').readFileSync(process.argv[2], 'utf8'));
res.sort((a, b) => a.seed - b.seed || a.level - b.level);
const rows = [];
for (const r of res) {
  const p = F.generate(r.level, r.seed);
  const g = F.grade(F.solve(p).holes, F.parseGrid(p.N, r.grid || ''));
  const m = F.metrics(p);
  rows.push({ level: r.level, seed: r.seed, pass: g.correct, found: `${g.truePositive}/${g.total}`, wrong: g.falsePositive, layers: m.maxLayers, steps: m.steps, conf: r.confidence, note: (r.hardest_part || '').slice(0, 160) });
}
console.log('| level | seed | result | holes found | wrong marks | deepest stack | steps | confidence |');
console.log('|---:|---:|---|---:|---:|---:|---:|---:|');
for (const r of rows) console.log(`| ${r.level} | ${r.seed} | ${r.pass ? 'pass' : 'FAIL'} | ${r.found} | ${r.wrong} | ${r.layers} | ${r.steps} | ${r.conf} |`);
const bySeed = {};
for (const r of rows) {
  bySeed[r.seed] = bySeed[r.seed] || { climb: 0, broken: false, passes: 0 };
  const s = bySeed[r.seed];
  if (r.pass) s.passes++;
  if (s.start === undefined) s.start = r.level - 1, s.climb = r.level - 1;
  if (!s.broken && r.pass && r.level === s.climb + 1) s.climb = r.level; else if (!r.pass) s.broken = true;
}
console.log('\nHighest level cleared without a miss, per seed:', JSON.stringify(Object.fromEntries(Object.entries(bySeed).map(([k, v]) => [k, v.climb]))));
console.log('\nNotes from failed levels:');
for (const r of rows) if (!r.pass) console.log(`- L${r.level} s${r.seed}: ${r.note}`);
