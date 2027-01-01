**Approaches**
- Expected: write the length in front of every string, for example `4:name3:Ada`. The reader takes digits up to the first `:`, then exactly that many characters without looking at them. Nothing in the data can confuse it, because it is never searched. O(total length).
- A fixed-width length, such as four bytes, needs no `:` at all.
- Escaping: put a backslash before every separator and every backslash. It works, but the reader has to go character by character, and plain splitting is wrong. The saved string can grow to twice the size.

**Common wrong turns**
- A "rare" separator such as `|~|`. Any character may occur, so any separator may too. Ask for an input that breaks it.
- Escaping the separator but not the escape character: a value that ends in a backslash swallows the separator.
- Splitting the whole saved string at `:`. Only the first `:` after a length means something.
- An empty map and a map with one empty key and an empty value giving the same string.
- Keeping the map in the object and returning it from `load`. The object that loads is a new one.
- In Python, cutting the front off the rest of the string for every entry, `rest = rest[n:]`, copies it each time. Keep a position instead.

**Hint ladder**
1. Join everything with commas. Which map does that break?
2. The reader has to know where a string ends. Do you have to mark the end, or can you tell it beforehand?
3. Where does the length itself end?

**Follow-ups**
- Real text instead of ASCII: is the length in characters or in bytes? Encode to UTF-8 first and count bytes, and the reader does the same. Counting characters on one side and bytes on the other breaks at the first `é`.
- Save to a remote store that only takes pieces of at most 1 MB. Cut the string anywhere, also in the middle of a length, and join the pieces before reading. Name the pieces by number, and write a small index entry with their count **last**, so that a save that stopped half way is not taken for a complete one.
- Notice damage: put the total length and a checksum in front. The length finds a string that was cut off, and the checksum finds changed characters. What should `load` do then?
- Change the format next year: start with a version number from the first day.
- The map is too large for memory: write and read entry by entry through a stream. What does a length prefix give you there? (You can skip a value without reading it.)
- Write only what changed: append each change to a log and sometimes save the whole map.
