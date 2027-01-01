A pony carries two saddlebags, and each bag is a row of pockets. `left[i]` and `right[i]` are the weights in grams of what is already in the pockets. A `0` marks an empty pocket.

An empty pocket would flap about, so **every** empty pocket must get a pebble. A pebble weighs a whole number of grams, at least `1`, and you can find a pebble of any such weight. The pockets that are already filled stay as they are.

The pony walks well only if both bags weigh the same. Return the smallest weight that **one** bag can have when all empty pockets are filled and both bags weigh the same, or `-1` if the bags cannot be made equal.

**Example**

```
left   = [300, 0, 0]
right  = [150, 0, 200]
answer = 351
```

Pebbles of 20 and 31 grams on the left and 1 gram on the right make both bags weigh 351 grams.

**Constraints**

- `1 <= left.length, right.length <= 10^5`, and the two lengths may differ.
- `0 <= left[i], right[i] <= 10^6`
