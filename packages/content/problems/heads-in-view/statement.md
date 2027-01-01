Fans queue in a single line outside a concert hall, all facing the door. `heights[0]` is the height of the fan at the door, and the last entry is the fan at the back.

Fan `i` looks towards the door and can see fan `j`, with `j < i`, unless somebody standing between them is **taller than both** of them. Somebody who is exactly as tall as one of the two does not block the view.

Return an array with the number of fans that each fan can see, in the order of `heights`.

**Example**

```
heights = [6, 9, 4, 7, 3, 5]
answer  = [0, 1, 1, 2, 2, 3]
```

- The fan at the back, height 5, sees 3, 7 and 9. The 4 is hidden, because the 7 in between is taller than both 4 and 5. The 6 is hidden behind the 9.
- The fan of height 7 sees 4 and 9, but not the 6 behind the 9.

**Constraints**

- `1 <= heights.length <= 10^5`
- `1 <= heights[i] <= 10^9`
