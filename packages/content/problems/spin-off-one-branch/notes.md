**Approaches**
- For every unit, walk over everything below it and add up the people: right, but O(n^2) on a long chain.
- Expected: one pass from the bottom up gives `people[u]`, the staff of `u` and everything below it. If `u` leaves, `total - people[u]` stay, so the difference is `|total - 2 * people[u]|`. Take the smallest over all units except 0. O(n).

**Getting the order right.** A unit may be added to the one above it only when its own sum is complete. Two ways without recursion:
- List the units from the head office downwards (breadth-first), then go through that list backwards.
- Count how many direct reports each unit still waits for, start with the units that have none, and go up.

If every unit had a larger number than the one it reports to, a loop from `n - 1` down to `1` would do. The statement says that this is not so; ask a candidate who writes that loop what it assumes.

**Common wrong turns**
- Plain recursion: a chain of 10^5 units is deeper than Python's default limit, and can overflow the stack in C++ too.
- Counting unit 0 as a split: nobody would stay.
- Looking for the unit closest to half in only one direction (at most half): more than half may leave.
- Going down from the head office always into the largest branch and stopping at the first worse split. This can be made to work, since only a branch with more than half the people can contain a better split than itself, but it needs the same sums first.
- 32-bit sums: the total reaches 10^14.

**Hint ladder**
1. If you know how many people leave, what else do you need for the difference?
2. How does the number for a unit follow from the numbers of its direct reports?
3. In which order can you visit the units so that those numbers are ready in time?

**Follow-ups**
- Which unit should leave? Say what happens with ties.
- Maximise the product of the two sizes: the sum is fixed, so the same split wins.
- Split into three companies with two cuts. The second cut lies inside the first branch or outside it, so subtract accordingly. With entry and exit times of a depth-first walk, "is `a` below `b`" takes O(1), which gives O(n^2) over all pairs.
- The staff of one unit changes often, and after each change the answer is needed. Only the sums on the way up to the head office change, but the total does too, and with it every difference.
- The connections form a general network instead of a tree. Removing one connection splits it only if that connection is a bridge.
