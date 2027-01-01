**Approaches**
- Grow a cross at every stitch until an arm breaks: O(rows * cols * min(rows, cols)). On a full 300 x 300 cloth that is about 4.5 million growing steps, four cells each. That passes here, in Python too if the loop is tight, so ask for something better.
- Expected: for each cell and each diagonal direction, the number of stitches in a row that start there and go that way. It is 0 on an empty cell, else 1 plus the number of the next cell in that direction. The largest cross centred on a cell has the minimum of its four numbers as size. O(rows * cols).

Two passes are enough. Going down the rows gives both upward directions, because the row above is finished; going up the rows gives both downward ones.

**Common wrong turns**
- Filling all four directions in one pass from the top: the row below is not known yet.
- Adding the four arms, or taking the longest. The shortest arm limits the cross.
- Counting arms that run along rows and columns, which is the plus sign and not this cross.
- Ties: scan in row order and replace the best only when the new size is strictly larger.
- Starting with a centre of `[0, 0]`: wrong for a cloth without stitches. Starting with a best size of 1: no cross of size 1 is ever larger, so it is never found.
- Reading over the edge. A border of zeros around the tables avoids special cases.

**Hint ladder**
1. What limits the size of a cross around one fixed centre?
2. If you know how far the stitches reach up and to the left of a cell's neighbour, what do you know about the cell itself?
3. In which order must the rows be visited for each of the four directions?

**Follow-ups**
- How many crosses of any size are there? (The sum of all cells' sizes: a centre of size `s` has one cross of each size from 1 to `s`.)
- Use less memory. (One table for the minimum so far. Each pass needs only the previous row of its two directions.)
- Plus signs instead of crosses. (The same with left, right, up and down.)
- A few stitches may be missing from each arm. (Prefix sums along both diagonals give the number of missing stitches in any arm, and that number only grows with the size, so search for the largest size by bisection.)
