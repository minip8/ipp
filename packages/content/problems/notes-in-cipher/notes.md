**Approaches**
- Recursion: read the text, then call yourself for every `[` until the `]`. It is right and short, but 10^4 open notes overflow Python's default recursion limit, and may overflow a small C++ stack.
- Expected: turn the key around once (written letter -> original letter), then one pass with an explicit stack of the numbers of the open notes. At `[`, the parent is the top of the stack; add a new row and push its number. At `]`, pop. Any other character is decoded and goes to the text of the newest note. O(length).

**How it is built up in an interview**
1. Decode a plain sentence.
2. Read the tree without the cipher.
3. Both together, and then very deep notes.

**Common wrong turns**
- Using the key in the wrong direction. `key[c - 'a']` enciphers; reading needs the position of the letter in the key. With a key that only swaps pairs of letters both give the same result, so such an example hides the mistake.
- Searching the key for every letter: at most 26 steps, so it passes, but the table is as easy to write.
- Taking the previous note as the parent. After a `]` the parent is further up.
- Skipping empty notes, or trimming spaces.
- Cutting the page into substrings at every level: O(length * depth).

**Hint ladder**
1. You read a written `q`. How do you find out what it stood for, without searching each time?
2. When a `[` comes, which note is the new one below?
3. And which one after a `]`?

**Follow-ups**
- Return real nodes with children instead of rows. (The stack then holds the nodes; releasing a very deep tree recursively can overflow the stack as well.)
- Write the page from the rows. (The notes come in page order: before note `i`, close open notes until its parent is on top.)
- The page may be damaged: report the position of the first bracket that cannot be right. (A `]` with nothing open, or a `[` after the outermost note was closed. Notes still open at the end are found only there.)
- The page arrives in pieces over a network. (The stack and the unfinished text are all the state there is.)
