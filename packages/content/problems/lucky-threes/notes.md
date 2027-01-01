**Approaches** (`n` squares)
- Try every path: right, but the number of paths grows exponentially.
- Expected: dynamic programming. `best[i]` is the highest score with the counter on square `i`. The last move came from `i - 1` or from `i - p` for a lucky `p <= i`, so `best[i] = points[i] + max(best[i - 1], best[i - p], ...)`. Find the lucky numbers once with a sieve. There are 310 of them below 10^4, which makes about 1.7 million steps for the longest board.
- Checking for every pair of squares whether their distance is lucky: 50 million pairs, and a primality test on top. Ask what does not depend on the square.

**Common wrong turns**
- Greedy, such as moving to the best square in reach. In `[0, 1, -9, -1, -5, -9, 9, 0]` that starts with the 1 and ends with -4, while squares 0, 3, 6 and 7 score 8.
- Starting `best` at 0. Scores can be negative, and then the maximum is taken over paths that do not exist. Every square can be reached by single steps, so no marker for "unreachable" is needed either.
- Forgetting the points of square 0, or returning `max(best)` instead of the value of the last square.
- 33, 63 and 93 end in 3 but are not primes. 2, 5, 7 and 11 are primes but not lucky.
- A board with one square: no move, and the answer is `points[0]`.
- Testing primes with `n` of 1 or 2: a sieve that writes to the entries 0 and 1 must have them.

**Hint ladder**
1. Suppose you know the last move. What must be true of the path before it?
2. From which squares can the counter arrive on square `i`?
3. The same step lengths are tried on every square. What can you prepare before you start?

**Follow-ups**
- A board of 10^5 squares. (2402 lucky numbers, about 130 million steps: fine in C++ with a flat array and a plain loop, too slow in pure Python.)
- A move may be any number of squares from 1 to `k`. (Now the squares to arrive from form a window, and a monotonic queue gives its maximum in O(n) overall. Here they have gaps, so that does not work.)
- Return the squares visited. (Keep for each square where its best score came from, and walk back from the end.)
- No single steps. (Some squares cannot be reached. Mark them, and never extend from them.)
- At most `m` moves. (The number of moves becomes a second index: `m` times the work.)
