Iron rings are fixed in the ground of a fairground at whole-number positions, `rings[i] = [x, y]`. A rectangular canvas is stretched flat on the ground, and each of its four corners has to be tied to a ring. The canvas may lie at **any angle**: its sides do not have to be parallel to the axes.

Return the area of the largest canvas that can be tied down, or `0` if there is none. Rings under the canvas or along its edges do not matter.

**Example**

```
rings  = [[0, 2], [1, 0], [5, 2], [4, 4], [0, 0], [1, 2]]
answer = 10
```

The first four rings are the corners of a canvas at an angle. Its sides are `sqrt(5)` and `sqrt(20)` long, so its area is 10. The rings `[0, 0]`, `[1, 0]`, `[1, 2]` and `[0, 2]` also fit a canvas, of area 2.

**Constraints**

- `1 <= rings.length <= 500`
- `-10^6 <= x, y <= 10^6`
- All rings are at different positions.
- The answer is always a whole number.
