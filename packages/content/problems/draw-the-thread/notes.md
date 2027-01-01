**Approaches**
- Searching the whole list for the replies to each post works but is O(n^2).
- Expected: collect all ids first, then group the posts by parent, with unknown parents grouped under 0. Sort the posts by `(time, id)` once before grouping, and every group is in order. Then walk depth first and carry the prefix: a post draws `prefix + connector + name` and passes `prefix + ("    " or "|   ")` on to its replies. O(n log n) plus the size of the output.

**How it is built up in an interview**
1. Build the tree: which posts are at the top, and who replies to whom, in order.
2. Draw it. Indentation only at first, then the connectors.

**Common wrong turns**
- Linking a post to its parent while reading: the parent may come later in the list.
- Sorting by time and then assuming that parents come before their replies.
- Deciding that a parent is missing before all ids are known.
- Working out a prefix from the depth alone. It depends on whether each post on the way down was a last reply.
- Passing the connector itself down as the prefix, or giving posts at the top level a connector.
- Keying by author: one author writes several posts.

**Hint ladder**
1. Which lookup do you need while drawing, and what must be read before you can build it?
2. Draw three levels by hand. What decides whether a column holds a bar or a space?
3. What could a post hand down to its replies, so that they need not look up at their ancestors?

**Follow-ups**
- Draw only the part below one post. (Start the walk there with an empty prefix.)
- Report bad input: an id used twice, replies to missing posts, cycles. (Posts in or below a cycle are never reached from the top, so they are the ones the walk did not visit.)
- A chain of 10^5 replies. (Use an explicit stack; the prefixes alone then make the output quadratic, so fold deep levels.)
- New posts arrive while the tree is on screen. Which lines change? (The new line, and when it becomes the last reply of its parent, also the lines from the reply that was last until now to the end of everything below it.)
- Show the number of posts below each post next to its name. (Count on the way back up, before drawing.)
