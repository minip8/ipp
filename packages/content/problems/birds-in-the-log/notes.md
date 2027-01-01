**Approaches**
- Try every name at every word of the log: right, but with 10^4 names and tens of thousands of words it is too slow.
- Expected: a trie whose edges are whole words. Every node that ends a name holds its code. From each position walk down as far as the log allows and remember the last node that ended a name. At most 8 steps per position, whatever the number of names.
- Equally good: a hash map from the full name to its code. At each position try 8 words, then 7, and so on. It hashes longer strings, but it is less code. A set of first words avoids most of the tries.

**Common wrong turns**
- Searching for the name as text (`log.find(name)`): finds `owl` in `fowl`, and misses `barn  owl` and `barn-owl`, which the rules count as two neighbouring words.
- Stopping at the first name that fits. The longest one wins, so the walk must go on.
- The opposite: following a longer name that breaks off, and then reporting nothing. With `red` and `red necked grebe`, the log `red necked stint` still contains `red`. Remember the last complete name.
- After such a walk, continuing behind the words that were looked at. Only the words of the name taken are used: in `red necked stint` go on at `necked`.
- Removing duplicates by name. Two names can share a code.
- Returning the codes in the order of the input list. Here the order is that of the log.

**Hint ladder**
1. What should the log and the names look like before you compare anything?
2. You stand on one word of the log. Which names could start here, and how do you avoid looking at all of them?
3. You have matched `red` and the next word is `necked`. What do you have to keep in mind while you look further?

**Follow-ups**
- Return the codes in the order of `names` instead. (Collect the codes seen in a set, then walk through `codes` and skip repeats.)
- Millions of names and a stream of logs. (Build the trie once and share it read-only. Replace words by integer ids to save memory; a word without an id ends every walk.)
- Report every name that occurs, also inside longer ones. (Drop the rule about used words and record every end on the walk. Aho-Corasick over words removes the repeated walks; it matters when names are long.)
- Plurals and spelling mistakes. (Normalise words before the lookup, or add the common variants as extra names. Discuss false matches: a short name such as `tit` or `ruff` is also an ordinary word.)
- Should punctuation between two words stop a name? (A full stop probably should. Keep a separator mark in the word list, which no name contains.)
