**Approaches**
- Expected: depth-first search on coordinates relative to the start, which is called `(0, 0)`. Keep a set of visited positions. For each direction whose neighbour is not visited, call `move`; if it succeeds, search from there, and if that fails, make the opposite move to return. O(cells) moves: every cell is entered once and left at most once, plus at most four tries per cell.
- Breadth-first search with a real crawler: it must walk from one frontier cell to the next, which can cost far more moves than depth-first search. An open 20 x 20 grid breaks the battery if it walks back to the start every time.

**Common wrong turns**
- Not stepping back after a failed branch: from then on the coordinates and the crawler disagree.
- Stepping back after a *successful* branch too. The search must stop where the leak is, so return at once without undoing the move.
- Changing the coordinates although `move` returned false.
- Not checking `atLeak` before the first move.
- No visited set, or un-marking a cell when leaving it. In open areas the first never ends and the second tries every path.

**Hint ladder**
1. You have no position. What can you use in its place?
2. You tried one direction and everything behind it was a dead end. Where is the crawler now, and where do you need it?
3. How does the search know that it must not undo its moves any more?

**Follow-ups**
- Return the shortest path from the start to the leak. The first path that depth-first search finds need not be shortest: explore everything reachable, record the map, then run breadth-first search on the recorded map.
- The crawler can jump to any cell that it has already visited. Then plain breadth-first search works directly, and the first time it reaches the leak gives a shortest path; keep each cell's parent to rebuild it.
- `move` can take a long time or fail at random. What do you retry, and how do you know where you are?
- The network is very large: replace the recursion with an explicit stack of the moves made.
