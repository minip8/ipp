A shop finds a box of torn vouchers. Each voucher had the same `code` printed on it and was torn into a left and a right piece, not always in the middle. `pieces[i]` is the text on piece `i`.

Count the pairs `(i, j)` with `i != j` for which `pieces[i]` followed by `pieces[j]` is exactly `code`.

The order matters: `(i, j)` and `(j, i)` are two pairs, and each counts only if it gives the code in that order. Pieces with the same text are still different pieces.

**Example**

```
pieces = ["7A", "7A7A", "7A", "7A7", "A"],  code = "7A7A"
answer = 3
```

Pieces 0 and 2 give the code in both orders, and piece 3 followed by piece 4 gives it once. Piece 1 is the whole code, and no piece is empty, so it has no partner.

**Constraints**

- `1 <= pieces.length <= 10^5`, `1 <= code.length <= 10^5`
- `1 <= pieces[i].length`, and the lengths of all pieces add up to at most `5 * 10^5`.
- All texts are made of digits and upper-case letters.
