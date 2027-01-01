**Approaches**
- Expected: keep the passes in a list. `balance` adds up what is left on the valid ones. `spend` collects the valid ones, returns `false` if their sum is too small, and otherwise takes from them in order of `(last, id)`. O(n log n) per call, which is enough here.
- A little better: keep the list sorted by `(last, id)` as passes arrive, so nothing is sorted in `spend`, and drop empty passes.

**Why the earliest end first is right**
If every day asked for from now on is the same or later, a pass that ends sooner is valid on no future day on which the other one is not. Using it first can never hurt. With days in any order this argument fails, so here it is a rule to follow and not an optimum. A good candidate notices that.

**Common wrong turns**
- Taking minutes first and finding out halfway that there are too few.
- Treating `last` as not included.
- Deleting passes whose `last` day is before the current `day`: the next call may be for an earlier day.
- One running total for the account: it cannot answer for another day.
- A heap by `last` alone: it may have a pass on top that has not started, which must be set aside and put back.
- 32-bit sums: thousands of passes can hold 10^9 minutes each.

**Hint ladder**
1. Which passes matter for one call?
2. What must you know before you take the first minute?
3. In which order would you like to keep the passes?

**Follow-ups**
- **Late events count in time order.** A booking for day 5 that arrives after one for day 20 must be charged as if it had come first. Keep all events sorted by day, with a fixed rule for equal days, and replay them for each question. Ask what happens to an answer already given: a booking that was accepted may no longer fit.
- **Lateness is bounded**, say by 7 days. Save the state as it was 7 days before the newest day seen, and replay only what came after it. Older events can be dropped.
- **Millions of passes, days never going back.** Passes that have not started wait in a heap by `first`; valid ones are in a heap by `(last, id)` with a running total. Each pass enters and leaves each heap once.
- **Millions of passes, days in any order.** The balance is what is left on passes with `first <= day`, minus what is left on those with `last < day`. Two Fenwick trees over the days give both in O(log n).
- A booking is cancelled: remember which passes paid for it and how much. May minutes go back to a pass that has ended?
- Two servers spend at once: the check and the taking must be one transaction.
