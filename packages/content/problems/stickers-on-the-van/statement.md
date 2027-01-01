A band covers the side of its van with square stickers. Every sticker is 2 cm wide and 2 cm high, and all of them are stuck on straight, with their sides along the two axes. `centres[i] = [x, y]` is the middle of sticker `i`, in whole centimetres.

Return the number of pairs of stickers that **overlap or touch**. Sharing only part of an edge or a single corner counts as touching. Two stickers can have the same centre; they are still two stickers, and they overlap.

**Example**

```
centres = [[0, 0], [2, 1], [4, 3], [5, 0], [2, 1]]
answer  = 5
```

- Stickers 1 and 4 lie exactly on top of each other.
- Sticker 0 reaches from -1 to 1 in both directions, and shares part of an edge with 1 and with 4.
- Sticker 2 shares a corner with 1 and with 4.
- Sticker 3 touches nothing: it begins at `x = 4`, and stickers 1 and 4 end at `x = 3`. Sticker 2 begins at `y = 2`, and sticker 3 ends at `y = 1`.

**Constraints**

- `1 <= centres.length <= 10^5`
- `-10^9 <= x, y <= 10^9`
