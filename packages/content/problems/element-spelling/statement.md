A gift shop prints names on mugs as rows of chemical element tiles. Each tile shows one element symbol of one or two letters, such as `C` or `Co`. The shop has an unlimited supply of every symbol in `symbols`.

A **spelling** of `word` is a row of tiles whose letters, read from left to right, give exactly `word`. Upper and lower case do not matter. Two spellings are different if their rows of symbols are different, so `Co` and `C`, `O` are two spellings of "co".

Return the number of spellings of `word`, modulo `1_000_000_007`. If there is none, return `0`.

**Example**

```
word    = "Bacon"
symbols = ["B", "Ba", "C", "Ac", "Co", "O", "N"]
answer  = 3
```

The spellings are `Ba C O N`, `Ba Co N` and `B Ac O N`.

**Constraints**

- `1 <= word.length <= 10^5`; `word` has only the letters `a-z` and `A-Z`.
- `1 <= symbols.length <= 200`
- Each symbol has one or two letters: a capital, then possibly a small letter. No symbol is listed twice.
