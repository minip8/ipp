An invoice has to be reprinted in whole dollars. `cents[i]` is the amount on line `i` in cents, and `total` is the sum in **dollars** that the new lines must add up to.

Each line is rounded either **down** or **up** to a whole number of dollars next to it. A line that is already a whole number of dollars stays as it is. The **error** of a line is the difference between its new and its old amount.

Return the new lines in dollars, in the original order, so that they add up to exactly `total` and the sum of all errors is as small as possible.

- If several answers have the same smallest error, return the one that rounds up **earlier** lines: at the first line where two such answers differ, the one that rounds up wins.
- If no rounding adds up to `total`, return an empty list.

**Example**

```
cents  = [240, 1075, 360, 500]
total  = 22
answer = [2, 11, 4, 5]
```

The lines add up to `2 + 11 + 4 + 5 = 22`. The errors are `40`, `25`, `40` and `0` cents, 105 in all. Rounding the first line up and the third down also gives 22, but with errors of `60 + 25 + 60 = 145`.

**Constraints**

- `1 <= cents.length <= 10^4`
- `0 <= cents[i] <= 10^7`
- `0 <= total <= 2 * 10^9`
