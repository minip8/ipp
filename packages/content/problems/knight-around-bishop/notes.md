**Approaches**
- Expected: breadth-first search over states `(square, bishop captured?)`, 2·n² states and 8 moves each. While the bishop is alive, skip moves onto attacked squares; a move onto the bishop's square switches to the captured layer, where every square is allowed. The first time the target is dequeued (in either layer) gives the answer. O(n²) time and space.
- Attack test in O(1): `(r, c) != bishop and |r - br| == |c - bc|`.

**Common wrong turns**
- A single-layer BFS with one visited array: a square first reached before the capture is then never revisited after it, which can miss the only route (e.g. a target on the bishop's diagonal).
- Forbidding the bishop's own square (it is the capture move, not an attacked square).
- Treating the target specially: if it is attacked and the bishop is alive, the knight cannot stop there.
- DFS instead of BFS (not shortest), or Dijkstra where plain BFS suffices.
- Blocking the bishop's diagonals by the knight's own position: the knight only matters where it lands.

**Hint ladder**
1. Without the bishop, how do you find the fewest knight moves on a board?
2. Capturing changes which squares are allowed afterwards. What extra information does a BFS state need?
3. Search over (square, captured) pairs; how do moves change the second component?

**Follow-ups**
- Several bishops (or rooks, whose lines *can* be blocked), each capturable: the state grows with the set of captured pieces.
- An infinite board with no bishop: closed-form or bounded BFS (LeetCode 1197).
- Weighted moves (some squares cost more): Dijkstra, or 0-1 BFS if costs are 0 and 1.
