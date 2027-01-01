**Approaches**
- Filter all riders by their latest call on every `assign`, sort, and pick: O(n log n) per job. Fine as a first version; a single pass that tracks the smallest number above the last one and the smallest overall makes it O(n).
- Expected: an ordered set of reachable riders and a queue of `(time, rider)` for every call. `assign` first takes expired entries from the front of the queue, then looks for the first number above the last one. Times never decrease, so the queue is sorted by itself. Every call enters and leaves the queue once: O(log n) amortised.
- Python has no ordered set in the standard library; a sorted list with `bisect` is good enough here.

**Common wrong turns**
- Removing a rider when an old entry expires although they called in again later. The entry counts only if it is still the rider's latest call.
- Two calls by one rider at the same time give two equal entries: the second must not remove the rider twice.
- Keeping an index into the list of reachable riders. When somebody before it drops out, the next rider is skipped; when somebody is added, one gets two jobs in a row. Keep the last rider's **number**.
- Forgetting the last number when that rider falls silent, or resetting it after a `-1`.
- `<` where the rule says at most `silence`.
- Treating a fresh rider as if they had called at time 0.

**Hint ladder**
1. Write the slow version first. Which two things does `assign` compute again each time?
2. Who can stop being reachable first? Do you have to look at everybody to find out?
3. What do you need to remember about the last job so that it still makes sense when riders come and go?

**Follow-ups**
- Is the rotation fair when riders come and go? Between two jobs of a rider who stays reachable, every other rider who was reachable the whole time gets exactly one, because the search passes every number once per round.
- Weights, such as cargo bikes that take three jobs per round: repeat them in the round, or give each rider credit and always pick the one with the most.
- The riders stamp the calls with their own clocks. Use the time at which the desk received the call, so that only one clock matters.
- A rider falls silent with a job in hand. Who notices, and what if both the old and the new rider deliver it?
- Several threads call in and assign at once: what does one lock cost, and what must happen in one step?
