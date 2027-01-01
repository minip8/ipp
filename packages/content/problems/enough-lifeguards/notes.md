**Approaches**
- Minute by minute: count the lifeguards in each minute and look for a run of `d` good ones. Right, but times go up to 10^9.
- Only try the starts of shifts as `t` (the earliest window always begins where some shift begins, because the minute before it must be short of lifeguards or be before minute 0). Checking each one against all shifts is O(n^2) or worse.
- Expected: a sweep. First remove the overlaps within each lifeguard, by sorting that lifeguard's shifts by start and merging them. Then turn every merged shift into +1 at its start and -1 at its end, and walk through the times in order. Remember where the count last rose to `k` or more. When it falls below `k`, the stretch ends there: if it is at least `d` long, its start is the answer. O(n log n).
- Without merging first: keep the number of open shifts for each lifeguard, and change the total only when that number goes from 0 to 1 or back to 0.

**Common wrong turns**
- Counting shifts instead of lifeguards.
- At equal times, handling the changes one by one and looking at the count in between. A handover then seems to break the stretch. Apply all changes of one time first, or starts before ends.
- Merging the shifts of all lifeguards together, which loses the count.
- Looking for `k` lifeguards who are all there for the whole window. That is the follow-up, and a different question.
- Forgetting that the count can go up and down above `k`: the stretch starts only when it crosses from below `k`.

**Hint ladder**
1. Take `k = 1` and no overlaps within a lifeguard. What are you looking for then?
2. At which times can the number of lifeguards change?
3. What do you need to remember while you walk through those times?
4. What goes wrong in your count when one lifeguard has two overlapping shifts?

**Follow-ups**
- The same `k` lifeguards must stay for the whole window. (Merge each lifeguard's shifts, also those that only touch. A merged shift `[s, e]` with `e - s >= d` allows every start from `s` to `e - d`, both included. Find the first time covered by `k` of these ranges. Both ends are included now, so starts go before ends at equal times. In the example the answer becomes -1: lifeguards 1 and 3 are together for only 25 minutes.)
- Return every possible start. (Each good stretch `[a, b]` with `b - a >= d` gives the starts from `a` to `b - d`.)
- Shifts are added and removed all day, with a question after each change. (Keep the count changes in an ordered map and each lifeguard's shifts apart. A change means merging only that lifeguard's shifts again and replacing their entries in the map. A question still walks through the whole map, O(n).)
- Some lifeguards are trainees, and every minute needs at least one who is not. (Sweep two counts and ask for both conditions.)
