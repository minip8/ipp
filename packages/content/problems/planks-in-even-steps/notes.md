**Approaches**
- After each event go through all lengths and add up `count[x] * count[x + step] * count[x + 2 * step]`. Right for `step > 0`, but O(events * lengths).
- Expected: keep a count per length and a running total, and work out only what the event changes. For `step > 0`, a plank of length `x` can be the shortest, the middle or the longest of its three:
  `with(x) = count[x+s] * count[x+2s] + count[x-s] * count[x+s] + count[x-2s] * count[x-s]`.
  Adding a plank adds `with(x)`. Selling all planks of length `x` subtracts `count[x] * with(x)`. O(1) per event.
- `step == 0` is its own case: with `k` planks of the length, adding one adds `k * (k - 1) / 2`, and selling them all subtracts `k * (k - 1) * (k - 2) / 6`.

**Why selling can be done in one go**
For `step > 0` the three lengths are different, so each fitting choice uses at most one plank of length `x`, and `with(x)` does not depend on `count[x]`. Every one of the `count[x]` planks is therefore in exactly `with(x)` choices, and no choice is subtracted twice.

**Common wrong turns**
- Only counting the new plank as the longest one. That works when the numbers come in sorted order, which they do not here.
- Using the general formula for `step == 0`. All five lengths are then the same one, and choices are counted several times.
- Creating entries in the hash map just by reading them (`defaultdict`, `operator[]`): up to five per event.
- 32-bit overflow. With 10^5 planks the count reaches about 1.7 * 10^14, and `x + 2 * step` can reach 3 * 10^9.

**Hint ladder**
1. Which choices does one new plank take part in?
2. Which places can it have among the three?
3. What is true of every plank of a length that is sold?
4. Does your formula still hold when `step` is 0?

**Follow-ups**
- Sell only one plank of a length: for `step > 0` subtract `with(x)` once; for `step == 0` and `k` planks before the sale, subtract `(k - 1) * (k - 2) / 2`.
- Four planks in even steps: four places instead of three, each a product of three counts.
- `step` is not fixed, and the question is the number of evenly spaced choices for any step. A new plank can then pair up with any other length, so an event costs O(different lengths).
- Each step multiplies the length by a fixed ratio instead: the same three places, with divisions that must leave no remainder.
