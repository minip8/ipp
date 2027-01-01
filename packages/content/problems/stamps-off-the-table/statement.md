A dealer has laid out stamps on a table. `stamps[i]` is the value of stamp `i` in cents. The dealer gives them away by an odd rule, in rounds. In each round

1. you name a value `v` that is still on the table and get **all** stamps of that value,
2. the dealer takes away all stamps worth exactly `v - 1` or `v + 1`. You get nothing for them.

This goes on until the table is empty. Return the largest total value, in cents, of the stamps you can get.

**Example**

```
stamps = [4, 9, 5, 5, 3, 9, 4, 10]
answer = 31
```

Name 9 first: you get `9 + 9`, and the 10 is taken away. Name 5 next: you get `5 + 5`, and both 4s are taken away. Only the 3 is left, and you get it too: `18 + 10 + 3 = 31`.

**Constraints**

- `1 <= stamps.length <= 10^5`
- `1 <= stamps[i] <= 10^6`
