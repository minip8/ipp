A toy has a display with a left and a right number, and two buttons:

- the **left** button adds the right number to the left one: `(p, q)` becomes `(p + q, q)`;
- the **right** button adds the left number to the right one: `(p, q)` becomes `(p, p + q)`.

The display shows `(a, b)`. Return whether some sequence of presses, possibly none, makes it show exactly `(x, y)`. The order matters: `(3, 5)` is not `(5, 3)`.

**Example**

```
a = 2, b = 3, x = 7, y = 12
answer = true
```

Right gives `(2, 5)`, left gives `(7, 5)`, and right gives `(7, 12)`.

**Constraints**

- `1 <= a, b, x, y <= 10^9`
