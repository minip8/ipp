**What it tests**

Class design. The code for walking folders should know one thing about a filter: a method such as `matches(file)`. Each kind of filter is then a small class (or a function), and `allOf`, `anyOf` and `negate` are filters that hold other filters.

**Approaches**
- One `find` with a parameter or an `if` per criterion: works for two criteria, and every new one changes the search.
- Expected: a filter interface, two leaf filters, three combining filters, and a folder tree walked with a stack. The constructor builds the tree from the paths. A search walks down to the folder, collects the matching files below it and sorts them.
- A scan of all files for those starting with `folder + "/"` gives the right answers and is a fine first version. It reads the whole disk for every search, however small the folder.

**Common wrong turns**
- Testing the prefix without the slash: `/apple.log` is not in `/app`. The root needs care too, since `"/" + "/"` matches nothing.
- Looking for the last dot in the whole path: in `/v1.2/readme` the dot belongs to a folder.
- Reading `.hidden` as a file with the extension `hidden`.
- Relying on the walk for the order. Visiting names in sorted order is not the same as sorting paths: `/a-b` comes before `/a/x`, because `-` is a smaller character than `/`, although the name `a` comes before `a-b`.
- An enum of filter kinds with a `switch` in the search. Ask what has to change for a "modified after" filter.

**Hint ladder**
1. What is the only question the search has to ask about a file?
2. How would you write "not" so that it works for filters that do not exist yet?
3. Which files must a search of a small folder look at?

**Follow-ups**
- Add a filter on the name with `*` wildcards, or on the time of the last change. Only a new class is needed, and the file record may need a new field.
- Symbolic links: following a link to a folder can lead to a cycle or reach a file twice. Keep a set of the real folders visited (device and inode number on Unix), or do not follow links, which is what `find` does by default.
- A very large disk: return results one at a time with an iterator or a callback instead of a list. Sorting then has to go, or be limited to one folder at a time.
- Which order should the parts of `allOf` be checked in? Cheap ones and ones that reject most files first, stopping at the first that fails. This is safe because filters have no side effects.
- A folder that cannot be read: skip it and report it, or stop? Let the caller decide.
