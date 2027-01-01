**Approaches**
- Scan the board after every move: O(rows * cols * k), and a full array does not even fit in memory at 10^5 x 10^5.
- Expected: a new line must go through the cell just marked. For each of the 4 directions, walk both ways from it while the marks are the player's own, and add up the lengths. O(k) per move, because a longer run would already have won. Keep only the marked cells, in a hash map, and count them for the draw.
- Counters for each row, column and diagonal are O(1) per move, but work only when a line has to fill the whole row (`k = rows = cols`).

**How it is built up in an interview**
1. A 3 x 3 board with `k = 3`: turns, legal moves, win and draw.
2. Any `rows`, `cols` and `k`.
3. A computer player that makes random legal moves.

Look for rules that know nothing of printing or reading input. Ask for tests: a line finished from its middle, both diagonals, a win on the last free cell.

**Common wrong turns**
- Looking only in one direction from the new mark, which misses a line that is finished in the middle.
- Counting all marks of a row rather than neighbouring ones.
- Testing for a draw before testing for a win.
- An illegal move passes the turn on.
- `rows * cols` in 32 bits: the product reaches 10^10.
- Negative coordinates, which Python accepts as indexes from the end.
- Testing for exactly `k`: the new mark can join two runs into a longer one.

**Hint ladder**
1. The position before the move was not won. What does that say about a new line?
2. How many directions are there, and how far do you have to look in each?
3. What do you need to store if most of the board stays empty?

**Follow-ups**
- The computer player. How do you pick a random free cell in O(1)? (An array of free cells, swapping the chosen one with the last; on a huge board, draw again until the cell is free.) How do you test it? (Pass in the random source.)
- `k` up to 10^5: make a move O(1). (Store the length of each run at its two ends.)
- Undo a move. More than two players.
- A computer player that wins when it can and blocks when it must.
