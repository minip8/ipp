The `n` people who work on an estate are numbered by rank, from `0` for the newest helper to `n - 1` for the head gardener. You know person `0` and want to meet the head gardener.

You meet people only by introduction. `contacts[i]` lists the people to whom person `i` can introduce you once you have met `i`. An introduction to somebody of a very different rank is a big favour, so person `i` asks for `(i - j)^2` biscuits to introduce you to person `j`. Person `0` is your friend and makes every introduction **for free**.

Return the smallest number of biscuits with which you can meet person `n - 1`, or `-1` if that is not possible.

**Example**

```
contacts = [[1, 2], [4], [3, 0], [4], []]
answer   = 2
```

Person `0` introduces you to person `2` for free, `2` introduces you to `3` for one biscuit, and `3` introduces you to `4` for one more.

**Constraints**

- `1 <= contacts.length <= 2000`; the lists have at most `2 * 10^4` numbers in total
- `0 <= contacts[i][k] < contacts.length`
- No list contains a person twice, or the person it belongs to. Lists are in no particular order.
- `contacts[i]` can contain `j` without `contacts[j]` containing `i`.
- If there is only one person, you already know the head gardener.
- The answer can be larger than a 32-bit integer.
