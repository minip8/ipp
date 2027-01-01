**Approaches**
- A map from team to score, and a full sort for every `top`: O(n log n) per question. With 10^4 teams and many questions this is too slow. Keeping the best `k` in a small heap while scanning is O(n log k), still a scan of every team.
- Expected, ordered set: a map from team to score, plus an ordered set of `(-score, team)`. A change removes the old pair and inserts the new one, O(log n). `top(k)` walks the first `k` pairs.
- Without an ordered set (Python): a heap with lazy deletion. A change only pushes the new pair. `top` pops pairs, throws away each one whose score is not the team's current score, and pushes the `k` good ones back. Each pair is thrown away at most once, so this is O(log n) amortised per change and O(k log n) per question.

**Common wrong turns**
- Keeping only the best team seen so far. It breaks as soon as the leader loses points: the next best is unknown.
- Lazy deletion and a score that comes back to an old value: 5, then 8, then 5 again leaves two pairs that both look current. They come out of the heap one after the other, so skip a pair equal to the one before it; otherwise the team is listed twice.
- Changing the score in the map before removing the old pair from the ordered set: the old pair can no longer be found.
- Reversing a sort on `(score, team)`: that reverses the alphabetical order as well. Negate the score instead.
- 32-bit totals, both in the map and when negating.

**Hint ladder**
1. What do you need to find quickly for a change, and what for a question? Can one structure do both?
2. If the teams were always kept in board order, what would a change have to do?
3. With only a heap: how can you tell that an entry is out of date when you meet it?

**Follow-ups**
- Many questions, few changes, always the same `k`: cache the answer and drop it when a change touches it. Which changes cannot affect the top `k`? (If the list is full: a change to a team outside it that still ranks behind the last one listed.)
- Many changes, few questions: only update the map, and select the top `k` by a scan when asked.
- Only `k = 1` is ever asked. Can the heap version be simpler? (Peek instead of pop and push back; remove stale pairs only while they are on top.)
- The lazy heap grows with every change. Rebuild it from the map when it holds more than, say, twice as many pairs as there are teams.
- What is the rank of a given team? That needs an ordered set with subtree sizes, or a Fenwick tree over the scores if their range is small.
