A backup tool takes one pattern in place of many similar paths. A **group** such as `[day|night]` stands for any one of its options, which are separated by `|`. Return every path that `pattern` stands for.

A pattern is **well formed** if

- each `[` is followed later by a `]`, with no other `[` in between;
- each `]` closes such a group;
- each group has at least two options. An option may be empty: `[|s]` has two options, `[]` and `[day]` have only one.

If the pattern is not well formed, nothing is expanded: return a list with only the pattern itself, unchanged.

Outside groups every character, including `|`, stands for itself. A pattern without groups stands for itself.

With several groups, return all combinations. Options keep their order from left to right, and the **first** group changes slowest. If two combinations give the same path, return it twice.

**Example**

```
"cam/[day|night]/[1|2].jpg"  -> ["cam/day/1.jpg", "cam/day/2.jpg",
                                 "cam/night/1.jpg", "cam/night/2.jpg"]
"log[|s]"                    -> ["log", "logs"]
"cam/[day]/[1|2].jpg"        -> ["cam/[day]/[1|2].jpg"]
"a]b|c["                     -> ["a]b|c["]
```

**Constraints**

- `1 <= pattern.length <= 1000`
- The pattern has lower-case letters, digits and the characters `/ . - _ [ ] |`
- If the pattern is well formed, the returned paths have at most `10^5` characters in total, and there are at most `10^4` of them
