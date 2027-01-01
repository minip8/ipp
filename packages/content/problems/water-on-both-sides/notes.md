**Approaches**
- For each block, look at all blocks on either side: O(n^2).
- Expected: one pass from each end, keeping the greatest height so far. A block that is strictly higher than it has the view. O(n) time.
- Joining the two passes: mark the blocks in an array of booleans, or use the order the passes give. Everything that sees the lake is at or before the **first** highest block, and everything that sees the sea is at or after the **last** highest block. So the lake list, followed by the reversed sea list, is already sorted, and at most one index is in both.
- In one pass: two pointers that move towards each other, always moving the one with the lower maximum behind it, also works, but is harder to get right and no faster.

**How it is built up in an interview**
1. Water on one side only, at the end of the row: one pass from the right, then reverse.
2. Water on both sides: this problem.

**Common wrong turns**
- A scan from the left that stacks blocks and pops lower ones solves the one-sided version, but is more than this needs. It is useful if blocks arrive one at a time.
- `>=` in place of `>`: an equally high block hides the one behind it.
- Listing the highest block twice when it is the only one of its height.
- Joining the two lists through a set and forgetting to sort.

**Hint ladder**
1. Take the sea only. What is the one number you need to know about the blocks after block `i`?
2. In which direction should you walk to have that number ready?
3. Which blocks can see both the lake and the sea?

**Follow-ups**
- Blocks are added at the sea end, one at a time, and after each the blocks that see the sea are wanted. Keep a stack with falling heights and pop every block that is not higher than the new one: O(1) amortised per block.
- Only the number of blocks with a view is needed: O(1) extra memory.
- The heights do not fit in memory but can be read from the front only. The lake needs just the maximum. The sea needs the stack, which can grow to the length of the row if the heights keep falling.
