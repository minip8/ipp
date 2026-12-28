**Approaches**
- Make up an original list, apply both patches and see where the inserted values are. Right, but it takes time and memory in proportion to the largest index, up to 10^9.
- For each pair of `first`, find by search how far `second` pushes it: O(n log m).
- Expected: two pointers. Pairs of `second` already have their final index. A pair `[p, v]` of `first` ends at `p + d`, where `d` is the number of pairs of `second` that end up before it. Going from left to right, `d` is simply the number of pairs of `second` already written. If the next pair of `second` has index `q <= p + d`, write it; otherwise write `[p + d, v]`. O(n + m).

**Why `<=`**: if `q == p + d`, position `q` belongs to the value of `second`, so the older value moves one further.

**Common wrong turns**
- Comparing `q` with `p` instead of `p + d`.
- Working out `d` once for a pair of `first` and not again after writing another pair of `second`.
- Shifting the pairs of `second` as well.
- Sorting the joined lists by index: the two index columns do not mean the same thing.
- Stopping when one list is used up. The rest of `first` still has to be shifted.

**Hint ladder**
1. Which of the pairs already carry their index in the final list?
2. What moves a value of `first` to the right, and by how much?
3. If you write the answer from left to right, what do you know when you reach a pair of `first`?

**Follow-ups**
- Squash `k` patches. Pairwise in a tree, or all at once?
- Is squashing associative? How would you test that without knowing the right answer?
- Undo: given the squashed patch and `second`, get `first` back.
- Patches that can also delete. What does a pair need to say, and what if `second` deletes something that `first` inserted?
- Two people made patches for the same original list. How do you apply both, and who goes first at the same place?
