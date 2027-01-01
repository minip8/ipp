**Approaches**
- Turn everything into 32-bit numbers and compare each address with each block: equal after shifting right by `32 - n`. O(blocks * addresses), up to 10^8 comparisons. Right, and a good first version.
- Expected, with a hash map: store each block under `(n, first n bits)` and keep the lowest index. An address is then looked up once for each of the at most 33 lengths, and the lowest index found wins.
- Expected, with a binary trie: walk down the first `n` bits of each block and write its index on the last node unless a lower one is there. An address walks down its bits and takes the minimum over all nodes that it passes, including the root. Same cost, at most 32 steps per address, but up to 32 nodes per block.

**Common wrong turns**
- Taking the longest match, as real routing tables do. Here the order of the list decides.
- Stopping at the first length or trie node that matches. A longer or shorter prefix may belong to an earlier block.
- Overwriting the index when the same block is listed twice.
- Not clearing the bits after the first `n`, so that `172.20.5.9/16` contains only itself.
- `/0`: shifting a 32-bit number by 32 is undefined in C++ (and shifts by 0 in Java). Use 64 bits or treat it separately.
- Signed 32-bit numbers: addresses from `128.0.0.0` up turn negative. Comparing prefixes still works, but a check of the form `low <= address <= high` then fails for `/0`.
- Comparing the text of the numbers, which works only for `/8`, `/16`, `/24` and `/32`.

**Hint ladder**
1. How would you test one address against one block if both were plain numbers?
2. How many different prefixes does one address have?
3. What could you prepare from the blocks, so that each of those prefixes is answered at once?

**Follow-ups**
- Each block allows or denies, and the first match decides. Return the rule's action, and agree on what happens without a match.
- A query is itself a block: which is the first listed block that contains all of it? Only prefixes up to the query's own length count. Which is the first that overlaps it? Then the blocks inside the query count too, so each trie node also needs the lowest index below it.
- A query is a range of addresses, and the answer is the first block that overlaps it. Split it into blocks, at most 62 of them, or sort the edges of all blocks and sweep over them.
- Blocks are added and removed while queries arrive. What must a node store now?
- IPv6: 128 bits. What changes in each solution?
