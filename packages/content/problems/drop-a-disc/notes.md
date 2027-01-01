**Approaches**
- A 2-D array and a scan of the whole board after each move: fine for a 7 by 6 board, impossible without sides or a top.
- Expected: a hash map `(column, row) -> player` and the number of discs in each column. A new line must contain the new disc, so count outward from it both ways in each of the four directions. A move costs O(n), as every run on the board is shorter than `n` while the game goes on.
- One growing list per column instead of the map of cells also works, since a column has no holes.

**How it is built up in an interview**
1. A fixed board and lines of four, with illegal moves and a draw. Some interviewers ask for horizontal and vertical lines only.
2. Any line length.
3. No sides and no top, so the array has to go.

**Common wrong turns**
- Looking for exactly `n`: a disc dropped between two runs can make a longer line.
- Counting only one way from the new disc, or counting the new disc twice.
- Calling a draw before checking for a line: the last disc can win.
- Changing the player or the column height before finding out that a move is illegal.
- Shifting an array to make room for negative columns: one disc in column 10^9 breaks it.
- Diagonals: the neighbouring columns can be lower or higher, or not exist yet. Reading a missing column must not count as anybody's disc.

**Hint ladder**
1. Which cells can be part of a line that was not there before this move?
2. How many directions are there, and how far do you have to look?
3. What do you need to store if only a few columns of a huge board are used?

**Follow-ups**
- Large `n`: make a move O(1). Discs are never removed, so for each direction keep the length of every run at its two ends. A new disc joins the runs beside it and updates the two outer ends.
- A 7 by 6 board in O(1) with bitboards: one 64-bit number per player with 7 bits per column, the top bit always empty. For each shift `s` in 1, 6, 7, 8 let `m = b & (b >> s)`; there is a line of four if `m & (m >> 2*s)` is not zero.
- Take back moves. (A stack of columns is enough.)
- A computer player: try each column for a win, then for a block, then search with alpha-beta pruning.
