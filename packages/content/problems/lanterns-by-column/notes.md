**Approaches**
- Expected: a breadth-first search from lantern 0 that carries a column number, minus one to the left and plus one to the right. It visits rows from top to bottom and each row from left to right, which is the order wanted inside a column, so append each lantern to its column's list. O(n).
- Reading the columns out without sorting: remember the smallest and largest column. Every column in between is used, because a string moves by one step only.
- Depth-first: store `(row, lantern)` per column and sort each column by row **only**, with a stable sort. Visiting left before right already gives the right order within one spot. O(n log n) in the worst case.
- Depth-first without comparing: keep a list per `(column, row)` and read the rows in order.

**Common wrong turns**
- Depth-first, appending straight to the column: a deep lantern on the left comes before a higher one on the right. The third sample shows it.
- Sorting by row and then by number. That is a different known problem; here the tie is broken by position in the tree.
- Sorting the whole map by column when the smallest and largest are enough. Not wrong, but expect to be asked for O(n).
- A list with negative indexes in Python: column -1 silently writes to the last column.

**Hint ladder**
1. Give every lantern two numbers that say where it hangs. How do you get them from the lantern above?
2. In which order would you have to visit the lanterns so that each column fills from top to bottom?
3. Which columns can exist if you know the leftmost and the rightmost one?

**Follow-ups**
- Do it depth-first and say exactly why ties come out right. What breaks if the sort is not stable?
- No hash map: a deque of columns that grows at either end, or a first walk that finds the smallest column and then an array with an offset.
- Show only what is visible from below, or from above: the last or first lantern of each column.
- Print the columns while the tree is being read, without keeping all of it. What is the earliest moment at which a column is complete?
- A tree with a million levels: the queue does not mind, but recursion runs out of stack.
