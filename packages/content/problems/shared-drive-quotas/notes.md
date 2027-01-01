**Approach**
- One map for the drive, `name -> (size, owner)`, and per member the quota, the space used, whether the member is active, and the backup as a map `name -> size`.
- `largest` collects the matching files and sorts by `(-size, name)`. `merge` and `backup` walk over all files, or over a set of names per member if that is kept too. With 2000 calls either is fast enough; correct and clear code is what counts here.
- Write one helper that deletes a file and one that stores a file, and let them keep the used space right. `remove`, `upload` and `restore` all go through them.

**How it is built up in an interview**
1. Upload and remove, no members.
2. `largest`, with the order for equal sizes.
3. Members with quotas, and merging two of them.
4. Backup and restore.

Candidates who look ahead store the owner with the file from the start. Otherwise level 3 is a rewrite.

**Can a restore go over the quota?**
- No. The files of the backup fitted when it was made, a quota never gets smaller, and the member's current files are deleted first. A candidate who adds a check should be able to say why it never fires.

**Common wrong turns**
- The backup holds a reference to the live data, so later changes leak into it. Or the restored data is the backup itself, and changes after the first restore damage it.
- Restoring without deleting first: files uploaded after the backup stay, and a name that the member still owns is skipped or keeps its new size.
- Checking names against the member's own files only. They are unique on the whole drive.
- Forgetting to give the removed size back to the owner, above all after a merge has changed the owner.
- Merging a member with itself doubles the quota or deletes the files.
- Sorting by size downwards by reversing the whole sort, which also reverses the names.
- Treating an empty backup as no backup: it restores to zero files and returns 0, not -1.

**Hint ladder**
1. What do you have to know about a file when it is removed?
2. Which numbers change when a file moves to another owner?
3. What must a backup contain so that later changes do not touch it?
4. In which order do you delete and store in `restore`, and why?

**Follow-ups**
- `largest` is called all the time on millions of files. (Keep files sorted by size, or a trie with the best few names at each node; compare the cost of updates. A sorted list of names gives the range of a prefix, but not its largest files.)
- Several backups per member, and restoring the one of a given time. (A list of backups with times and binary search. Store only the differences if they are large.)
- Backups of members with many files. (Copy on write: share the map until one side changes.)
- Calls come from several threads. (A lock per member is not enough, because names are unique over all members. Start with one lock for the drive.)
- Undo a merge. What would you have to remember?
