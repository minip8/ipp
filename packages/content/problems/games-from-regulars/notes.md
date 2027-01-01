**Approaches**
- Expected: put `played` in a set. For each regular, put their games in a set and test that `played` is a subset. If so, add one to a counter for each of their games that is not in `played`. Sort the counter by (count descending, name). Linear in the input, plus the sort.
- With lists instead of sets, each subset test costs up to 50 * 50 comparisons. That passes at these sizes, so ask what it costs and when it would matter.

**Common wrong turns**
- Keeping regulars who share *some* game with the newcomer, or checking the subset the wrong way round.
- Counting over all regulars, not only the matching ones.
- Suggesting games the newcomer already knows. Every matching regular has played all of them, so they would come first.
- Sorting by (count, name) and reversing: ties then come out in reverse alphabetical order.
- Treating an empty `played` as "no match". The empty set is a subset of every set.

**Hint ladder**
1. Which regulars have a say at all? Write that test first.
2. For those regulars, what do you need to know about each game?
3. How do you sort by one key downwards and another upwards?

**Follow-ups**
- Millions of regulars and many newcomers: build an index from game to the regulars who have played it, and intersect the lists of the newcomer's games, shortest first. The running result never grows, so starting small keeps every step small.
- Only the best `k` suggestions: a heap of size `k`, O(g log k) for `g` candidate games in place of a full sort.
- Few people match once the newcomer has a long history. How would you score partial matches? One way: weight each regular by the share of the newcomer's games they have played.
- Regulars keep playing new games: each event appends one regular to one list of the index.
