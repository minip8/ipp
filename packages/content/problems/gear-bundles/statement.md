An outdoor shop rents gear in bundles only. Bundle `i` costs `prices[i]` and contains the items `bundles[i]`, which may be a single item or several. You need every item in `needed` for a trip.

Return the lowest total price of a choice of bundles that together contain all needed items, or `-1` if no choice does.

- Items you do not need, and items you end up with twice, are fine. They cost nothing beyond the price of their bundles.
- Two bundles may have the same contents, at the same or at different prices.
- If `needed` is empty, the answer is `0`.

**Example**

```
prices  = [9, 7, 12, 5]
bundles = [["tent"], ["stove", "lamp"], ["tent", "stove", "rope"], ["lamp"]]
needed  = ["tent", "stove", "lamp"]
answer  = 16
```

The first two bundles cost `9 + 7 = 16`. The last two also contain everything needed, but cost `12 + 5 = 17`.

**Constraints**

- `1 <= prices.length == bundles.length <= 100`, `1 <= prices[i] <= 10^6`
- `1 <= bundles[i].length <= 20`, and the items of one bundle are distinct
- `0 <= needed.length <= 12`, and the needed items are distinct
- An item is a name of 1 to 10 lowercase letters
