An orchard has an even number of helpers this morning. Exactly half of them will pick a row of apples each, and the other half will pack a crate each.

`minutes[i] = [pick, pack]` says how many minutes helper `i` needs to pick a row and to pack a crate. Every helper does exactly one of the two jobs.

Return the smallest possible **total** of minutes over all helpers.

**Example**

```
minutes = [[30, 45], [20, 60], [50, 40], [70, 35]]
answer  = 125
```

Helpers 0 and 1 pick (30 + 20) and helpers 2 and 3 pack (40 + 35).

**Constraints**

- `2 <= minutes.length <= 10^5`, and the length is even
- `1 <= pick, pack <= 10^9`
