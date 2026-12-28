Build the engine of a spreadsheet. A cell holds a number or a formula, and a formula is a sum over other cells.

- `Sheet()` creates a sheet in which every cell is the number `0`.
- `setNumber(cell, value)` makes the cell a number, replacing what it held.
- `setFormula(cell, terms)` makes the cell the sum of `terms`, replacing what it held. A term is a cell name such as `"B12"` or a whole number such as `"-5"`. The same cell may appear more than once and then counts that often.
  - If the formula would make any cell depend on itself, directly or through other cells, it returns `false` and the sheet **stays as it was**. Otherwise it returns `true`.
- `get(cell)` returns the cell's current value.

A formula always shows the current values of its cells: when a cell changes, so does everything that depends on it.

Reads are far more common than writes. `get` must take constant time, and a write should cost no more than the cells that depend on the written one and their formulas.

**Example**

```
setNumber("A1", 5)
setFormula("B1", ["A1", "A1", "3"])  -> true
get("B1")                            -> 13
setFormula("C1", ["B1", "A1"])       -> true
setNumber("A1", 1)
get("C1")                            -> 6       B1 is 5 now
setFormula("A1", ["C1"])             -> false   A1 -> C1 -> A1
get("A1")                            -> 1
```

**Constraints**

- A cell name is one uppercase letter and a number from 1 to 999, without leading zeros
- `1 <= terms.length <= 100`; numbers are between `-10^9` and `10^9`
- At most `10^5` calls; a chain of cells that depend on each other has at most 400 cells
- Every value is between `-10^15` and `10^15` at all times
