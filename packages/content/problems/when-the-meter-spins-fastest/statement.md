A workshop wants to know when it uses the most power. `runs[i] = [on, off, watts]` says that a machine is switched on at second `on` of the day, is switched off at second `off`, and draws `watts` all the time in between. It draws power at second `on` and no longer at second `off`.

The **load** at a moment is the sum of the watts of all machines that are running.

Find the greatest load of the day and **all** time ranges in which the load has that value. A range is written like a run: from its first second up to, but not including, its end. Each range must be as long as possible: if the load stays at its greatest value while one machine takes over from another, that is **one** range.

Return a flat array: first the greatest load, then the start and the end of each range, in order of time.

**Example**

```
runs   = [[10, 40, 300], [20, 30, 200], [30, 35, 200], [50, 60, 500], [55, 58, 0]]
answer = [500, 20, 35, 50, 60]
```

| seconds | load |
|---|---|
| 10 to 20 | 300 |
| 20 to 30 | 300 + 200 = 500 |
| 30 to 35 | 300 + 200 = 500 |
| 35 to 40 | 300 |
| 50 to 60 | 500 |

The greatest load is 500. It holds from 20 to 35, across the change at 30, and again from 50 to 60. The last machine draws nothing and changes nothing.

**Constraints**

- `1 <= runs.length <= 2 * 10^4`
- `0 <= on < off <= 86400`
- `0 <= watts <= 10^4`, and at least one machine draws more than 0
