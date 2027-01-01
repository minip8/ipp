A beach has a list of lifeguard shifts. `shifts[i] = [guard, start, end]` means that the guard with that number is on duty from minute `start` up to, but not including, minute `end`.

Cut the day at **every** minute at which some shift starts or ends. Return one entry `[from, to, guards...]` for each stretch between two neighbouring cuts, in order of time. After `from` and `to` it lists the numbers of all guards on duty during that stretch, in increasing order.

- A stretch in which nobody is on duty still gets an entry, `[from, to]`. There are no entries before the first start or after the last end.
- A guard may have several shifts, and these may touch or overlap. A guard on duty is listed once per stretch.
- Neighbouring stretches are never joined, even if the same guards are on duty in both.

**Example**

```
shifts = [[4, 0, 30], [2, 20, 50], [4, 60, 70]]
answer = [[0, 20, 4], [20, 30, 2, 4], [30, 50, 2], [50, 60], [60, 70, 4]]
```

Guards 2 and 4 are both on duty from 20 to 30. From 50 to 60 there is nobody.

**Constraints**

- `1 <= shifts.length <= 10^4`
- `1 <= guard <= 10^9`, `0 <= start < end <= 10^9`
- The answer contains at most `10^5` numbers in total
