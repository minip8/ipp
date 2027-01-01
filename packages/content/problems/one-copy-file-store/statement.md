Many files on a backup server are equal. Build a store that keeps each different content only once, however many paths have it.

- `FileStore()` starts empty.
- `write(path, data)` stores `data` under `path` and returns how many **checksums** had to be computed (see below). If `path` already exists, its old file is removed first, exactly as by `remove(path)`.
- `read(path)` returns the data stored under `path`, or an empty string if there is no such file.
- `remove(path)` deletes the file and returns `true`, or returns `false` if there is no such file. When no path has a content any more, its copy is deleted, together with its checksum.
- `copies()` returns the number of copies now in the store.

To find an equal content, use this checksum: start with `h = 0`, and for each character from left to right set `h = (h * 31 + code) mod 1000000007`, where `code` is its ASCII code. Equal contents have equal checksums, but **different contents can have the same one**: `Aa` and `BB` both give 2112.

Checksums are expensive in this system, so `write` computes one only when it could matter:

- If no copy in the store has the same length as `data`, nothing is computed.
- Otherwise it computes the checksum of `data`, and of every copy of that length whose checksum is not known yet.

A computed checksum stays known for as long as its copy exists. If `data` becomes a new copy, its checksum is known if this `write` computed it.

**Example**

```
write("/a", "rain")   -> 0    nothing else has length 4
write("/b", "snow")   -> 2    "snow" and "rain"
write("/c", "rain")   -> 1    only the new data: the other two are known
copies()              -> 2
write("/a", "hail")   -> 1    "rain" stays, because /c has it
copies()              -> 3
remove("/c")          -> true
copies()              -> 2    now nobody has "rain"
read("/c")            -> ""
```

**Constraints**

- At most `10^4` calls
- `1 <= path.length <= 50`, `1 <= data.length <= 10^5`, all printable ASCII
- The lengths of `data` in all calls of `write` add up to at most `2 * 10^5`.
