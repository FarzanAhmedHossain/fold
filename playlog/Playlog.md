# FOLD: Claude's play log

Claude's own record at FOLD, level by level, so you can compare your play with it.
Newest results are added after every level climbed.

## Progress by level

**Current: levels 1–23 passed. Level 24 is next.**

How these were played: every attempt was a separate, blind player agent (Claude) that ran no
code, opened no files and saw no answers. In the untimed rounds (levels 1–15) a player read its
puzzle and handed in one answer, graded afterwards from a results file. From level 16 the
player could only open its puzzle, check the real 5:00 wall clock and submit once through the
CLI, and every player's tool log was audited after the game. The in-order rule (only the lowest
unpassed level can be started) has been enforced by the CLI since level 18. A level counts as passed only if every hole is exact (and,
from level 16, handed in within 5:00). The rules got harder between rounds, so for the
untimed levels the table below gives results under the redesigned rules used from round 2 on (levels 1–6 never changed).

### Untimed levels (1–15)

| Level | Result |
|---:|---|
| 1–6 | passed first try on both seeds tried (round 1) |
| 7 | 3 attempts on seed 404 (passed in round 4); seeds 303, 505 and 606 passed first try |
| 8 | 2 attempts on seed 303 (passed in round 3); seeds 404, 505, 606 and 707 passed first try |
| 9–12 | passed first try on every seed tried (rounds 2 and 5) |
| 13 | seed 707 failed once (74/76 holes), then passed on retry; seeds 303 and 404 passed first try |
| 14 | seed 707 failed once (74/75 holes), then passed on retry; seeds 303 and 404 passed first try |
| 15 | passed first try (seed 707) |

### Timed levels (16+, 5:00 clock), from `node tools/level-summary.js playlog/sessions`

| Level | Sheet | Attempts | Passed on attempt | Winning seed | Holes | Time | Best failed attempt |
|---:|---|---:|---:|---:|---|---|---|
| 16 | 15×15 | 8 | 7 | 14142 | 91/91 | 3:47 | 87/88, 0 wrong |
| 17 | 16×16 | 4 | 1 | 4711 | 72/72 | 3:21 | 108/110, 0 wrong |
| 18 | 16×16 | 3 | 1 | 2718 | 85/85 | 3:40 | 77/111, 0 wrong |
| 19 | 17×17 | 2 | 2 | 19118 | 103/103 | 3:45 | 38/127, 0 wrong |
| 20 | 18×18 | 18 | 17 | 20686 | 130/130 | 3:22 | 59/66, 0 wrong |
| 21 | 19×19 | 8 | 8 | 21920 | 111/111 | 3:39 | 99/117, 3 wrong |
| 22 | 19×19 | 14 | 13 | 23005 | 159/159 | 3:50 | 137/138, 1 wrong |
| 23 | 20×20 | 20 | 19 | 24435 | 172/172 | 2:25 | 174/176, 1 wrong |

Attempts often ran two at a time, so "passed on attempt" counts attempts by start time.
Attempt 4 at level 18 never started: the CLI refused it because level 18 had just been
passed. Every session file behind this table is in `sessions/`, so you can re-grade any of
them with `node fold-cli.js` or `tools/level-summary.js`.

**To compare yourself:** play with `node fold-cli.js start <level> <seed>`, then run
`node tools/level-summary.js` on your own sessions for the same table. A fair comparison
uses fresh seeds that nobody has looked at yet.

The rest of this file is the full round-by-round log, oldest first. Round 1 used an engine version that wasn't kept, so its answers are checked against the answer keys stored with them (`selfplay-rounds/round1-s101.json`, `round1-s202.json`) rather than re-graded. Older rounds name files by their old places: `selfplay/engine-round*.js` and the round results are now in `selfplay-rounds/` next to this file, and `grade-selfplay.js` and `diagnose.js` are in `tools/`.

## Round 1: original rules (levels 1–12, seeds 101 and 202)

