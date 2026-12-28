**Approach**
- Keep a map from column number to a list of pieces with the bottom at the end, so that a push from below is an append. Row `r` is then the element `r` places before the end.
- After a move, only lines through the played column can be new. In the column itself, only the run at the bottom has grown. For the rows, every piece of the column has new neighbours: from each one, walk left and right while the colour stays the same. O(height * k) per move.
- Collect the players with a line in a set, and only then decide who has won.

**How it is built up in an interview**
1. The board and a way to print it. A first version may search the whole board.
2. Search only what the move can have changed.
3. Lines longer than 4, and the cost of one move in terms of `k` and the height.
4. Turn it into a small library: what is public, and how would you test it?

**Common wrong turns**
- Checking only the row of the new piece, as in the usual game where pieces fall from above. The whole column moves.
- Checking only the player who moved. The move can complete a line for the other player alone.
- Returning at the first line found, although both players have one.
- Inserting at the front of a list for every move.
- An array for the columns: their numbers are unbounded and can be negative. In Python, reading a `defaultdict` creates columns, and an index below the bottom wraps around.
- Counting across an empty place or an empty column.

**Hint ladder**
1. Which pieces have different neighbours after a move?
2. Can a line that avoids the played column be new?
3. How do you store a column so that a push from below is cheap?

**Follow-ups**
- Count diagonals too. What has to be searched after a move?
- Undo the last move.
- Columns hold at most `h` pieces and a push into a full one is refused.
- More than two players.
- Columns get very tall. Can you avoid looking at every row again?
