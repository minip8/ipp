A farm stand sells pumpkins from crates, and a buyer pays for the choice: a pumpkin from a crate that holds `c` pumpkins at that moment costs `c` coins. After the sale the crate holds `c - 1`, so the next pumpkin from it is one coin cheaper.

`crates[i]` is the number of pumpkins in crate `i` in the morning. During the day `buyers` people come, one after the other. Each buys exactly one pumpkin, from the crate that the farmer points to. Once all crates are empty, the remaining people leave without paying.

Return the **largest** number of coins the farmer can take in.

**Example**

```
crates = [3, 6, 5]
buyers = 5
answer = 24
```

| buyer | crates before | buys from crate | coins |
|---|---|---|---|
| 1 | 3, 6, 5 | 1 | 6 |
| 2 | 3, 5, 5 | 1 | 5 |
| 3 | 3, 4, 5 | 2 | 5 |
| 4 | 3, 4, 4 | 1 | 4 |
| 5 | 3, 3, 4 | 2 | 4 |

**Constraints**

- `1 <= crates.length <= 10^5`
- `0 <= crates[i] <= 10^6`
- `1 <= buyers <= 10^9`
