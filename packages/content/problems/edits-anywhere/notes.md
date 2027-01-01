**Approaches**
- One array: `get` is O(1), but an edit near the front moves up to `n` items. One linked list: edits are O(1) once there, getting there is O(n). Both are good opening answers, since the solution sits between them.
- Expected: a sequence of blocks of about `B = sqrt(n)` items. To find an index, walk the blocks and subtract their lengths, then index into the block. An edit moves items inside one block only. With about `n / B` blocks of about `B` items each step is O(n / B + B), smallest when `B = sqrt(n)`.

**Keeping it balanced** (the heart of the interview)
- Split a block in half when it grows past `2B`. Each half has at least `B` items, so that block needs about `B` more inserts before it splits again.
- After an erase, drop an empty block, and join a block with a neighbour when the two hold at most `B` together. Any two neighbours then hold more than `B` between them, so there are at most about `2n / B` blocks.
- `B` must follow `n`. When the size has grown or shrunk by a factor of 4, say, collect everything into fresh blocks with a new `B`. That costs O(n), after a number of edits in proportion to `n`, so O(1) per edit on average.
- Simpler alternative: no splits or joins, but rebuild everything after every `sqrt(n)` edits. Between rebuilds a block gains at most `sqrt(n)` items. O(sqrt n) on average, but single calls cost O(n).

**Common wrong turns**
- Blocks that never split. Everything inserted at one index lands in one block, and the structure is a plain array again.
- Blocks that are never joined or dropped: erasing leaves thousands of almost empty blocks to walk over.
- Keeping every block exactly `B` long by passing one item on to the next block. This is right, and O(sqrt n) if each block is a ring buffer, but with plain arrays each pass costs O(B) and the whole edit O(n).
- `insert` at the end: the walk runs off the last block. An empty list has no block at all.
- Fixing `B` once from the first `n`, which may be 0.

**What the tests can see**
The largest tests start with about 10^6 items. Walking item by item is too slow there, and so is one built-in list in Python. One `std::vector` in C++ still passes, because moving a few megabytes of adjacent integers is so fast. So read the code: ask the candidate to show that an edit touches one block, and that no block grows without limit.

**Hint ladder**
1. What is an array good at, and a linked list? Can you have a bit of each?
2. If the items are cut into blocks, what does a lookup cost? An insert? Which block size balances the two?
3. What do 10,000 inserts at index 0 do to your first block?
4. What do many erases do to the number of blocks?

**Follow-ups**
- O(log n) for everything: a balanced tree, such as a treap or a skip list, where every node stores the number of items below it.
- Why might blocks still beat the tree for real sizes? Moving a few thousand adjacent integers is one fast memory copy; each tree level is likely a cache miss.
- Faster walks: a Fenwick tree over the block lengths finds the block in O(log n), but has to be rebuilt when a block splits. Blocks can then be smaller.
- Sum of a range of indexes: keep a sum per block.
- `erase(from, to)` for a whole range: cut the two end blocks and drop those between.
