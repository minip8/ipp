**How it is built up in an interview**
1. Can the boat reach `B` at all? A plain search.
2. The largest safety.
3. A route that has it. Here: the length of the shortest one.

**Approaches**
- Binary search on the safety `d`: a search over cells at distance `>= d` tells whether `d` is possible. Feasible for `d` means feasible for every smaller one. O(cells * log(rows + cols)).
- Or a widest-path Dijkstra: always extend the cell with the largest safety so far. O(cells * log cells). Distances are small integers, so buckets instead of a heap give O(cells).
- Then one breadth-first search over the cells at distance `>= safety` gives the fewest steps.

**Common wrong turns**
- One Dijkstra ordered by (safety, then steps). It keeps, for every cell, the safest way there, even if a later cell lowers the safety anyway and a shorter way there would have done. The two goals need two passes.
- Forgetting that `A` and `B` count: they bound the safety from above.
- Shortest route first, then its safety.
- Measuring the distance to the radar with a search. Land does not block the radar.

**Hint ladder**
1. If somebody claims a safety of 5 is possible, how do you check it?
2. What does that tell you about 4, and about 6?
3. Once you know the best safety, which cells may the boat use?

**Follow-ups**
- Several radars. (One breadth-first search from all of them, ignoring land, gives every cell's distance.)
- The radar moves by one cell each time the boat does.
- Return the route itself. Which one, if there are several?
- Many boats ask for the same radar with different harbours. (Add cells from the safest down into a union-find.)
