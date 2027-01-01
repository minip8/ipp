**Approaches**
- For every range and plant, look for the smallest pot that fits: plants times all sizes, up to 10^10 steps.
- Better: sort each range and binary search the pot of each plant. Still ranges times plants, and there can be 10^5 of both.
- Expected: turn it around. Sort the plants once. Go through the pots of a range in ascending order and binary search how many plants fit into each. The plants that fit into this pot but not into the one before get it: `pot * (fits - fitsBefore)`. O(P log P + S log S + S log P) for P plants and S sizes.

**What to compare**
The spare room is the sum of the pots minus the sum of the plants. The second sum is the same for every range, so comparing the sums of the pots is enough and no prefix sums are needed. Candidates who compute the real spare room with prefix sums of the sorted plants are just as right.

**Common wrong turns**
- Walking through all plants for each range, even in step with the sorted pots: too slow with many small ranges.
- Starting a range's sum before checking that its largest pot holds the largest plant.
- `lower_bound` in place of `upper_bound`: a plant that needs exactly the size of the pot fits.
- Forgetting that ranges come unsorted.
- 32-bit sums. They reach 10^14.
- `<=` when comparing ranges: the lowest index wins a tie.

**Hint ladder**
1. For one range, which plants end up in the same pot size?
2. How do you find how many there are without looking at each, and what would you have to prepare once?
3. Do you need the size of every plant to compare two ranges?

**Follow-ups**
- Return the spare room itself, modulo 10^9 + 7. (Compare the true sums and take the remainder only at the end.)
- Buy from two ranges. (The pair acts as one merged range; trying all pairs is the simple answer, and a good one is not obvious.)
- Each size costs its own price, and a plant may go into any pot that is big enough. (Walk from the largest pot down and keep the cheapest so far: it is the price for the plants between this size and the next smaller one.)
- Plants are added and sold while ranges are compared. (A Fenwick tree over the possible sizes, in place of the sorted list, answers how many plants fit.)
