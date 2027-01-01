**Approaches**
- A map from scooter to the end of its hold, with `held` counting the ends that are still to come. Right, but every `held` looks at all entries, and entries that are over pile up unless somebody removes them.
- Expected: see that all holds last equally long. A hold that was started or extended later therefore also ends later, so a list in order of the last start or extension is sorted by end. Keep that list and a map into it. At the beginning of every call, remove from the front what is over; `extend` moves an entry to the back; `held` is the size of the map. Amortised O(1), since every entry is removed at most once per hold.
- The same without a linked list: a plain queue of `(end, scooter)` that gets a new entry for every start and extension, and a map with the current end. An entry from the front whose end differs from the one in the map is out of date and is dropped. The queue can then be longer than the number of scooters on hold.
- A heap by end works too, at O(log n). It is needed only if holds have different lengths.

`OrderedDict` in Python and `LinkedHashMap` in Java are this map and list in one. Ask what they do inside.

**Common wrong turns**
- Comparing with `<` instead of `<=`: a hold until 14 is over at 14.
- Extending from the old end (`until + minutes`) instead of from now (`time + minutes`).
- Checking only whether the scooter is in the map, without removing holds that are over first. Then `hold` refuses a free scooter and `extend` revives a dead hold.
- With an `OrderedDict`, setting a new value keeps the old place. Without `move_to_end` the order is no longer sorted, and entries behind it are not removed in time.
- With the plain queue: removing a scooter as soon as any of its entries is over, although it was extended.

**Hint ladder**
1. Which scooters can have become free since the last call?
2. Two holds were started at 3 and at 8. Which one ends first? What if the first is extended at 9?
3. You want the entry that ends first, and you want to move an entry given its scooter. Which two structures give you that together?

**Follow-ups**
- `hold` takes its own number of minutes. (The order of the calls is no longer the order of the ends: use a heap with out-of-date entries, or an ordered set.)
- The calls do not come in order of time. (Entries can no longer be thrown away for good. If all calls are known beforehand, sort them by time first.)
- `held(time)` may ask about a time in the past. (Each start and extension covers a stretch of time; the count changes only where a stretch begins or ends. Keep the count after every change, with its time, and use binary search. An end in the future may still move, so record it only once it has passed.)
- A rider may have at most three scooters on hold. (A count per rider that goes down when a hold is released, so the release has to know the rider.)
- Many threads call at once. (One lock around each call is the honest first answer, as even `held` changes the list. Splitting by scooter number spreads the load, but `held` then has to add up all parts.)
