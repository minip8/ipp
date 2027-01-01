**Approaches**
- A plain list per line and a loop over single pages: right for small numbers, but `run` may print 10^9 pages, and finding or removing somebody in the middle of a list walks the line.
- Expected: per customer the copier, the total and the pages printed, in a hash map. Per line a linked list, with the customer's node kept in the map, so that leaving and moving to the end are O(1) (`std::list` with iterators, `OrderedDict` in Python). `run` prints `min(pages left to print, pages the customer still needs)` in one step. Each step but the last makes somebody leave, so all `run` calls together cost O(calls). `runAll` costs O(copiers).
- Also good: an ordinary queue with lazy deletion. Each entry carries a ticket number and counts only if it is the customer's latest ticket. Moving to the end means a new ticket and a new entry; stale entries are skipped at the front.

**Common wrong turns**
- Keeping only the number of pages still needed. `change` gives a new total, so the printed pages must be known too.
- Losing the printed pages when somebody moves to the end.
- Comparing the new total with the pages still needed, not with the old total, to decide about the move.
- Letting a customer leave only when they get to the front, although a smaller total already covers them.
- `change` to the same total moves nobody.
- In `run`, giving up the capacity that is left over when a customer leaves, or looping for ever on an empty line.
- Lazy deletion without tickets: somebody who leaves and comes back is found at their old place.
- Python: `next(iter(d))` on a plain `dict` used as a queue gets slow, because it walks over the deleted entries at the front.

**Hint ladder**
1. What must you know about a customer to handle `change`?
2. How many steps does `run` need if one customer wants a million pages?
3. Somebody in the middle of a long line wants more pages. What has to change in the line?

**Follow-ups**
- 10^5 copiers and very many `runAll` calls. (Do not touch every line. Count the `runAll` calls, and keep a heap of the count at which each front customer will be finished; any other change to a front customer replaces that entry.)
- Customers may move to another line. When is it worth it?
- Estimate for a customer how many pages will be printed before they leave, if nothing changes. (A Fenwick tree over the places in the line.)
- Each copier is run by its own thread. What does `change` have to lock?
