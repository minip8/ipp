**What is being tested**
Clean code for a small command language: one place that decides whether a command is valid, one place that evaluates it. There is no algorithmic trick.

**Approach**
- A table is a map from column name to position, plus a list of rows. The tables are in a map by name.
- `create`, `insert`: check everything first, then change the state.
- `select`: turn the words after the table name into a list of `(position, operator, number)` once. If that fails, the answer is empty. Then scan the rows and keep those that pass all conditions.
- Time for a `select` is rows times conditions, plus the words of the command.

**A tidy way to read the conditions**
After the table name the words come in groups of four: a joining word, a column, an operator, a number. The joining word is `where` in the first group and `and` in all the others. So the number of remaining words must be a multiple of four, and no words at all is fine too. This handles columns called `and` or `where` without special care, which splitting the words at every `and` does not.

**Common wrong turns**
- Adding the row, or the table, before all checks are done.
- Looking up the column and parsing the number again for every row.
- A half-written condition at the end (`where age >`) that is skipped or crashes instead of making the whole `select` empty.
- Returning early with an empty list only when a row is looked at: an invalid condition after a false one is then never noticed. Here the result is the same, but only because no rows and an error look alike. Ask the candidate about it.
- Python: `int()` also accepts `+5`, `1_000` and spaces. Those characters cannot occur here, but the candidate should know. A lone `-` is not a number.
- Comparing the values as strings.
- Skipping the entry for an invalid `select`, which shifts all later answers.

**Hint ladder**
1. What do you need to keep for one table so that a column name leads to a value in a row?
2. Write down the words of a `select` with two conditions. What repeats?
3. Can you find every mistake in a command before you look at a single row?

**Follow-ups**
- Choose the columns to return (`select a b from T ...`). Resolve the names to positions once, then build each row from them.
- `or`, with `and` binding tighter: a list of groups, where a row passes if all conditions of some group hold. With brackets you need a small recursive parser and a tree.
- Make `=` on one column fast: a map from value to row positions in insertion order. Each insert then also updates the index. For several `=` conditions, start from the shortest list and check the rest.
- Ranges on one column: an ordered map from value to row positions. The rows come out in value order and must be sorted back into insertion order.
- Deletes and updates: what happens to the row positions in an index? Marking rows as deleted keeps positions stable; compact now and then.
- Report a useful error instead of an empty list. What would the return type look like?
