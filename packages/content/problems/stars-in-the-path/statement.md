A sound studio keeps its recordings in folders and looks them up with patterns. Write the lookup.

A path such as `rain/roof/take-2.wav` is a list of **segments** with a `/` between them. A pattern is written in the same way, and it matches a path if it stands for the **whole** path:

- `?` stands for exactly one character, but never for `/`.
- `*` stands for any number of characters, also none, but never for `/`.
- A segment of the pattern that is exactly `**` stands for any number of **whole segments**, also none.
- Every other character stands for itself. This includes `.`, which has no special meaning anywhere.

Two or more stars in a segment that has other characters too are ordinary `*`: `a**b` means the same as `a*b`. So does a segment of three or more stars and nothing else: `***` means the same as `*`.

- `SoundArchive(paths)` receives all paths.
- `find(pattern)` returns all paths that the pattern matches, in the order in which they stand in `paths`.

**Example**

```
SoundArchive(["rain/roof/take-2.wav",
              "rain/take-1.wav",
              "door.wav",
              "rain/roof/old/take-9.wav"])
find("rain/*.wav")          -> ["rain/take-1.wav"]
find("rain/**/take-?.wav")  -> ["rain/roof/take-2.wav", "rain/take-1.wav",
                                "rain/roof/old/take-9.wav"]
find("**/roof/*")           -> ["rain/roof/take-2.wav"]
find("*")                   -> ["door.wav"]
find("rain")                -> []
```

In the second call, `**` stands for `roof`, for nothing, and for `roof/old`.

**Constraints**

- `1 <= paths.length <= 1000`, and all paths are different
- Paths and patterns have 1 to 200 characters and at most 20 segments. No segment is empty, so there is no `/` at the start or the end and no `//`.
- Paths have lowercase letters, digits and the characters `. - _ /`. Patterns may also have `?` and `*`.
- At most 100 calls of `find`. All of them together look at no more than `5 * 10^5` characters of paths, counting a path again in each call.
