**Approaches**
- A hash set alone: adding and removing are O(1), but it has no "element number `draw`", so a pick has to walk.
- An array alone: picking is O(1), but finding a badge is O(n).
- Expected: both. An array `place -> badge` and a hash map `badge -> place`. To remove, move the last badge into the hole, fix its map entry and shorten the array.
- `pickSeveral`: swap each pick with the end of a shrinking range (a partial Fisher-Yates shuffle), then make the same swaps in reverse order. O(draws), and the map never has to change because every badge ends where it started. Alternatively keep the few changed places in a small map laid over the array.

**How it is built up in an interview**
1. Add and remove, then the random pick. Sometimes the candidate gets a class with bugs in it and has to repair it.
2. Several different picks without paying for the whole audience.

**Common wrong turns**
- Removing the person in the last place. Erasing the map entry first and then writing `place[last] = hole` brings the removed badge back.
- Forgetting to update the map entry of the badge that moved. Nothing looks wrong until that badge is removed.
- Erasing from the middle of the array: O(n), and every later place in the map is wrong.
- Copying the array, or a set of everyone, in `pickSeveral`.
- Undoing the swaps in the order they were made. With draws `[0, 0]` the same place is used twice, so the order matters.

**Hint ladder**
1. Which structure answers "who is in place 5", and which one "is badge 7 here"?
2. The order of the places does not matter to a random pick. Which element is cheap to take out of an array?
3. For several picks: what did each pick change, and can you take it back?

**Follow-ups**
- Draw the number yourself: `random() % n` slightly favours small results when `n` does not divide the range of the generator. Reject and redraw.
- How would you test that the picks are uniform? (Fixed seed, many picks, compare the counts with the expected count, for example with a chi-squared test; a threshold that hardly ever fails by chance.)
- Each person has a weight and is picked in proportion to it. (Fenwick tree over the places: O(log n) for an update and a pick.)
- People walk past in an endless stream and you may keep only one. (Replace the kept one with the `i`-th person with probability `1/i`.)
- Many threads: one lock around both structures, as a reader between the two updates would see them disagree. `pickSeveral` changes the array for a moment, so it needs the exclusive lock too.
