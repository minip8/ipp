**Approaches**
- Read every file to the end and use the contents as a map key: right, but far over the read limit, and it holds whole files in memory.
- Compare every pair of files: each file is read again and again.
- Expected: walk the tree and group the files by size, which needs no reads. Drop sizes seen once. For the rest, hash the first block and group again, then hash the files still tied, one block at a time. A file is read at most once in full, plus its first block.
- Also good, and what the reference does: split each group block by block. Read block 0 of every file in the group, split by content, go on with block 1 for the groups of two or more. No hash collisions to think about, and a file is read only as far as another one still matches it.

**Common wrong turns**
- Reading before looking at the sizes.
- Hashing only the first block and stopping there.
- Keeping whole files in memory where a running hash would do.
- Following links: a link to a parent directory makes the walk endless.
- Losing the empty files: they have no block to read but are equal to each other.

**Hint ladder**
1. What can you learn about a file without reading it?
2. Two files have the same size. How much do you have to read to see that they differ?
3. After one block, which files still need a second one?

**Discussion: CPU or I/O?**
- A spinning disk gives 100 to 200 MB/s, and much less when the reads jump between files. SHA-256 handles several hundred MB/s or more on one core, so the disk is the limit, and more hashing threads do not help. On a network drive the wait for each request dominates.
- A fast NVMe drive, or files already in the page cache, can deliver several GB/s. One hashing core can then be the limit: hash several files at once, or use a faster hash.
- Measure it: compare CPU time with elapsed time, and run twice to see the effect of the cache.

**Follow-ups**
- Is a hash match enough to delete a file? With SHA-256 an accidental collision is not a practical worry; with a short or weak hash, compare the bytes first.
- A file changes during the scan. Compare size and modification time before and after reading, and check again just before acting on the result.
- Replace copies with hard links. Files must be on the same file system; names that already share a device and inode number are one file, so read it once and count no space saved. Create the link under a temporary name and rename it over the copy. Afterwards, an edit in place through one name shows under all of them.
- A dry run that prints what would be done and how much space it would save.
- Hash in parallel but print in the same order every time: collect the results, then sort.
