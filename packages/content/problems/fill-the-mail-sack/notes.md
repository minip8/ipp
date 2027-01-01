A warm-up. A candidate who sees it at once should finish in a few minutes, so spend the rest on the proof and the follow-ups.

**Approaches**
- Every subset: exponential.
- Taking the lightest remaining parcel again and again with a scan: right, but O(n^2).
- Expected: subtract the packed weight, sort `parcels`, add from the lightest while they fit. O(n log n).

**Why the lightest first is right**
Take any valid choice of `k` parcels. The `k` lightest parcels weigh no more, so they fit too. So it is enough to ask how many of the lightest fit.

**Common wrong turns**
- Forgetting the weight that is already in the sack, or sorting `packed` together with `parcels`.
- Working with unsigned numbers: the room left is negative when the sack is over the limit.
- 32-bit sums. `packed` alone can weigh 10^14 grams.
- Using `<` instead of `<=`: a sack of exactly `limit` grams is allowed.
- Treating it as a knapsack. Every parcel counts the same here, so no table is needed.

**Hint ladder**
1. How much room is left before you add anything?
2. If you may add just one parcel, which one is the safest choice?
3. Can swapping a chosen parcel for a lighter one ever make things worse?

**Follow-ups**
- *Each parcel has its own postage and you want the most money.* Now it is the 0/1 knapsack: O(n * room) time with a table, or search for few parcels.
- *Do it without sorting everything.* Build a heap in O(n) and pop `k` times, O(n + k log n), or use quickselect with running sums for O(n) on average.
- *Parcels arrive one at a time and you want the answer after each.* Keep the chosen ones in a max-heap with their sum. Add the new parcel, then remove the heaviest while the sum is too large. A removed parcel never comes back, because the room does not grow.
- *There are many sacks.* Deciding how few sacks hold everything is bin packing, which is hard in general.
