**Approaches**
- A grid of cells: start the piece above the highest row and lower it one row at a time until a cell would hit foam or the floor. Write it in, remove full rows. Right, and fast enough in C++. A deep shaft beside a tall tower costs about 5 * 10^7 steps at the limits, which takes Python many seconds; one hidden test does this (5000 rods in column 0, then 5000 in column 9).
- Shorter: keep each row as a 10-bit number, lowest row first. A piece is then one small number per row, shifted by its column. `row & piece` tests for a hit, `row |= piece` writes, and `row == 1023` means full. Removing a row from the list moves all rows above it down.
- Without lowering step by step (expected in Python): keep the height of the highest foam in each column. The piece lands at the largest `height[column] - empty cells under the piece in that column`. After a row is cut out, a column's highest foam may be much lower than before, so its height has to be found again by looking down from the old one. That passes the tests.
- The reference solutions avoid looking down too. Every row gets a number when foam first reaches it and keeps it, and a list holds the numbers of the rows that are left. Each column has a stack of the numbers of its rows with foam; numbers of rows that were cut out are popped when they come to the top. The height of a row is its place in the list of rows left, found by binary search. Each number is pushed and popped at most once per column.

**Common wrong turns**
- Placing the piece by the tallest column under it alone. `T`, `S` and `Z` have columns that hang above their lowest row, so they can sit lower than that.
- Looking for a landing place from the floor upwards: this can put a piece into a covered gap that it could not reach.
- Letting the loose cells above a cut row fall one by one into gaps.
- Removing full rows while walking up with an index, and so skipping the row that moved into the place of the removed one.
- Checking one row only: a piece can complete up to four, and not always neighbouring ones.
- With column heights: lowering every height by the number of rows cut and stopping there. The cell on top may have been in the row that went, with a gap below it.
- Starting the piece at a fixed height, such as 100. There is no upper limit here except the number of pieces.

**Hint ladder**
1. How would you store the shapes so that the code has no special case for any of them?
2. How do you test whether a piece can go down by one more row?
3. In which order do you look at the rows when you take out the full ones?
4. A row has only ten cells. Is there something smaller than a list to keep it in?

**Follow-ups**
- *Pieces can turn.* Store each turned form as another shape; nothing else changes.
- *How long does a drop take?* With lowering, one step per row passed, so O(height) at worst. With column heights, no steps, but a new look down the columns after a cut. With row numbers and stacks, a binary search per column.
- *The chute has a top, and the game ends when foam passes it.* Decide whether full rows are cut out before or after that check.
- *Choose the column for each piece yourself.* Try all of them and score the result by height, gaps and rows cut. A full search over the next few pieces grows by a factor of up to ten per piece.
- *A chute 1000 cells wide.* Count the foam cells per row, so that a full row is found without reading all of it.
