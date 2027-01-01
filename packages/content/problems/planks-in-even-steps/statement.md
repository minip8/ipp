A joiner builds small staircases out of three planks each. Three planks fit if, put in order of length, the second is exactly `step` longer than the first and the third exactly `step` longer than the second. If `step` is `0`, all three have the same length.

The rack is empty at first. Then `events` happen one after another:

- `[length, 1]`: one plank of this length is put on the rack.
- `[length, 0]`: **every** plank of this length is sold. If there is none, nothing changes.

After each event, count the ways to choose three planks from the rack that fit. Planks of the same length are still different planks, and the order in which the three are chosen does not matter. No plank is used up by counting.

Return the counts, one per event.

**Example**

```
step   = 5
events = [[10, 1], [20, 1], [15, 1], [15, 1], [25, 1], [20, 0]]
answer = [0, 0, 1, 2, 4, 0]
```

After the third event 10, 15, 20 fit. The second plank of 15 doubles that. The plank of 25 adds 15, 20, 25, again once for each plank of 15. When the 20 is sold, nothing fits any more.

**Constraints**

- `1 <= events.length <= 10^5`
- `1 <= length <= 10^9`, `0 <= step <= 10^9`
