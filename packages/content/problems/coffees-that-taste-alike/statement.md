A roaster wants to sort coffees into groups that taste alike. Tasters gave each coffee a few whole-number scores, for example for sourness, sweetness and body. `coffees[i]` lists the scores of coffee `i`. Every coffee has the same number of scores.

There are `k` groups. Each has a **centre**, which is a point with one value for each score. The centres begin at `start[0], ..., start[k-1]`. Then repeat these rounds:

1. **Assign.** Each coffee joins the group whose centre is nearest in a straight line. That is the one with the smallest sum of squared differences of the scores. If several centres are equally near, it joins the group with the smallest number.
2. **Compare.** If every coffee is in the same group as in the round before, stop.
3. **Move.** The centre of each group moves to the average of its coffees, separately for each score. The average is exact and not rounded. The centre of a group without coffees stays where it is.

Return the group of each coffee at the end.

Distances must be compared **exactly**. An average is often not a whole number, and rounding errors can break a tie the wrong way.

**Example**

```
coffees = [[1, 1], [2, 1], [4, 3], [5, 4], [9, 9]]
start   = [[1, 1], [2, 1]]
answer  = [0, 0, 1, 1, 1]
```

| round | groups | centres after the move |
|---|---|---|
| 1 | 0, 1, 1, 1, 1 | (1, 1), (5, 4.25) |
| 2 | 0, 0, 1, 1, 1 | (1.5, 1), (6, 16/3) |
| 3 | 0, 0, 1, 1, 1 | no change, stop |

**Constraints**

- `1 <= coffees.length <= 300`, `1 <= k <= 10`
- Each coffee and each starting centre has the same number of scores, 1 to 4.
- `0 <= score <= 1000`, also in `start`
- In all tests the groups settle within 40 rounds.
