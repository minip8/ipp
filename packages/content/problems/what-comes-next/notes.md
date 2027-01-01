**Approaches**
- Counting all successors at each query, or sorting them at each query, is right but slow for a word with thousands of successors.
- Expected: a map from word to successor counts. After learning, sort the successors of every word once by `(-count, name)` and store the running totals of the counts. Then `predict` is the first entry, `top` is a prefix, and `sample` is a binary search for the first running total greater than `r % total`. Learning costs O(W log W) for W words, `predict` O(1), `top` O(k), `sample` O(log successors), plus hashing the word.

**How it is built up in an interview**
1. `predict` only, by scanning the counts.
2. Make `predict` O(1): store the best successor.
3. The top k.
4. A random successor in proportion to its count.

**Common wrong turns**
- Joining all sentences, which invents pairs across a sentence end.
- Storing every successor as often as it was seen and picking by index. This is right and O(1), but takes memory for every sighting; a fair first answer.
- `lower_bound` instead of `upper_bound` on the running totals: index 2 with totals `[2, 3]` belongs to the second successor.
- `counts[word]` on a missing word, which inserts it into the map (C++ `operator[]`, Python `defaultdict`) or throws.
- Dividing by a total of 0 for a word without successors.

**Hint ladder**
1. What do you need to know about one word to answer all three queries?
2. The sentences never change after the constructor. What can be done once?
3. Lay the successors out on a line, each as long as its count. How do you find who owns position `r`?

**Follow-ups**
- Learning goes on between queries. (A count only grows, and only one successor changes at a time, so compare it with the stored best: `predict` stays O(1). For the top k keep a short sorted list per word. For sampling use a Fenwick tree over the counts.)
- Sample in O(1). (An alias table, built in linear time; it must be rebuilt when counts change.)
- Two words of context instead of one. What gets worse? (Many more keys, and most pairs are seen once or never; fall back to one word when the pair is unknown.)
- Is `r % total` fair? (Only nearly, unless the number of possible `r` is a multiple of `total`. Draw again when `r` lands in the incomplete last group.)
- The counts do not fit on one machine. (Split by the first word; keep only the best successors of each.)
