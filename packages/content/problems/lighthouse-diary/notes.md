**Approaches**
- Eight branches, one for each combination of switches: works, but every new switch doubles them.
- Expected: one question per line, built from independent steps. Lower both sides if `anyCase`; compare with `==` if `wholeLine`, else look for the text; keep the line if the result differs from `leaveOut`. With the library search this is close to linear in the size of the diary.

There is no algorithm to find here. Look at how the candidate asks about open points (empty text, wildcards, which lines are returned) and whether the switches stay independent in the code.

**Common wrong turns**
- Returning the lowered line instead of the original.
- Lowering only the text, or only the line.
- Lowering `text` again for every line: harmless here, but worth a remark.
- `wholeLine` as "starts with and ends with the text": `ababa` does both for `aba` and is not equal to it.
- Passing `text` to a regular expression without escaping: `no.` would then match `now`.
- Applying `leaveOut` before `wholeLine`, which gives "contains no such text" instead of "is not equal to the text".
- An empty text is in every line, so with `wholeLine` only empty lines match.

**Hint ladder**
1. Forget two of the switches. What does the function look like with only one?
2. Which of the switches changes what you compare, which how you compare, and which what you do with the result?
3. Can you get one yes or no per line before looking at `leaveOut`?

**Follow-ups**
- Three booleans in a row are easy to mix up at the call. What would you offer instead? (An options object or named arguments.)
- Return line numbers, or some lines of context around each match without repeating a line when contexts overlap.
- The diary does not fit in memory. (Read it line by line and hand out matches as they are found; nothing else has to be kept.)
- Search for several texts at once. (Any of them may match; for many texts, Aho-Corasick reads each line once.)
- Letters beyond ASCII: lowering can change the length of a string, and some languages have their own rules. (Use case folding from a library.)
