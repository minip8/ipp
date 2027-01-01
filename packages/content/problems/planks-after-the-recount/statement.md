A timber yard sells planks by length. `stock[i] = [length, count]` says how many planks of one length were there this morning. The list is in no particular order.

During the day people walk past the racks and count again. `recounts[j] = [length, count]` are their notes, **in the order in which they were made**:

- The new count **replaces** what was known about this length. It is not added to it.
- A length that was not in stock before is now in stock.
- A count of `0` means that no planks of this length are left. If the length was not in stock anyway, nothing changes.

Return the stock after all recounts as a list of `[length, count]`, sorted by length from short to long. Leave out lengths with no planks.

**Example**

```
stock    = [[240, 12], [90, 5], [300, 7]]
recounts = [[90, 0], [180, 4], [240, 9], [120, 0], [90, 2]]
answer   = [[90, 2], [180, 4], [240, 9], [300, 7]]
```

The planks of length 90 are sold out for a while, and then two are found. Nobody knew of any planks of length 120, and there are none.

**Constraints**

- `0 <= stock.length, recounts.length <= 10^5`
- `1 <= length <= 10^9`
- `1 <= count <= 10^9` in `stock`, `0 <= count <= 10^9` in `recounts`
- No length appears twice in `stock`. In `recounts` it may.
