**Approaches**
- Find the partner of each `(` by scanning forward, then handle the inside the same way: right, but every character is read once per bag around it, so deep nesting makes it O(n^2).
- Recursive descent: one function per bag, one shared position. O(n), but 5 * 10^4 nested bags can overflow the call stack (Python stops at about 1000 by default).
- Expected: one pass with a stack of the bags that are open. `(` puts `#k` into the bag on top and opens bag `k`; `)` closes the top one; a thing goes into the top one. O(n).

The result is a flat table because nested lists of any depth have no type in C++. In an interview the candidate may return real nested lists; the stack is the same, holding references to the lists.

**What to ask the candidate to settle first**
- What do two commas in a row mean? (Here: nothing.)
- Is a space inside a word a separator? (Here: yes, `red hat` is two things.)
- What is returned for a bad text, and can it be told apart from an empty list? (Here `[]` is bad and `[[]]` is `()`.)

**Common wrong turns**
- Losing the thing that is being read when `)` or `(` follows at once, as in `(a(b)c)`.
- Adding an empty thing at each separator.
- Checking only that the counts of `(` and `)` are equal: `)(` passes.
- Accepting text after the backpack is closed: `(a) (b)`, `(a) b`, `(a),`.
- Numbering bags when they close instead of when they open.
- Splitting on commas first. It cuts through inner bags.

**Hint ladder**
1. Reading from left to right, what do you need to know to place the next word?
2. When a bag closes, which bag do you go back to?
3. Which structure gives you back the bag that was opened last?

**Follow-ups**
- The input is already a list of tokens, with one token for "indent" and one for "dedent". (The same stack without the reading of characters.)
- Each line carries a level, as in a bulleted list: `(0, a), (1, b), (1, c), (0, d)`. Build the nested lists. (Open or close bags until the depth equals the level; decide what a jump of two levels means.)
- Write the nested lists back as text. Do you get the same text? (Only up to separators.)
- Report the position of the first mistake. (A `)` or other character too many is found where it stands. A missing `)` is found at the end, and the stack holds the positions of the bags still open.)
- Things in quotes, which may contain commas and parentheses.
