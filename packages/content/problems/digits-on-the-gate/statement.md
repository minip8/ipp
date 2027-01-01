A long number made of brass digits is screwed to a gate. Every digit is a `1` or a `2`, and `digits` is the number read from left to right.

You may unscrew any digits, also none or all of them. The ones that stay keep their order and close up to form a new number. In the new number, `1` must appear an **even** number of times and `2` must appear an **even** number of times. Zero is even.

Return the **largest** number that can be left, as a string. If nothing can be left, return the empty string.

**Example**

```
digits = "211212"
answer = "2121"
```

There are three of each digit, so at least one of each has to go. The numbers of four digits that can be left are `1122`, `1212`, `2112` and `2121`.

**Constraints**

- `1 <= digits.length <= 10^5`
- `digits` contains only `1` and `2`.
