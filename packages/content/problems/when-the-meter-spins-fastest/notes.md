**Approaches**
- Add up the running machines for every second: up to 2 * 10^4 * 86400 steps.
- Difference array: `+watts` at `on`, `-watts` at `off`, then one running sum over the day. O(n + day). Group neighbouring seconds that have the greatest load.
- Sweep: collect the changes by time, go through the times in order and apply **all** changes of one time before looking at the load. O(n log n), and it works for any range of times. A range opens when the load reaches the greatest value and closes at the first later time at which it differs.

**Common wrong turns**
- Looking at the load between two changes of the same second. Switching on before switching off gives a peak that never happened; the other way round splits a range in two.
- Comparing only the greatest load, and reporting the stretch between two events as a range. Stretches that touch and have the same load must be joined.
- Joining the two stretches around a gap: in the example, 20 to 35 and 50 to 60 are two ranges.
- Keeping ranges found for an earlier, smaller maximum. Clear the list when the maximum grows, or find the maximum in a first pass.
- Treating `off` as a second in which the machine still runs.

**Hint ladder**
1. At which seconds can the load change?
2. One machine stops and another starts in the same second. What should your code see?
3. You know the load on every stretch between two changes. How do you get from there to ranges that are as long as possible?

**Follow-ups**
- Times in nanoseconds or as decimals. (The sweep does not change; the difference array no longer fits.)
- A run may pass midnight and go on in the early morning. (Split it into two runs. Say whether ranges that touch at midnight are joined.)
- Runs are added during the day, and after each one the greatest load is wanted. (A segment tree with range add and maximum: O(log day) per run.)
- Name the machines that run in each of the ranges. (The set can change inside a range, so first agree on what to report.)
- Only the best `k` machines running at a moment count. (Keep the running machines in an ordered structure while sweeping.)
