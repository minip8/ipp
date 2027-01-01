**Approaches**
- Each day, compare the last `k` moves with each pattern: O(n * k). Random prices hide the problem, because most comparisons fail at once. A price that goes up and down in turn, with a long pattern that does the same, makes about half of the days a full comparison. At the largest sizes that is billions of steps. The largest test has 36,000 prices, so a tight C++ version of this can still pass: ask for the complexity.
- Expected: string matching on the list of moves. Run Knuth-Morris-Pratt (KMP) once per pattern, mark the days on which it matches, then walk through the days. O(n + k) time, O(n + k) memory with the marks, or O(k) if both matchers run during the walk.
- The Z-function on `pattern + [separator] + moves` also works, if the separator is none of -1, 0, 1. So does a rolling hash, with a small chance of a wrong match unless each hit is checked.

**KMP in short**
`fail[j]` is the length of the longest proper prefix of the pattern that is also a suffix of its first `j + 1` entries. Keep `have`, the number of pattern entries matched so far. On a move that does not fit, fall back to `fail[have - 1]` until it fits or `have` is 0. When `have` reaches `k`, report a match and fall back to `fail[k - 1]`, because matches may overlap.

**Common wrong turns**
- Setting `have` to 0 after a full match, which loses overlapping matches: `[1, 1]` matches twice in `1, 1, 1`.
- Dropping the days with a move of 0 instead of letting them break the match.
- Off by one between days and moves: there is one move fewer than there are prices, and day 0 never matches.
- Buying before selling. It only shows when both patterns match on a day without coins: the right order ends the day with one coin, the wrong one with none.
- Making a string of the moves and using a library search for every day, which is still a comparison of `k` entries per day.

**Hint ladder**
1. Do the prices themselves matter? What could you replace them with?
2. Once you know on which days each pattern matches, how hard is the rest?
3. Finding every place where a short list occurs in a long one: which problem on text is that?
4. After a mismatch, what do you already know about the last few moves?

**Follow-ups**
- Prices arrive one at a time and you must answer at once. (KMP already reads moves one at a time. One step can fall back many times, but the average per move is constant. If the worst step matters, store for each `have` and each of the two moves where to go next.)
- Patterns of at most 64 moves. (Keep the last moves as bits in one integer, plus the number of moves since the last 0, and compare under a mask.)
- Hundreds of patterns at once. (Aho-Corasick: one automaton for all of them.)
- Also report the cash balance, when each trade is done at that day's price. (Subtract the price for a buy and add it for a sale; it needs 64 bits.)
