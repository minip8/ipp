A choir keeps its sheet music in a shared folder. Every Tuesday a script writes down each file in the folder as a pair `[path, hash]`. The hash stands for the contents of the file: two files have the same hash exactly when their contents are the same.

Given the lists of two Tuesdays, `before` and `after`, return one line for every path that changed:

- `"+ path"` if the path is only in `after`
- `"- path"` if the path is only in `before`
- `"~ path"` if it is in both with different hashes

Leave out paths that did not change. A file that was renamed is a removed path and an added path.

Sort the lines **by path**, whatever mark they have. Compare paths character by character, by ASCII code: for example `-` comes before `.`, which comes before `/`, then digits, capitals, `_` and small letters. If one path is the beginning of another, the shorter one comes first.

**Example**

```
before = [["tenor/ave.pdf", "c41"], ["bass/ave.pdf", "9e0"], ["order.txt", "77a"]]
after  = [["order.txt", "b02"], ["tenor/ave.pdf", "c41"], ["alto/ave.pdf", "9e0"]]
answer = ["+ alto/ave.pdf", "- bass/ave.pdf", "~ order.txt"]
```

**Constraints**

- `0 <= before.length, after.length <= 10^4`
- Each list contains a path at most once and is in no particular order.
- Paths have 1 to 40 characters: English letters, digits, `.`, `-`, `_` and `/`.
- Hashes have 1 to 16 characters: digits and the letters `a` to `f`.
