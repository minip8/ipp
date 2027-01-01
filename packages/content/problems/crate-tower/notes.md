**Approaches**

- Try every subset and order: only for very small inputs, but a good check.
- Dynamic programming: sort as below, and let `best[k]` be the least weight of a valid tower of `k` crates. For each crate, going down in `k`, if `best[k] <= limit` then `best[k + 1] = min(best[k + 1], best[k] + weight)`. O(n^2).
- Expected: sort by `weight + limit` ascending and build from the top down, with a max-heap of the weights used. Put each crate under the tower. If the load on it is more than its limit, take the heaviest crate so far out again, which may be the new one. O(n log n).

**Why the order works**
Take two neighbours, `a` directly above `b`, with load `P` above both. The tower is valid, so `P + w_a <= m_b`. If `w_a + m_a > w_b + m_b`, swap them: `a` now carries `P + w_b <= m_b - w_a + w_b < m_a`, and `b` carries less than before. So any valid tower can be put in order of `w + m`, smallest on top.

**Why dropping the heaviest works**
In this order, "the load fits" means "the total weight down to and including crate `i` is at most `w_i + m_i`". That is scheduling with deadlines: a crate is a job that takes `w` and must be done by `w + m`. When a deadline is missed, one job has to go. Any one that is at least as heavy as the new crate repairs it, and dropping the heaviest leaves the same number of crates with the least weight, which can only help later. One removal is always enough, because the tower without the new crate was valid.

**Common wrong turns**

- Sorting by limit alone. Crates (weight 5, limit 2) and (weight 1, limit 3): the first cannot go on the second, but the second can go on the first.
- Sorting by weight with the lightest on top. Crates (weight 1, limit 10) and (weight 5, limit 0) only work with the heavy one on top.
- Skipping a crate that does not fit, without trying to swap it for a heavier one.
- Comparing the load including the new crate with its limit. Compare it with `weight + limit`, or leave the new weight out.
- 32-bit overflow. A valid tower weighs at most 2 * 10^9, but with the new crate added the total can reach 3 * 10^9 before one is taken out.

**Hint ladder**

1. Suppose you already know which crates to use. In what order would you stack them? Start with two crates.
2. Write down when `a` above `b` is fine and when `b` above `a` is fine, and compare the two conditions.
3. Going through the crates in that order, one does not fit. You have to give up one crate: which one hurts least?
4. Which structure hands you the heaviest crate so far?

**Follow-ups**

- Return the crates from top to bottom. Keep indices in the heap. At the end, sort those left in it by `weight + limit`.
- The limit is a **number** of crates instead of a weight. All weights become 1: sort by limit and put a crate under the tower whenever the tower has at most `limit` crates.
- Crates have heights, and the tallest tower is wanted instead of the one with the most crates. The order still holds, but the greedy choice does not: this is a knapsack, with dynamic programming over the total weight if the weights are small.
