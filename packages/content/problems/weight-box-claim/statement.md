A kitchen scale has two pans. The item goes on one pan, and brass weights from a box go on the other until the two balance. `weights[i]` is the mass of weight `i` in grams; several weights may have the same mass.

The label on the box claims: *"Balances every whole number of grams from 1 up to the heaviest weight in this box."*

Return the smallest number of grams in that range for which the claim is false, which means that no choice of weights from the box adds up to exactly that much. If the claim is true, return `-1`.

Each weight in the box can be used at most once at a time, and weights never go on the item's pan.

**Example**

```
weights = [4, 1, 12, 2, 3]
answer  = 11
```

The claim covers 1 to 12 grams. Everything up to 10 can be balanced, for example 9 = 4 + 3 + 2. The four light weights together are only 10, and the 12 is too heavy, so 11 is impossible.

**Constraints**

- `1 <= weights.length <= 2 * 10^4`
- `1 <= weights[i] <= 10^9`
