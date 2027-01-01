**Approaches**
- Try every order of the songs: only for a handful of songs.
- Expected: a graph with an edge from each song to the next one in the same list. Count the incoming edges of every song and keep the songs with none left in a min-heap. Take the smallest, lower the counts of the songs after it, and push those that reach zero. With `S` titles over all lists this is O(S log S).
- If fewer songs come out than there are, the rest are in or behind a cycle: return an empty list.
- Scanning all songs for the smallest free one at every step is O(S^2) in the worst case. With at most 5000 songs it is slow but may pass; ask for the cost.

**Why it works**
- Neighbouring pairs are enough: the order of two songs further apart follows from the pairs between them.
- The first song must be one that nothing has to come before. Taking the smallest such song never blocks the rest: if a valid order exists, moving that song to the front keeps it valid. The same argument then applies to what is left.

**Common wrong turns**
- Taking songs level by level and sorting inside each level. With `[["a", "b"], ["c"]]` that gives `a, c, b`, but `a, b, c` is first.
- A plain queue, which gives a valid order but not the alphabetically first.
- Two members with the same neighbouring pair: count the edge twice and lower it twice, or store it once in both places.
- Forgetting a song that is alone in its list. It has no edges but must still be played.
- Returning the songs placed so far when there is a cycle.

**Hint ladder**
1. Which songs could open the concert? Which of them do you want?
2. After one song is played, which other songs can become possible?
3. What do you need to store per song to notice that quickly?
4. How do you notice that the members disagree?

**Follow-ups**
- Name a conflict when there is no answer. (Among the songs left over, each has another left-over song before it. Keep stepping back to one until a song repeats: that is a cycle.)
- Is the answer the only possible one? (Yes exactly when the heap never holds more than one song at the moment one is taken.)
- Members may disagree, and the list should ignore as few wishes as possible. (If a wish is a pair of songs, this is the minimum feedback arc set problem, which is NP-hard. Discuss voting or other approximations.)
- A member joins late with one more list. Can the old answer be reused? (If it already has the new member's songs in their order, it is still the alphabetically first, as long as the list adds no new song.)
