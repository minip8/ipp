Lanterns hang in a tree. Lantern `0` is fixed to the ceiling, and every other lantern `i` hangs from lantern `parent[i]`. `parent[0]` is `-1`. The letter `colours[i]` is the colour of lantern `i`.

A **path** starts at any lantern and goes from lantern to lantern along the connections, up or down, without visiting a lantern twice. It does not have to go through lantern `0`. A path is **colourful** if no two lanterns next to each other on it have the same colour. The same colour may come back later on the path.

Return the number of **lanterns** on the longest colourful path. One lantern on its own is a colourful path of length 1.

**Example**

```
parent  = [-1, 0, 0, 1, 1, 3]
colours = "aabbca"
answer  = 4
```

The connections are 0-1, 0-2, 1-3, 1-4 and 3-5. The path 5, 3, 1, 4 has the colours `a`, `b`, `a`, `c`. It cannot be made longer by going up from lantern 1, because lanterns 0 and 1 are both `a`.

**Constraints**

- `1 <= parent.length == colours.length <= 10^5`
- `parent` describes one tree with lantern `0` at the top. A lantern may have a smaller number than the one it hangs from.
- `colours` contains only lowercase letters
- The tree can be very deep: all lanterns may hang in one line.
