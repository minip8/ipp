A band books a rehearsal studio with prepaid passes. Each pass holds some minutes and can be used only on certain days. `StudioAccount` starts with no passes.

- `grant(id, minutes, first, last)` adds a pass that is **valid** on every day from `first` to `last`, both included.
- `spend(day, minutes)` pays for a booking on `day`. It uses passes that are valid on that day, the one with the earliest `last` day first, and among equal ones the one with the smaller `id`. It may empty several passes and use part of another. If the valid passes do not hold enough minutes together, it returns `false` and takes nothing. Otherwise it returns `true`.
- `balance(day)` returns how many minutes could be spent on `day`: the sum of what is left now on all passes valid on that day.

**Days may come in any order.** A booking for day 20 may be paid before one for day 5. Calls take effect in the order in which they are made: a later call never changes what an earlier one took or returned.

**Example**

```
grant(1, 60, 1, 10)
grant(2, 90, 5, 20)
balance(5)      -> 150
spend(7, 80)    -> true     60 from pass 1, which ends first, and 20 from pass 2
balance(20)     -> 70
balance(3)      -> 0        pass 1 is empty, though day 3 is earlier than day 7
spend(12, 71)   -> false    nothing is taken
spend(12, 70)   -> true
```

**Constraints**

- `1 <= id <= 10^9`, all different; passes do not arrive in order of `id`
- `1 <= minutes <= 10^9` in `grant` and `1 <= minutes <= 10^13` in `spend`; `0 <= first <= last <= 10^9`, `0 <= day <= 10^9`
- At most `3000` calls
