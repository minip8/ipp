**Approaches**
- Try every walk: a 200 by 200 field has about 10^118 of them.
- Expected: dynamic programming over (row, column, nettles used). The walks that reach a square with `u` nettle squares behind them come from above or from the left. On grass they keep `u`; on nettles they came with `u - 1`. The answer is the sum over `u = 0..most` at the last square. O(rows * cols * most) time; one row of states is enough memory.

**Why it works**
A walk never returns to a square, so how it may go on depends only on where it is and how many nettle squares it has used. All walks that agree on both can be counted together.

**Common wrong turns**
- Keeping one count per square together with the fewest nettles used. Walks with different numbers of nettles must stay apart, because they have different room left.
- Returning only the count for exactly `most` nettles instead of the sum.
- Forgetting nettles on the first square. With `most = 0` the answer is then 0. A field of one square is the case to try.
- Updating the one-row table in place in the wrong order: on a nettle square the count for `u` needs the old counts for `u - 1`, so go from high `u` to low, or build a new list.
- Forgetting the modulo in the final sum.

**Hint ladder**
1. Solve it with `most = 0` first. What do you store for each square?
2. Two walks meet on the same square. What else about their past matters for the rest of the way?
3. How does a step onto nettles change that extra number?

**Follow-ups**
- `most` can be any size. A walk has only `rows + cols - 1` squares, so larger values change nothing; cap it there.
- What is the fewest nettle squares on any walk? One number per square: the smaller of above and left, plus one on nettles.
- Return one of the walks. Keep the whole table and go back from the end through states with a walk in them, testing with real reachability and not with the count modulo 10^9+7, which can be 0 by chance.
- Steps in all four directions are allowed. Then a walk can go round in circles; ask for the shortest one instead: breadth-first search over (square, nettles used).
