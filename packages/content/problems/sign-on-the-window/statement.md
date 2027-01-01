A café has its name in lit letters on the window. People in the street read `sign` from left to right, and guests inside read the same letters from right to left.

The owner wants both to read the same text, and can switch letters off to get there. Letters that are off are skipped when reading, and the others stay where they are. At most `k` letters may be off.

Return the smallest number of letters to switch off so that the lit letters read the same in both directions, or `-1` if that takes more than `k`.

**Example**

```
sign = "tomato", k = 3
answer = 3
```

With the first `t`, the `m` and the `a` off, the lit letters are `. o . . t o`, which reads `oto` from both sides. Switching off only two letters is never enough, so with `k = 2` the answer would be `-1`.

**Constraints**

- `1 <= sign.length <= 1000`, `0 <= k <= sign.length`
- `sign` contains only lowercase letters
