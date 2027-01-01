Players sit in a long row, and player `i` has `points[i]` points. Everybody wants to know their **running total**: their own points plus those of all players before them. Passing a sum down the row takes as many steps as there are players. It takes far fewer **rounds** if many pairs of players work at the same time. Simulate the following method.

**Setup.** Let `m` be the smallest power of two that is not less than the number of players. Every player writes their points on a card. Cards with `0` are added at the end until there are `m` cards, `card[0]` to `card[m - 1]`.

**Going up.** There is one round for each `half = 1, 2, 4, ...` while `half < m`. The cards are divided into blocks of `2 * half` neighbouring cards. In each block, let `L` be the last card of the left half and `R` the last card of the right half, which is also the last card of the block. Add `L` to `R`; `L` stays as it is.

**Going down.** First, the very last card is set to `0`. Then there is one round for each `half = m / 2, ..., 4, 2, 1`, with the same blocks and the same `L` and `R` as before. In each block, `L` gets the old value of `R`, and `R` gets the sum of the old values of both.

**Finish.** Every player adds their own points to the number on their card. That is their running total.

Return three lists:

1. the `m` cards after going up, before the last one is set to `0`,
2. the `m` cards after going down,
3. the running totals of the players, without the added cards.

**Example**

```
points = [4, -2, 7, 1, 3, 5]
answer = [[4, 2, 7, 10, 3, 8, 0, 18], [0, 4, 2, 9, 10, 13, 18, 18], [4, 2, 9, 10, 13, 18]]
```

| | cards |
|---|---|
| start, `m = 8` | 4, -2, 7, 1, 3, 5, 0, 0 |
| up, `half = 1` | 4, **2**, 7, **8**, 3, **8**, 0, **0** |
| up, `half = 2` | 4, 2, 7, **10**, 3, 8, 0, **8** |
| up, `half = 4` | 4, 2, 7, 10, 3, 8, 0, **18** |
| last card | 4, 2, 7, 10, 3, 8, 0, **0** |
| down, `half = 4` | 4, 2, 7, **0**, 3, 8, 0, **10** |
| down, `half = 2` | 4, **0**, 7, **2**, 3, **10**, 0, **18** |
| down, `half = 1` | **0**, **4**, **2**, **9**, **10**, **13**, **18**, **18** |

With a single player, `m` is 1 and there are no rounds: `[6]` gives `[[6], [0], [6]]`.

**Constraints**

- `1 <= points.length <= 10^5`
- `-10^9 <= points[i] <= 10^9`
