**Approaches**
- Expected: parse the lines into a tree, then make one walk down with two things in hand.
  - **Pending conditions.** A filter adds its conditions to the end of the list and disappears. A project passes the list on. At a join each condition goes to the side that has all its columns; those that use both sides stay, in a filter above the join. At a scan everything left is placed.
  - **Needed columns.** At the top these are all columns of the result. A project keeps the ones in the set. A filter that is placed adds its columns, and a join adds both keys, before the set is split between the sides.
- Two walks, conditions first and columns second, are just as good and easier to explain. The order matters: the needed columns depend on where the conditions end up.
- Rewriting step by step (swap a filter with the node below it when that is legal, until nothing changes) gives the same plan but does much more work.

**Say it openly or let them find it**
In the reported interview the rewrites are not named: the candidate gets a plan and is asked to make it cheaper. The statement here fixes the form of the answer so that it can be checked. To run it the other way, show only the table of node kinds and the example plan, and ask what is wasteful.

**Common wrong turns**
- Working out the needed columns from the old plan: a project then keeps a column that only a condition from above it needed, although that condition is now below.
- Forgetting the join keys, or the columns of a condition that stays above a join.
- Treating the whole filter line as one unit, so that one two-sided condition keeps the others up.
- Pushing a condition to a side that has only one of its two columns.
- Taking a number for a column, or not noticing that the third word of a condition can be a column.
- Losing the order of the conditions when filters from several lines meet.

**Hint ladder**
1. Which rows and which columns are carried up in the example, only to be thrown away?
2. Take one condition. What decides how far down it can go past each kind of node?
3. If a node knew which columns are wanted from it, what would it ask from the nodes below?
4. Which of the two rewrites has to come first?

**Follow-ups**
- Show that the result is the same: write a small interpreter for plans, run the old and the new one on random tables, and compare. The tests were checked this way.
- Left outer joins. A condition in a filter above the join that uses only the left side can still go down to the left. One that uses only the right side cannot simply move: below the join, a left row whose matches all fail it would come out with empty values instead of being dropped. If the condition can never hold for an empty value, which is so for all comparisons here under the rules of SQL, the join can first be turned into an inner join, and then it can move.
- Computed columns, such as `total = price * count` in a project. A condition on `total` can go below only after replacing `total` by its formula; that is unwise if the formula is expensive, and wrong if it can give another value the second time, like a random number.
- From `guest = holder` and `guest < 50` follows `holder < 50`. When is the extra condition worth it?
- Which side of a join should be read into memory, and in which order should several joins be done? Now sizes matter, not only rules.
