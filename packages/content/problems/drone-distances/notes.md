**Approaches**
- Direct: from every drone walk in all four directions. O(cells * (rows + columns)), fine at this size, and a good first version.
- Better: carry the distances along. Scanning left to right, `left = 1` after a pillar or at the edge, else previous + 1; the same for the other three directions. O(cells).
- One pass for left and up, one from the other corner for right and down, is enough.

**Common wrong turns**
- Treating other drones as obstacles.
- Mixing up the order of the query: left, up, down, right.
- Distance 0 next to a pillar: it counts steps to the pillar's cell, so the smallest is 1.

**Hint ladder**
1. If you know how far a cell is from the nearest pillar on its left, what do you know about the next cell?
2. Which order of visiting cells suits each direction?
3. Can two of the directions share a pass?

**Follow-ups**
- Many queries on one floor. (Group drones by their four distances in a hash map once.)
- Pillars are added and removed. (A sorted set of pillars per row and column.)
- Drones do block each other.
