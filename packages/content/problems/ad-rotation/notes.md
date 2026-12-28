**Approaches**
- Naive: scan all ads on every `next()`. O(ads) per call.
- Expected: a max-heap by (score, smallest id), with the ad just shown kept **outside** the heap. `next()` pops the best ad, then puts the held-back one back in, and holds the new one with its lowered score. O(log n) per call.

**Common wrong turns**
- Putting the held-back ad back before popping: it can win again.
- Popping, seeing the ad just shown, popping again and forgetting to push the first one back.
- Only one ad: the calls alternate between its id and -1. The -1 call must put the held ad back.
- Tie-break in the wrong direction because the heap is a max-heap (negate the id).

**Hint ladder**
1. Which structure gives you the best score quickly while scores change?
2. Only the ad on top changes its score. Does that make things easier?
3. Where could the ad you just showed wait for one turn?

**Follow-ups**
- An ad must rest for the next N calls. (A queue of ads with the call at which each may return.)
- `remove(adId)` or changing a score. (Lazy deletion with a version per ad.)
- Several page views at once: what must be atomic?
