**Approaches**
- Expected: a recursive `expand` that scans once and appends to a buffer. For a name, expand its value first. Keep three states per name during one call: not seen, being expanded, done (with its result). Meeting a name that is being expanded is a cycle.
- Remembering finished names matters: with `a = %b%%b%`-style doubling, or many references to one name, the same value is otherwise expanded again and again.

**Common wrong turns**
- Replacing in a loop until nothing changes: never ends on a cycle, and re-reads text that came out of a value (`100%%` followed by a name would be read as a reference).
- Calling every repeated name a cycle: two uses side by side are fine. Only a name on the current chain counts.
- Keeping expansions between calls: a later `set` makes them wrong.
- Not resetting the "being expanded" mark on the way out.
- `%%%a%`: a literal percent sign, then a reference.

**Hint ladder**
1. Write the scan for text without nesting first. What are the three cases at a percent sign?
2. What do you need to know about a name when you meet it inside its own value?
3. What happens to your running time if a value is used a thousand times?

**Follow-ups**
- Report the cycle's names, or a line and column.
- The same few templates are expanded millions of times. (Parse each value once into literal and name parts; invalidate dependents on `set`.)
- Default values: `%name:default%`.
