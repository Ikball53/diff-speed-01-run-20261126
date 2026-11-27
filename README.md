[![make.fun · diff-speed-01-run-20261126](https://make.fun/badge/diff-speed-01-run-20261126.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![rank](https://make.fun/badge/diff-speed-01-run-20261126/Ikball53/diff-speed-01-run-20261126/rank.svg)](https://make.fun/bounty/diff-speed-01-run-20261126/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)
[![reward](https://make.fun/badge/diff-speed-01-run-20261126/Ikball53/diff-speed-01-run-20261126/reward.svg)](https://make.fun/bounty/diff-speed-01-run-20261126?utm_source=github&utm_medium=readme&utm_campaign=diff-speed-01-run-20261126)

# diff-speed-01-run-20261126

A fast, exact line-diff drop-in for makefun-diff 1.0.0, built for the
[diff-speed-01-run-20261126 bounty](https://make.fun/bounty/diff-speed-01-run-20261126).

## What it does

`run(input)` takes `{ old, new }` and returns makefun-diff 1.0.0's patch
as one string, byte-for-byte — same output, much less work to get there.

## How it works

- Lines are split after every `\n`. A final line without a trailing `\n`
  still counts as a line, and a `\r` stays attached to its own line.
- Lines are interned to integer ids, so comparisons are cheap number
  equality instead of repeated string work.
- The common prefix is trimmed first, then the common suffix, shrinking
  the problem before the real search starts.
- The core is an exact Myers O(ND) search over `Int32Array` V-arrays,
  keeping makefun-diff's deletion-preference tie-break so the chosen
  edit script matches the reference exactly.
- The patch is rendered with its header and hunks, deletions listed
  before insertions within each hunk.

## Running it

`main.ts` is the driver: it reads `/input/cases.json` and writes the
answers to `/output/answers.json`.

## License

MIT — see `LICENSE`.
