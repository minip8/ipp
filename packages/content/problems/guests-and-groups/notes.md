In the reported interview the candidate starts from working code that only reads the two files, and extends it. To run it that way, let them write the parsing first, then ask for `guest`, then for `group`.

**Approaches**
- Keep the guests of each group in a list and go through it in `group`: right, but one large group asked about many times costs O(guests) per call.
- Expected: do the work while reading. One map from guest to `[arrived, left]`, and one from group to the earliest arrival, the latest departure and the **number of guests still there**. An arrival lowers the minimum and adds one to the count; a departure raises the maximum and takes one off. `group` returns 0 for the end while the count is above zero. O(lines) to read, O(1) per call.
- Also fine: fill the guest map first, then make one pass over the guests to build the group map.

**Common wrong turns**
- Taking the first and last line of a group as its span. The files are not sorted.
- Using 0 as "not left" inside the maximum: `max(900, 0)` is 900, and the group looks finished although a guest is still there.
- Starting the minimum at 0, which then always wins.
- One map for guests and groups together. The ids overlap.
- Comparing times as strings: `"1000" < "540"`.
- In C++, `map[id]` in a lookup creates the missing entry. Use `find`.

**Hint ladder**
1. What do you have to remember about one guest? About one group?
2. Which of these can you update with one line of the log, without looking at the other guests?
3. How do you know that nobody of a group is left, without going through the group?

**Follow-ups**
- The lines arrive live, and questions come in between. The counts still work, but a departure may be read before its arrival. What do you store for it, and what do you answer until then?
- A guest can come back: several stays per guest. What should `guest` return, and what does the count per group count?
- Lines can be damaged, repeated or contradict each other. What do you reject, and how do you report it?
- A correction removes an arrival that was already counted. A minimum cannot be undone, so keep the times of each group in an ordered multiset.
- Which groups were in the house at time `t`? Sort the spans, or build an interval tree.
- The files do not fit in memory. Split both by a hash of the group id; then each part can be handled on its own.
