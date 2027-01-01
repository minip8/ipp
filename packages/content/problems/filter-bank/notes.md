Both reports ask for this in NumPy. The judge has no NumPy, so the coded version uses plain loops; ask for the array version in words or on the pad without running it. Before any code, ask for the shapes and the number of weights.

**Shapes**
- Filters: `(F, C, R, S)`. Output: `(F, (H + 2p - R) / s + 1, (W + 2p - S) / s + 1)`, with the divisions rounded down.
- Learned weights: `F * C * R * S`, plus `F` if each filter has a bias. The image size plays no part. With `C = 3` and two 3x3 filters that is 54 weights, or 56 with biases; a 5x5 image then gives an output of shape `(2, 3, 3)`.

**Approaches**
- Expected: work out the output size, pad, then loop over filters and positions and sum the products. O(F * outH * outW * C * R * S).
- Patches first ("im2col"): copy the patch at every position into one row of a matrix `P` of shape `(outH * outW, C * R * S)`, flatten the filters to `(F, C * R * S)`, and the whole layer is one product `filters @ P.T`, reshaped. Same number of multiplications, but fast matrix code does them. The cost is memory: with stride 1 almost every value is copied `R * S` times.
- NumPy without loops: `sliding_window_view(x, (R, S), axis=(1, 2))[:, ::s, ::s]` has shape `(C, outH, outW, R, S)` and copies nothing. Then `einsum('cabij,fcij->fab', windows, filters)`.

**Common wrong turns**
- Giving each channel its own output. The channels are added together; only the filters stay apart.
- Output size without the `+ 1`, or rounding up when the stride does not divide evenly. The last columns may simply stay unused.
- Mixing up rows and columns in the output size. A square image with square filters does not show it.
- Padding only two sides, so `+ p` instead of `+ 2p`.
- Flipping the filter. Mathematics calls the flipped version convolution and this one cross-correlation; deep learning libraries use this one.

**Hint ladder**
1. One channel, one filter, stride 1: how many positions are there in a row?
2. Write a function that gives the sum for one position. Which loops are around it?
3. With padding, which image cell lies under filter cell `(i, j)` at output `(a, b)`?

**Follow-ups**
- *Which padding keeps the size at stride 1?* `(R - 1) / 2` for an odd `R`, and the same with `S` for the columns.
- *Avoid the padded copy.* Clip the range of `i` and `j` at the borders, since the zeros add nothing.
- *A batch of images.* One more axis in front; with patches, all images can share one matrix product.
- *Which loop order is fast in C++?* Keep the innermost loop on neighbouring memory (along a row) so that it can be vectorised, and split the work by filter or by output rows across threads.
- *Large filters.* The Fourier transform makes the cost per output almost independent of the filter size. A filter that is a column times a row can be applied in two cheap passes.
- *The backward pass.* The gradient of a weight is the sum, over all positions, of the output gradient times the input value that the weight was multiplied by.
