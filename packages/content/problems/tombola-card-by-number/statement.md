A village hall prints tombola cards. A card has 3 rows and `cols` columns. Some cells hold a number, the others are empty and are written as `0`. A card is **valid** if

- every row has exactly `perRow` numbers,
- every column has at least one number,
- the numbers in column `j` (from `0`) are between `j * band + 1` and `(j + 1) * band`,
- within a column the numbers grow from top to bottom. Empty cells between them do not matter.

The hall wants every valid card to be equally likely. So it puts all valid cards in a fixed order, draws a number `k`, and prints card `k`.

**The order.** Read a card column by column, from left to right, and each column from top to bottom. Of two cards, the one with the smaller number at the first place where they differ comes first. An empty cell counts as `0`.

Return card number `k`, counted from `1`, as a list of its 3 rows. If there are fewer than `k` valid cards, return an empty list.

**Example**

```
cols = 2, perRow = 1, band = 2
```

There are 12 valid cards. The first ones, each written as row 0 / row 1 / row 2:

| k | card | read by columns |
|---|---|---|
| 1 | `0 3` / `0 4` / `1 0` | 0, 0, 1, 3, 4, 0 |
| 2 | `0 3` / `0 4` / `2 0` | 0, 0, 2, 3, 4, 0 |
| 3 | `0 3` / `1 0` / `0 4` | 0, 1, 0, 3, 0, 4 |
| 4 | `0 3` / `1 0` / `2 0` | 0, 1, 2, 3, 0, 0 |
| 5 | `0 4` / `1 0` / `2 0` | 0, 1, 2, 4, 0, 0 |

So for `k = 4` the answer is `[[0, 3], [1, 0], [2, 0]]`.

**Constraints**

- `1 <= perRow <= cols <= 9`, `perRow <= 5`, `1 <= band <= 10`
- `1 <= k <= 9 * 10^15`
- There are never more than `4 * 10^18` valid cards.
