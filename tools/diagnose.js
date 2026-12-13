// For a failed answer, find single-step misreadings that reproduce it exactly.
if (process.argv.length < 6) { console.log('Usage: node tools/diagnose.js <level> <seed> results.json <index|x> [engine.js]'); process.exit(2); }
const F = require(process.argv[6] ? require('path').resolve(process.argv[6]) : '../fold.js');
const [level, seed, file, idx] = process.argv.slice(2);
const res = JSON.parse(require('fs').readFileSync(file, 'utf8')).find((r) => r.level == level && r.seed == seed);
const p = F.generate(+level, +seed);
const guess = F.parseGrid(p.N, res.grid);
const variants = (s) => {
  const v = [];
  if (s.type === 'fold') { v.push({ ...s, side: -s.side, why: 'other side folds' }); if (s.slide) v.push({ ...s, slide: false, why: 'forgot slide' }); v.push({ ...s, c: s.c + 1, why: 'line off by +1' }); v.push({ ...s, c: s.c - 1, why: 'line off by -1' }); }
  if (s.type === 'rotate') for (const d of ['cw', 'ccw', '180']) if (d !== s.dir) v.push({ ...s, dir: d, why: 'rotated ' + d });
  if (s.type === 'flip') v.push({ ...s, dir: s.dir === 'lr' ? 'tb' : 'lr', why: 'flipped other axis' });
  if (s.type === 'punch') { if (s.depth) { v.push({ ...s, depth: s.depth + 1, why: 'depth +1' }, { ...s, depth: s.depth - 1, why: 'depth -1' }); } for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) v.push({ ...s, x: s.x + dx, y: s.y + dy, why: `punch moved ${dx},${dy}` }); }
  return v;
};
const out = [];
p.steps.forEach((s, i) => {
  for (const alt of variants(s)) {
    const q = { ...p, steps: p.steps.map((t, j) => (j === i ? alt : t)) };
    let g; try { g = F.grade(F.solve(q).holes, guess); } catch (e) { continue; }
    out.push({ step: i + 1, why: alt.why, wrong: g.falsePositive + g.missed, exact: g.correct });
  }
});
out.sort((a, b) => a.wrong - b.wrong);
const g0 = F.grade(F.solve(p).holes, guess);
console.log(`L${level} s${seed}: ${g0.falsePositive + g0.missed} cells wrong as played. Best single-step explanations:`);
out.slice(0, 5).forEach((o) => console.log(`  step ${o.step} (${o.why}): ${o.exact ? 'EXACT MATCH' : o.wrong + ' cells off'}`));
