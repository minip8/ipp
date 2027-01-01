**Approaches**
- All pairs up front (Floyd-Warshall, n^3) and again after every change: far too slow.
- Expected: `setDelay` only stores the number, and `arrivals` runs Dijkstra from the source. O(1) and O(L log L) for L links.
- Bellman-Ford per query is right too and usually stops early, but its worst case is n * L.

**How it is built up in an interview**
1. One source and fixed delays: plain Dijkstra, returning every distance instead of the largest.
2. Delays change between queries. Where is a delay stored, so that a change is seen by the search without a scan? (In one array by link number; the outgoing lists hold link numbers.)
3. Many more queries than changes: see the first follow-up.

**Common wrong turns**
- Breadth-first search, which counts links and not milliseconds.
- Copying the delay into the outgoing list and then having to search for it on a change, or changing only one of two copies.
- Treating links as two-way.
- Finding a link by its two cities when there are several between them.
- No check for stale heap entries: still right, but a city's links are gone through again for each of them.
- Returning a large number instead of `-1`.

**Hint ladder**
1. Suppose the delays never change. How do you answer one query?
2. What is the least work a change must do?
3. Which city's time can you be sure of first, and why does that need delays that are not negative?

**Follow-ups**
- Queries far outnumber changes, often from the same few sources. Keep the result per source with a version number that every change raises; an old version means compute again.
- Which changes leave a kept result valid? With the kept times `d` and a link `u -> v`: if `u` cannot be reached, any change. An increase from `old`, if the link was not tight, that is `d[u] + old > d[v]`. A decrease to `new`, if `d[u] + new >= d[v]`. In all other cases recompute, or repair only the cities affected.
- A link goes down and comes back. Is a huge delay a safe stand-in? (Only if sums above it are reported as `-1` and cannot overflow; a flag is cleaner.)
- Return the route as well. (Keep the link through which each city got its best time.)
- Queries from several threads while delays change: each answer should belong to one state of the network, so copy the delays or take a read lock for the whole search.
