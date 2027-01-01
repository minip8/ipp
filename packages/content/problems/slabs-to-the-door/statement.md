You are laying a garden path from the gate to the front door, one slab after another in a single row. The path is `length` centimetres long and has to be filled exactly, without gaps and without cutting a slab.

The garden centre sells slabs of the lengths in `slabs`, all different, and has as many of each as you like. All slabs are equally wide, and slabs of one length look the same.

Return the number of different paths you can lay, **modulo** `1,000,000,007`. Two paths are different if, counting from the gate, some slab of one has another length than the slab at the same place in the other. So a short slab followed by a long one is not the same path as the long one followed by the short one.

**Example**

```
slabs  = [20, 50, 30]
length = 70
answer = 5
```

The paths are `20 50`, `50 20`, `20 20 30`, `20 30 20` and `30 20 20`.

**Constraints**

- `1 <= slabs.length <= 100`
- `1 <= slabs[i] <= 10^4`, all different
- `1 <= length <= 10^4`
