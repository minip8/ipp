**How it is built up in an interview**
1. `unpack`: an index that reads two digits, takes that many characters and moves on.
2. `exact`: a hash set of the accepted codes, then a filter over the unpacked list.
3. `covered`: codes on the pass can be prefixes.

Each part should call the one before it. Ask the candidate to write a few tests of their own before moving on.

**Approaches to `covered`** (`P` codes on the pass, `S` accepted codes)
- For each code on the pass, test every accepted code with "starts with", and keep a set of those already listed. Right, and a good first version, but `P * S` tests.
- Expected, turned around: an accepted code is listed under the **first** code on the pass that is a prefix of it. Store the position of each code on the pass in a hash map, look up every prefix of the accepted code, and keep the smallest position. Put each accepted code into the list of that position, and join the lists. The work depends on the number of characters in `accepted`, not on `P * S`.
- A trie of the accepted codes: walk down with each code on the pass and collect everything below. The collected codes must be put back into the order of `accepted`. Nested codes on the pass (`P`, `PO`, `POO`) visit the same part again, unless a part that was already collected is marked.
- Sorted accepted codes: all codes with a given prefix are next to each other, so two binary searches find them. They also need sorting back.

**Common wrong turns**
- Splitting the string at digits: codes contain digits, and a code may begin with one (`"0342A"` is the code `42A`).
- Searching for codes inside the packed string (`"SKI" in packed`): it also finds text inside longer codes, or across the border of two codes.
- The prefix test the wrong way round: `POOL2` on the pass does not cover the accepted code `POOL`.
- The longest matching prefix instead of the first one on the pass. The order of the answer depends on it.
- Taking the order from a set or from a trie walk.

**Hint ladder**
1. After reading one code, where does the next one begin?
2. For one accepted code, how many different prefixes does it have?
3. If several codes on the pass cover it, which one decides its place in the answer?

**Follow-ups**
- The string comes from a damaged pass: the length is not two digits, is `00`, or is larger than what is left. Return an error with the position, and decide whether the codes read so far still count. What should the gate do?
- The same gate reads thousands of passes, each with a few codes. The hash map version goes through all accepted codes for every pass. A trie or a sorted list built once in the constructor is better then.
- Codes longer than 99 characters: a length with a variable number of digits needs an end mark or a length of its own.
- Write `pack`, and a test that `unpack(pack(codes))` gives `codes` back for random lists.
