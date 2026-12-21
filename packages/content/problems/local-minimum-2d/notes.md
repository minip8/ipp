**Approaches**
- Scan every cell, or walk downhill from a corner: correct, but O(rows · cols) probes in the worst case (a long winding descending corridor). Over budget.
- Expected (O(m log m) probes): binary search on columns. Take the middle column of the current column window, find its minimum (one probe per row), say at row r. If a horizontal neighbour `(r, j - 1)` or `(r, j + 1)` is smaller, recurse into that half of the window (excluding column j); otherwise `(r, j)` is a local minimum: it is the smallest in its column, so its vertical neighbours are larger, and neither horizontal neighbour is smaller. About (rows + 2) · log₂ cols probes. Searching on rows instead is symmetric.
- Why the answer found in a half is a local minimum of the whole grid: the column just outside the window on the side you came from was a middle column, and you crossed into the window because the window's edge column held a value below that column's minimum. So the edge column's minimum is below everything in the outside column, and when the window narrows to its edge the comparison with the outside column can never send you out. Ask the candidate to make this argument; it is the heart of the question.
- An O(m) probe algorithm exists (probe the window's frame and middle cross, recurse into a quadrant), but it is not needed for this budget.

**Common wrong turns**
- Binary search on rows using a single cell per row (or the 1D algorithm on the middle row only): a local minimum of a row is not a local minimum of the grid.
- Taking any small cell of the middle column instead of its minimum: then the vertical neighbours are not guaranteed larger.
- Recursing into a window that includes the middle column again (no progress) or forgetting the outside neighbour at the window's edge.
- Returning (col, row) instead of (row, col).

**Hint ladder**
1. You know how to find a local minimum in one dimension with a binary search. What would one step of that look like on a grid?
2. Look at the whole middle column. Which single cell of it is the most useful to compare with its left and right neighbours?
3. If the column's minimum has a smaller neighbour on the left, why must a local minimum exist in the left half?

**Follow-ups**
- Can you get O(m) probes? (Frame-and-cross windows; each level halves both dimensions.)
- What changes with duplicate values allowed (local minimum meaning "at most" its neighbours)?
- Three dimensions?
