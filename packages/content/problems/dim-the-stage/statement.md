A theatre wants its stage as dark as possible before the curtain opens. `lamps[i]` is the brightness of lamp `i`, a whole number.

Every lamp has a button. One press **halves** the brightness of that lamp, rounded **down**: a lamp at 9 goes to 4, and a lamp at 1 goes to 0. The same lamp may be pressed again and again, and each press halves what is left.

There is time for at most `presses` presses in total, spread over the lamps as you like. Return the smallest possible **sum** of the brightness of all lamps afterwards.

**Example**

```
lamps   = [7, 20, 3, 11]
presses = 4
answer  = 16
```

Press lamp 1 twice (20, 10, 5), lamp 3 once (11, 5) and lamp 0 once (7, 3). The lamps are then at 3, 5, 3 and 5.

**Constraints**

- `1 <= lamps.length <= 10^5`, `0 <= lamps[i] <= 10^9`
- `0 <= presses <= 10^5`
