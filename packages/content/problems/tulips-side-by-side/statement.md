A flower bed holds one row of tulips. In the string `tulips`, each letter is one of them from left to right: `R` is red and `Y` is yellow.

You may dig up any tulips, also none. The others keep their order and close up, so that there are no gaps in the row. Then every two tulips that stand **directly next to each other** and have the **same colour** count as one pair. A tulip can be in two pairs, one with each neighbour: `RRR` has two pairs.

Return the **largest** number of pairs the row can have.

**Example**

```
tulips = "RRYRYY"
answer = 3
```

Without the first yellow tulip, the row is `RRRYY`. It has two red pairs and one yellow pair.

**Constraints**

- `1 <= tulips.length <= 2 * 10^5`
- `tulips` contains only `R` and `Y`.
