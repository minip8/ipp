**Approaches**
- Try every pairing of equal coats with their hooks: factorial in the size of a group.
- Expected: sort the indices by ticket number, and equal numbers by index (a stable sort). The coat at place `j` of that order goes to hook `j`; add up `|index - j|`. O(n log n).

**Why equal coats keep their order**
Each number has a fixed block of hooks in the final row, so the groups can be looked at one by one. Take two equal coats at `a < b` and two of their hooks `c < d`. Then `|a - c| + |b - d| <= |a - d| + |b - c|`: pairs that cross can be uncrossed without extra steps. Repeating this leads to the pairing in order, so that one is optimal. Other pairings can be just as good, for example leaving a coat in place whenever its hook is in its own block and pairing the rest in order.

**Common wrong turns**
- Looking up each coat's hook with "first position of this value in the sorted row": equal coats then share a hook.
- An unstable sort by number only. In C++, `std::sort` on the numbers with indices attached needs the index as a tie-break.
- Scanning for the next free hook from the start of the block for every coat: O(n^2) when many numbers are equal.
- Summing in 32 bits. A reversed row of 10^5 coats takes 5 * 10^9 steps.
- Counting swaps or inversions instead. These are different questions: `[3, 2, 1]` needs one swap and has three inversions, and the answer here is 4.

**Hint ladder**
1. If all numbers were different, would there be any choice?
2. Two coats have the same number, and two hooks are waiting for them. Which coat goes where?
3. Can you get that order from the sort itself?

**Follow-ups**
- Prove the exchange step. (Go through the possible orders of `a`, `b`, `c`, `d` on a line, or use that `|x|` is convex.)
- Return the final hook of every coat.
- The cost is `(i - j)^2`. Does the same pairing work? (Yes, squares are convex too. The pairing in order is then the only best one.)
- The numbers are between 0 and 100. Can you do it in O(n)? (Counting sort: the first hook of each number, then one pass from left to right that gives each coat the next hook of its number.)
- Does the total have to be even? (Yes. The signed moves add up to 0, and the sum of the absolute values has the same parity.)
