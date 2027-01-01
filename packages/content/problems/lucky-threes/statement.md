A board game is played on one long row of squares. `points[i]` is printed on square `i` and may be negative. Your counter starts on square `0` and has to finish **exactly** on the last square.

In each move the counter goes forward, either

- by **one** square, or
- by a **lucky** number of squares. A number is lucky if it is a prime and its last digit is 3: `3, 13, 23, 43, 53, ...`

You score the points of every square on which the counter stands at some time, including the first and the last one. Squares that are jumped over do not count.

Return the highest score you can finish with.

**Example**

```
points = [4, -7, -2, 5, -9, -3, 6]
answer = 15
```

Two moves of three squares visit the squares 0, 3 and 6: `4 + 5 + 6 = 15`.

**Constraints**

- `1 <= points.length <= 10^4`
- `-10^5 <= points[i] <= 10^5`
