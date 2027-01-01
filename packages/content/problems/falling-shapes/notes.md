The real task is left open on purpose and rules are added along the way. Here they are fixed so that it can be judged. Look at the structure more than at how many methods get finished.

**Expected design**
- The settled cells as a grid. The falling shape as its cell offsets inside the square, the size `k` and the position of the square. The falling shape is not written into the grid until it settles.
- One question, `fits(cells, row, col)`: is every cell on the board and not settled? Spawn, shift, turn, step and drop all build a candidate shape or position, ask it, and then keep or discard the candidate.
- A turn sends offset `(r, c)` to `(c, k - 1 - r)`. This is one rule for every shape, with no table of positions.
- Removing rows: keep the rows that have an empty cell, then add empty rows on top until the height is right.

**How it is built up in an interview**
1. A board, one shape, and a way to print it.
2. Left, right and down, with the edges of the board and the settled cells.
3. Settling and full rows.
4. Turning, then the end of the game.

**Common wrong turns**
- Separate collision code for each kind of move.
- Drawing the falling shape into the board: then it collides with itself and must be erased before every move.
- Turning inside the shape's own bounding box instead of its square: the result has the right form but covers the wrong cells.
- Rejecting a move because the square leaves the board, although none of the shape's cells does.
- Removing rows while walking over them by index, which skips the next full row.
- Changing the shape first and checking later, with no way back.

**Hint ladder**
1. What do moving, turning and appearing have in common?
2. What is the smallest description of the falling shape from which you can compute its cells?
3. Write down where the four corners of the square go in a quarter turn. What is the formula?

**Follow-ups**
- Turn counter-clockwise, without new geometry: three clockwise turns, or the inverse formula `(r, c)` to `(k - 1 - c, r)`. With three turns only the final position may be tested.
- If a turn does not fit, try the same turn one column to the left or right. With `fits` this is a short loop.
- Show where the shape would land, or score removed rows. Where does each belong?
- Connect a display, a keyboard and a clock. The model should know none of them: what do they call, and how do they learn what changed?
- How do you test this? Small boards written as strings, before and after one call.
