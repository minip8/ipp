**Approaches**
- Naive: try every node as the root and walk the tree. O(n^2).
- Expected: the colours already fix the direction of every edge. For an edge `a - b`, `a` is the parent if `colours[b] == (colours[a] + 1) % 3`, `b` is if the reverse holds, and if neither holds there is no answer. The root is then the one node with no parent; every other node must have exactly one, and no node may have more than two children. O(n).
- With n - 1 edges each giving one node a parent, "no node has two parents" already implies exactly one node without a parent.

**Warm-ups the interviewer can start from**
- No colours: any node with at most two neighbours will do, provided no node has more than three.
- Two alternating colours: every edge must join different colours, and then the same rule applies, so several roots may be valid.

**Common wrong turns**
- Checking the colours but not that each node has a single parent (two parents, one child: invalid).
- Allowing the root three children: it has no parent edge to use up.
- Recursion on a path of 10^5 nodes overflows the stack.
- n = 1: the answer is 0.

**Hint ladder**
1. How many different roots could a given edge allow? What do its two colours tell you?
2. If you know which end of every edge is the parent, what is special about the root?
3. Count parents and children for each node.

**Follow-ups**
- k colours. (Same for k >= 3; for k = 2 the edges have no direction.)
- Allow recolouring one node.
