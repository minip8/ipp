A dam has `p` gauges: water levels, pressures, temperatures. Each row of `log` holds one past reading of all gauges, so `log[i][j]` is what gauge `j` showed at time `i`. `now` is the newest reading. To find a gauge that is broken, the keeper wants to know what each gauge **should** show now, judging from all the others.

For each gauge `j`, fit a linear formula to the log that predicts gauge `j` from all other gauges:

```
prediction of gauge j = c + (sum over k != j of  w[k] * gauge k)
```

The constant `c` and the weights `w[k]` are those with the smallest **error**: the sum, over all rows of the log, of the squared differences between `log[i][j]` and its prediction. Each `j` has its own constant and weights.

Return one pair for each gauge, in order: `[value, error]`.

- `value` is what the formula for gauge `j` gives for the other gauges' numbers in `now`.
- `error` is the error of this formula over the log, as defined above.

A result counts as right if it differs by at most one part in a million, or by at most `0.000001`.

The formulas have much in common. Try to do less than `p` complete fits. In Python, `p` separate fits do not finish the largest test in time.

**Example**

```
log    = [[1, 2], [1, 4], [3, 6], [3, 8]]
now    = [2, 10]
answer = [[4, 0.8], [5, 4]]
```

Gauge 1 is best predicted by `1 + 2 * gauge 0`. That gives 3, 3, 7, 7 for the log, so the error is `1 + 1 + 1 + 1 = 4`, and for `now` it gives 5. Gauge 0 is best predicted by `0.4 * gauge 1`.

**Constraints**

- `2 <= p <= 140`, `p + 1 <= log.length <= 300`
- `-1000 <= log[i][j], now[j] <= 1000`
- No gauge can be computed exactly from the others, so every formula is unique and every error is well above 0. Ordinary `double` arithmetic is exact enough.
- Use only the standard library.
