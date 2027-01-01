Write the forward pass of a 2D convolution layer without using a library for it.

- `image[c][y][x]` is an image with `C` channels, each `H` rows by `W` columns.
- `filters[f][c][i][j]` holds `F` filters. Each has the same `C` channels as the image, and each channel has `R` rows by `S` columns.

First add `padding` rows or columns of zeros on **each** of the four sides of every channel. Then place each filter at the top left corner and move it in steps of `stride`, to the right and down, to every position where it lies **completely inside** the padded image.

At each position, multiply every filter value by the image value under it and add up all the products, over all channels, into one number. The filter is used as it is given: it is not turned or mirrored.

Return `out`, where `out[f][a][b]` is the number for filter `f` after `a` steps down and `b` steps to the right.

**Example**

```
image   = [[[1, 2, 0],
            [0, 1, 3],
            [2, 0, 1]]]
filters = [[[[1, 0],
             [0, 2]]]]
stride  = 1
padding = 0
answer  = [[[3, 8],
            [0, 3]]]
```

There is one channel and one filter. At the top left the sum is `1*1 + 2*0 + 0*0 + 1*2 = 3`. One step to the right it is `2*1 + 0*0 + 1*0 + 3*2 = 8`.

**Constraints**

- `1 <= C <= 8`, `1 <= F <= 16`, `1 <= H, W <= 64`, `1 <= R, S <= 11`
- `1 <= stride <= 8`, `0 <= padding <= 10`
- `R <= H + 2 * padding` and `S <= W + 2 * padding`
- `-100 <= image[c][y][x], filters[f][c][i][j] <= 100`
- No test needs more than `2 * 10^6` multiplications when done directly.
