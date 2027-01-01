A ferry kiosk records for every hour whether anyone came: `busy` or `quiet`. Looking back at a record of `n` hours, suppose the kiosk had closed after the first `h` hours, with `0 <= h <= n`. The **regret** of `h` is

- one for every `quiet` hour among the first `h` (open for nobody), plus
- one for every `busy` hour after them (customers turned away).

The **best closing time** of a record is the `h` with the least regret, and the smallest such `h` if several are equal.

The records have to be found in a messy log. The log is a list of `lines`, and each line holds words separated by one or more spaces. Read the words in order, across line ends as if they were spaces:

- `open` starts a new record. If another record was being read, that one is lost.
- `busy` and `quiet` add an hour to the record being read.
- `shut` completes the record being read.
- Any other word means that the recorder failed: the record being read is lost.
- When no record is being read, every word except `open` is ignored. A record that is still being read at the end of the log is lost.

Return the best closing time of every completed record, in the order in which they were completed. A completed record with no hours has best closing time 0.

**Example**

```
lines = ["quiet shut open busy busy",
         "quiet busy shut busy",
         "open busy open quiet quiet shut",
         "open busy reboot busy shut"]
answer = [2, 0]
```

The first record is `busy busy quiet busy`. Its regret for `h = 0, 1, 2, 3, 4` is 3, 2, 1, 2, 1, so the answer is 2. On the third line the second `open` discards the first, which leaves `quiet quiet`. The last record is lost at `reboot`.

**Constraints**

- `0 <= lines.length <= 2 * 10^4`, and the log has at most `10^5` characters in total
- Words consist of lowercase letters, digits and `-`. A word never continues on the next line.
- Lines may be empty and may start or end with spaces.
