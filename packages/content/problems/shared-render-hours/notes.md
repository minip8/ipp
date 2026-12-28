**Approach**
- Per team a deque of lots plus three running numbers: hours held, their total cost, and hours promised. Two lists hold what was recorded since the last settlement, and one set holds every id ever used.
- One helper does the work: take `k` hours from the front of a deque and return the pieces, splitting the last one. It serves both the returns (team to queue) and the requests (queue to team).
- Update the totals whenever pieces enter or leave a team; `average` is then one division. Each settlement costs the number of lots moved.

**What to look for**
- Does the candidate ask what is unclear: the order among several returners, leftovers, a team that gives back and requests in the same settlement? The statement fixes these, but the choices are worth talking about.
- One place for splitting a lot, not three.
- Whole-number totals. Keeping an average and correcting it on every change drifts.

**Common wrong turns**
- Checking a return against the hours held, without those already promised.
- Forgetting ids after a settlement.
- Letting a team give back hours it only receives in the same settlement.
- Charging today's price for hours that came from another team.
- 32-bit totals: a team can hold hours worth far more than 2^31.
- Popping from the front of a plain Python list or C++ vector.

**Hint ladder**
1. What do you need to store for a team so that the oldest hours can leave first?
2. Which two numbers give the average, and when do they change?
3. A return and a request both take hours off the front of something. Can they share code?

**Follow-ups**
- Hours that nobody takes stay in the pool for the next settlement.
- Newest lots leave first, or the cheapest first. What has to change?
- Cancel a request or a return before the settlement.
- Report what each team has paid and what it saved through hours from others.
- Requests come from many threads. What needs a lock, and for how long?
