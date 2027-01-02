A beekeeper weighs hives and writes every weighing into one long log: entry `i` says that hive `hive[i]` weighed `grams[i]`. The class in the editor, `HiveLog`, turns the log into a table. **Its results are right, but it is far too slow.** Make it fast.

`summary(hive, grams)` returns one row for each hive, with six numbers:

| column | meaning |
|---|---|
| 0 | the hive |
| 1 | how often it was weighed |
| 2 | its roughness: the sum of the squared changes between its neighbouring weighings |
| 3 | the longest gap: the most entries from one of its weighings to its next one (1 if they are neighbours in the log); 0 if it was weighed once |
| 4 | its turns: how often its weight changed direction |
| 5 | how many of its weighings show a weight that it had shown before |

**Your version must return exactly what the given code returns**, for every input within the constraints: the same rows in the same order. Where this description leaves something open, the given code decides.

You may change everything except the names `HiveLog` and `summary` and the meaning of its arguments and result.

**How the tests call it**

- `summary(hive, grams)` calls your function and returns its rows.
- `largeLog(entries, hives, spread, seed)` makes a log of `entries` random weighings, with hives from 1 to `hives` and weights from 0 to `spread - 1`, and calls your function once. It returns the number of rows, the first two rows, and one number computed from all rows in order.

Each test has 3 seconds. The largest logs have 200,000 entries; the given code needs well over ten times as long for them.

**Constraints**

- `0 <= hive.length = grams.length <= 200,000`
- `1 <= hive[i] <= 10^9`, `0 <= grams[i] <= 50,000`
