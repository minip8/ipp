A feed sends one price after another. After every price, report the mean and the variance of the most recent ones.

- `RollingStats(window)` starts with no prices.
- `add(value)` takes the next price and returns `[mean, variance]` of the last `window` prices, or of all prices so far if there are fewer.

For `n` prices with exact mean `m`, the variance is the sum of `(price - m)^2` divided by `n`. Note that it uses the exact mean, not the rounded one.

Both results are **rounded down** to a whole number, so a mean of `-2.5` is reported as `-3`. They must be right for every input, not just nearly right.

`add` must take constant time, however long the window is.

**Example**

```
RollingStats(3)
add(4)    -> [4, 0]
add(7)    -> [5, 2]      exactly 5.5 and 2.25
add(10)   -> [7, 6]      exactly 7 and 6
add(-20)  -> [-1, 182]   of 7, 10 and -20: exactly -1 and 182
add(5)    -> [-2, 172]   of 10, -20 and 5: exactly -1.67 and 172.22
```

**Constraints**

- `1 <= window <= 1000`
- `-10^6 <= value <= 10^6`
- At most `10^5` calls
