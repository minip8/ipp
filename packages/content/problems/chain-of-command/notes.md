**Approaches**
- Expected: build the children lists from `manager`, then traverse from the head (BFS or DFS), where the time a node learns the news is its parent's time plus the parent's `informTime`. The answer is the largest time over all nodes. O(n).
- Without building children: for each employee walk up to the head summing `informTime` of the managers, memoising each node's time (otherwise O(n²) on a long chain).

**Common wrong turns**
- Recursive DFS on a chain of 10^5 employees: stack overflow in Python (and possibly Java). Use an explicit stack or BFS.
- Adding the employee's own `informTime` instead of the manager's.
- Taking the sum over a path instead of the maximum over paths, or summing all inform times.
- Walking up from every employee without memoisation: O(n · depth).

**Hint ladder**
1. Draw the reporting structure. What shape is it?
2. When does a given employee learn the news, in terms of their manager?
3. Visit employees from the head downwards and keep each one's time; what is the answer then?

**Follow-ups**
- An employee tells reports one at a time instead of all at once (then the order matters: sort children by the size of their subtree's remaining time, descending).
- Return the last employee to hear.
- The structure might contain a cycle or a second head: detect it.
