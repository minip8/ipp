**Approaches**
- Walk from every lantern over the connections that change colour: O(n^2), fine as a first answer.
- Expected: for every lantern, the longest colourful chain going **down** from it. A child of another colour offers its own chain plus one; a child of the same colour offers nothing. The best path with this lantern as its highest point joins the two longest offers, `first + second + 1`. Take the largest over all lanterns. O(n) time and space.
- Also fine: cut every connection between equal colours. What is left is a forest, and the answer is the largest diameter in it.

The tree can be a line of 10^5 lanterns, so a recursive DFS may overflow the stack, and in Python it will. List the lanterns from the top down (BFS with child lists) and go through that list backwards: every lantern then comes after all lanterns below it.

**Common wrong turns**
- Returning the best path through lantern 0 only.
- Passing the joined length `first + second + 1` up to the parent. A path cannot fork: only the longer of the two can go on upwards.
- Dropping a child's answer altogether when its colour is the same. Its chain cannot be extended, but a path inside its part of the tree may still be the longest.
- Going through the numbers from `n - 1` down to 0, which needs `parent[i] < i`. That is not promised.
- Counting connections instead of lanterns.

**Hint ladder**
1. Every path has one highest lantern. What does the path look like from there?
2. What does a lantern need to know about each lantern hanging from it?
3. Which number goes up to the parent, and which one is only a candidate for the answer?

**Follow-ups**
- Return the path itself.
- Neighbours on the path must have the **same** colour instead.
- All lanterns on the path must have different colours, not only neighbours. What changes? (With 26 letters, a set of used colours per chain; the simple two-best rule no longer works.)
- Colours are repainted one at a time, and the answer is wanted after each change.
