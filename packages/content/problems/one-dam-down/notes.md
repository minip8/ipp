**How it is built up in an interview**
1. No dam is removed: one breadth-first search from all springs at once. The answer is the largest time over the fields.
2. At most one dam is removed.

**Approaches**
- Remove each dam in turn and search again: O(cells^2). Good to say first; too slow at 200 by 200.
- Expected: one search from all springs gives `s(x)`, the time at which water arrives at `x`, dams included as cells that can be reached but not left. One more search from each field `f` gives `d_f(x)` in the same way. With dam `x` gone, field `f` gets water at `min(s(f), s(x) + d_f(x))`: a shortest route uses the opened cell once or not at all. For each dam take the largest of these over the fields. O(fields * cells).

**Common wrong turns**
- A search over `(cell, dam already used?)`. It gives each field its own best dam, but one dam has to serve all fields. This is the trap of the question.
- Looking only for the best dam for the field that is last now. Another field can be the last one afterwards, and that one counts too.
- Trying only dams next to water and a field. Any dam on a shorter way counts.
- Mixing up "a field is dry now" with "a field stays dry": one dam may reach several dry fields.
- Naming a dam when it only ties with leaving all dams.

**Hint ladder**
1. Solve it without removing anything. How do you handle many springs?
2. Suppose dam `x` is gone. What does a route that uses `x` look like?
3. Which distances would you need to know to judge `x` without a new search?

**Follow-ups**
- Two dams may be removed. Why does the formula no longer do?
- Thousands of fields: the search per field is too much. What can you still say?
- The land changes while water spreads: a dam breaks at time `t`.
- Return the time at which each field gets water with the chosen dam gone.
