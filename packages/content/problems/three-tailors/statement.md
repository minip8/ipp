A workshop with three tailors, numbered `0` to `2`, has to finish an order of several garments. Each garment goes through a fixed list of steps, such as cutting, sewing and ironing. `garments[g][s] = [a, b, c]` gives the minutes that step `s` of garment `g` takes if tailor `0`, `1` or `2` does it.

- The steps of a garment are done in the given order. A step can start at the minute the previous one ends, or later.
- Each step is done by one tailor from start to end without a break. Different steps of a garment may be done by different tailors.
- A tailor does one step at a time and may also wait. Passing a garment on takes no time.

All three tailors are free at minute 0. Return the earliest minute at which the whole order can be finished.

**Example**

```
garments = [[[4, 6, 9], [2, 3, 8]],
            [[4, 5, 9]]]
answer   = 6
```

| tailor | work |
|---|---|
| 0 | garment 0, step 0 from 0 to 4, then garment 0, step 1 from 4 to 6 |
| 1 | garment 1, step 0 from 0 to 5 |

Garment 0 alone needs at least 4 + 2 minutes, so the order cannot be finished earlier.

**Constraints**

- `1 <= garments.length`, and every garment has at least one step
- There are at most `8` steps in the whole order.
- `1 <= a, b, c <= 10^4`
