**Approaches**
- Model it as a shortest path: moving into an open cell costs 0, into a wall costs 1.
- Dijkstra with a heap: O(V log V), fine.
- Expected (the point of the question): **0-1 BFS** with a deque. Pop the front; for a neighbour reached at cost 0, push it to the front; at cost 1, push it to the back. The deque then always holds at most two distinct distances in order, like a BFS frontier, and each cell is settled once: O(rows · cols).
- Plain BFS counting steps is wrong (it minimises moves, not walls); BFS over "number of walls broken" layers also works (flood-fill each layer through open cells, then step through walls) and is the same idea.

**Common wrong turns**
- Plain BFS on moves, or DFS.
- Marking cells visited when pushed rather than when popped in 0-1 BFS without a distance check (a cell first pushed at cost d + 1 may later be reached at cost d).
- Recursive flood fill on a 10^5-cell grid: stack overflow.
- Swapping rows and columns for non-square grids.

**Hint ladder**
1. What are you minimising: steps, or something else? What does each step cost?
2. It is a shortest-path problem with edge weights 0 and 1. Which algorithm handles weights, and can you do better than its log factor?
3. With only weights 0 and 1, where in a deque does a newly reached cell belong?

**Follow-ups**
- You may break at most k walls: is the end reachable, and in how few steps? (BFS over (cell, walls used)).
- Walls have different strengths (costs 1..9): Dial's algorithm (buckets) or Dijkstra.
- Return the path, or the set of walls to break.
