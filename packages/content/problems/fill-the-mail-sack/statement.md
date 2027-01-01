A mail sack may hold at most `limit` grams. It already contains some parcels, whose weights are in `packed`. More parcels lie next to it, with weights `parcels`.

Return the largest number of parcels from `parcels` that can be added so that the whole sack weighs at most `limit`. Nothing may be taken out of the sack.

Whoever packed the sack may not have weighed it. If it is already at or over the limit, the answer is `0`.

**Example**

```
limit   = 5000
packed  = [1200, 800]
parcels = [900, 2500, 700, 1300, 600]
answer  = 3
```

The sack weighs 2000 grams, which leaves 3000. Parcels of 900, 700 and 1300 grams weigh 2900 together, so three fit. The four lightest weigh 3500, so four never fit.

**Constraints**

- `1 <= limit <= 10^9`
- `0 <= packed.length, parcels.length <= 10^5`
- `1 <= packed[i], parcels[i] <= 10^9`
