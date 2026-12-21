Each card in a deck shows a number of shapes and has four **attributes**, each with three possible values:

| Attribute | Values |
|---|---|
| count | `1`, `2`, `3` |
| colour | `red`, `green`, `purple` |
| fill | `solid`, `striped`, `empty` |
| shape | `diamond`, `oval`, `squiggle` |

A card is written as its four values separated by single spaces, **in any order**: `"2 red striped oval"` and `"oval 2 striped red"` describe the same card.

Three cards form a **matching set** when, for **each** attribute, the three cards either all have the same value or all have different values.

Given `cards` (the same card may appear more than once), return the number of ways to choose three cards, at three different positions `i < j < k`, that form a matching set.

**Example**

```
cards = ["1 red solid oval", "2 red striped oval", "3 red empty oval", "3 green empty oval"]   ->   1
```

The first three match: count all different, colour all red, fill all different, shape all oval. Any choice with the green card has two reds and one green.

**Constraints**

- `3 <= cards.length <= 10^5`
- Every card has exactly one value of each attribute.
