**Approaches** (`n` huts, `m` runs)
- Follow every possible route from every hut: the number of routes grows exponentially.
- Expected: Dijkstra from each hut, with one change. The start must not count as reached with time 0, so that a run that leads back to it is accepted; when the start is taken from the heap again, that time is the answer. O(n * m log m), at most about 375,000 runs looked at.
- The same with an unchanged Dijkstra: the shortest tour from `h` ends with some run `[u, h, minutes]`, so the answer is the smallest `distance(h, u) + minutes` over the runs that lead to `h`.
- Floyd-Warshall with an **infinite** diagonal instead of zeros: at the end `d[h][h]` is the shortest tour. O(n^3), about 16 million steps. That is fine in C++ and borderline in pure Python.

**Common wrong turns**
- `distance[start] = 0`, as in every textbook: no run back to the start can improve on it and all answers are 0.
- Taking the first tour that the search finds, or the one with the fewest runs. Neither has to be the shortest.
- Finding one cycle and giving its length to every hut that can reach it. A hut can lead into a cycle without being on one.
- Leaving out a run from a hut to itself, or keeping only the last of several runs between the same huts.
- Filling a distance matrix with the largest int and adding two of them: overflow.

**Hint ladder**
1. Solve it for one hut. Which known problem is that close to?
2. What does that algorithm say about the distance from the start to itself, and what do you want it to say?
3. What is the last run of a tour?

**Follow-ups**
- Only the shortest tour of the whole area is wanted. (The smallest answer that is not 0. While running hut by hut, a search can stop as soon as its time reaches the best tour so far.)
- Return the huts of each tour. (Keep for each hut the one it was reached from, and walk back from the start.)
- Which huts have a tour at all? (Those in a strongly connected component with more than one hut, and those with a run to themselves. One pass of Tarjan's algorithm, O(n + m).)
- The runs can be used in both directions. (Going out and back over the same run would now always be a tour. If each run may be used only once, the changed Dijkstra is no longer enough, as it does not know which run it came by.)
- Some runs have negative times. (Dijkstra is no longer right. Floyd-Warshall is, unless some cycle has a negative sum: then tours can get shorter without end.)
