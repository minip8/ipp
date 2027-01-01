This is **beam search**, the usual way to get text out of a language model: totals are summed negative log-probabilities. As reported, the model is a function `next_log_probs(prefix)`. Here the next word depends only on the last one, so a table can stand in for it, but the solution should not rely on that: `cost` is looked up in one place.

**Approaches**
- List every possible text: exponential in `rounds`, and also wrong, because it finds texts that the rounds would have forgotten.
- Cheapest path from `start` to `end` (Dijkstra): wrong for the same reason. In the first example it finds `0 4 1`.
- Expected: simulate the rounds. Make all options `(total, draft, word)`, keep the `width` smallest, split them into finished and live. With `V` words that is O(rounds * width * V) options. A heap of size `width` or a partial sort picks the best without sorting all of them.
- Build the new text only for options that are kept, not for all `width * V`.

**A tie without comparing whole texts**
If the drafts stay in order of their words, comparing `(draft index, word)` is the same as comparing the texts: all drafts in a round are equally long and different. Comparing whole texts is fine too, only slower.

**Common wrong turns**
- Keeping the `width` best options **per draft** instead of over all drafts together.
- Extending finished texts, or taking finished texts out **before** choosing the `width` best. Here a text uses a place in the round in which it finishes, and none later.
- Returning as soon as the first text is finished: a longer one can still be cheaper.
- Changing a shared list of words: two options of the same draft need two copies.
- Reading `-1` as a cost, or `0` as "not possible".
- Multiplying probabilities instead of adding logarithms: long texts underflow to 0.

**Hint ladder**
1. Play the example by hand. What do you write down after each round?
2. What is the smallest thing that describes one option before you decide to keep it?
3. When does a finished text stop competing with the drafts?

**Follow-ups**
- When is it safe to stop early? (Costs are never negative, so a draft's total only grows. Once `width` texts are finished and the worst of the best `width` has a **lower** total than the best draft, nothing can change. With an equal total a draft could still win the tie through a step of cost 0.)
- Should a finished text keep its place? (A design choice. If it does, the number of live drafts shrinks by one with each finished text, and the search ends when all `width` are finished. Here the next round fills up again.)
- Why do short texts win, and what helps? (Each step adds cost. Divide the total by the length, or by a power of it. Then a longer text can have a better score than the draft it came from, so the early stop above is no longer safe: a draft with total `c` may still reach `c / longest length`.)
- `width = 1`? (Greedy decoding: always the cheapest next word.)
- Does a larger width always give a better best text? (No. A draft that looks good early can push out the one that the narrower search would have finished. It only becomes exact when nothing is ever forgotten.)
- The model is a neural network. (Call it once per round with all drafts as one batch. Keep the cached keys and values per draft, and after each round reorder them by the draft each kept text came from: one draft may be copied several times and another dropped.)
- Keep back pointers `(parent, word)` instead of copying texts, and read the words out at the end.
