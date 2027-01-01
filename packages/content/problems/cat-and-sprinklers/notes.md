**Key fact**
- The cat's own column is dry, or its square would be wet. So on the way up or down only wet **rows** can stop it, and on the way left or right only wet **columns**.

**Approach**
- Keep four borders: the nearest wet row above and below, the nearest wet column left and right. They start just outside the lawn, at `-1`, `rows`, `-1` and `cols`. Each sprinkler can move one vertical and one horizontal border closer.
- The steps in a direction are the distance to its border minus 1. Take the largest of the four.
- O(sprinklers) time, O(1) memory.

**Other approaches**
- Put the wet rows and wet columns in two hash sets and walk from the cat. Right, and good enough for a lawn with sides up to about 10^5, but too slow for sides of 10^9.
- Sort the wet rows and columns and use binary search: also fine, and better if there are many cats.

**Common wrong turns**
- Drawing the grid: up to 10^18 squares.
- Looking only at sprinklers in the cat's own row or column. There are none, and the ones elsewhere are what matters.
- Returning the distance to the wet square, which is one step too many.
- Forgetting the edge of the lawn when no sprinkler is in the way.
- Adding up opposite directions. The cat runs one way only.

**Hint ladder**
1. The cat runs up. Which squares does it cross, and what could make one of them wet?
2. Can a wet column ever stop a cat that runs up or down?
3. Which single wet row matters for running up?

**Follow-ups**
- Many cats on the same lawn: sort the different wet rows and columns once, then each cat needs two binary searches, O(log s).
- Sprinklers are switched on and off: count the sprinklers that are on in each row and column, and keep the rows and columns with a count above 0 in ordered sets.
- The cat may turn as often as it likes. It can then reach exactly the rectangle between the four borders, and the farthest square is a corner: `max(up, down) + max(left, right)` steps away.
- The cat does not mind crossing up to `k` wet squares: in each direction, the border is now the `(k+1)`-th nearest **different** wet row or column.
- A wall stops the water. What does a sprinkler wet then, and why does the key fact no longer hold?
