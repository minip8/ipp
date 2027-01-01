On a remote island, a storm warning is passed on by phone. Every house has a list of houses it can call. Write the class `StormCalls`, which starts with no houses.

**Setting up**

- `addHouse(house)` adds a house. It returns `"ok"`, or `"house exists"` if the house was added before.
- `connect(a, b)` lets the houses `a` and `b` call **each other**. It returns `"ok"` or the first of these errors that applies, and then changes nothing:
  1. `"unknown house"` if `a` or `b` was never added
  2. `"same house"` if `a` equals `b`
  3. `"already connected"` if the two can call each other already

**Passing on a warning**

`warn(starts)` works out what happens if the houses in `starts` are warned at minute 0 and nobody else knows yet.

- From the moment it is warned, a house calls its connected houses **one after another, smallest number first**. It skips every house that is already warned at the moment when the call would **start**.
- Every call takes `4` minutes, and the house at the other end is warned when the call **ends**. Two houses may be calling the same house at once. Then both calls take their full 4 minutes.
- A house that is warned exactly at the minute when a call to it would start counts as already warned.
- Calls never get in each other's way: a house can be called while it is calling somebody itself.
- When a house has nobody left to call, it spends `15` minutes closing its shutters and is then **ready**.

Return `[house, minute]` for every house that gets ready, ordered by minute, and by house number if the minutes are equal. Houses that the warning never reaches are left out. Numbers in `starts` that are not houses are ignored, and a number that is there twice counts once. Every `warn` is a new case, in which nobody knows anything at first.

**Example**

Houses 2, 3, 5, 7 and 8 exist, and the connections are 7–2, 7–3, 2–3 and 3–5.

```
warn([7])  -> [[2, 23], [7, 23], [3, 27], [5, 27]]
```

| minute | what happens |
|---|---|
| 0 | 7 calls 2 |
| 4 | 2 is warned. 7 calls 3, and so does 2, because 3 does not know yet |
| 8 | 3 is warned and calls 5. 2 and 7 have nobody left to call |
| 12 | 5 is warned. 3 and 5 have nobody left to call |
| 23 | 2 and 7 are ready |
| 27 | 3 and 5 are ready |

**Constraints**

- `0 <= house, a, b <= 10^9` and the same for the numbers in `starts`
- `0 <= starts.length <= 1000`
- At most `2 * 10^4` calls in one test, of which at most `10` are `warn`
