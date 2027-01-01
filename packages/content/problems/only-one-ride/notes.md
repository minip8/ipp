**Approaches**
- Keep a count per pass and scan the list of rides in every `first`: right, but each call costs as much as all rides so far.
- Queue with lazy removal: a map from pass to "once" or "more", and a queue that gets a pass **only at its first ride**. `first` drops passes from the front while they are marked "more", then reads the front. Every pass enters and leaves the queue at most once, so all calls together cost O(rides + calls).
- Linked list of the passes seen once, plus a map from pass to its node, or to "gone" after the second ride. Each ride and each `first` is O(1) in the worst case, not only on average over the calls (apart from hashing). Python's `dict` or `OrderedDict` can play the list.

**Why dropping is safe**
Counts only grow, so a pass with two rides is out for good. Passes behind it in the queue are in order of their first ride, which for a pass seen once is its only ride.

**Common wrong turns**
- Removing a pass at its second ride and forgetting it: the third ride then looks like a first one. The map must remember passes that are out.
- Popping the answer itself in `first`, so that the next call gives something else.
- Adding a pass to the queue at every ride: still right with the map, but the queue then grows with the rides and not with the different passes.
- Removing from the middle of an array or a plain queue at the second ride, which is linear.
- In Python, a `dict` of singles with `del` and `next(iter(d))`: deleted entries at the front are skipped again in every call until the dict is resized, so this can be slow. `OrderedDict` does not have the problem.

**Hint ladder**
1. Can a pass that has been out ever come back in?
2. In which order would you like to hold the candidates, and where does a new one go?
3. When do you have to notice that the pass at the front has had a second ride?

**Follow-ups**
- Ten million rides of a million different passes: what takes the memory? (The map, with one entry per pass; the queue never holds more than that.)
- The lazy queue against the linked list: which one has the better worst case for a single call? (The list. One `first` on the queue may drop many passes.)
- The earliest pass with exactly `k` rides. (Passes now both enter and leave the group, in the order of their `k`-th or their first ride, whichever is asked for. By first ride an ordered set is needed.)
- Only the rides of the last hour count. (Rides expire, so a pass can come back in; dropping it for good is no longer safe.)
- Many gates send rides at once: lock one structure, or split by pass and take the earliest of the answers.
