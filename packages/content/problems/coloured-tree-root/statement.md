You are given an undirected tree of `n` nodes numbered `0` to `n - 1`. Node `i` has colour `colours[i]`, which is `0`, `1` or `2`, and `edges` lists the `n - 1` connections.

Choose a node as the root and let the tree hang from it. The choice is **valid** when

- every node has at most two children, and
- going down one level always moves to the next colour in the cycle `0 → 1 → 2 → 0`: a child of a node of colour `c` has colour `(c + 1) % 3`.

The root itself may have any colour. Return the valid root, or `-1` if there is none. There is never more than one.

**Example**

```
colours = [1, 0, 1, 2]
edges   = [[0, 1], [1, 2], [2, 3]]
answer  = 1
```

From node 1 (colour 0) hang nodes 0 and 2, both of colour 1, and below node 2 hangs node 3 of colour 2.

**Constraints**

- `1 <= n <= 10^5`
- `edges` form a tree
