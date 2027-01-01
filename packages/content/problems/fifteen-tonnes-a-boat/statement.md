Crates stand in a queue in front of a quay that has room for `room` crates. `crates[i]` is the weight of crate `i` in tonnes, and crate 0 is first in the queue.

Crates move from the front of the queue onto the quay until the quay is full or the queue is empty. This happens at the start, and again after every boat.

A boat takes **exactly three** crates from the quay, whose weights add up to **exactly 15**. You choose which three, and you know the whole queue in advance. When no three crates on the quay add up to 15, no more boats can leave.

Return the greatest number of boats that can leave.

**Example**

```
crates = [3, 4, 6, 8, 5, 2, 7, 3]
room   = 5
answer = 2
```

The quay starts with `3, 4, 6, 8, 5`.

- If the first boat takes `3, 4, 8`, the quay becomes `6, 5, 2, 7, 3`, and a second boat can take `6, 2, 7`. The two crates that are left are not enough for a third.
- If the first boat takes `4, 6, 5`, the quay becomes `3, 8, 2, 7, 3`, and no three of these add up to 15.

**Constraints**

- `1 <= crates.length <= 36`, `3 <= room <= 36`
- `1 <= crates[i] <= 9`, and each weight appears at most 4 times