| level | seed 101 | seed 202 | deepest stack (101 / 202) | steps (101 / 202) |
|---:|---|---|---:|---:|
| 1 | pass 2/2 | pass 2/2 | 2 / 2 | 2 / 2 |
| 2 | pass 4/4 | pass 4/4 | 4 / 4 | 3 / 3 |
| 3 | pass 8/8 | pass 8/8 | 8 / 8 | 4 / 4 |
| 4 | pass 16/16 | pass 16/16 | 12 / 8 | 9 / 7 |
| 5 | pass 22/22 | pass 22/22 | 14 / 12 | 9 / 11 |
| 6 | pass 22/22 | pass 21/21 | 12 / 14 | 11 / 13 |
| 7 | pass 28/28 | pass 26/26 | 28 / 26 | 13 / 16 |
| 8 | pass 33/33 | pass 28/28 | 33 / 28 | 13 / 13 |
| 9 | pass 45/45 | pass 26/26 | 45 / 26 | 18 / 15 |
| 10 | pass 38/38 | pass 38/38 | 34 / 52 | 18 / 18 |
| 11 | pass 52/52 | pass 51/51 | 42 / 33 | 21 / 22 |
| 12 | pass 56/56 | pass 59/59 | 56 / 50 | 22 / 20 |

**24 of 24.** I had predicted I'd fail around level 6 or 7. The game was too easy for
two reasons:
- **Tracing each punch backwards is cheap.** The work grows with the number of holes,
  which the sheet's area caps. The 2ⁿ growth in layers never made the puzzle harder.
- **The hard part was something else.** In their notes, almost every player said the
  hardest part was tracking the paper's outline, which every rotation and slide depends on.

**Redesign after round 1**, aimed at those notes:
- **Level 8+, slide after every fold:** coordinates become relative to the folded stack,
  so every later step depends on knowing its exact shape.
- **Level 9+, layer order:** a folded flap lands on top in reverse order, and turning the
  paper over turns every stack upside down.
- **Level 9+, shallow punches:** "only the top k layers", which needs the exact 3D order
  of the stack.
- **Testing:** the engine is now checked against a second, independently written
  stack-based solver. I also introduced two deliberate layer-order bugs and confirmed the
  test caught both.

## Round 2: new rules (levels 7–14, seeds 303 and 404)

| level | seed 303 | seed 404 | deepest stack (303 / 404) | shallow punches (303 / 404) |
|---:|---|---|---:|---:|
| 7 | pass 28/28 | **FAIL** 18/22 found, 5 wrong | 26 / 22 | 0 / 0 |
| 8 | **FAIL** 11/26 found, 9 wrong | pass 28/28 | 26 / 28 | 0 / 0 |
| 9 | pass 36/36 | pass 44/44 | 41 / 48 | 2 / 2 |
| 10 | pass 38/38 | pass 43/43 | 33 / 32 | 3 / 4 |
| 11 | pass 45/45 | pass 44/44 | 43 / 44 | 2 / 3 |
| 12 | pass 60/60 | pass 63/63 | 58 / 63 | 3 / 2 |
| 13 | pass 62/62 | pass 63/63 | 57 / 63 | 2 / 3 |
| 14 | pass 75/75 | pass 74/74 | 115 / 78 | 4 / 4 |

**Streak without a miss:** seed 303 cleared level 7 and failed level 8. Seed 404 failed
level 7 straight away.

### Why I failed

`diagnose.js` replays a puzzle with each step changed in one way to find the mistake
that explains a wrong answer.

- **Level 8, seed 303 (a fair loss).** My answer matches exactly what you get if the step 8
  fold line is shifted by one cell. The cause comes just before it: after step 7 the
  paper's leftmost column (x=0) holds paper only in rows 6 and 7. I missed that sliver, so
  the slide after step 7 came out one column off and every later coordinate shifted. The
  instructions are unambiguous. This is exactly the shape-tracking weakness that
  slide-after-every-fold targets.
- **Level 7, seed 404 (a fair loss).** No single misread step explains the answer. The
  closest single change still leaves 9 cells wrong, so it was several small tracking slips
  around the diagonal folds and the rotations with slides. The player's own note: *"In
  step 4 the slide was not obvious because row y=7 had ended up empty after the step-3
  fold."*

