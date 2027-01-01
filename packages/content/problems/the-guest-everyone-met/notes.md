**Approaches**
- Fix the person who met everybody. The best table for them is they themselves and all guests they met, so the answer is the largest such count. Comparing all pairs is O(n^2).
- Expected: count the guests that somebody did **not** meet. Guest `j` missed guest `i` in one of two ways: `j` left before `i` arrived, or `j` arrived after `i` left. Both cannot be true at once, so the two counts can simply be subtracted from `n`. With all arrivals sorted in one array and all departures in another, each count is one binary search. O(n log n).
- Also good: sort the guests by arrival, and the departures separately, and replace the first binary search by a pointer that only moves forward. The sorting still costs O(n log n).

**Common wrong turns**
- Returning the largest number of guests on the island on one day. In the example that is 2. The people at the table do not need to have been there together.
- Taking the guest with the longest stay. They may have been alone: with stays 1 to 50 and three stays from 60 to 61, the answer is 3.
- Leaving on the day on which somebody else arrives counts as a meeting, so guests are missed only if they left **strictly** before or arrived **strictly** after. This decides between `lower_bound` and `upper_bound`.
- Counting directly the guests who arrived during the stay and those who left during it: somebody who did both is counted twice, and somebody who was there the whole time and longer is not counted at all.
- Adding one for the guest themselves. In `n` minus the missed ones they are already included.
- Sorting the pairs and then looking up departures in an array that is only sorted by arrival.

**Hint ladder**
1. Suppose you know who the person is that met everybody. Whom do you invite?
2. In which ways can two guests miss each other?
3. To count those who left before day 10, do you need to know when they arrived?

**Follow-ups**
- Everybody at the table must have met everybody else. For time ranges, if every two of them overlap, there is one day that all of them share: the latest arrival among them. So this is the largest number of guests on one day, found with a sweep over arrivals and departures.
- Two guests have met only if they were there together for at least `d` days. Ignore stays shorter than `d` days and move every remaining departure `d - 1` days earlier. Then the same counting works. If no stay is long enough, the answer is 1.
- Return the guest list as well. Keep the best person, then go through all guests once more.
- Stays are added one by one, and in between somebody asks how many guests a given guest has met. Two Fenwick trees, one over arrival days and one over departure days, answer both counts in O(log n) after the days are mapped to small numbers.
- All days lie within one year. Then two arrays with running counts per day replace the sorting and the searches.
