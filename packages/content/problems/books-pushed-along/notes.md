**Approaches**
- A list in shelf order: `leftEdge` walks and adds up widths, `insert` inserts into the list. O(n) each. This is the right first version. The tests are too small to fail it in C++, so ask for the fast version yourself.
- A map from name to left edge: O(1) to ask, but an insert changes the edge of every book to its right, O(n). A good choice when inserts are rare.
- Expected, either of:
  - **Blocks.** Cut the shelf into blocks of a few hundred books. Every block knows its number of books and its total width, and a map gives the block of each book. `leftEdge` adds the totals of the blocks before, then the widths inside one block. `insert` finds the block by counts, inserts into one short list, and cuts a block that got too long in two. About O(sqrt n) each.
  - **A balanced tree ordered by position** (treap, splay tree), not by name: every node holds the number of books and the total width of its subtree and has a link to its parent. `insert` goes down by counts; `leftEdge` goes up from the book and adds everything that hangs to the left. O(log n) each.

**How it is built up in an interview**
1. Only `leftEdge`, on a shelf that never changes: prefix sums and a map.
2. `insert`, in the simplest way that works. Let the candidate finish and test it.
3. Many calls of both kinds on a long shelf. Ask what exactly is slow, and why prefix sums or a Fenwick tree do not simply carry over: a new book in the middle shifts all later positions.

**Common wrong turns**
- Storing each book's index in the map and forgetting that an insert changes the indexes of all books behind it.
- Keying the tree by name, or by left edge without a way to shift a whole subtree.
- In the tree: after a split or merge, parent links or sums that were not updated.
- In the blocks: after cutting one, its moved books still point to the old block. Or never cutting, so that one block takes every insert.
- `index` equal to the number of books: the new book goes behind the last one.
- 32-bit sums. The shelf can be up to 6 * 10^10 mm long.

**Hint ladder**
1. Which books does an insert affect, and what changes for them? Is it the same change for all?
2. Could you store something per group of neighbours, so that only one group is touched by an insert?
3. Given only the name, how do you find its group, and what do you still have to add up?

**Follow-ups**
- All calls are known in advance. (Go through the inserts backwards: the last one knows its final place, and every earlier one takes the `index`-th place, counted from 0, that is still free. Then replay forwards with a Fenwick tree of widths over the final places. O((n + q) log(n + q)).)
- Remove a book, or change its width. (Both touch one block, or one path of the tree.)
- Which book covers a given millimetre? (Go down by widths instead of counts.)
- Books with an alignment: the left edge must be a multiple of 1, 2, 4 or 8, and gaps are left where needed. (The width of a block now depends on where it starts, but only on that start modulo 8: store the block's length for all 8 starts. The same works for the nodes of the tree.)
