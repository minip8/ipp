**Approaches**
- Follow each `=k` back until a name is reached: right, but O(n^2) when every order points to the one before it.
- Expected: go through the book once and store, for every order, the drink it stands for. Since `k < i`, the drink of order `k` is already known when order `i` is read, so one lookup is enough however long the chain is. O(n) time and memory, with a hash map from name to place on the menu.

**Common wrong turns**
- Adding order `k`'s count, or looking up the text of order `k` once: that text may be another `=` entry.
- A recursive lookup with a cache is O(n) too, but called on the last order first it can go 10^5 calls deep.
- Off by one: orders are numbered from 1.
- Reading only one digit after `=`.
- Leaving out drinks with count 0, or returning the counts in order of first appearance.

**Hint ladder**
1. What does `=7` mean if order 7 is `=3`?
2. When you reach order `i`, what could you already know about all orders before it?
3. What would you store for each order so that `=k` takes a single step?

**Follow-ups**
- `=k` may also point to a later order. (Now there can be circles. Follow each chain with a marker for "being looked up"; meeting that marker again means a circle. Still O(n).)
- Customers change an order while the book is open, and every order that refers to it changes too. (The references form trees with a named drink at each root. Changing one order moves it and everything below it to the new drink, so the two counts change by the size of that subtree.)
- The book never ends, and references go back at most 1000 orders. (Keep only the last 1000 drinks in a ring buffer, plus the counts.)
- A new entry `=j-k` repeats all orders from `j` to `k`. (One entry then stands for a list. Store its counts per drink, not the list: the length can double at every step.)
