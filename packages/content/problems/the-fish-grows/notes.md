In graph terms: the largest product of edge weights along a simple path in a complete directed graph, with free start, end and length.

**Approaches**
- Try every chain: about `e * n!` of them, far too many for `n = 14`.
- Expected: dynamic programming over subsets. `best[mask][last]` is the largest factor of a chain that uses exactly the members in `mask` and ends at `last`. It starts as `best[{i}][i] = 1` and grows by `best[mask + j][j] = max(best[mask][last] * growth[last][j])` for `j` outside `mask`. The answer is the maximum over all masks with at least two members. O(2^n * n^2) time, O(2^n * n) memory.

**Why the state is enough**
What may follow depends only on who has been used and who speaks last. All factors are positive, so of two chains with the same `mask` and `last` the larger one stays at least as large whatever follows.

**Common wrong turns**
- Greedy: always the largest factor next, or the largest entry first. Both give only 6 in the example, even if every member is tried as the start.
- A state of only `last` (or of `last` and the number of tellings): it cannot tell who has already been used, so members repeat.
- Starting the answer at 1, or counting one-member masks. With all factors below 1 the answer is the largest single entry.
- Reading the answer only from the full mask: the best chain can leave members out.
- Going through the masks in an order where `mask` is not finished before it is extended. Increasing numbers work, because adding a member makes the number larger.

**Hint ladder**
1. You are partway through a chain. What do you need to know about the past to decide who can come next?
2. Two chains used the same members and end at the same one. Do you need both?
3. How many pairs of (set of members, last member) are there?

**Follow-ups**
- Use logarithms. Products become sums, which guards against overflow on long paths. It is not needed here: the product is at most 100^13 = 10^26, which a double holds easily. It changes nothing about the difficulty.
- Then why not Bellman-Ford on `-log(growth)`? It works with walks, which may come back to a member. A loop with a product above 1 is a negative cycle, and going round it forever beats every simple path. Forbidding repeats makes the problem NP-hard in general (give the edges of a graph the factor 2 and all other pairs 0.01: the answer is 2^(n-1) exactly when the graph has a Hamiltonian path).
- Best conversion from currency A to currency B, each used at most once: start only from A, and take the maximum of `best[mask][B]`. If no loop of trades gains anything, the "once" no longer matters and Bellman-Ford on `-log(rate)` is enough.
- Return the chain: store the previous member for each state, or walk back by checking which one gives the value.
- Negative factors: keep the smallest and the largest product per state, since two negatives make a large positive.
