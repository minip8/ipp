Build the search part of a file manager. A user puts together a filter from small pieces, such as "larger than 300 bytes" or "has the extension `log`", and then searches a folder with it. More kinds of filter will be added later, and adding one should not mean changing the search.

- `FileSearch(paths, sizes)` receives all files of the disk. File `i` has the absolute path `paths[i]` and is `sizes[i]` bytes large. The folders are the ones that appear in the paths.

Five methods create a filter. Each returns the number of the new filter: `0` for the first one created, then `1`, `2` and so on, whatever its kind.

- `largerThan(bytes)` matches files of **more than** `bytes` bytes.
- `extension(ext)` matches files with exactly this extension. The extension is what follows the **last** dot in the file's own name. A name without a dot has no extension, and neither has a name whose only dot is its first character, such as `.hidden`.
- `allOf(filters)` matches files that every listed filter matches.
- `anyOf(filters)` matches files that at least one listed filter matches.
- `negate(filter)` matches files that the given filter does not match.

One method searches:

- `find(folder, filter)` returns the paths of all matching files in `folder` and in the folders below it, at any depth, sorted as plain strings (by character code). If there is no such folder, it returns an empty list.

**Example**

```
FileSearch(["/app/main.py", "/app/logs/mon.log", "/app/logs/tue.log", "/apple.log"],
           [120, 900, 300, 5000])
extension("log")     -> 0
largerThan(300)      -> 1
allOf([0, 1])        -> 2
find("/app", 2)      -> ["/app/logs/mon.log"]
negate(0)            -> 3
find("/", 3)         -> ["/app/main.py"]
find("/app", 0)      -> ["/app/logs/mon.log", "/app/logs/tue.log"]
```

The file `tue.log` has exactly 300 bytes, which is not more than 300. The file `/apple.log` is not in the folder `/app`.

**Constraints**

- `1 <= paths.length == sizes.length <= 5000`, `0 <= sizes[i], bytes <= 10^9`
- Paths are distinct, start with `/` and have at most 200 characters. The names in them contain letters, digits, `.`, `-` and `_`, and are never `.` or `..`. No path is both a file and a folder.
- `folder` is `/` or an absolute path without a `/` at the end. `ext` has 1 to 10 letters or digits.
- `filters` has 1 to 10 numbers, and every filter number given to a method already exists
- A filter written out in full, down to its `largerThan` and `extension` pieces, has at most 100 pieces, counting the combining ones
- At most 3000 calls. All `find` calls together search folders with at most `10^5` files, counting a file again each time.