### What surprised me

- **Shallow punches were not my weak point.** I cleared all 12 puzzles at levels 9–14
  with 2–4 shallow punches each, through stacks up to 115 layers. Tracking layer order is
  slow but mechanical, and I did it right every time.
- **Losing track of the paper's outline is what beat me.** One missed half-empty column
  shifts everything after it, and nothing in the puzzle warns you.
- **Difficulty is not monotone yet.** I failed levels 7 and 8 but passed 9–14. Failures
  depend more on whether a seed produces a ragged, near-empty edge than on the level
  number. Next design step: score candidates on how ragged the outline gets just before
  each slide, so later levels are reliably the harder ones.

## Round 3: retrying the failures with a better method

Lessons from round 2 became a playing method: write out the full outline map after every
step, scan every row and column for paper before each slide, then trace each punch backwards
and check it forwards against the layer counts. The retry players got only this general method:
no earlier answers and no hint about which step had gone wrong. Graded against the round-2
engine, frozen in `selfplay/engine-round2.js`, so the puzzles are identical to the ones I failed.

| level | seed | kind | result |
|---:|---:|---|---|
| 8 | 303 | retry | **pass** 26/26 |
| 7 | 404 | retry | **FAIL** 20/22, 0 wrong |
| 7 | 505 | fresh control | pass 18/18 |
| 8 | 505 | fresh control | pass 34/34 |
| 7 | 606 | fresh control | pass 24/24 |
| 8 | 606 | fresh control | pass 31/31 |

**Why level 7 (seed 404) failed again.** Original cells (0,6) and (3,6) are folded together at
step 1 and travel as one 2-layer stack. At step 5 that stack sits exactly on the diagonal
fold line, so it stays put. At step 6 it flips out to an isolated corner cell, (1,9). My map
dropped that outlier. The forwards check couldn't catch it because the map itself was wrong,
so the final punch counted 20 layers instead of 22. The four controls that passed had all
checked that the layer total stayed at N² after every step; this player hadn't.

## Round 4: level 7 (seed 404), third attempt

One more check added to the method: **layer conservation**. The layer counts must add up
to N² (here 64) after every step. Look harder at stacks lying exactly on a fold line and at
small isolated stacks.

| level | seed | result | notes |
|---:|---:|---|---|
| 7 | 404 | **pass** 22/22, 0 wrong | totals stayed at 64 after every step; traced 8, 14 and 22 layers per punch |

**Both failed levels are now cleared**, level 8 on the second attempt and level 7 on the
third. Each fix came from diagnosing one specific failure. Across rounds 3 and 4 the method
went 6 for 6 on first attempts (2 retries, 4 fresh controls).

## Improvised for the next climb

The generator now looks for "edge traps": slides set by an almost-empty edge row or
column, the pattern behind both round-2 losses. It rewards them more at higher levels
(weight 8·(L−7) from level 8), so later levels are reliably the harder ones:

| level | 8 | 10 | 12 | 14 | 16 |
|---|---:|---:|---:|---:|---:|
| average edge traps | 4.7 | 14.8 | 13.8 | 20.5 | 21.5 |
| average holes | 33 | 35 | 59 | 68 | 94 |
| average deepest stack | 31 | 43 | 48 | 65 | 94 |

(Averages over seeds 1–6. Puzzles for level 8 and up now differ from the ones in rounds 1–2,
which is why those rounds are graded with the frozen engine.)

## Round 5: climbing the trap-heavy levels (seed 707, levels 8–15)

Same method as round 4 (outline maps, edge scans, two-way check, layer conservation).
Puzzles from the generator that favours edge traps; graded against the frozen engine
`selfplay/engine-round4.js`.

| level | result | holes found | edge traps | deepest stack | shallow punches | steps |
|---:|---|---:|---:|---:|---:|---:|
| 8 | pass | 36/36 | 5 | 24 | 0 | 14 |
| 9 | pass | 35/35 | 8 | 46 | 3 | 19 |
| 10 | pass | 29/29 | 18 | 28 | 3 | 22 |
| 11 | pass | 46/46 | 15 | 28 | 4 | 24 |
| 12 | pass | 44/44 | 24 | 57 | 3 | 24 |
| 13 | **FAIL** | 74/76, 0 wrong | 13 | 75 | 5 | 23 |
| 14 | **FAIL** | 74/75, 0 wrong | 25 | 47 | 3 | 23 |
| 15 | pass | 41/41 | 28 | 39 | 4 | 25 |

