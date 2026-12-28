**Approaches**
- Compute on read: `get` walks the formula. Right and short, but a read costs the whole tree below the cell, and more than that when cells are shared. A good first version.
- Expected: compute on write. Keep for each cell its formula, its value and the set of cells that **use** it. On a write:
  1. Collect everything that depends on the cell, directly or not (a search along "used by").
  2. If a term of the new formula is in that set, or is the cell itself, the formula is circular: stop before changing anything.
  3. Remove the cell from "used by" of its old terms, add it to that of the new ones.
  4. Recompute the collected cells in topological order, so that each is computed once, after its inputs.

**Common wrong turns**
- Pushing changes along the edges straight away, depth first. With shared inputs the same cell is recomputed once per path, which doubles at every layer, and it can see a half-updated state.
- Leaving old "used by" edges after an overwrite: wrong cycles are reported and needless cells recomputed. `setNumber` on a formula cell must remove them too.
- Removing old edges and only then finding the cycle, without putting them back.
- `A1 = A1`, the shortest cycle.
- A cell listed twice in one formula: a set for "used by" is fine, but the sum counts it twice.
- Checking for a cycle only by looking at whether the referenced cells are formulas now. A cycle can also be closed by overwriting a number.

**Hint ladder**
1. A1 changes. Which cells must be recomputed, and what must you store to find them?
2. Two of them depend on each other. In which order do you compute them?
3. How can that same search tell you that a new formula is circular?

**Follow-ups**
- Recompute lazily: a write only marks cells as dirty. When is that better?
- Ranges such as `SUM(A1:A500)` without 500 edges per formula.
- Parse real formulas with other operators; show an error value instead of refusing a cycle.
- Using only `get` and `setFormula`, sum an array of n numbers with formulas of at most two terms. How deep does the sheet get, and what does changing one number cost?
