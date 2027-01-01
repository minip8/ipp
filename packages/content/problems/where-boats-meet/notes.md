This is the lowest common ancestor in a binary tree, with the tree given as two arrays of children. The depth limit is there so that plain recursion is safe in every language.

**Approaches** (n stations, h the longest way down)
- Recursion from the mouth: a call on a station returns `-1` if neither boat starts in its part of the river, otherwise a station. If the station is `a` or `b`, return it. Otherwise ask both arms: if both answer, this station is the meeting point; if one does, pass its answer on. O(n) time, O(h) stack.
- Downstream links: one loop over the arrays gives `down[child] = parent`. Mark every station on the way from `a` to the mouth, then walk from `b` until a marked one. O(n) for the links, then O(h) per question.
- With downstream links and no extra memory: two walkers start at `a` and `b`. One that passes the mouth continues from the other boat's start. Both then cover the same total distance, so they stand on the meeting point at the same moment. Or measure both depths and move the deeper one down first.

**Common wrong turns**
- Comparing the two ways down from the mouth and returning the first station they share: that is always the mouth. The answer is the *last* shared one in that direction.
- Missing that a boat may start on the other's way down, or that `a == b`.
- Storing the full way from the mouth to every station: O(n * h) memory.
- Calling "does this part contain `a`?" afresh at every station: O(n * h) time.
- Reading something into the station numbers. They are arbitrary.

**Hint ladder**
1. Write down all the stations each boat passes. What do the two lists have in common at the end?
2. What would make it easy to walk downstream? Can you build that from the map?
3. With recursion: what should a call on one part of the river report to the station below it?

**Follow-ups**
- Every station has a link downstream and you are not told the mouth. Use O(1) extra memory. (The two walkers.)
- The early return at `a` never looks upstream of it. What if `b` might not be on the map at all? (Then the result `a` is not proof that `b` exists: search everything and count how many of the two were found.)
- The numbers form a search tree. (Walk up from the mouth: while both are smaller go left, while both are larger go right, otherwise stop. O(h), no recursion.)
- The river may be 10^6 stations long. (No recursion: downstream links or an explicit stack.)
- The map does not fit in memory. (Keep the links in a key-value store or sorted file and read only the two ways down; they are O(h) lookups.)
- Very many questions on one map. (Binary lifting: O(n log n) to prepare, O(log n) each.)
- More than two boats. (The same recursion, stopping at any boat's start; or fold the answer over the boats.)
