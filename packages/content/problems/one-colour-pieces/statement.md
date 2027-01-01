A string of lamps is written as `lamps`, one lowercase letter per lamp for its colour. A **piece** is one or more lamps next to each other.

Count the pieces in which every lamp has the same colour. Pieces are counted by position: two pieces that look alike but start or end at different lamps are two pieces.

The count can be large, so return it modulo `10^9 + 7`.

**Example**

```
lamps  = "rrggg"
answer = 9
```

There are five single lamps, one `rr`, two `gg` and one `ggg`.

**Constraints**

- `1 <= lamps.length <= 10^5`
- `lamps` contains only the letters `a` to `z`
