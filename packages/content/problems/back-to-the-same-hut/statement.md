A ski area has `n` huts, numbered `0` to `n - 1`. They are connected by lifts and slopes, which can only be used in one direction: `runs[i] = [from, to, minutes]` takes you from hut `from` to hut `to`.

A **tour** from a hut uses at least one run and ends at the hut where it began. It may pass any other huts in between.

Return an array in which entry `h` is the length in minutes of the shortest tour from hut `h`, or `0` if there is no tour from it.

- A run may lead from a hut back to the same hut. That run alone is a tour.
- There may be several runs from one hut to another, with the same or different times.
- Some huts may not be connected to the others at all.

**Example**

```
n    = 5
runs = [[0, 1, 12], [1, 2, 7], [2, 0, 9], [1, 0, 20], [3, 2, 4], [4, 4, 15]]
answer = [28, 28, 28, 0, 15]
```

Huts 0, 1 and 2 lie on a round of `12 + 7 + 9 = 28` minutes, which is shorter than going from 0 to 1 and straight back (32). No run leads to hut 3. Hut 4 has a run to itself.

**Constraints**

- `1 <= n <= 250`, `0 <= runs.length <= 1500`
- `0 <= from, to < n`, `1 <= minutes <= 10^6`
