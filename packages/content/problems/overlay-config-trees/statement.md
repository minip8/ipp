A configuration is a tree. Every node has a `key`, a `value` and an ordered list of children, and the children of one node all have different keys. The same key may appear again elsewhere in the tree.

A tree is given as a list of rows, one per node, in **any** order: `[key, value, child, child, ...]`, where each `child` is the index of that child's row in the same list. The root is the only row that is nobody's child.

Lay `patch` over `base`:

- If the two roots have different keys, the result is an empty list.
- Otherwise the roots **match**. Nodes that match become one node with their common key and the value from `patch`.
- The children of a merged node are the children of its `base` node, in their order, followed by those children of its `patch` node whose key the `base` node's children do not have, in their order. A `base` child and a `patch` child with the same key match and are merged by the same rules.
- A child found on one side only is taken over with everything below it.

Return the `[key, value]` pairs of the result in **preorder**: a node first, then each child's subtree in order.

**Example**

```
base  = [[1, 10, 1, 2], [2, 20], [3, 30, 3], [4, 40]]
patch = [[3, 31, 2], [1, 11, 3, 0], [5, 51], [6, 61]]
answer = [[1, 11], [2, 20], [3, 31], [4, 40], [5, 51], [6, 61]]
```

The root of `patch` is row 1, with children 6 and 3. Key 3 is in both trees, so it keeps its place from `base` and gets the value 31 and the new child 5. Key 6 is new and goes last.

**Constraints**

- `1 <= base.length, patch.length <= 10^5`
- `0 <= key, value <= 10^9`
- Both inputs are valid trees. They can be up to `10^5` levels deep.
