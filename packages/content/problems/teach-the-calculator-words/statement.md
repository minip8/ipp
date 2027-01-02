A pocket calculator works with a stack of integers, and its user can teach it new words. It gets a list of lines. Each line consists of tokens, separated by single spaces, and is either a **definition** or a **calculation**.

A definition has the form `name = token token ...`, with at least one token after the `=`. It gives the name this meaning, and replaces an earlier one. Nothing is calculated or checked yet, so the tokens may contain names that have no meaning so far.

Every other line is a calculation. It begins with an empty stack, and its tokens are carried out from left to right:

| token | effect |
|---|---|
| an integer, such as `12` or `-3` | goes on top of the stack |
| `+`, `-`, `*` | takes the two top numbers and puts the result on top. The lower one is the left operand: `8 3 -` gives `5` |
| `dup` | puts a copy of the top number on top |
| `swap` | exchanges the two top numbers |
| `drop` | removes the top number |
| a name | carries out the tokens of its meaning, as it is **at this moment** |

The last rule holds inside meanings too: if `b` is taught again, every word that uses `b` changes with it.

Return one string for each calculation, in order. It is the number that is left on the stack at the end, or the **first** of these errors that occurs:

- `"unknown"`: a name without a meaning is reached.
- `"loop"`: a name is reached while its own meaning is being carried out, directly or inside other names.
- `"empty"`: a token needs more numbers than there are on the stack, or there is none at the end.
- `"left over"`: there is more than one number at the end.

**Example**

```
lines = ["square = dup *",
         "5 square 1 +",
         "fourth = square square",
         "3 fourth",
         "square = 2 *",
         "3 fourth",
         "a = 1 b",
         "a",
         "b = a",
         "a"]
answer = ["26", "81", "12", "unknown", "loop"]
```

`3 fourth` gives 81 at first, and 12 after `square` was taught to double.

**Constraints**

- `1 <= lines.length <= 1000`, and all lines together have at most `10^5` characters
- A name consists of 1 to 10 lowercase letters, and is never `dup`, `swap` or `drop`. An integer is between `-10^9` and `10^9`, without `+` and without leading zeros.
- All calculations together carry out at most `2 * 10^5` tokens, where a name counts as one, plus everything that is carried out for it. At most 300 names are being carried out inside each other at any moment.
- Every number that occurs is between `-10^15` and `10^15`.
