Pins are stuck into a board at whole-number coordinates, `pins[i] = [x, y]`. A rubber band stretched around four pins can form a square, and the square may be **tilted**: its sides do not have to be parallel to the axes.

Return the number of different squares whose four corners are all pins. Two squares are different if they do not have the same four corners. Pins on the sides or inside a square do not matter.

**Example**

```
pins = [[0, 0], [2, 0], [2, 2], [0, 2], [1, 1], [3, 1]]
answer = 2
```

The first four pins form a square. So do `[2, 0]`, `[3, 1]`, `[2, 2]` and `[1, 1]`, which is tilted by 45 degrees.

**Constraints**

- `1 <= pins.length <= 1000`
- `-10^6 <= x, y <= 10^6`
- All pins are different
