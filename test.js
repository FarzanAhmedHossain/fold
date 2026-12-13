// Cross-checks the forward solver against an independent backward (preimage) solver,
// and checks generator invariants. Run: node test.js
const F = require('./fold.js');
let fails = 0;
const assert = (c, m) => { if (!c) { fails++; console.error('FAIL', m); } };

// Independent backward solver: pull each punched point back through inverse steps.
function backward(p) {
  // forward pass on bare position sets only to know bounding boxes for rotate/flip
  let occ = new Set();
  for (let y = 0; y < p.N; y++) for (let x = 0; x < p.N; x++) occ.add(x + ',' + y);
  const bboxes = [];
  const pts = () => [...occ].map((k) => k.split(',').map(Number));
  const side = (s, x, y) => s.axis === 'H' ? (y <= s.c ? -1 : 1) : s.axis === 'V' ? (x <= s.c ? -1 : 1)
    : s.axis === 'D' ? Math.sign(y - x - s.c) : Math.sign(x + y - s.c);
  const refl = (s, x, y) => s.axis === 'H' ? [x, 2 * s.c + 1 - y] : s.axis === 'V' ? [2 * s.c + 1 - x, y]
    : s.axis === 'D' ? [y - s.c, x + s.c] : [s.c - y, s.c - x];
  const fwd = (s, x, y, bb) => {
    if (s.type === 'fold') return side(s, x, y) === s.side ? refl(s, x, y) : [x, y];
    if (s.type === 'rotate') {
      let q = s.dir === 'cw' ? [-y, x] : s.dir === 'ccw' ? [y, -x] : [-x, -y];
      return [q[0] - bb.rx, q[1] - bb.ry];
    }
    if (s.type === 'flip') return s.dir === 'lr' ? [bb.minX + bb.maxX - x, y] : [x, bb.minY + bb.maxY - y];
    return [x, y];
  };
  for (const s of p.steps) {
    const P = pts();
    const bb = { minX: Math.min(...P.map((q) => q[0])), maxX: Math.max(...P.map((q) => q[0])), minY: Math.min(...P.map((q) => q[1])), maxY: Math.max(...P.map((q) => q[1])) };
    if (s.type === 'rotate') {
      const R = P.map(([x, y]) => (s.dir === 'cw' ? [-y, x] : s.dir === 'ccw' ? [y, -x] : [-x, -y]));
      bb.rx = Math.min(...R.map((q) => q[0])); bb.ry = Math.min(...R.map((q) => q[1]));
    }
    bboxes.push(bb);
    occ = new Set(P.map(([x, y]) => fwd(s, x, y, bb).join(',')));
  }
  // inverse images, step by step
  const inv = (s, x, y, bb) => {
    if (s.type === 'fold') {
      const out = [];
      if (side(s, x, y) !== s.side) out.push([x, y]);
      const [a, b] = refl(s, x, y);
      if (side(s, a, b) === s.side) out.push([a, b]);
      return out;
    }
    if (s.type === 'rotate') {
      const X = x + bb.rx, Y = y + bb.ry;
      return [s.dir === 'cw' ? [Y, -X] : s.dir === 'ccw' ? [-Y, X] : [-X, -Y]];
    }
    if (s.type === 'flip') return [fwd(s, x, y, bb)]; // involution
    return [[x, y]];
  };
  const holes = new Set();
  p.steps.forEach((s, i) => {
    if (s.type !== 'punch') return;
    let set = [[s.x, s.y]];
    for (let j = i - 1; j >= 0; j--) set = set.flatMap(([x, y]) => inv(p.steps[j], x, y, bboxes[j]));
    for (const [x, y] of set) if (x >= 0 && y >= 0 && x < p.N && y < p.N) holes.add(x + ',' + y);
  });
  return holes;
}

