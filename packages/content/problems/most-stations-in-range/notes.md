**Approaches**
- Count per kilometre in an array: right, but the positions span 4 * 10^9.
- Check only the left ends, counting the stations heard at each: O(n^2). The idea is sound, because walking left from a best point keeps every station until you pass the left end of one of them.
- Expected: a sweep. Add +1 at `position - reach` and -1 at `position + reach + 1`, sort by place, and keep a running count. Whenever the count, after all changes at a place, beats the best so far, record the place. O(n log n).
- Equally good: sort the left ends and the right ends separately and walk both with two pointers.

**Common wrong turns**
- Putting the -1 at `position + reach`. That kilometre still hears the station; the example fails.
- At one place, adding before removing and comparing in between: the count is then too high for a moment. Apply all changes at a place first, or sort the removals in front.
- `>=` instead of `>` when comparing with the best, which returns the last best place.
- Starting the best place at 0. Answers can be negative.
- Calling a station's position the candidate. The best place may have no station near it.

**Hint ladder**
1. Walk along the motorway from the left. Where does the number of stations you hear change?
2. Between two such places, which kilometre would you return?
3. What is the first kilometre at which a station is no longer heard?

**Follow-ups**
- Return how many kilometres are equally good: when the best count holds, add the distance to the next change, and start again when a new best appears.
- Parking anywhere, not only at whole kilometres: nothing changes, since all ends are whole and the first best point is a left end.
- Each station has a value and you want the largest sum: add and subtract the value. With negative values the first best place may be just after a right end, or to the left of everything.
- Stations are switched on and off while you ask: a segment tree over the known ends with range add and the leftmost maximum, O(log n) each.
- The stations arrive sorted by left end and do not fit in memory: a min-heap of right ends holds only those heard at the moment.
