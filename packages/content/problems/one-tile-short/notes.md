**Approaches**
- Backtracking: take the lowest tile left and try it in a pair, in three equal tiles and in a run. Right, and fast enough for 14 tiles.
- Expected: count the tiles and test each of the nine draws. For each possible pair, take it out and go through the numbers from low to high. Of the `c` tiles left of the lowest number, `c mod 3` must start a run and the rest are groups of equal tiles. Take those runs away from the next two numbers; if one goes below zero, this pair fails. At most 9 draws * 9 pairs * 9 numbers.

**Why no search is needed inside**
- The lowest number left can only be in a group of equal tiles or at the **start** of a run.
- Three equal runs `a a+1 a+2` use the same tiles as three groups of equal tiles. So it is never necessary to start three or more runs at one number, which leaves exactly one choice: `c mod 3` runs.

**How it is built up in an interview**
1. Given 14 tiles, do they win?
2. Given 13 tiles, which draws win?

**Common wrong turns**
- Taking the first pair found. In the example the winning pair is different for each draw.
- Preferring runs to equal tiles: with `1 1 1 2 3 4` left, the run `1 2 3` leaves `1 1 4`. The opposite, using three equal tiles whenever there are three, is right, but only once the pair has been taken out. Ask for the reason.
- Offering a fifth tile of a number: with four 1s in the hand, `1` must be left out even if five of them would divide well.
- Changing the counts in place and not restoring them for the next pair.
- Reading past 9 when a run starts at 8 or 9.

**Hint ladder**
1. Solve it for 14 tiles first. Does the order of the tiles matter?
2. Suppose someone tells you which tiles are the pair. Which tile would you place first, and why?
3. That tile is the lowest. In how many ways can it be used?
4. What is the same about three equal runs and three groups of equal tiles?

**Follow-ups**
- Try fewer pairs: every group adds up to a multiple of 3, so twice the pair's number must equal the total of the hand modulo 3. At most three of the nine numbers remain.
- Three suits, and tiles such as winds that form no runs. Each suit divides on its own: in a winning hand the number of tiles is 2 modulo 3 in exactly one suit, the one with the pair, and a multiple of 3 in the others.
- You hold 14 tiles and must discard one. Which discard leaves the most winning draws? Count tiles still available, not only numbers.
- One tile is a joker that can be any number. Try each number for it, or count how many jokers each step of the scan is short of; now there is a real choice to search.
- Many hands per second: there are few different count patterns, so results can be stored in a table.
