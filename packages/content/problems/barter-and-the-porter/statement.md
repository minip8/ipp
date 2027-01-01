At a barter market `n` goods are swapped for each other: grain, oil, salt and so on, numbered from `0`. For every `1000000` grams of good `i` you get `rates[i][j]` grams of good `j`. Any amount can be swapped at that rate, including fractions of a gram.

You arrive with some amount of **one** good, which you may choose. You make at least one and **at most `n`** swaps, always swapping everything you hold, and you must end with the good you started with. On the way you may come back to the same good, also to the first one, as often as you like.

When you leave, a porter takes a single fee: **0.01% of the amount you arrived with**, in the same good. The fee does not depend on the number of swaps.

Return `true` if you can leave with more than you arrived with after paying the porter, and `false` if not.

**Example**

```
rates = [[1000000,  500000, 1900000],
         [1900000, 1000000, 4000000],
         [ 500100,  240000, 1000000]]
answer = true
```

Arrive with 1000 grams of good 0. They become 500 grams of good 1, then 2000 grams of good 2, then 1000.2 grams of good 0. The porter takes 0.1 grams, so you leave with 1000.1.

**Constraints**

- `1 <= n <= 40`, and `rates` has `n` rows of `n` numbers
- `1 <= rates[i][j] <= 10^9`, and `rates[i][i] = 1000000`
- Let `best` be the largest amount you can hold at the end, before the fee, if you arrive with 1 gram. It always differs from `1.0001` by at least `10^-8`, so ordinary `double` arithmetic is exact enough.
