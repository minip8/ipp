**Approaches**
- Try every route: three choices per stroke, exponential.
- Expected: go position by position and keep, for every lane, the number of ways to be there. `next[l] = ways[l-1] + ways[l] + ways[l+1]`. At a position with a gate, set every other lane to 0. O(lanes * length) time, O(lanes) space.
- Also fine: count the routes between each gate and the next one and multiply. Correct, but it needs the gates sorted and gives the same work in more code.

**Why setting lanes to 0 is enough**
A route is at exactly one lane at each position. Removing all routes that are elsewhere at the position of a gate leaves exactly those that pass through it, and later positions are built only from what is left.

**How it is built up in an interview**
1. Count all routes, first with a full table.
2. Keep one column instead of the table.
3. Add the gates. Ask what two gates at the same position mean.

**Common wrong turns**
- Updating the column in place: `ways[l-1]` is then already the new value. Use a second column, or keep the old value in a variable.
- Visiting the gates in the order given. They must be looked up by position.
- Keeping only one gate per position in a map: with two gates at one position the answer is 0, not the count for the last one.
- Forgetting gates at the first or last position. A gate in another lane than 0 there makes the answer 0.
- `lanes = 1` or `length = 1`: reading outside the column, or not counting the one route that takes no stroke.
- Leaving out the modulus, or adding three large values in 32 bits before reducing: three values below 10^9+7 can exceed a signed 32-bit integer.

**Hint ladder**
1. Where can the kayak have been one stroke earlier?
2. Which earlier numbers are still needed once a position is done?
3. Which routes should disappear at the position of a gate?

**Follow-ups**
- The gates must be passed in the order given. Each stroke goes forward, so only one order is possible: the answer is the same if the positions in the list increase, and 0 otherwise.
- At least one of the gates instead of all: count all routes, and subtract those that avoid every gate (set the lanes of the gates to 0, not the others).
- Rocks that must be avoided: set those lanes to 0.
- Few lanes and up to 10^18 positions: one stroke is a fixed `lanes x lanes` matrix. Raise it to the needed power between gates by repeated squaring.
- Which lanes matter at all? At position `p` only lanes up to `min(p, length - 1 - p)` can be on a route, which saves work on a wide river.
