**Approaches**
- For each supported language go over all entries and keep the most specific: right, O(supported * entries).
- Expected: parse the entries into a map `target -> (weight, position)`. For each supported language look up its full text, then the part before `-`, then `*`; the first hit decides. Sort by `(-weight, position)` with a stable sort. O(n log n).

**How it is built up in an interview**
1. Exact entries only, in the user's order.
2. A bare language stands for all of its regions.
3. `*` stands for whatever is left.
4. Weights, with 0 meaning "last" rather than "never".

The candidate is expected to write the tests. Ask for them after each part, and watch whether part 4 needs a rewrite of parts 1 to 3.

**Common wrong turns**
- Going over the entries and adding all that match, skipping what is already there. This works for parts 1 to 3 only if specific entries come first, and it breaks in part 4: in `fr, fr-CA;q=0`, the later entry decides about `fr-CA`.
- Taking the highest weight among the matching entries.
- Matching by `startswith("fr")`: `fr` must not match `fro-BE`.
- Letting `fr-CA` match a supported `fr`.
- Dropping weight 0, or treating it as a missing weight (`q or 1`).
- Not removing the space after the comma.

**Hint ladder**
1. Turn the question around: for one supported language, which entry decides?
2. In what order do you look for that entry?
3. Once each language has a weight and a position, what is left to do?

**Follow-ups**
- Header names and tags do not depend on upper and lower case. Where do you normalise?
- Bad input: an unknown parameter, `q=abc`, an empty entry, the same target twice.
- Longer tags such as `zh-Hant-TW`: generalise "most specific".
- The website must always answer with something. What if the list is empty, or has only languages with weight 0?
