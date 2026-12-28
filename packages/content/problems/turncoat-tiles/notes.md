**Approach**
- Direct simulation. For each of the eight directions, walk while the tiles have the other colour and remember them; turn them over only if the walk stops at a tile of the new tile's colour. O(n) per move at worst, usually far less.
- The counts can be kept while playing or taken from the grid at the end.

**What this question shows**
- One loop over eight `(dx, dy)` pairs, not eight copies of the same code.
- Reading the rules: a move names the column before the row.

**Common wrong turns**
- Swapping column and row. If it is done everywhere, the counts still come out right, since the board is only mirrored. Mixing the two orders is what breaks.
- Turning tiles over while walking and finding the edge afterwards.
- Treating an empty hook as the end of a run that counts.
- Letting turned tiles start new runs.
- Rejecting a move that turns nothing, or assuming that colours alternate.
- Negative indices in Python wrap around to the other side of the wall.

**Does the order of the directions matter?** No. The eight rays share no hook except the new one, so turning one ray cannot change another.

**Hint ladder**
1. Handle one direction first. What are the three things a walk can stop at?
2. When do you know that a run should be turned over?
3. How do you avoid writing the walk eight times?

**Follow-ups**
- List the legal moves for one colour, where a legal move must turn something over.
- Undo the last move. What do you have to store?
- The board is huge and nearly empty. How do you store it?
- An 8 by 8 board in two 64-bit integers: find the turned tiles with shifts.
