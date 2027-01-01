One share of `stocks[i]` costs `prices[i]` cents. Fund `funds[i]` holds the names in `holdings[i]`, each a stock or another fund, and `weights[i][j]` is the weight of `holdings[i][j]` in hundredths of a percent. The weights of a fund add up to 10000.

The **value** of a fund is the sum of `weight * value` over its holdings, divided by 10000 and **rounded down** to a whole cent. The value of a stock is its price. A fund inside another fund counts at its own value, already rounded down.

A fund **has no value** if it holds

- a name that is neither in `stocks` nor in `funds`,
- itself, directly or through other funds, or
- a fund that has no value.

Return the value of every fund in the order of `funds`, with `-1` for a fund that has no value.

**Example**

```
stocks   = ["OAK", "ELM", "ASH"]
prices   = [1000, 2501, 2506]
funds    = ["FOREST", "GROVE"]
holdings = [["GROVE", "ASH"], ["OAK", "ELM"]]
weights  = [[9000, 1000], [5000, 5000]]
answer   = [1825, 1750]
```

`GROVE` is worth 1750.5, rounded down to 1750. `FOREST` is then worth 0.9 * 1750 + 0.1 * 2506 = 1825.6, rounded down to 1825.

**Constraints**

- `1 <= stocks.length, funds.length <= 5000`, and at most `20000` holdings in total
- `1 <= prices[i] <= 10^9`, `1 <= weights[i][j] <= 10000`
- Every fund has at least one holding and lists no name twice.
- All names in `stocks` and `funds` are different: 1 to 8 upper-case letters and digits.
- Going from a fund to a fund it holds, and so on, passes through at most 300 different funds.
