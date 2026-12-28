**How it is built up in an interview**
1. Links only come up. Sort by time, union-find with a count of components, stop when the count is 1.
2. Links can also go down (this problem).

**Approaches**
- Expected: sort, keep the set of links that are up, and after a change search from station 0. O(changes * (n + links)).
- Better: only a link coming up can make the network fully linked, and only if at least `n - 1` links are up, so most searches can be skipped.
- Union-find cannot undo a union in the middle. It can still be used: keep it while links come up, and rebuild it from the links that are up at the first `up` after a removal.
- Large inputs: offline dynamic connectivity. Each link is up during some time ranges; put these in a segment tree over time and walk it with a union-find that can roll back. O(m log m log n). Worth describing, not coding.

**Common wrong turns**
- Not sorting. The log is out of order on purpose.
- Treating a removal as a split: with a second route between the two stations nothing falls apart.
- Counting how often a link came up. Up, up, down leaves it down.
- Storing `(a, b)` and later removing `(b, a)`.
- Lowering the component count for a link inside one component.

**Hint ladder**
1. How would you solve it if links never went down?
2. What does union-find lose when a link goes down?
3. After which changes can the answer turn from no to yes?

**Follow-ups**
- Find the first time everyone is linked and no two stations are more than `k` hops apart. (A search from every station. If links only come up, distances never grow, so binary search on the time works.)
- How long was the network fully linked in total?
- The changes arrive live and you must answer after each one.
