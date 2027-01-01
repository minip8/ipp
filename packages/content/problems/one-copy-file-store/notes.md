**Approaches**
- Expected: three maps.
  - path -> copy
  - length -> the copies of that length, by checksum. Each checksum leads to a list of copies, because checksums can collide.
  - length -> a copy whose checksum is not known yet
- A copy holds its data, its checksum and the number of paths that have it. `write` removes the old file, looks at the length, computes what is missing, compares the **characters** of the copies with the same checksum, and then adds a path to the copy found or makes a new one.
- There is at most one unknown copy per length. A copy stays unknown only if it was the first of its length, and the next write of that length computes it. So `write` returns 0, 1 or 2.

**How it is built up in an interview**
1. `write` and `read` with a hash function that is given: path -> hash, hash -> data.
2. Hashing is expensive. When can a new file not have an equal? When no stored file has its size. The first file of a size is hashed only when a second one arrives.
3. Delete and overwrite. Now the store must know how many paths share a copy.

**Common wrong turns**
- Trusting the checksum. Two different files with the same one would silently become the same file; the tests have such pairs.
- Overwriting a shared copy in place, which changes the other files too.
- Deleting the copy when one of its paths is removed, or never deleting it.
- Forgetting to remove a deleted copy from the index by length: later writes then compute a checksum for nothing, or find a copy that no longer exists.
- Looking for an equal content before the old file is removed. Writing the same data to the only path that has it then gives other counts: here the old copy goes first, and the new one starts without a checksum.
- Going through all copies of the same length on every write. Only the unknown one and those with the same checksum matter.

**Hint ladder**
1. What is cheaper to compare than a checksum, and already known?
2. When a second file of some length arrives, which checksums are missing?
3. What has to be counted to know when a copy can go?

**Follow-ups**
- Real overwrites: if the process stops after the old file is removed and before the new one is written, both are lost. Write the new copy first, then switch the path, then release the old copy.
- Two threads write the same content at the same time: looking for a copy and adding one must be a single step, for example under a lock per length. The count of paths must not reach zero while another thread is taking the copy.
- With a strong hash such as SHA-256, is the comparison still needed? An accidental collision is not a practical concern, so many systems skip it. It is then a stated assumption, and only as good as the hash is against an attacker.
- Very large files of the same size: compare a checksum of the first block first, and the whole file only if that is equal.
- Files that differ in a few bytes share nothing here. Split files into blocks and keep each block once; cut by content instead of at fixed places, so that one inserted byte does not change all later blocks.
