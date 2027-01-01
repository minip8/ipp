The final amount is the starting amount times the product of the rates, so the question is whether some closed walk of at most `n` swaps has a product above 1.0001.

**Approaches**
- Try every sequence of swaps: about `n^n`, hopeless beyond a handful of goods.
- Expected: for each starting good `s`, let `best[j]` be the most of good `j` you can hold after exactly `k` swaps when you start with 1. Then `next[j] = max over i of best[i] * rate[i][j]`. After every step check `best[s] > 1.0001`. O(n^3) per start, O(n^4) in all: 2.56 million steps for `n = 40`.
- Better: the same step is a matrix product with (max, times) in place of (plus, times). The diagonal is 1, so staying put is allowed and the `n`-th power covers "at most `n` swaps". With binary exponentiation this is O(n^3 log n). The exponent must be exactly `n`, not the next power of two.

**Common wrong turns**
- Taking logarithms and looking for a negative cycle. That finds any loop with a product above 1, also one that gains less than the fee.
- Looking only at loops that visit no good twice. Going round a small profitable loop several times multiplies the gain while the fee stays the same, so four swaps can pay where two do not.
- Running the loop as often as you like: the limit of `n` swaps matters.
- Updating `best` in place. One pass can then use several swaps, and the limit is lost.
- Starting from good 0 only, or from all goods at once with amount 1. In the second case the walk that reaches `s` may have started somewhere else.
- Charging the fee on the final amount, or on every swap.
- Dijkstra or "always take the best rate": a loss now can lead to a gain later.

**Hint ladder**
1. You start with 1 gram. What do you want to know after one swap? After two?
2. What is the most of good `j` you can hold after `k` swaps, if you know the answers for `k - 1`?
3. Would it be enough to find a loop that gains anything at all? What does the fee change?
4. Can it make sense to visit a good twice?

**Follow-ups**
- Return the swaps, not just whether they exist. (Keep the predecessor for each `k` and `j`, and walk back.)
- The porter charges per swap instead, 0.01% of what you hold. (Multiply every rate by 0.9999. Any loop above 1 is then enough, and if there is one, there is one that repeats no good and so fits in `n` swaps. This is the plain negative-cycle test.)
- There is no limit on the number of swaps. (The fee no longer matters: any loop with a product above 1 can be repeated until it pays.)
- How would you avoid floating point? (Whole numbers: after `k` swaps the amounts are multiples of `10^(-6k)`, so big integers of up to about 1200 bits are enough.)
- In a real market, why might the profit not be there when you get to the last swap?
