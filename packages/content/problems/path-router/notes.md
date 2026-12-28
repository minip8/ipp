**Approaches**
- Try every pattern and keep the best: O(patterns * segments) per request. A fair start; the order of precedence still has to be right.
- Expected: a trie with one level per segment. Every node has a map of literal children and at most one placeholder child. `find` tries the literal child first and falls back to the placeholder child if nothing below the literal one matches. The first match found is the best one.
- Names belong to the pattern, not to the node: `/a/{x}/b` and `/a/{y}/c` share a node. Keep the list of names at the end of the pattern and collect only the texts on the way down.

**Common wrong turns**
- No way back: with `/shops/new` and `/shops/{shop}/menu`, the path `/shops/new/menu` enters `new` and gets stuck.
- Collected texts that are not taken off again when going back.
- One placeholder child per name. Then `/a/{x}` and `/a/{y}` are both accepted, and the winner depends on the order.
- Treating a node as a match although no pattern ends there.
- Putting `{` in the same map as the literals. It works here, but a request with that text would match by accident; ask about it.
- Splitting `/` into one empty segment.

**Hint ladder**
1. Many patterns start with the same segments. How can you share that work?
2. At one node, which children can match the next segment, and which do you try first?
3. The literal child leads nowhere. What now?

**Follow-ups**
- How slow can one `find` get? Up to 2^segments nodes if the table is built for it, but never more than the table has. Can you search level by level instead?
- A wildcard for the whole rest of the path, such as `/files/*`.
- Methods such as GET and POST; "found, but not with this method".
- Many readers while patterns are being added.
- Placeholders with types, such as `{id:int}`.
