**Approaches**
- For each file, search the other list: right, O(n * m).
- Expected: put both lists in hash maps by path and go through the sorted union of the paths. O((n + m) log(n + m)).
- Sort both lists by path and walk through them with two pointers, as in a merge. The smaller path exists on one side only; equal paths are compared by hash. Same time, and the output is already in order. This is the version that works for huge lists.

**Common wrong turns**
- Sorting the finished lines. They then come out grouped by mark, not by path.
- Two pointers on lists that are not sorted yet, or stopping when one list ends and losing the rest of the other.
- Comparing sets of `(path, hash)` pairs only: a modified file shows up as both added and removed.
- Matching files by hash. Two paths can have the same contents.
- Comparing paths folder by folder or without regard to capitals. The order here is that of plain strings.

**Hint ladder**
1. What identifies a file, and what only describes it?
2. How can you find out quickly whether a path is in the other list?
3. At what point should you sort, and by what?

**Follow-ups**
- Report renames: a removed and an added path with the same hash. What if several files have that hash? (Group both sides by hash and pair them by a fixed rule, such as sorted order. What is left over stays added or removed. A hash alone cannot say which copy went where.)
- The lists do not fit in memory. (If both are sorted by path, read them side by side and keep only one entry of each. If not, sort them on disk first, or split both into parts by a hash of the path and compare part by part.)
- Who makes the hashes? Reading every file each week is slow. (Hash again only files whose size or modification time changed. A file changed with both kept the same would be missed.)
- Most folders do not change at all. (Give every folder a hash made from the names and hashes inside it, and skip folders whose hashes are equal.)
- Files change while the script is running. What can the list then contain?
