Two villages write to each other by pigeon. A pigeon can carry only one small card, so the sender writes the text one sign per card, a capital letter or a hyphen `-`, and numbers the cards in the order of the text. The pigeons arrive in any order, and some never do.

A **message** is a run of **two or more letters** on cards with consecutive numbers, with a hyphen on the card directly before the run and on the card directly after it. One hyphen can end a message and start the next: `-GO-HOME-` holds two messages. A single letter between two hyphens is not a message.

Card `i` to arrive has the number `numbers[i]` and the sign `signs[i]`. After **every** card the reader calls out at most one message:

- Only a message that this card has completed can be called out: all its letters and both hyphens are there now, and before this card they were not.
- If the card completes two messages at once, only the one with the higher numbers is called out.
- Old news is dropped: a message is called out only if its numbers are higher than those of every message called out before.

A message that was not called out when it was completed is never called out later. Cards are sometimes sent twice. The second card with the same number always bears the same sign and has no effect.

Return a list with one string per card: the letters of the message called out after that card, or `""` if there is none.

**Example**

```
numbers = [10, 11, 13, 12, 17, 16, 15, 14, 18]
signs   = "-G-OPU-M-"
answer  = ["", "", "", "GO", "", "", "", "", "UP"]
```

The cards spell `-GO-M-UP-` from number 10 to 18. Card 12 completes `GO`. `M` is a single letter and no message. Card 18 completes `UP`.

**Constraints**

- `1 <= numbers.length <= 10^5`, `signs.length == numbers.length`
- `1 <= numbers[i] <= 10^15`
- `signs` contains only `A` to `Z` and `-`
