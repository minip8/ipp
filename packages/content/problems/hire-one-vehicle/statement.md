You step off the ferry and want to get to your hotel. At the harbour you can hire **one** of four vehicles, and you keep it for the whole trip. Each vehicle has its own kind of way: vehicle `0` is a bicycle, `1` a scooter, `2` a horse cart and `3` a pedal boat.

`island` is a map with one string per row. Each character is one cell:

- `H` is the harbour and `L` the hotel. There is exactly one of each, and every vehicle can enter both.
- `0`, `1`, `2` or `3` is a cell that only the vehicle with that number can enter.
- `#` cannot be entered at all.

A move goes one cell up, down, left or right. With vehicle `v`, every move takes `minutes[v]` minutes and costs `cents[v]` cents, including the move onto the hotel's cell.

Return the number of the vehicle that gets you to the hotel in the **fewest minutes**. If several are equally fast, take the one whose trip **costs least**, and if that is equal too, the one with the **smallest number**. Return `-1` if no vehicle gets there.

**Example**

```
island  = ["H00L",
           "13#1",
           "1111"]
minutes = [5, 2, 1, 1]
cents   = [10, 25, 5, 5]
answer  = 1
```

| vehicle | moves | minutes | cents |
|---|---|---|---|
| 0 | 3 | 15 | 30 |
| 1 | 7 | 14 | 175 |
| 2, 3 | no way | | |

The scooter takes the long way round and still arrives a minute earlier. What it costs does not matter, because no other vehicle is as fast.

**Constraints**

- `1 <= rows, columns <= 200`, and all rows have the same length
- `minutes.length == cents.length == 4`
- `1 <= minutes[v] <= 10^4`, `0 <= cents[v] <= 10^4`
