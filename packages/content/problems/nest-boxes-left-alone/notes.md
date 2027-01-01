**Approaches**
- For each check, read all visits and collect the boxes seen: O(checks * visits).
- Sort the visits and binary search both ends of each window: finding the window is fast, but counting the **different** boxes in it is still linear.
- Expected: sort the visits by time and handle the checks in order of time, remembering where each answer belongs. Both ends of the window only move forward. Keep the number of visits per box inside the window and the number of boxes whose count is not 0. Each visit enters once and leaves once: O(V log V + C log C + boxes).

**Why the checks may be reordered**
All of them are known from the start and none changes anything, so they can be answered in any order (an offline solution). Sort the indices, not the values, to put the answers back in place.

**Common wrong turns**
- Returning the answers in sorted order.
- Adding up visits instead of different boxes: a box with two visits in the window counts once, and it is left alone again only after **both** have left.
- Leaving out an end of the window. A visit at exactly `t - span` still counts, so remove only visits with `time < t - span`.
- Going through all boxes at each check to count the zeros: O(checks * boxes).
- Walking through the time minute by minute: times go up to 10^9.
- Stopping when the visits run out: later checks must still let old visits leave the window.

**Hint ladder**
1. If the checks came in order of time, what changes from one check to the next?
2. When a visit leaves the window, is its box left alone again? What do you need to know to tell?
3. The checks do not come in order. Does it matter in which order you work them out?

**Follow-ups**
- Every check has its own span. (The left end no longer only moves forward. Still sort by check time and keep the last visit of each box: a box was visited in the window exactly if its last visit up to `t` is not before `t - span`. A Fenwick tree over the sorted visits, with a 1 at the last visit of each box, counts those.)
- Visits and checks arrive live, in order of time. (The same window with a queue of visits. Simpler with one span: keep only the last visit per box, in a list ordered by time, and move a box to the end when it is visited.)
- Which boxes, not only how many? (Keep the set of boxes with count 0. Writing it out can cost O(boxes) per check.)
- There are 10^9 boxes but few visits. (A hash map for the counts: boxes that are never visited only matter through the total.)
