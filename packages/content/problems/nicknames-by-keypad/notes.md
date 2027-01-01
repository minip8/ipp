**Approaches**
- Write out every letter combination for the digits and look each one up: 3 or 4 letters per key, so 15 digits give at least 3^15, about 14 million, and up to 4^15, about a billion.
- Compare the digits with every nickname on each call: O(total letters) per call. Fine for one call, too slow for many.
- Expected: turn it around. Each nickname has exactly one digit string, so build a map from digit string to the nicknames that have it. Building is O(total letters); a call costs the length of the digits plus the size of the answer.

**Common wrong turns**
- Starting from the classic "all letter combinations" problem out of habit. The phone book is the smaller side.
- Assuming three letters per key, for example with `(letter - 'a') / 3 + 2`. Keys 7 and 9 have four.
- Keeping one nickname per digit string, so that the later one replaces the earlier.
- A trie of letters, walked along all letters of each key. It works and prunes well, but is more code than needed for whole words.
- In C++, `map[digits]` in `find` adds an empty entry for every miss. Besides the memory, this makes `find` a write, which matters for the thread follow-up.

**Hint ladder**
1. How many digit strings can one nickname have?
2. What could you work out once, before the first call?
3. What would you look up, and what would you store under it?

**Follow-ups**
- Many threads call `find`. (If nothing changes the map after it is built, and the building happens before the threads can see it, reading needs no lock.)
- The phone book is replaced now and then while threads are reading. (Build a complete new index on the side, then swap one atomic shared pointer to it. A reader takes the pointer once per call and uses that index to the end; the old one is freed when its last reader is done. Changing the live map in place would need a read-write lock.)
- Finding is slow and somebody adds a shared cache of results. What can go wrong? (The cache itself needs a lock, or one lock per part of it, and it needs a size limit. A result worked out from the old phone book can be stored after the swap, so keep the cache inside the index object, or put a version in the key.)
- Show suggestions while the user is still typing. (A trie over digits, or the digit strings sorted and a binary search for the prefix.)
