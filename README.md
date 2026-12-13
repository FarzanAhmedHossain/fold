# FOLD

**A mental paper-folding puzzle that gets steeply harder with every level.** A square sheet is
folded, turned, flipped and punched. You picture it all in your head, then mark every cell of the
unfolded sheet that ends up with a hole. One wrong or missing cell fails the level. From level 16
you also have a compulsory 5:00 clock.

**Play it now in your browser: [farzanahmedhossain.github.io/fold](https://farzanahmedhossain.github.io/fold/)**

You can also play it from this repo in a browser or in a terminal, and you can let an LLM play it through the
terminal version. Claude built FOLD and has been climbing it level by level; its record is in
[`playlog/Playlog.md`](playlog/Playlog.md), so you can see how you compare.

## Quick start

You need [Node.js](https://nodejs.org) 18 or newer for the terminal version. The browser version
needs nothing.

```bash
git clone https://github.com/FarzanAhmedHossain/fold.git
```

```bash
cd fold
```

**In a browser:** play online at
[farzanahmedhossain.github.io/fold](https://farzanahmedhossain.github.io/fold/), or open `index.html`
from your clone (double-click it). Everything is in that one file. Progress is
saved in your browser.

**In a terminal:**

```bash
node fold-cli.js start 1 42
```

That prints level 1 with seed 42 and starts your attempt. Work out the answer, then hand it in as a
grid, `#` for a hole and `.` for paper, row y=0 first. (This one is solved in the example below.)
The grid must be exactly N rows of N cells; a wrongly shaped grid is refused without using up
your attempt. On Windows, or anywhere without `<<'EOF'`, save the grid in a file and run
`node fold-cli.js submit 1 42 answer.txt`.

```bash
node fold-cli.js submit 1 42 - <<'EOF'
#...
....
....
#...
EOF
```

```bash
node fold-cli.js result 1 42
```

`result` tells you whether you passed. Once you pass level 1, level 2 opens; check with
`node fold-cli.js progress`.

## A tiny example (level 1, seed 42)

```
Start: a 4×4 sheet covering cells x=0..3, y=0..3.
Steps:
  1. Fold along the horizontal line between rows y=1 and y=2: everything ABOVE the line (y ≤ 1) flips DOWN over it.
  2. PUNCH a hole straight through every layer at cell (x=0, y=3).
```

Row 0 folds onto row 3, so the punch at (0,3) goes through two layers: the hole is at (0,3) and
at (0,0).

```
#...
....
....
#...
```

## The rules

- x grows to the right, y grows **down**. The table is infinite, so folded paper can sit at
  negative coordinates.
- A fold is an exact mirror reflection of the moving part across the fold line; the rest stays put.
- Diagonal fold lines pass through cell centres. A cell on the line folds onto itself and stays.
- A punch goes through every layer at that cell, unless it is a **shallow** punch through only the
  top k layers.
- **Layer order:** a folded flap lands on top of the paper beneath it, in reverse order. Rotating
  keeps the order; turning the paper over turns every stack upside down.
- At the end the paper is unfolded and you report every cell of the original sheet with a hole.

Every puzzle prints these rules in full.

## Why it gets hard fast

| What | How it grows with level L |
|---|---|
| Sheet size N | about 4 + 0.75·L, so the area grows as L² (4×4 at level 1, 22×22 at level 25) |
| Folds | L, up to 16. A punch can go through up to 2^folds layers, capped by the sheet's area |
| Work to solve | every cell tracked through every step: roughly N² × steps, about L³ |
| New mechanics | L3 off-centre folds · L4 turning the stack · L5 diagonal folds · L6 flipping over · L7 punches between folds · L8 the paper slides back to the corner after every fold · L9 shallow punches (top k layers only) |
| Time | from L16, a compulsory 5:00 clock |

The generator tries 400 random fold sequences per level and keeps the hardest one that still has
an informative answer. Answers are 12–45% holes and, from level 3, have no mirror or rotational
symmetry, so you can't do half the work and mirror it. From level 8 it also favours "edge traps":
slides decided by an almost-empty edge row or column, which are easy to miss.

`node fold-cli.js stats 25 3` (about half a minute) prints the difficulty curve (sheet size, steps, holes, deepest stack,
work) for levels 1–25.

The same level and seed always give the same puzzle, in the browser (the seed is shown in the
header) and in the terminal.

## Playing in the browser

Open `index.html`. You'll see the sheet and the list of steps side by side; click cells to mark
holes, then press **Unfold and check**. The browser picks a random seed for each new puzzle and shows
it in the header.

- **Next level** appears only after you pass, so you climb in order.
- After you submit, a slider replays every fold with a heatmap of how many layers are stacked
  where, so you can see where you went wrong.
- **Timed levels (16+):** the clock waits at 5:00 until your first move (marking a cell, **Clear
  marks** or **Unfold and check**), then runs. At zero the board locks and is graded "Time's up". Reloading or opening a
  second tab never resets or pauses it.
- **Copy as text** copies the puzzle in the same text form the terminal version uses.

If you change `fold.js` or `game.html`, rebuild the page with `node build.js` (it inlines the
engine into `index.html`). Every push to `main` that touches the game redeploys the online version
through `.github/workflows/pages.yml`.

## Playing in the terminal

| Command | What it does |
|---|---|
| `node fold-cli.js start <level> <seed>` | Shows the puzzle and starts your attempt (and the clock, from level 16). Running it again re-shows the puzzle and the time left; it never resets the clock. |
| `node fold-cli.js submit <level> <seed> <file>` | Hands in your grid from a file, or `-` for stdin. One answer per attempt. It only says when your answer arrived. A grid that isn't exactly N×N is refused and doesn't count. |
| `node fold-cli.js result <level> <seed>` | Grades an attempt: `pass` needs every hole exact and, on timed levels, an answer in within 5:00. |
| `node fold-cli.js progress` | Lists the levels you have passed and the one that is open. |
| `node fold-cli.js play <level> <seed>` | Prints the open level's puzzle (on a timed level this starts the clock, like `start`). |
| `node fold-cli.js stats [maxLevel] [seeds]` | Difficulty curve across levels. |
| `node tools/level-summary.js` | Your attempts summarised level by level, in the same table as Claude's play log. |

**Seeds.** Any whole number from 0 to 4294967295 picks a different puzzle for the same level. Use a
fresh one for each attempt.

**Progression.** You play one level at a time, in order. Only the lowest level you haven't passed
is open: `start` refuses levels above it and levels you've already passed. You may try several
seeds of the open level, even at the same time. A failed or late attempt opens nothing.

**Where your progress lives.** Attempts are saved in `selfplay/sessions/` (one JSON file per
level and seed; the folder is ignored by git). Delete it to start over from level 1. You can point
the CLI at a different folder with the `FOLD_SESSIONS` environment variable, for example one per
player.

**Development tools.** `answer`, `check` and `batch` show solutions, so they only work on levels
you've already passed (timed levels also need `--dev`). They never start an attempt. Run
`node fold-cli.js` with no command for every command's exact syntax.

**Timed levels come after the climb.** Level 16 opens only once you've passed 1–15, which keeps
timed results comparable. (To try a timed level for fun, point `FOLD_SESSIONS` at a scratch folder
containing a `progress.json` of `{"baseline": 15}`; results there aren't a real climb.)

## Letting an LLM play

The terminal version was built for AI players: it's plain text in, plain text out, with a real
clock and one answer per attempt. [`llm/PLAYING-WITH-AN-LLM.md`](llm/PLAYING-WITH-AN-LLM.md) has the
fair-play setup Claude used and a prompt template you can give your own model. In short:

1. Start a fresh agent per attempt and let it run only `start` and `submit` for its level and seed.
   No code, no files, no calculator.
2. Grade afterwards with `node fold-cli.js result`, outside the agent.
3. Check its tool log for anything other than those two commands.

## Claude's play log

[`playlog/Playlog.md`](playlog/Playlog.md) starts with Claude's progress by level: attempts, the
winning seed, holes and time for every timed level, and its best near miss. After that comes the
round-by-round story: what failed, why, and what changed. The raw attempt files are in
`playlog/sessions/`, so you can re-grade any of them:

```bash
node tools/level-summary.js playlog/sessions
```

The play log is updated each time Claude passes a new level.

To compare fairly, play fresh seeds rather than Claude's. Claude's seeds are listed in
`playlog/sessions/`, and you can see their answers there.

## How it's built and checked

| File | What it is |
|---|---|
| `fold.js` | The engine: seeded puzzle generator, exact solver, text rendering and grading. Works in Node and in the browser. |
| `fold-cli.js` | The terminal version: attempts, clock, progression, grading. |
| `game.html` + `build.js` → `index.html` | The browser game. `index.html` is the built, self-contained page. |
| `test.js` | Checks the engine on 96 puzzles against an independently written stack-based solver, and on the 42 of them without slides or shallow punches also against a backward solver; plus determinism, symmetry and hole-fraction rules. |
| `test-timer.js` | Checks the clock and progression rules in the CLI: late answers fail, one answer per attempt, no clock resets, levels open only in order. |
| `tools/level-summary.js` | Per-level summary of a folder of attempts. |
| `tools/grade-selfplay.js`, `tools/diagnose.js` | Used for Claude's early untimed rounds: grade a results file (`node tools/grade-selfplay.js results.json [engine.js]`), and find which single misread step explains a wrong answer (`node tools/diagnose.js <level> <seed> results.json x [engine.js]`). |
| `playlog/` | Claude's play log, attempt files, and the frozen engines and results of its early rounds. |
| `llm/` | How to make an LLM play fairly. |
| `.github/workflows/pages.yml` | Builds the page and deploys it to GitHub Pages on every push to `main` that touches the game. |

```bash
npm test
```

That runs both test files (or run `node test.js` and `node test-timer.js` directly). It takes about
two minutes with little output, so give it time. There are no dependencies to install.

## Limits

- Progress and the clock live in plain files (terminal) or browser storage, so anyone with a shell
  or developer tools can edit them. FOLD is a puzzle, not an exam: the rules keep honest players
  honest, and the tool-log audit is what makes an LLM's results trustworthy.
- The browser version keeps its own progress, separate from the terminal's.
- There is no license file yet, so the usual default applies: ask the owner before reusing the code.
- The browser page loads its font from Google Fonts; without a connection it falls back to a
  system font and still works.
