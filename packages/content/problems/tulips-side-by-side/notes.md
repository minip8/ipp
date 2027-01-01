**Approaches**
- Every subset of tulips: exponential.
- For each tulip, the best row that ends with it, looking back at every earlier tulip as its neighbour: O(n^2).
- Expected: of the rows that end in a given colour, only the best one matters. Keep `red` and `yellow`, the most pairs in a row whose last tulip has that colour. For a red tulip, `red = max(red + 1, yellow)`; `yellow` stays. The same for yellow with the roles swapped. O(n) time, O(1) memory.

**The start**
Before the first tulip of a colour there is no row that ends in it. Starting both values at `-1` covers this: the first tulip gets `max(-1 + 1, -1) = 0`. Starting at `0` counts a pair that is not there, and `"R"` gives 1.

**Another way**
Cut the row into runs of one colour. Keeping everything gives `length - runs` pairs. Digging up a run of length 1 between two others loses no pair and joins its neighbours, which gains one; a run of length 2 breaks even, and a longer one loses. Runs of length 1 that follow each other share their gain: a group of `t` of them, not counting the first and the last run of the row, gains `ceil(t / 2)`. So the answer is `length - runs` plus the sum of these gains. It is right, but the dynamic programme is easier to trust.

**Common wrong turns**
- Keeping only one colour. `"RRYRYY"` gives 2 that way; the answer is 3.
- Digging up every single tulip between two others. In `"RRYRYY"` the yellow and the red one in the middle are both single, and only one of them is worth digging up.
- Updating both colours on each tulip: the row that ends in the other colour does not change.

**Hint ladder**
1. You have chosen what to keep among the first tulips. What do you need to know about that choice when the next tulip comes?
2. How many different answers can that question have?
3. The next tulip is red. Which two rows can it be added to, and what does each give?

**Follow-ups**
- Return the row itself. (Remember for each tulip which of the two options was taken, and walk back from the better end.)
- Any number of colours. (`best[c] = max(best[c] + 1, overall)`, where `overall` is the best of all colours. Still O(n).)
- Digging up a tulip costs something: one pair for every tulip removed. (Every row that does not take the current tulip loses one, so the other colour changes at each step too, and the row that is still empty needs a value of its own.)
- At most `k` tulips may be dug up. (Add the number removed so far to the state: O(n k).)
