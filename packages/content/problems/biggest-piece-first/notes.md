**Approaches**
- Try every piece at every position: right, but up to `text * pieces` comparisons.
- Hash map from piece to number, trying lengths from the longest down: O(n * L^2) character work with L the longest piece, since each slice is hashed. Fine for short pieces, and much better if only lengths that occur are tried.
- Expected: a trie. From the current position walk down as far as the text allows and remember the last node that ends a piece. When the walk stops, emit that piece and continue right after it. O(total piece length + n * L).

**How it is built up in an interview**
1. A small vocabulary: any correct greedy loop.
2. The vocabulary grows to 100,000 pieces and the text to a million characters. What is repeated at every position?

**Common wrong turns**
- Stopping at the first node that ends a piece: that is the shortest match.
- Stopping as soon as a node does not end a piece. With `a` and `abc`, the walk has to pass through `ab`.
- After a failed walk, continuing where the walk stopped instead of after the last complete piece. With `a`, `abcd` and the text `abcx`, the walk reads `abc`, but only `a` is used.
- Using dynamic programming for the fewest pieces. That is another question, and its answer differs.
- Using 0 for "no piece ends here", which is also the number of the first piece.
- Cutting the front off the text after each piece, which copies the rest every time.

**Hint ladder**
1. At one position, which pieces can you rule out after reading one character? After two?
2. Arrange the pieces so that reading a character rules out all the others at once.
3. During the walk, what do you have to remember in case a longer piece does not work out?

**Follow-ups**
- Is the cost really O(n)? (No. With pieces `a` and `aaa...ab`, and a text of only `a`, every walk goes to full depth and gains one character.)
- Make it linear. (Add failure links as in Aho-Corasick, and store on each node what to emit when the walk fails there. LinMaxMatch does this for WordPiece.)
- The text arrives in chunks. (A piece may cross the border: keep the unread part until the walk has failed or the text has ended.)
- Turn numbers back into text. What is lost? (Every `-1`. Real tokenizers keep a number for each single byte, so that nothing is.)
- Byte pair encoding is different: it applies learned merges in order of priority, and its result need not be the longest match.
- The trie is too big for memory. (Child arrays waste space; use a hash map per node, sorted edges, or a double-array trie.)
