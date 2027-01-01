**Approaches**
- Make the cones one by one from the three flavours with the most scoops left, with a heap. This is optimal, but takes O(cones * log flavours), and there can be about 3 * 10^13 cones.
- Expected: binary search on the number of cones `T`. A flavour can be on a cone only once, so it gives at most `min(scoops[i], T)` scoops. `T` cones are possible exactly when the sum of these is at least `3T`. O(flavours * log answer).
- Shortest: the answer is the smallest of `all / 3`, `(all without the largest) / 2` and `all without the two largest`, each rounded down. O(flavours).

**Why `sum min(scoops[i], T) >= 3T` is enough**
Keep exactly `3T` scoops, at most `T` of each flavour. Write them in one line, flavour by flavour, and give the scoop at position `p` (from 0) to cone `p mod T`. Every cone gets three scoops. Two scoops of one flavour are fewer than `T` positions apart, so they are on different cones.

If `T` cones are possible, so are `T - 1`, which makes the binary search valid.

**Why the short formula works**
At most `j` scoops of a cone come from the `j` largest flavours, so the others give at least `3 - j` scoops to every cone. That shows each of the three values is a limit. In the other direction, let `j` flavours have more than `T` scoops. For `j >= 3` they alone give `3T`. For a smaller `j` the sum is `j * T + the rest`, and the rest is at least `(3 - j) * T` by the limit for `j`.

**Common wrong turns**
- Only `all / 3`: `[50, 1, 2]` allows one cone, not 17.
- Taking the largest flavour together with the two smallest ones, to save the others: with `[1, 1, 2, 2]` the first cone then empties flavours 0 and 1, and only two flavours are left. Two cones are possible (0, 2, 3 and 1, 2, 3).
- 32-bit overflow in the sum or in `3T`.

**Hint ladder**
1. Suppose someone claims that 100 cones are possible. Which scoops of a flavour with 500 can never be used?
2. What must hold for the scoops that are left after that? Is it enough?
3. If 100 cones are possible, what about 99?

**Follow-ups**
- List the flavours of the first ten cones. (Use the line from the proof: cone `c` takes the positions `c`, `c + T` and `c + 2T`. Prefix sums of the capped counts give the flavour at a position.)
- Cones with `k` different flavours. (The same test with `k * T`.)
- Two scoops of one flavour are allowed on a cone, but not three. (Cap each flavour at `2T`. The line is then dealt out the same way, and no cone gets a third scoop.)
- Scoops are sold and refilled one at a time, and the answer is asked after every change. (Keep the total and the two largest counts, for example in an ordered multiset.)