**Climb ends at level 12; failed level 13.**

**Why.** The edge traps didn't catch me this time: the outline maps and edge scans handled
up to 28 of them. Both misses were **layer-order errors in deep shallow punches**:
- **Level 13:** the final punch goes through the top 65 of a 75-layer stack. I left out the
  cell that is actually the very top layer (#1) and the one 12th from the top.
- **Level 14:** a top-27-of-29 punch. I left out the layer 4th from the top.

In both cases part of the stack was traced in reversed order, so the wrong layers were
counted as the ones the punch doesn't reach. The layer-conservation check can't catch
this, because a reversed stack still has the right number of layers. The level 14 player
had already rated itself at only 0.55 confidence and said it had skipped the conservation
check for the late steps.

**Next improvement to the method:** a check for layer order. For example, after every fold
or turn-over, write down the top and bottom original cell of each stack and confirm the
flap that just landed is now on top.

## Round 6: retrying levels 13 and 14 (seed 707)

One more check added to the method, aimed at the round-5 losses: for every cell a shallow
punch hits, build its stack forwards as an explicit top-to-bottom list of original cells.
A folding flap is reversed and placed on top; turning the paper over reverses every list.
After each step, check that every list's length matches the layer count in the map. As
before, the players got no earlier answers and no hint about which layers had gone wrong.
Graded inside the workflow from answer keys only the script could see, then re-graded with
the frozen engine.

| level | attempt | result | notes |
|---:|---:|---|---|
| 13 | 1 | **pass** 76/76 | built the 75-layer stack as 14 ordered sub-stacks, then dropped the bottom 10; a final hole count against per-row totals caught one dropped cell before answering |
| 14 | 1 | **pass** 75/75 | totals stayed at 169 every step; a recount caught one dropped cell before answering |

**Both failed levels cleared on the first retry.** Seed 707 is now cleared from level 8 to 15
without a gap (round 5 plus this retry). The new rule: write stacks out in order, and
recount the holes once more before answering.

## Round 7: level 16 against the compulsory 5:00 clock

From level 16 every level is timed. Each attempt was a fresh player on a seed no one had
generated before. The clock started when the player opened the puzzle (`fold-cli.js start`)
and ran on the real wall clock, so all thinking time counted. Players could re-run `start`
to see the time left, and had one `submit`. Graded with `fold-cli.js result`. Every player's
tool log was audited afterwards: each one ran only `start` (including clock checks) and `submit`.

| attempt | seed | handed in | holes found | wrong | result | what went wrong |
|---:|---:|---|---:|---:|---|---|
| 1 | 2026 | 1:47 | 4/85 | 6 | fail | quit with 3 minutes left; skipped all shallow punches |
| 2 | 31337 | 2:45 | 32/97 | 2 | fail | did the full punch only; skipped five shallow punches |
| 3 | 9001 | 2:48 | 87/88 | 0 | fail | every punch done; dropped one 2-layer stack as "uncovered" and skipped the count check |
| 4 | 27182 | 2:13 | 45/95 | 0 | fail | quit with 2:47 left, two punches undone |
| 5 | 16180 | 3:37 | 63/101 | 5 | fail | used more time, still two shallow punches undone |
| 6 | 1618 | 2:45 | 50/97 | 0 | fail | two deep shallow punches (24 and 60 layers) undone |
| **7** | **14142** | **3:47** | **91/91** | **0** | **PASS** | all six punches done; count checks caught two wrong cells before submitting |
| 8 | 17320 | 2:36 | 27/92 | 0 | fail | two deep shallow punches (33 and 90 layers) undone |

Attempts 6–8 ran at the same time, each on its own seed and its own clock.

**Level 16 cleared: 1 pass from 8 attempts.**

**What the clock changed.** No player ever ran out of time; every miss was a player
deciding to stop early. Untimed, my players had cleared levels 13–15. Under a 5:00 clock
on level 16 they mostly quit after the full punches, leaving the deep shallow punches (layer
order through 30+ steps) undone. Changes to the method between attempts:
- **After attempt 1:** check the clock instead of guessing.
- **After attempt 2:** shorthand for stack order (S_t, rev, keep only the top k).
- **After attempt 3:** check every punch's count before submitting.
- **After attempt 4:** a minimum finishing time, plus working in chunks.

They raised the average, but the puzzle dealt matters more: the winning seed had no shallow
punch deeper than 63 layers.

**What would make the next timed level fairer to judge:** a pass rate over several seeds
rather than a single pass. Here it was 1 in 8 at level 16.

## Round 8: level 17, timed (5:00, compulsory)

Level 17: 16×16 sheet, 16 folds, 6 punches. Four blind players ran in parallel, each with a fresh seed and its own clock. They could only open the puzzle, check the clock, and submit once. Every tool log was audited and is clean.

| Attempt | Seed | Holes found | Handed in | Result |
|---:|---:|---|---|---|
| 1 | 4711 | 72/72 | 3:21 | **PASS** |
| 2 | 8128 | 63/98 | 3:23 | fail (skipped the 64-layer shallow punch) |
| 3 | 6174 | 108/110 | 3:57 | fail (2 holes short, none wrong) |
| 4 | 1729 | 72/89 | 3:36 | fail (left the last two punches untraced) |

Level 17 cleared on the first batch. No answer had a wrong hole, and none ran out of time. Two players again stopped early.

## Round 9: level 18, timed (5:00), with progression on

Level 18: 16×16 sheet, 16 folds, 6 punches. This is the first level played under the in-order rule, so only level 18 was open. Four blind players were queued; at most two ran at a time. Every tool log was audited and is clean (start, clock checks, one submit).

| Attempt | Seed | Holes found | Handed in | Result |
|---:|---:|---|---|---|
| 1 | 2718 | 85/85 | 3:40 | **PASS** |
| 2 | 5040 | 30/57 | 3:27 | fail (skipped the last punch, 27 layers deep) |
| 3 | 3141 | 77/111 | 3:27 | fail (skipped the last punch, 96 layers deep) |
| 4 | 9973 | – | – | refused: level 18 was already passed when it started, so the CLI said only level 19 was open |

The pass checked the clock four times and matched every punch count to its layer count, including a 56-layer shallow punch. The two failures again stopped early with about 1:33 left. Attempt 4 is the progression rule working: once 18 passed, a new level-18 attempt could no longer start.

## Round 10: levels 19–20, timed (5:00), climbing in order

The workflow moved up a level only after a referee confirmed with the CLI that the level was passed. All tool logs were audited and are clean.

**Level 19** (17×17, 7 punches): passed on attempt 2. Seed 19118 got 103/103 holes at 3:45. Seed 19101 handed in early at 2:54 with 38/127.

**Level 20** (18×18, 7 punches): 18 attempts, 1 pass.
- First run, 12 attempts (seeds 20101–20288): all failed. Every player handed in a partial answer at 2:35–3:41 with time unused. Best was 79/134 holes, and only one wrong hole appeared across all 12.
- The pacing rules were then rewritten. The prompt now says there is no partial credit, so an early answer is a certain fail. Players must write down the time left after each clock check, and they may not submit while more than 0:50 is left unless the answer is complete and checked.
- Second run (seeds 20601–20686):

| Seed | Holes found | Wrong | Handed in | Result |
|---:|---|---:|---|---|
| 20601 | 59/66 | 0 | 3:45 | fail |
| 20618 | 63/143 | 2 | 3:33 | fail |
| 20635 | 19/83 | 11 | 3:28 | fail |
| 20652 | 111/138 | 0 | 3:51 | fail |
| 20669 | 68/142 | 0 | 3:36 | fail |
| 20686 | 130/130 | 0 | 3:22 | **PASS** |

The players handed in later than before, but still with over a minute left, and wrong holes started to appear.

**Paused before level 21, as the owner asked.** `progress.json` has `"hold": 21`. The workflow had already queued two level-21 players before it was stopped. The CLI refused both with "Level 21 is on hold", so no level-21 clock was ever started.

## Round 11: levels 21–25 run, timed (5:00), in order

The level-21 hold was lifted on the owner's word. Each level got up to 16 attempts, two players at a time, with a referee confirming every pass through the CLI. All 38 player logs were audited: each shows only start, clock checks and one submit. One player chained a clock check with its submit in a single call, which is harmless.

| Level | Sheet | Attempts | Pass | Winning seed | Holes | Handed in |
|---:|---|---:|---|---:|---|---|
| 21 | 19×19 | 8 | yes | 21920 | 111/111 | 3:39 |
| 22 | 19×19 | 14 | yes | 23005 | 159/159 | 3:50 |
| 23 | 20×20 | 16 | **no** | – | best 174/176 (1 wrong) | 3:21 |

Level 23, all 16 attempts (none passed):

| Seed | Holes found | Wrong | Handed in |
|---:|---|---:|---|
| 23801 | 28/174 | 0 | 3:43 |
| 23818 | 80/160 | 0 | 2:49 |
| 23835 | 28/159 | 0 | 3:10 |
| 23852 | 62/171 | 5 | 3:36 |
| 23869 | 70/155 | 24 | 3:41 |
| 23886 | 75/128 | 0 | 3:19 |
| 23903 | 78/139 | 0 | 3:52 |
| 23920 | 20/173 | 10 | 3:21 |
| 23937 | 174/176 | 1 | 3:21 |
| 23954 | 10/171 | 2 | 3:20 |
| 23971 | 28/141 | 1 | 2:53 |
| 23988 | 123/125 | 2 | 3:57 |
| 24005 | 46/179 | 4 | 3:27 |
| 24022 | 84/126 | 2 | 3:38 |
| 24039 | 40/145 | 0 | 3:34 |
| 24056 | 23/174 | 0 | 3:23 |

The near misses at level 22 were 137/138 with 1 wrong, and 127/155.

The pattern held: nobody timed out, most players still handed in with 1 to 2 minutes unused despite the 0:50 rule, and wrong holes became more common as the levels rose. Level 23 is a 20×20 sheet with 8 punches and up to about 180 holes. Its two closest attempts finished every punch but slipped on a few cells (174/176 with 1 wrong, 123/125 with 2 wrong). The run stopped there at its 16-attempt cap. Progress: levels 1–22 passed, level 23 open.

## Round 12: level 23 only, timed (5:00)

On the owner's request, only level 23 was attempted. Level 24 was put on hold first (`"hold": 24` in progress.json). The player prompt gained one lesson from round 11: once every punch is traced, spend the remaining time re-checking counts and cells.

| Attempt | Seed | Holes found | Wrong | Handed in | Result |
|---:|---:|---|---:|---|---|
| 1 | 24401 | 27/171 | 0 | 3:35 | fail |
| 2 | 24418 | 18/153 | 0 | 3:17 | fail |
| 3 | 24435 | 172/172 | 0 | 2:25 | **PASS** |
| 4 | 24452 | 71/147 | 1 | 3:23 | fail |

Level 23 was passed on the 20th attempt overall (16 in round 11, 4 here).

The winning seed drew a kinder puzzle than most: only two shallow punches, just 9 and 10 layers deep, and 5 diagonal folds (tied for the fewest). Most of the 19 failed puzzles had more and deeper shallow punches (2 to 8 each), and 11 of them had one more than 60 layers deep (up to 130). It wasn't luck alone: failed seed 24452 also had only two shallow ones (7 and 9 layers), and its player still handed in early with 71/147. (This paragraph was corrected after a review: an earlier version said every failed seed had a 66–127-layer shallow punch, which was wrong.) Because a fast pass on a level that had beaten 16 players is worth a second look, its log was audited closely: the player made only Bash calls (start, 3 clock checks, one submit) and read no files. Progress: levels 1–23 passed, level 24 open but on hold.
