**Approaches**
- Keep the last 200 keys and compare their end with every move on each press. Right, and a good first version, but it costs at least one comparison per move and press.
- Expected: a trie of the sequences written **backwards**. On a press, walk from the root along the keys from newest to oldest and collect every name on the way, until there is no child. That gives the moves shortest first, and costs at most the longest sequence per press, however many moves there are.
- Also good: a hash map from sequence to name and the set of lengths in use; look up the last `n` keys for each length. Simple, but it copies up to every length on each press.

**Common wrong turns**
- Following a forward trie with one position and going back to the root on a mismatch. With `UUD`, the keys `UUUD` are missed. One position per move has the same fault.
- A list of all partial matches in a forward trie works while the moves are fixed, but knows nothing about keys pressed before a move was added.
- Clearing the keys after a completed move.
- Cutting the history to the longest move so far: a longer one can be added later. The limit of 200 is what makes a bounded history safe.
- Stopping at the first name found. A longer move can end on the same press.
- `replay` with a history of its own.

**Hint ladder**
1. At a press, which part of the history can matter?
2. All candidates end at this key. From which side should you compare?
3. Many moves end in the same few keys. How can you compare those only once?

**Follow-ups**
- Constant work per key, however long the moves are. If all moves are known before the first press, build an Aho-Corasick automaton: a forward trie in which each node has a link to the longest proper suffix that is also in the trie. A press moves to one next state; the full table for six keys makes that one lookup. A second link, to the next suffix that is a complete move, lists the matches without visiting other nodes. Adding moves during play means building it again, or keeping new moves in a small second structure.
- A move must be finished within some time. Store the time of each press; on a match, compare the times of its first and last key.
- Other keys may come between the keys of a move (a subsequence of everything pressed). Keep for each move the next key it waits for and group the moves by that key, so a press touches only the moves it advances.
- Removing a move: clear the name, and delete nodes that have neither a name nor children.
