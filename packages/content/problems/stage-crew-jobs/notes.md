**Approach**
1. Filter: not done, not taken.
2. Remove repeats: go through the jobs by `created` and keep a set of `(text, due)`.
3. Sort by one key: `(has no due day, due, not urgent, created)`. Do this once for the whole sheet; lists of parts that are filled in this order are already sorted.
4. For each job on the sheet, add it to its parent's list of parts, or to the top level.
5. Print recursively: the early parts, the job, the other parts.

O(n log n).

**How it is built up in an interview**
1. Steps 1 to 3 only: a flat sheet. Most candidates finish this quickly; look at how they handle a missing due day.
2. Parts next to their parent, one level deep.
3. Any depth. A solution that handled one level as a special case now has to be rewritten; one with a recursive `print(job)` does not change.

Good candidates ask about the gaps: which of several repeats to keep, what happens to a part whose parent is not printed, and whether an equal due day counts as earlier. The statement answers all three.

**Common wrong turns**
- Using `-1` as the due day in the sort key: jobs without a day then come first.
- Removing repeats before filtering: a finished job can then hide an open one with the same text.
- Keeping the first repeat in the input instead of the one created first.
- Losing parts whose parent was filtered out, or whose parent was removed as a repeat. They move to the top level.
- Treating a part as early because something deeper inside it is due early. Only the part's own due day is compared with its parent's.
- Searching the whole list for the parts of every job: O(n^2).
- Comparing due days without handling "none" on either side. There are four cases, and only two of them can print the part first.

**Hint ladder**
1. Leave parts aside. Which jobs are on the sheet, and what single key sorts them?
2. How would you write "no due day comes last" in that key?
3. If you had a function that prints one job with everything that belongs to it, what would it do first, second and third?
4. Where does a job go whose parent is not on the sheet?

**Follow-ups**
- The data may contain a cycle of parents. What happens in your code? (If all its jobs are on the sheet, none of them is at the top level, so they silently disappear. Mark the jobs that were printed, and report the rest.)
- Chains can be thousands of jobs deep. (Use your own stack of "expand this job" and "print this job" entries.)
- Parts of a removed repeat should move to the copy that was kept. (Remember the kept job for each `(text, due)`, and look parents up through it.) What could go wrong? (A job may then become its own ancestor, if a part has the same text and day as the job it belongs to.)
- A part whose parent is taken should go under the nearest ancestor that is on the sheet.
- Jobs are added and finished all the time. What would you keep sorted, and what would you compute for each print?
