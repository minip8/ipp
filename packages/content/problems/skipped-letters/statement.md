Long station names do not fit on small signs, so a sign may leave out letters and write how many it left out. `m5rd` fits `millyard`: an `m`, five skipped letters, then `rd`.

Given a `word` and the `label` on a sign, return `true` if the label fits the word.

- Read the label from left to right. A letter stands for itself.
- Digits next to each other form one number, which stands for exactly that many letters of the word, whatever they are.
- A number that starts with `0` is never allowed, so `0` itself is not allowed either.
- The label must account for the whole word, no more and no less.

**Example**

```
fits("millyard", "m5rd")  -> true
fits("millyard", "m6rd")  -> false    after m and six letters, only "d" is left
fits("millyard", "m05rd") -> false    the number starts with 0
```

**Constraints**

- `1 <= word.length, label.length <= 10^5`
- `word` has only lowercase English letters; `label` has only lowercase English letters and digits.
- A number in the label may have up to 100 digits.
