A food market trades goods numbered `0, 1, 2, ...`. You can buy one piece of good `g` for `cost[g]` cents, and you get `cash[g]` cents when you sell one piece.

Some goods are **hampers**. Each row `[hamper, part, count]` of `contents` says that one `hamper` holds `count` pieces of the good `part`. A part may be a hamper itself. A good that is never the first entry of a row is a **single item**.

Anyone can pack and unpack hampers for free, so there are two ways to earn money with a hamper:

- **Way 0, take it apart:** buy the hamper, unpack it and every hamper inside it, and sell all the single items.
- **Way 1, put it together:** buy all the single items, pack them, and sell the hamper.

Hampers inside the hamper are never bought or sold themselves, only the single items are.

Return a row `[hamper, way, profit]` for every hamper and way with a profit above zero, where `profit` is the profit on one hamper in cents. Order the rows by hamper number. No hamper can earn money in both ways, because `cash[g] <= cost[g]` for every good.

**Example**

```
cost     = [5, 9, 12, 16, 37, 25]
cash     = [4, 7, 10, 14, 35, 23]
contents = [[3, 0, 2], [3, 1, 1], [4, 3, 2], [4, 2, 1], [5, 1, 1], [5, 2, 1]]
answer   = [[4, 0, 3], [5, 1, 2]]
```

| hamper | single items | sold one by one | bought one by one | deal |
|---|---|---|---|---|
| 3 | 2 of good 0, 1 of good 1 | 15 | 19 | none: it costs 16 and brings 14 |
| 4 | 4 of good 0, 2 of good 1, 1 of good 2 | 40 | 50 | buy it for 37, take it apart |
| 5 | 1 of good 1, 1 of good 2 | 17 | 21 | put it together, sell it for 23 |

**Constraints**

- `1 <= cost.length == cash.length <= 10^4`, `1 <= cash[g] <= cost[g] <= 10^9`
- `0 <= contents.length <= 5 * 10^4`, `1 <= count <= 10^6`
- No two rows have the same hamper and the same part.
- No hamper contains itself, directly or through other hampers.
- Completely unpacked, a hamper gives at most `10^6` single items.
- Hampers are nested at most 300 deep.
