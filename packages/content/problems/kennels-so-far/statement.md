A dog hotel takes bookings by phone. `stays[i] = [arrive, leave]` is the `i`-th call: one dog comes on day `arrive` and is picked up on day `leave`. The calls come in **no particular order** of days.

Every dog needs a kennel of its own. Dogs are picked up in the morning and new ones come in the afternoon, so a dog that leaves on a day and one that arrives on that day are **not** there at the same time.

After every call the owner wants to know how many kennels the bookings need by now. Return an array whose `i`-th entry is the largest number of dogs that are in the hotel **at the same time**, counting only the stays `0` to `i`.

**Example**

```
stays  = [[10, 14], [2, 6], [5, 10], [3, 12], [5, 6]]
answer = [1, 1, 2, 3, 4]
```

| after call | most dogs at once | when |
|---|---|---|
| 0 | 1 | days 10 to 14 |
| 1 | 1 | the two stays are apart |
| 2 | 2 | days 5 to 6, stays 1 and 2 |
| 3 | 3 | days 5 to 6, stays 1, 2 and 3 |
| 4 | 4 | days 5 to 6, all but stay 0 |

**Constraints**

- `1 <= stays.length <= 10^4`
- `0 <= arrive < leave <= 10^9`
