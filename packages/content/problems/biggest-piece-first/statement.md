Before a language model reads a text, the text is cut into known **pieces**, and each piece is replaced by its number. `pieces[i]` is the piece with number `i`.

Cut `text` from left to right. At the current position:

- take the **longest** piece that the remaining text starts with, write down its number and continue right after it;
- if no piece fits, write down `-1` and skip one character.

A choice is never taken back, even if another way of cutting would use fewer numbers or leave fewer characters without a piece.

Return the numbers in order.

**Example**

```
pieces = ["sun", "sunflow", "flower", "s", "er"]
text   = "sunflowers"
answer = [1, 4, 3]
```

`sunflow` is the longest piece at the start, then `er`, then `s`. Cutting into `sun`, `flower`, `s` is not allowed, because `sunflow` is longer than `sun`.

**Constraints**

- `1 <= pieces.length <= 10^4`, `1 <= pieces[i].length <= 50`; all pieces are different and have at most `10^5` characters in total
- `0 <= text.length <= 10^5`
- Pieces and text consist of lowercase letters and spaces.
