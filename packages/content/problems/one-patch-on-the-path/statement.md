A skate path is a row of slabs, given as a string: `path[i]` is `'1'` if slab `i` is smooth and `'0'` if it is cracked.

There is money for **one** patch. It covers **exactly `k`** neighbouring slabs and has to lie completely on the path. Every slab under it becomes smooth, whether it was cracked or not.

Return the length of the longest stretch of neighbouring smooth slabs you can have after laying the patch.

**Example**

```
path = "1011001101",   k = 2   ->   6
```

With the patch on slabs 4 and 5 the path becomes `1011111101`, and slabs 2 to 7 are smooth.

**Constraints**

- `1 <= k <= path.length <= 10^5`
- `path` contains only `'0'` and `'1'`
