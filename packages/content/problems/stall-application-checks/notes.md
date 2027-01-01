**Approach**
- Split and trim once, then run an ordered list of small checks; the first one that fails names the result. Each part of the interview is then one more entry in the list. Linear in the text, times the number of banned phrases.
- For the name rule: put the words of the other three fields in a set, count the name's words found in it, and compare `2 * found >= words`.

**How it is built up in an interview**
1. Only the `blank` rule, with a plain pass or fail.
2. The length of the tagline.
3. Banned phrases.
4. The words of the name.
5. The word of the first broken rule in place of pass or fail. A candidate with one long boolean expression has to rewrite it here.

**Common wrong turns**
- Measuring or testing a field before trimming it: a field of spaces is blank.
- A split that drops trailing empty fields, so `a,b,c,` seems to have three.
- Lower-casing the text but not the banned phrases.
- Looking for name words as substrings: `art` is not a word of `party`. Banned phrases are the other way round.
- Splitting words on spaces only, so `workshop.` and `workshop` differ.
- Integer division in "at least half": one match out of three is not enough, though `3 / 2` is 1.

**Hint ladder**
1. What would you change to add a fifth rule?
2. Can every rule have the same shape: the fields go in, yes or no comes out?
3. Which rule needs the text cut into words, and which needs it whole?

**Follow-ups**
- Quoted fields that contain commas: use a CSV parser, or a small state machine; splitting no longer works.
- Report every broken rule, not only the first: run the whole list and collect.
- Banned phrases should match whole words only: compare runs of words, so `art` no longer blocks `party`.
- Thousands of banned phrases: Aho-Corasick finds them all in one pass over the text.
