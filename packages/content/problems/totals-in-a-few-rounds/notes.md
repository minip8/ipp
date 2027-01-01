This is the work-efficient parallel scan (Blelloch), as used on GPUs. On one processor a plain loop is better. The point is to get the strides right and to explain why it works.

**Approach**
- Copy and pad. Up: for `half = 1, 2, 4, ...` and each block start `s = 0, 2 * half, ...`, with `L = s + half - 1` and `R = s + 2 * half - 1`, do `card[R] += card[L]`. Set the last card to 0. Down: the same loops with `half` falling: `t = card[L]; card[L] = card[R]; card[R] += t`. Then add the original points.
- O(m) work: `m - 1` additions up and `m - 1` down, because the number of blocks halves with every level. `2 * log2(m)` rounds.

**Why it works**
- After going up, the last card of each block of a level had, at the end of that level, the sum of the block. The sum of every left half stays on its card `L`.
- Going down keeps this true: before a block is handled, its last card holds the sum of everything **before the block**. At the top that is 0. The left half starts where the block starts, so it gets the same number. The right half has the left half before it as well, so it gets the number plus the left half's sum, which is waiting on `L`.
- With blocks of one card, each card holds the sum of everything before it: an exclusive scan. Adding the own value makes it inclusive.

**Common wrong turns**
- Overwriting `L` before its old value is used.
- Padding a length that is already a power of two to the next one.
- Overwriting the input: the original points are needed at the end. (Or shift: total `i` is card `i + 1`, and the last one is the grand total, which was on the last card before it was set to 0.)
- A start of the inner loop that depends on the level in the wrong way. Ask for `L` and `R` of the second block with `half = 2`: 5 and 7.
- 32-bit sums. They reach 10^14.

**Hint ladder**
1. Write down the indices of `L` and `R` in the first two blocks for `half = 1`, 2 and 4.
2. Express `L` and `R` with the start of the block and `half`.
3. Which values does one block read and write? Which one do you have to save?
4. After going up, of which players does card 5 hold the sum?

**Follow-ups**
- Why can all blocks of a round run at the same time? (They touch different cards. Between rounds everybody has to wait.)
- Compare with the simple parallel scan, where in round `d` every card adds the card `2^d` places before it. (`log2(m)` rounds, half as many, but about `m * log2(m)` additions, and it needs a second buffer or careful order. Good if there are as many processors as cards.)
- There are only `p` processors and `p` is much smaller than `m`. (Give each a block of neighbours, sum the blocks in parallel, scan the `p` sums, then let each run through its block once more. It is also kinder to caches than long strides.)
- Keep only the players with more than 0 points, in order, in parallel. (Write 1 for keep and 0 for drop. The exclusive scan of these gives every kept player their new place. This is stream compaction.)
- Which operations work in place of addition? (Any associative one with a neutral element, which takes the place of 0. If the order matters, as with matrix products, going up must be `L op R` and going down `old R op old L`.)
- Where have you seen the cards after going up before? (Card `i` holds the sum of the last `lowbit(i + 1)` values up to `i`: a Fenwick tree, built in linear time.)