// Independent forward solver #2: explicit per-position stacks (arrays bottom->top).
function stacks(p) {
  let st = new Map();
  for (let y = 0; y < p.N; y++) for (let x = 0; x < p.N; x++) st.set(x + ',' + y, [[x, y]]);
  const keys = () => [...st.keys()].map((k) => k.split(',').map(Number));
  const side = (s, x, y) => s.axis === 'H' ? (y <= s.c ? -1 : 1) : s.axis === 'V' ? (x <= s.c ? -1 : 1)
    : s.axis === 'D' ? Math.sign(y - x - s.c) : Math.sign(x + y - s.c);
  const refl = (s, x, y) => s.axis === 'H' ? [x, 2 * s.c + 1 - y] : s.axis === 'V' ? [2 * s.c + 1 - x, y]
    : s.axis === 'D' ? [y - s.c, x + s.c] : [s.c - y, s.c - x];
  const shift = () => { const K = keys(); const mx = Math.min(...K.map((q) => q[0])), my = Math.min(...K.map((q) => q[1]));
    const n = new Map(); for (const [k, v] of st) { const [x, y] = k.split(',').map(Number); n.set((x - mx) + ',' + (y - my), v); } st = n; };
  const holes = new Set();
  for (const s of p.steps) {
    if (s.type === 'fold') {
      const n = new Map();
      for (const [k, v] of st) { const [x, y] = k.split(',').map(Number); if (side(s, x, y) !== s.side) n.set(k, v.slice()); }
      for (const [k, v] of st) { const [x, y] = k.split(',').map(Number); if (side(s, x, y) === s.side) {
        const d = refl(s, x, y).join(','); n.set(d, (n.get(d) || []).concat(v.slice().reverse())); } }
      st = n; if (s.slide) shift();
    } else if (s.type === 'rotate') {
      const n = new Map(); for (const [k, v] of st) { const [x, y] = k.split(',').map(Number);
        n.set((s.dir === 'cw' ? [-y, x] : s.dir === 'ccw' ? [y, -x] : [-x, -y]).join(','), v); } st = n; shift();
    } else if (s.type === 'flip') {
      const K = keys(); const a = Math.min(...K.map((q) => q[0])) + Math.max(...K.map((q) => q[0])), b = Math.min(...K.map((q) => q[1])) + Math.max(...K.map((q) => q[1]));
      const n = new Map(); for (const [k, v] of st) { const [x, y] = k.split(',').map(Number);
        n.set((s.dir === 'lr' ? [a - x, y] : [x, b - y]).join(','), v.slice().reverse()); } st = n;
    } else if (s.type === 'punch') {
      const v = st.get(s.x + ',' + s.y) || [];
      const hit = s.depth ? v.slice(-s.depth) : v;
      for (const [x, y] of hit) holes.add(x + ',' + y);
    }
  }
  return holes;
}

let checked = 0;
for (let L = 1; L <= 16; L++) {
  for (let seed = 1; seed <= 6; seed++) {
    const p = F.generate(L, seed);
    const a = F.solve(p).holes;
    const usesNew = p.steps.some((s) => s.slide || s.depth);
    if (!usesNew) { const b = backward(p); assert(a.size === b.size && [...a].every((k) => b.has(k)), `forward/backward mismatch L${L} s${seed}`); }
    const c = stacks(p);
    assert(a.size === c.size && [...a].every((k) => c.has(k)), `engine/stack-solver mismatch L${L} s${seed}`);
    const p2 = F.generate(L, seed);
    assert(JSON.stringify(p) === JSON.stringify(p2), `non-deterministic L${L} s${seed}`);
    const m = F.metrics(p);
    if (L >= 3) assert(!m.symmetric, `symmetric answer L${L} s${seed}`);
    assert(m.holes >= 2 && m.holeFraction <= 0.45, `bad hole count L${L} s${seed}: ${m.holes}`);
    // grading round-trip
    const grid = F.holesToGrid(p.N, a);
    assert(F.grade(a, F.parseGrid(p.N, grid)).correct, `grade round-trip L${L} s${seed}`);
    checked++;
  }
}
console.log(fails ? `${fails} failures` : `all ${checked} puzzles OK (engine == stack solver (and == backward solver where it applies), deterministic, asymmetric)`);
process.exit(fails ? 1 : 0);
