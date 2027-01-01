Two fruit trees are described as rooted trees. Each is given as an array: entry `i` is the parent of node `i`, and the root has the entry `-1`. Nodes are numbered in no particular order, so a parent can have a larger number than its child.

A gardener makes **one** graft:

1. Choose any node of `donor` and take a **cutting**: that node together with everything below it. Choosing the root takes the whole tree.
2. Choose any **leaf** of `garden`, a node without children, and attach the cutting under it. The chosen node of `donor` becomes the only child of the leaf.

Two trees count as **the same** if they differ only in the numbers of their nodes and in the order in which children are listed. The root stays the root.

Return how many different trees the gardener can end up with.

**Example**

```
garden = [-1, 0, 0]
donor  = [2, 2, -1, 1]
answer = 3
```

`garden` is a root with two leaves. In `donor`, root 2 has the children 0 and 1, and node 3 hangs below node 1. There are 2 leaves and 4 cuttings, but

- both leaves of `garden` give the same trees, and
- the cuttings at nodes 0 and 3 are both a single node.

The three trees have 4, 5 and 7 nodes.

**Constraints**

- `1 <= garden.length, donor.length <= 60`
- Each array describes one tree: exactly one entry is `-1`, and every node is reached from the root.
