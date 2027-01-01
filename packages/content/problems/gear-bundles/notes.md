**Approaches**
- Every subset of bundles: right, but 2^100.
- Expected: dynamic programming over the set of needed items covered so far. Give each needed item a bit and turn each bundle into a mask, ignoring other items. `best[covered]` is the lowest price to cover at least that set; from each `covered`, adding bundle `b` leads to `covered | b`. O(2^k * n) for `k` needed items and `n` bundles, about 400,000 steps.
- Also fine: top-down with a memo on the covered set. Branching only on bundles that contain the first item still missing cuts the work further, because some chosen bundle must contain it.

**Common wrong turns**
- Greedy by price, or by price per new item. A cheap bundle taken first can make the rest dearer than one larger bundle.
- A state of bundles used instead of items covered.
- Adding or subtracting masks instead of OR: bundles overlap.
- Requiring an exact match. Extra items are allowed.
- Keeping one price per set of contents in a map and overwriting a cheaper one.
- Worrying about renting a bundle twice. Prices are positive, so it never helps, and the DP need not forbid it.

**Hint ladder**
1. Halfway through choosing, what do you need to know about the bundles chosen so far?
2. How many different answers to that question are there?
3. How would you store a set of at most 12 items so that joining two sets is one operation?

**Follow-ups**
- Return the bundles as well as the price (store the last bundle and the previous set for each state).
- You need several of the same item: the state becomes a count per item.
- 200 bundles and 16 needed items. What is the cost now, and which bundles can be dropped at the start? (Those whose needed items are all in another bundle that is no dearer.)
- An older version: given single items with decimal prices and a budget, list every combination that costs exactly the budget. Convert to cents, sort and backtrack; skip equal prices at the same depth if repeats are unwanted.
