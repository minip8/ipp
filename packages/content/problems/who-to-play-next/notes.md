**Approaches**
- For every member of the club, count the shared opponents with `member`: at least 10^5 steps per call even if `member` has played only one person. Too slow over many calls.
- Expected: keep a set of opponents per member. For `suggest`, go to each opponent of `member`, and to each opponent of theirs, and add 1 to a counter for the person found there. Somebody is reached once per shared opponent, so the counter **is** the number of shared opponents, and nobody without one is ever looked at. Skip `member` and everybody already played. Then pick the best `count` by `(-shared, number)`.
- The cost of a call is the sum of the opponent counts of the opponents, plus O(c log count) to choose from `c` candidates with a heap of bounded size (`heapq.nsmallest`, `partial_sort`). Sorting all candidates is fine too.
- `shared`: walk through the smaller of the two sets and look up each entry in the larger one.

**How it is built up in an interview**
In the reported round this was a small existing project with tests, and the candidate could use an AI assistant.
1. A bug: a member is suggested to themselves. The two-step walk always comes back to where it began.
2. Plain suggestions, then the score by shared opponents.
3. A fixed order for ties, and a stress test with a large, uneven graph.

Here it is one class. To play the first stage, ask for a short test that would catch a self-suggestion before the code is written. Watch whether the candidate can explain code that they did not type themselves.

**Common wrong turns**
- Leaving out the check for `member` itself. It is reached once per opponent, so it often comes first.
- Suggesting people they have played already: in a triangle, an opponent is also an opponent's opponent.
- Recording a game for one of the two only, or counting a repeated game twice because opponents are kept in a list.
- Ties in the order of a hash map. The result then changes from run to run.
- `sort(reverse=True)` on `(shared, number)`, which puts the larger number first among equals.
- Creating an entry for everybody who is only looked up (`defaultdict`, `operator[]`).

**Hint ladder**
1. Who can possibly be suggested? How far from `member` are they?
2. If you walk two steps in every possible way, how often do you arrive at the same person?
3. You need ten names out of thousands. Do you have to sort them all?

**Follow-ups**
- One member has played a million people. (The walk through them is expensive and says little about taste. Skip or sample members with very many opponents, or give each shared opponent less weight the more people they have played. The result is then an approximation or a different score; say so.)
- Suggestions are read far more often than games are played. (Store each member's list and refresh it in the background. A new game between `a` and `b` changes the scores between `a` and the opponents of `b`, and between `b` and the opponents of `a`.)
- Make it use less memory. (Number the members and keep the opponents in sorted arrays, one block after another with an offset per member; shared opponents are then a merge of two sorted runs. New games need a small extra structure.)
- Members can block each other, or leave the club. Where does the check belong?
- How would you test the fast version? (Compare it with the slow one on small random clubs.)
