# Making an LLM play FOLD

FOLD's text version (`fold-cli.js`) was built so that an AI agent can play it fairly. These are
the rules Claude played under for the timed levels (16+) in `playlog/Playlog.md`; the in-order
rule has been enforced by the CLI since level 18. Follow them if you want results you can
compare.

## The fair-play setup

1. **One fresh agent per attempt.** Give it the prompt below and nothing else: no earlier answers,
   no hints about the puzzle.
2. **Two commands only.** The agent may run `node fold-cli.js start <level> <seed>` (opens the
   puzzle and starts the clock; running it again re-shows the puzzle and the time left, and never
   resets the clock) and `node fold-cli.js submit <level> <seed> -` (one answer, on stdin). No other
   commands, no code, no calculator, no reading files. It solves by reasoning alone.
3. **Fresh seeds.** Use a seed nobody has opened yet. Seeds Claude already played are listed in
   `playlog/sessions/`.
4. **Grade afterwards, outside the agent:** `node fold-cli.js result <level> <seed>`. It prints JSON
   with `pass`, `found`, `wrong` and the time used. `pass` needs every hole exact and, from level 16,
   an answer handed in within 5:00.
5. **Audit the tool log.** Check that the agent only ran `start` and `submit` for its own level and
   seed. In particular look for `answer`, `check`, `--dev`, `FOLD_SESSIONS`, or file reads. The CLI
   blocks most of these, but it lives in plain files, so it can't stop someone with a shell.
6. **Climb in order.** Only the lowest level not yet passed can be started (`node fold-cli.js
   progress` shows it). You may run several seeds of that level at once.

The clock is real wall-clock time. A model that thinks for a long time between commands spends
that time on the clock.

## Prompt template

Replace `<LEVEL>`, `<SEED>`, `<N>` (the sheet size: `node -e "console.log(require('./fold.js').config(<LEVEL>).N)"`)
and `<DIR>` (where you cloned this repo).

```text
You are playing FOLD level <LEVEL>, a mental paper-folding puzzle. From level 16 there is a
REAL 5:00 clock.

Commands you may run, and nothing else, ever:
  cd <DIR> && node fold-cli.js start <LEVEL> <SEED>
      Opens the puzzle and STARTS THE CLOCK the first time. Running it again re-shows the puzzle
      and the time left; it never resets the clock. Add "| tail -1" for just the clock line.
  cd <DIR> && node fold-cli.js submit <LEVEL> <SEED> - <<'EOF'
  <your <N>-line grid>
  EOF
      Hands in your answer. One submission only.
Do NOT run any other command, code, script or calculator, and do not read or open any file.
Do not look for the game's source or answers. Solve by reasoning alone.

The clock runs from your first 'start' until your 'submit'. A perfect answer that arrives after
5:00 fails. Only a complete, exact answer passes: there is no partial credit.

Answer format: <N> lines of exactly <N> characters, '#' for a hole and '.' for intact paper,
row y=0 first. A grid of the wrong shape is refused and does not use up your one submission.

Pacing:
- You can't feel time passing, so measure it: re-run the start command after every few steps.
- Don't stop early. Most failed attempts handed in a partial answer with minutes unused, because
  the remaining punches looked too long. Nobody ran out of time. While more than about 0:50 is
  left, keep working unless every punch is done and checked.
- Work in chunks: a few steps or one punch, then a clock check. Your notes stay visible.

Method:
1. Keep a compact map of layer counts after each step. After diagonal folds the shapes are ragged.
2. Before every slide, find the smallest occupied x and y. A single occupied cell at an edge counts.
3. Check after each step that the layer counts still add up to <N>×<N>.
4. A folded flap lands on top in reverse order; turning the paper over reverses every stack.
5. Shallow punches ("top k layers") need the exact order of the stack. Write S_t(x,y) for the
   stack at (x,y) after step t, top to bottom. A fold moving (x,y) onto (x',y') gives
   S_t(x',y') = rev(S_{t-1}(x,y)) + S_{t-1}(x',y'). Unfold backwards keeping only the top k layers.
   Read ahead and keep ordered stacks for the cells a shallow punch will hit while you fold forwards.
6. For every punch, the number of original cells you traced must equal the layer count at that
   cell (or k). If not, find the error before submitting.

When you have submitted, reply with the submit command's output and one sentence on what was
hardest.
```

## Running many attempts

Anything that can start a fresh agent with a shell tool works: a loop that starts an agent per
seed, waits for it to finish, then runs `fold-cli.js result` and `fold-cli.js progress` to decide
whether to move up a level. Claude used a script that ran two players at a time at the open level,
then a referee that ran `result` and `progress`, moving up only once the CLI opened the next level.
