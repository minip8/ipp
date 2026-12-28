**Approaches**
- Try every loop: exponential, but a fair way to state the problem.
- Expected: going round multiplies rates, so take logarithms. With weight `-log(get / give)` a profitable loop is a negative cycle. Run Bellman-Ford with every distance starting at 0 (the same as a virtual source joined to every currency). If something still improves in round `n`, walk back `n` predecessors from there to be sure of standing on the cycle, then collect it. O(n * offers).
- Floyd-Warshall on the matrix of best rates also works: O(n^3), with a `next` table for the loop.

**Common wrong turns**
- Starting from currency 0 only: the loop may not be reachable from it.
- Comparing without a tolerance: a loop worth exactly 1 becomes a tiny profit through rounding, and an answer appears where there is none.
- Reporting the vertex that improved last as if it were on the cycle. It may only be reachable from it.
- Returning the loop backwards after following predecessors.
- Dijkstra: the weights are negative.

**Hint ladder**
1. What do you do with the rates along a path? Which algorithms do you know that combine edge weights in another way?
2. How do you turn a product into a sum, and "greater than 1" into a statement about that sum?
3. How many rounds of relaxation can still change something if there is no negative cycle?
4. You know a vertex that changed too late. How do you get from it to the cycle?

**Follow-ups**
- Each offer has a limited size. How much can be made from one loop?
- Every conversion costs a fixed fee. What changes?
- Rates change all the time: what would you recompute after one update?
- Return the loop with the fewest conversions if several are profitable.
- Do it without floating-point numbers. How large do the products get?
