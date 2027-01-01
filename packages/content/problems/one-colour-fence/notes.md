**Approaches**
- Search over all sequences of moves: exponential. Useful only to find the pattern on tiny fences.
- For every board, walk left and right while the colour stays the same, and price the boards outside: right, but O(n^2) when much of the fence has one colour.
- Expected: cut the fence into runs, the longest stretches of boards with the same colour. Keeping the run `l..r` of colour `c` costs `c * (l + n - 1 - r)`: paint to the left from board `l` and to the right from board `r`. The answer is the smallest of these. One pass, O(n) time, O(1) memory.

**Why nothing else is cheaper**
Look at any sequence of moves that ends with every board in colour `c`. Each board that was painted at least once was painted in `c` the last time, which cost `c`.
- Each move paints a whole left end or a whole right end of the fence, so the boards that were never painted are next to each other. They all have colour `c` from the start, so they lie within one run of `c`. All other boards cost at least `c` each, which is at least the price of keeping that run.
- If every board was painted, the cost is at least `c * n`. Colour `c` was on the fence at the start, and keeping any run of it costs less.

**Common wrong turns**
- Always taking the cheapest colour. In the example, colour 3 is cheaper per board but needs 15 coins, and colour 4 needs 12.
- Always taking the longest run: for `[1, 9, 9]`, the run of nines costs 9 and the single 1 costs 2.
- Counting all boards of other colours and leaving out the boards of colour `c` outside the run. They lie on the painted side and are paid for again.
- Pricing each board `i` on its own as `boards[i] * (n - 1)`: this ignores that one move can start at `l` and the other at `r`.
- Missing the last run, which ends at the end of the fence and not at a change of colour.
- 32-bit overflow. The cost reaches about 2 * 10^14.

**Hint ladder**
1. Suppose you know the final colour. Which boards can you avoid painting?
2. In the example, why is it better to start at board 3 than at board 1?
3. Can the boards you never paint be in two separate places?
4. What does it cost to keep the boards from `l` to `r`, and how many such choices are worth a look?

**Follow-ups**
- Boards that already have the right colour are not painted again and cost nothing. (Painting left from `l` and right from `r` then costs `c` times the number of boards of other colours, whichever run is kept. Count each colour with a hash map.)
- You may bring one new colour: for `p` coins, board `i` of your choice gets any colour you like. (Each choice grows one run by a neighbouring board. If that board is a run of its own and the run behind it has the same colour, the two runs join. Besides these, a single board in colour 1 is the only new colour worth a try.)
- Return the moves too. (At most two: keep `l` and `r` of the best run.)
- The fence is a closed ring, and a move paints any number of boards in one direction from board `i`. (Every board outside the run is painted once, so the cost is `c * (n - length)`; the first and the last run may be one.)
