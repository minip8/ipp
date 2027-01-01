In the interviews any shortest repair was accepted. The rule about keeping the earlier parenthesis is there so that each test has one answer. Tell the candidate so if they ask why it exists.

**Approaches**
- Trying every set of parentheses to remove is exponential.
- Expected: two passes, O(n) time.
  1. Left to right with the number of open `(`. A `)` that comes when nothing is open must go. Count the `)` that are kept.
  2. Left to right again over what is left: keep the first `(` up to that count and drop all later ones.
- A stack of positions finds the same number of removals, but it leaves the unpaired `(` marked, and those may be the earlier ones. In the example it would remove the `(` before `and`. It solves the "any answer" version as it stands; for the rule here only the number of `(` to drop is useful.

**Why it is right**
- When a `)` comes and nothing is open, the text up to there has more `)` than `(`, so every repair removes a `)` from it. Keeping all earlier ones and dropping this one is the best choice under the rule.
- After pass 1 no beginning of the text has more `)` than `(`, and only the surplus of `(` has to go. Keep the first `C` of them, where `C` is the number of `)`. At any point either no `(` has been dropped yet and nothing has changed, or all `C` are behind us and at most `C` `)` have been seen. So every `)` still finds its partner.

**Common wrong turns**
- Only comparing the totals of `(` and `)`: `)(` has one of each and both must go.
- Doing pass 2 from right to left, as the well-known solution does. It removes just as few but drops the earlier `(`.
- Removing characters from the middle of a string one at a time: O(n^2). Collect the kept characters and join them once.

**Hint ladder**
1. Read from the left. When do you know for sure that a parenthesis cannot stay?
2. What can still be wrong when you reach the end?
3. You know how many `(` are too many. Which of them can go without breaking a pair that comes later?

**Follow-ups**
- Return only how many parentheses must be added to make the message match. (One pass: count each `)` with nothing open, plus what is still open at the end. It is the same number as the fewest removals.)
- Use O(1) extra space in a language with mutable strings. (Both passes can write the kept characters over the front of the same string.)
- Several kinds of brackets, `()`, `[]` and `{}`, which may not cross. (Counters no longer do: for `([)]` you must choose which pair to keep. The fewest removals come from an interval DP in O(n^3).)
- Return all shortest repairs. (Backtracking with the numbers of `(` and `)` to remove known beforehand, skipping equal neighbours.)
