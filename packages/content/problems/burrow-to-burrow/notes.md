**Approaches**
- Build the tree and search it: right, and a good way to check small orders, but the number of chambers grows about 1.6 times with every order.
- Expected: compute the sizes `size[k] = 1 + size[k-1] + size[k-2]`. Then walk down from the top for each of the two chambers. In a part of order `k` whose top has number `t`, the left part has the numbers `t + 1` to `t + size[k-1]` and the right part starts at `t + size[k-1] + 1`. This gives each chamber's moves from the top. Drop what the two have in common at the front, write `U` for every move left of the first, then append the rest of the second. O(order) time and space.
- The same without the common front: walk down with both numbers as long as they go into the same part, and only then separately.

**Why it is right**
In a tree the shortest way between two nodes is the only one without detours. It goes up to the lowest node above both (which may be one of the two) and then down. The moves from the top agree exactly as far as that node.

**Common wrong turns**
- Plain recursion for the sizes without storing them: it makes about as many calls as there are chambers.
- 32-bit numbers. The sizes pass 2^31 at order 44.
- Starting the right part one too early, because the top chamber itself is not counted.
- Swapping the orders: the left part has order `k - 1` and the right part `k - 2`.
- Going on downwards after the chamber has been found, or treating order 1 as if it had something below it.
- Comparing the two strings from the end, or dropping equal letters after the first difference.

**Hint ladder**
1. How would you solve it for a tree that is given in memory?
2. Which part of the tree do you really need to see?
3. Standing at a chamber of a known order, how can you tell from the number alone whether the goal is on the left or on the right?
4. How many chambers are in a system of order `k`?

**Follow-ups**
- Return only the length of the way: the same walk with two counters.
- Number the chambers level by level instead. Now the size of a part is not enough; you need the number of chambers on each level, which also follows a sum over the two smaller orders.
- Many questions for the same order: the sizes are computed once, and each question costs O(order).
- Orders far above 70: the numbers need big integers, and the way can have about `2 * order` moves.
