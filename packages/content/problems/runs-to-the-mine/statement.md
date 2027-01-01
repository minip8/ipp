In a game, a miner travels between the camp and the mine through two magic gates. One gate leads from the camp to the mine and opens at the times `toMine`. The other leads from the mine back to the camp and opens at the times `toCamp`. Both lists are sorted. Passing through a gate takes no time.

The miner is at the camp at time 0. A **run** is one passage to the mine followed by one passage back to the camp. For every passage, the miner takes the first opening of the right gate that

- is not earlier than the current time, and
- has not been used before. One opening lets the miner through only once. If a time is listed twice, the gate opens twice at that time.

The current time then becomes the time of that opening.

Return the time at which the miner is back at the camp after `runs` runs, or `-1` if the openings do not allow that many.

**Example**

```
toMine = [0, 3, 3, 9, 12]
toCamp = [2, 3, 3, 7, 11]
runs   = 4
answer = 11
```

| run | to the mine | to the camp |
|---|---|---|
| 1 | 0 | 2 |
| 2 | 3 | 3 |
| 3 | 3, the second opening | 3, the second opening |
| 4 | 9 | 11 |

The opening at 7 is not used: the miner is at the camp then. With `runs = 5` the answer is `-1`, because after the passage at 12 the gate to the camp does not open again.

**Constraints**

- `0 <= toMine.length, toCamp.length <= 10^5`
- `0 <= toMine[i], toCamp[i] <= 10^9`, and both lists are in non-decreasing order.
- `1 <= runs <= 10^5`
