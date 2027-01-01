**Approaches**
- Put every month of every job into a set: right, and fine for real careers. With 10^5 jobs spread over thousands of years it is up to 10^5 * 10^5 steps.
- Expected: turn a month into one number, `year * 12 + month`, sort the jobs and merge them. O(n log n).
- Equally good: a difference array over the months (+1 at `first`, -1 after `last`), then count the months with a positive running sum. O(n + months), no sorting.

**Common wrong turns**
- Forgetting that the last month counts: a job from May to May is one month, so the length is `last - first + 1`.
- Adding up the length of each job, which counts shared months twice.
- Dividing each job or each merged block by 12 and adding the results. Only the total is rounded down: two separate blocks of 6 months make a year.
- Setting the end of the merged block to the new job's end. A job inside a longer one must not shorten it: take the maximum.
- Taking the span from the first month to the last, which counts the gaps.
- Subtracting years and months separately and borrowing by hand. It can be made to work, but one month number removes the need.

**Hint ladder**
1. How many months is `"2020-11"` to `"2021-02"`? Can you get that from a single subtraction?
2. If the jobs were sorted by their first month, which earlier months could a job share?
3. What is the one thing you need to remember about all the jobs so far?

**Follow-ups**
- Return the experience per skill, where each job lists the skills it used. (Group the jobs by skill, then solve each group by itself.)
- Jobs are added one at a time, and the total is asked for after each. (Keep the merged blocks in an ordered map. Each block is removed at most once, so adding costs O(log n) amortised.)
- What would you check in real input? (A last month before the first one, months in the future, an unknown month, different ways of writing "now".)
- Rank a million applications by experience. (Each one is independent, so split the work; store the total, and recompute it when a month passes for those with an open job.)
