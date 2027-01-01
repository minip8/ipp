The lifts of a ski resort report over the radio how many riders they carried in a given minute. The office turns the reports into a table with one **row** per minute and one column per lift. Reports come in bundles and may be late, so a row can be handed on only when nothing can be added to it any more.

- `LiftBoard(lifts, delay)` is given the names of all lifts, in any order.
- `receive(minutes, names, riders)` takes in a bundle. Report `i` of the bundle says that lift `names[i]` carried `riders[i]` riders in minute `minutes[i]`. Reports count as received one after the other, in the order of the bundle. The method returns all rows that are **finished** after this bundle and were not returned before.
- `close()` is the last call. No more reports will come, so it returns all remaining rows.

**Late reports.** A report may be late by at most `delay` minutes: its minute is never smaller than `newest - delay`, where `newest` is the largest minute received before it. A row is therefore finished once its minute is **smaller** than `newest - delay`, and not earlier.

**Rows.** A row is `[minute, r0, r1, ...]`, with the lifts in alphabetical order. A lift that sent no report for this minute has `-1`. If a lift sent several reports for the same minute, the one received last counts. Rows are returned in increasing order of their minutes. A minute without any report has no row.

**Example**

```
LiftBoard(["ridge", "bowl", "north"], 2)
receive([10, 10], ["north", "bowl"], [40, 7])        -> []
receive([12, 11, 10], ["bowl", "ridge", "north"], [9, 3, 42])
                                                     -> []
receive([13], ["ridge"], [0])                        -> [[10, 7, 42, -1]]
receive([15, 13], ["north", "bowl"], [5, 8])         -> [[11, -1, -1, 3], [12, 9, -1, -1]]
close()                                              -> [[13, 8, -1, 0], [15, -1, 5, -1]]
```

- The columns are `bowl`, `north`, `ridge`.
- After the second bundle the newest minute is 12. A report for minute 10 could still come, so row 10 has to wait.
- Minute 13 finishes row 10, in which the second report from `north` has replaced the first. Nobody reported for minute 14, so it has no row.

**Constraints**

- `1 <= lifts.length <= 20`; names are different and have 1 to 10 lowercase letters
- `0 <= delay <= 10^9`, `0 <= minutes[i] <= 10^9`, `0 <= riders[i] <= 10^6`
- The three lists of a bundle have the same length, from `0` to `1000`, and every name is one of `lifts`.
- At most `10^4` calls and `5 * 10^4` reports in all
