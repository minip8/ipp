**Approaches**
- Expected: a list of matchers in order of priority. Each takes the box and the open orders and returns an order or nothing; the first answer wins. Scanning all orders for each box is fine at this size.
- `exact` and `close` are both a minimum over a filtered list: key `day`, and key `(day, difference)`. The first minimum is also the one listed first.
- The point is rule precedence and clear code. Ask for a test of each rule, and of each pair of rules that could both apply.

**How it is built up in an interview**
1. The note names the order; print the result in a fixed format.
2. No usable note: the exact count, earliest due.
3. Counts within a tolerance, with the difference in the output. An exact count still wins.

**Common wrong turns**
- Folding `exact` into `close` with a difference of 0. An earlier due order within the slack then beats the exact one.
- `code in note` on the whole string: `Q7` is found inside `Q70`.
- Giving up, or reporting `none`, when the note names an order that is closed or unknown. The next rule must still run.
- Looping over orders and then over words: that gives the first listed order, not the first word of the note.
- Comparing days or counts as strings (`"9"` after `"12"`).
- For `close`, sorting by difference first. The due day comes first.
- Printing an absolute difference, or `+12`.

**Hint ladder**
1. Write one function per rule. What does each need, and what does it return?
2. When can two rules both find an order, and which one should win?
3. For one rule, what makes one order better than another? Put it in a sort key.

**Follow-ups**
- 10^5 boxes and orders. (Maps from code and from count to orders, with a heap for each count. `close` needs a range query for the earliest day.)
- One box holds several orders, or one order arrives in several boxes.
- A new rule is added every month. How would you organise the code and its tests?
- Two people scan boxes at the same time. How do you keep an order from being closed twice?
