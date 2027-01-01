A batch of `n` images is stored in one flat array `data`. Every image has `c` channels (such as red, green and blue), `h` rows and `w` columns.

The array is stored **plane by plane**: first the whole first image, then the second, and so on. Within an image, first all values of channel 0, then all of channel 1, and so on. Within a channel, row by row from the top, each row from left to right.

Return the same values stored **pixel by pixel**: the images in the same order, and within an image row by row, each row from left to right, but with the `c` channel values of a pixel next to each other, channel 0 first.

**Example**

```
n = 1, c = 2, h = 2, w = 3
data = [1, 2, 3, 4, 5, 6,  7, 8, 9, 10, 11, 12]

channel 0    channel 1
 1  2  3      7  8  9
 4  5  6     10 11 12

answer = [1, 7, 2, 8, 3, 9, 4, 10, 5, 11, 6, 12]
```

The top left pixel has the values 1 and 7, the one to its right 2 and 8.

**Constraints**

- `1 <= n, c, h, w <= 1000`
- `data.length = n * c * h * w <= 20000`
- `0 <= data[i] <= 255`
