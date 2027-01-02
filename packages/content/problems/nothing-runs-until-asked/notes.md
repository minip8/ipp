**What this is testing**
Reading code that somebody else wrote, and building on it. Give the candidate five minutes with the library and ask questions before any code is written:
- What happens in `orders.where(f)`? Nothing but a new `Query` with one more step; `f` is not called.
- When is `f` called? Inside `mapping` or `fold`, once for each row that reaches the step, and again in every later run.
- Does a row pass all steps before the next row is read? Yes. Nothing is stored between steps.

**Approaches**
- `limit`: a new kind of step. The number of rows still allowed belongs to one **run**, so it is made in `run` and not kept in the query. When a counter reaches 0, the row finishes its steps and the loop ends before it asks for another row. A limit of 0 is checked before the first row.
- Ending the run with an exception that `run` catches works too.
- `group`: a fold whose result is a map of lists. `totals`: `where` and a fold. `cancelled`: `where`, `limit`, fold.

**Common wrong turns**
- `limit` as a `where` with a counter inside. The result is right once. The second run finds the counter used up, and nothing stops early.
- Testing the counter at the top of the loop, after the next row was already read: one row too many.
- Ending the run without taking the last row through the steps behind the limit, or returning it although a later `where` drops it.
- `limit` changes the query it was called on, so other queries made from that one get the limit too.
- Only one limit for the whole query. `limit(7)`, `where`, `limit(2)` needs two counters.
- `totals` with `0` for a customer who only has cancelled orders.
- In C++, a fold function that takes the map by reference and returns a copy for every row: quadratic.

**Hint ladder**
1. Which function in the library reads the table? Who calls it?
2. Two runs of the same query must give the same rows. Where can a counter live?
3. How can a single row tell the loop that no more rows are needed?
4. What must a fold start with if its result is to be a map of lists?

**Follow-ups**
- Write `mapping` with `fold`. Write `group` with `mapping`: possible only because `valueOf` may append to a list on the side and return it. Which one is better style?
- The set of customers with at least one cancelled order; the largest order of each customer.
- A billion rows: which of these actions need memory for each row, and which only for each customer? What if the customers do not fit either?
- `sortBy` and `join`. Why can they not be plain steps like the others?
- Several machines each hold a part of the table. What must be true of a fold so that the partial results can be joined?
