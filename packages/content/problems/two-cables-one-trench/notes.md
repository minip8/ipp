**Approach**
- Once the two cables meet, they may as well stay together. So the streets form three routes that end at one crossing `v`: from `a`, from `b` and from `hub`.
- Three breadth-first searches, then the smallest `da[v] + db[v] + dhub[v]` over all `v`. O(n + streets).
- `v` may be `a`, `b` or the hub itself. This covers "no shared street" (`v = hub`) and "one building lies on the way of the other".
- Is the sum ever too small or too large? For a fixed `v` the three routes use at most that many streets, so it can be dug; and the best plan has such a `v`. If routes overlap for one `v`, another `v` gives a smaller sum.

**Common wrong turns**
- Adding the two shortest routes to the hub, or taking any two shortest routes and counting the common streets. The best plan may use a longer route for one or both.
- Joining `a` to `b` first and then the nearer one to the hub: also only one case.
- Searching from every crossing: O(n * streets). The streets work in both directions, so three searches are enough.
- Adding "infinite" distances and overflowing, or returning a huge number instead of `-1`.

**Hint ladder**
1. Draw a plan in which some streets are shared. What shape is it?
2. If you knew the crossing where the cables meet, what would be left to do?
3. How do you get these three distances for all crossings at once?

**Follow-ups**
- Streets have different costs: the same with Dijkstra.
- One-way streets: search backwards from the hub.
- Return the streets.
- Three buildings, or `k`. (A Steiner tree: dynamic programming over sets of buildings, `3^k * n`.)
