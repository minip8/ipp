**Approaches**
- Try both lockers for each member: 2^members.
- General matching: give each new member a locker, moving earlier members to their other locker if needed. Right, but a chain of moves can be long, so up to O(members^2).
- Expected: lockers are nodes and each member is an edge between two of them. Everybody gets one exactly when no connected component has **more edges than nodes**. Union-find with a count of nodes and edges per component: O((lockers + members) α).

**Why it works**
- Members of a component can only use lockers of that component. More members than lockers there means somebody goes without.
- A connected component with `k` lockers has at least `k - 1` edges. With exactly `k - 1` it is a tree: choose any root, and give each edge the end that is further from it. With `k` edges it has one cycle: go around the cycle and give each edge the next node, then give every other edge the end further from the cycle.

**A shorter form**
- Keep one flag per component: does it have a cycle yet? An edge inside a component that has a cycle already, or an edge between two components that both have one, makes the answer `false`. Otherwise join them, and set the flag if the edge was inside or one of the two had it.

**Common wrong turns**
- Greedy in the given order, first wish if it is free and otherwise the second: `[0, 1], [0, 2], [0, 2]` works only if member 0 takes locker 1.
- Comparing only the totals, members against lockers. Unused lockers elsewhere do not help a crowded component.
- Answering `false` at the first cycle. One cycle per component is fine.
- Leaving out `a == b`: it is an edge from a node to itself and counts as a cycle. The same goes for two members with the same pair.
- When joining two components, adding up the nodes but losing the edges of one of them.
- A recursive search on a path of 10^5 lockers can overflow the stack.

**Hint ladder**
1. Take a few members whose wishes overlap. When exactly are they stuck?
2. Each member connects two lockers. What does the picture look like?
3. Which lockers can members of one connected part use? How many members are too many?
4. Is that condition also enough? Try a tree, and then a tree with one more edge.

**Follow-ups**
- *Return who gets which locker.* While some locker is on the list of only one waiting member, give it to that member and take the member out; this may leave another locker with one. When no such locker is left, only cycles remain: walk around each one. O(lockers + members).
- *Not everybody can get one. How many can?* Add up the smaller of nodes and edges over all components.
- *Members sign up one at a time, and each must be told at once whether it still works.* The union-find does this as it is: refuse a member whose edge would break the rule, and do not add it.
- *Each member writes down three lockers.* The edge picture no longer fits. This is bipartite matching: augmenting paths, or Hopcroft-Karp in O(E √V).
- *Lockers come in rooms with several places.* Each room is a node that can take as many members as it has places. Counting per component is no longer enough, because empty places in one room do not help members who only want the small room next to it; use maximum flow.
