**Approaches**
- Try both ways for every chamber: 2^n.
- A DP on (chamber, number of blasts above it). In a chain that number goes up to `n`, so this is O(n^2) states.
- Expected: the same DP with the number of blasts capped at 30. `10^9 < 2^30`, so after 30 blasts a chamber and everything below it are empty, and the best total there is 0 (dynamite costs nothing). O(30 n).

`best(u, h) = max((gems[u] >> h) - wages + sum best(c, h), (gems[u] >> (h + 1)) + sum best(c, h + 1))` over the children `c` of `u`.

The order of clearing does not matter beyond parent before child: a chamber's content when it is cleared depends only on how the chambers above it were cleared. Halving `h` times with rounding down is one shift by `h`.

**Common wrong turns**
- Choosing for each chamber on its own. With 10 gems, a chamber with 100 below it and `wages = 6`, dynamite gains more in the first (5 against 4), but by hand in both gives 4 + 94 = 98 and dynamite first gives at most 5 + 44 = 49.
- Never clearing by hand where that loses gems. In the example chamber 0 gains -5, and the chambers below it make up for it.
- Changing `gems` during the recursion without undoing it.
- Recursion down a chain of 3 * 10^4 chambers: Python needs an explicit order. List the chambers from the entrance down and work through the list backwards.
- Assuming `parent[i] < i`.
- 32-bit totals: up to 3 * 10^13.

**Hint ladder**
1. You are about to clear a chamber. What do you need to know about the choices made above it?
2. How many different values can that take in a long chain?
3. What does a chamber hold after many blasts?

**Shortcut for strong candidates**
Some best plan uses only dynamite below the first blast on each path, so `all(u)`, the gain of blasting everything from `u` down, and `best(u) = max(gems[u] - wages + sum best(c), all(u))` are enough. Reason: take a lowest chamber `w` cleared by hand below a blast, holding `x` gems, and let `D` be what the chambers below it would lose by one more halving. Changing the topmost blast above `w` to work by hand costs at most `wages` and gains at least `x + D`. If that is a loss, then `wages > x + D`, and using dynamite in `w` instead gains at least `wages - x - D`, so more than 0. Either change leaves fewer pairs of a blast and a hand-cleared chamber below it, so repeating this ends. Each chamber still has to be counted for up to 30 chambers above it, so this is O(30 n) too, but it needs no table.

**Follow-ups**
- Return the plan, not only the total. (Keep which of the two won for each state and walk down from the entrance with the number of blasts so far.)
- Wages differ from chamber to chamber. (The DP does not change, the shortcut does: its reason compares the wages of two chambers.)
- A blast leaves a third, or 9/10. (The cap is the number of steps until the largest value reaches 0, which grows as the share gets closer to 1. Steps with rounding still depend only on their number.)
- Chambers may be left uncleared, together with all below them. (Nothing changes: dynamite never gains less than 0.)
- Less memory. (A chamber's 30 values are needed only until they are added to its parent's sums.)
