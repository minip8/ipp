An editor stores each change to a list of numbers as a **patch** that only inserts. A patch is a list of `[index, value]` pairs with increasing `index`. After the patch has been applied, `value` stands at position `index` of the new list, counted from 0. The numbers that were in the list before fill all other positions and keep their order.

`first` was made for some list, and `second` was made for the list that `first` produced. Return the single patch that turns the original list into the same final list. Its pairs must have increasing `index` too.

You are not given the original list. It is long enough for both patches to make sense.

**Example**

```
first  = [[1, 70], [2, 80]]
second = [[0, 90], [3, 60]]
answer = [[0, 90], [2, 70], [3, 60], [4, 80]]
```

Take `[10, 20, 30]` as the original list:

```
original       10 20 30
after first    10 70 80 20 30
after second   90 10 70 60 80 20 30
```

**Constraints**

- `0 <= first.length, second.length <= 10^5`
- `0 <= index <= 10^9`, `0 <= value <= 10^9`
- No index appears twice in the same patch
