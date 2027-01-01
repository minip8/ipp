Two cavers send each other messages with the map of a cave. The cave is a tree of chambers, entered at chamber `0`. `passages[i]` lists the chambers that the passages leading deeper from chamber `i` go to, from left to right. In each chamber the passages are numbered `0`, `1`, `2` and so on in that order.

A chamber with no passages leading deeper is a **dead end**, and every dead end has a letter painted on its wall. `letters[i]` is the letter in chamber `i`, or `'.'` if chamber `i` is not a dead end.

The **code of a letter** is the row of passage numbers on the way from the entrance to that letter. The code of a message is the codes of its letters joined together, with nothing in between.

Implement `CaveCode(passages, letters)`:

- `encode(message)` returns the code of the message.
- `decode(code)` returns the message. Follow the numbers from the entrance, and go back to the entrance after each letter. If the code asks for a passage that does not exist, or ends on the way to a letter, return `"?"`.

The code of an empty message is an empty string, and the other way round.

**Example**

```
passages = [[3, 1, 4], [], [], [2, 5], [6], [], [7, 8], [], []]
letters  = ".te..a.ns"

encode("seat")     -> "20100011"
decode("20100011") -> "seat"
decode("20")       -> "?"
```

The codes are `e` = `00`, `a` = `01`, `t` = `1`, `n` = `200` and `s` = `201`. The last call stops in chamber 6, which is not a dead end.

**Constraints**

- `2 <= passages.length <= 10^4`, and `letters` has the same length
- Every chamber has at most 10 passages leading deeper. Every chamber but `0` is reached by exactly one passage, and all can be reached from chamber `0`. A chamber's number says nothing about its depth.
- The letters are `a` to `z` and `A` to `Z`, and no letter appears twice.
- A message contains only letters that are in the cave. A code contains only digits.
- At most `1000` calls; all messages and codes together, given or returned, have at most `10^5` characters.
