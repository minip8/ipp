Somebody hums a few bars of a tune. The pitches are all wrong, but you can hear whether each note goes up, goes down or stays the same. Count the places in a piece of music that fit.

`notes` holds the pitches of the piece, in order. `hum` describes the steps from each hummed note to the next:

- `1`: the next note is **higher**
- `0`: the next note is **the same**
- `-1`: the next note is **lower**

So `hum` with `m` steps describes `m + 1` notes. It fits at index `i` if the `m + 1` neighbouring notes that begin at `notes[i]` make exactly these steps. How far a note goes up or down does not matter.

Return the number of indices at which `hum` fits. The places may overlap. If the piece has fewer than `m + 1` notes, the answer is 0.

**Example**

```
notes  = [5, 5, 7, 4, 4, 6, 3, 3]
hum    = [0, 1, -1]
answer = 2
```

It fits at index 0, with the notes 5, 5, 7, 4, and at index 3, with 4, 4, 6, 3.

**Constraints**

- `1 <= notes.length <= 10^5`
- `1 <= notes[i] <= 10^9`
- `1 <= hum.length <= 10^5`
- `hum[i]` is `-1`, `0` or `1`.
