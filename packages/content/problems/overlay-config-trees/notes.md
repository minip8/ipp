**Approach**
- Find each root: mark every row that is listed as a child, and take the one left over.
- Merge from the roots down. At a matching pair, put the patch node's children in a map by key, go through the base children and pair each with its match if it has one, then append the patch children that were not used. A node with no partner is copied with its subtree. O(total nodes) with hash maps.
- Depth can reach the number of nodes, so use an explicit stack of pairs `(base row or none, patch row or none)`, pushing children in reverse to get preorder.

**Common wrong turns**
- Taking row 0 as the root.
- Searching the other node's children in a loop: quadratic for a node with many children.
- One map from key to node for the whole tree. Keys are unique only among siblings.
- Recursion on a tree that is one long chain.
- Children in patch order, or new children placed next to their neighbours from `patch`.
- Writing the root of `patch` when the root keys differ.

**Hint ladder**
1. How do you find the root of a tree given like this?
2. You stand at two nodes that match. What are the three kinds of children?
3. How do you decide quickly which kind a child is?
4. What happens to your call stack if every node has one child?

**Follow-ups**
- Let a patch delete a node. How would you write that down, and what happens to its children?
- Merge `k` patches, later ones on top. Is merging them pairwise good enough? Does the grouping matter?
- Return the merged tree in the row format.
- Work out the patch between two given trees.
- Merge in place, with nodes owned by `unique_ptr`. Why can destroying a deep tree crash?
