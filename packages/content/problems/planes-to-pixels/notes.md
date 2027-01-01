A short coding part. Most of the time goes into the questions about memory below.

**Approach**
In a flat array, the index is built from the outside in: multiply by the size of the next dimension, add its coordinate.

```
from = ((image * c + channel) * h + row) * w + column
to   = ((image * h + row) * w + column) * c + channel
```

Four loops, O(n * c * h * w). Row and column always appear together, so they can be one loop over `h * w` pixels: each image is a table of `c` rows and `h * w` columns that gets transposed.

**Common wrong turns**
- Multiplying by the wrong size (`h` where `w` belongs). Square images and a batch of one hide it, so ask for a test with four different sizes.
- Reshaping instead of reordering: giving the same array new dimensions moves nothing.
- Appending to the output with the channel loop outside the pixel loops, which gives back the input order.

**Hint ladder**
1. Where in `data` is channel 1 of the top left pixel? And of the second image?
2. Write the position of (image, channel, row, column) in each of the two orders.
3. Which loop must be innermost if the output is written from front to back?

**Cache behaviour**
- Writing the output in order reads from `c` places that are `h * w` values apart. With 3 channels those are three forward streams, which a processor prefetches well. With hundreds of channels, neighbouring reads are all on different cache lines and often different pages, and a line may be thrown out before its next value is needed.
- Turning the loops round (channel outside) only moves the problem to the writes.
- Blocking: handle a tile of, say, 16 channels by 16 pixels at a time, so that all lines of a tile stay in the cache and each is used fully while it is there.

**Follow-ups**
- Do it in place. (Per image, the value at index `i` moves to `i * c mod (c * h * w - 1)`; the last value stays. Follow each cycle, and mark the moved values with one bit each, or start a cycle only from its smallest index, which costs more time but no memory.) It is rarely faster than a copy: the jumps are bad for the cache.
- Write the way back. (The same transpose with `c` and `h * w` exchanged.)
- Use several threads. (Split by image, or by ranges of pixels for one big image; put the borders on cache lines so that two threads do not write to the same one.)
- Handle any order of the dimensions. (Compute the stride of each dimension in the input, and walk the output dimensions with those strides.)
- When can the copy be avoided? (If the code that reads the values accepts strides, hand it a view with new strides and the same data.)
