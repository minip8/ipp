**Approaches**
- One list in order of arrival: `join` is O(1), but `leave` and `seat` search it, O(n) each.
- Expected: one queue per group size, each in order of arrival, plus a map from id to its place. `seat` compares the front groups of the sizes that fit and takes the earliest arrival number, O(S) for S sizes. With linked lists and the node in the map, `leave` is O(1).
- Also good: leave groups in their queue and mark them as gone, dropping them when they reach the front. Amortised O(1), but the mark must belong to one visit, not to the id.

**Common wrong turns**
- One queue per size, then taking the front of the largest size that fits. The rule here is the earliest arrival, so the fronts must be compared. Good candidates ask which rule is meant.
- Marking an id as gone: when the group joins again, its old entry comes back to life at the old position. Mark the arrival number.
- Forgetting to remove a seated group from the map, so that `leave` returns `true` or `join` returns `false` afterwards.
- Python: in a plain `dict`, `next(iter(d))` walks over every entry already deleted at the front, which makes `seat` O(n). `OrderedDict` does not.

**Hint ladder**
1. Which groups could possibly be the answer for a table of four?
2. Among groups of the same size, who is always first?
3. How do you get from an id to its place in a queue without searching?

**Follow-ups**
- Sizes go up to 10^5. A segment tree over sizes that stores the earliest arrival in each range makes `seat` O(log S).
- Seat the largest group that fits, with the earliest arrival breaking ties. What happens to couples on a busy evening?
- A big group may be split over several free tables. Which rule is fair to the groups behind it?
- Tell a group how long it will wait. What would you need to record?
- Two hosts use the list at once. What has to be locked so that no group is seated twice?
