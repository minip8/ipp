Find every group of files on a disk that have exactly the same contents. Implement `findTwins(listDir, sizeOf, readAt)`. The disk can only be reached through these three functions:

- `listDir(dir)` returns the names in a directory, in no particular order. The top directory is `"/"`. A name ending in `/` is a directory and a name ending in `@` is a symbolic link; every other name is a file. Appending a name to `dir` gives its full path: `"/"` and `"photos/"` give `"/photos/"`, which you can list in turn.
- `sizeOf(path)` returns the size of a file in characters, or `-1` if the file cannot be opened.
- `readAt(path, offset)` returns the next **1,000** characters of a file from position `offset` (from 0 to the size), or fewer if the file ends before that.

**Rules**

- Ignore symbolic links: do not follow them or report them.
- Ignore files that cannot be opened.
- Empty files all have the same contents.
- Return only groups of two or more files. Sort the full paths in each group, and sort the groups by their first path. Compare paths character by character, by ASCII code.

Reading is slow, so `readAt` may be called at most **20,000 times** in a test. Some files have up to `10^9` characters, so reading every file to its end will not do. Going over the limit, reading a file that cannot be opened, or using a path that does not exist stops the test with an error.

**Example**

```
/notes.txt          "buy milk"
/old/               a directory
/old/list.txt       "buy milk"
/old/plan.txt       "buy rice"
/old/latest@        a symbolic link

answer = [["/notes.txt", "/old/list.txt"]]
```

The samples show the disk as rows `[path, text, size, changed]`, but your function receives only the three functions. A file's contents are `text` repeated up to `size` characters, with the character at position `changed` replaced by `#` (`-1` means no change). A `size` of `-1` marks a file that cannot be opened. Rows for directories and links use only the path.

**Constraints**

- At most `2000` files, directories and links; paths have at most `100` characters
- Paths are made of letters, digits, `.`, `_`, `-` and `/`, plus the `@` that ends a link
