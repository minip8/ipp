A narrow strip of land between a lake and the sea has one row of holiday blocks. `heights[i]` is the height of block `i`. The lake lies before block `0`, and the sea lies after the last block.

A block **sees the lake** if every block before it is strictly lower, and it **sees the sea** if every block after it is strictly lower. A block of the same height in between blocks the view.

Return the indices of all blocks that see the lake, the sea or both, in increasing order and each index once.

**Example**

```
heights = [4, 2, 6, 3, 6, 1, 5, 5]
answer  = [0, 2, 4, 7]
```

- Blocks 0 and 2 see the lake. Block 4 does not, because block 2 is just as high.
- Blocks 7 and 4 see the sea. Block 6 does not, because block 7 is just as high.

**Constraints**

- `1 <= heights.length <= 10^5`
- `1 <= heights[i] <= 10^9`
