Every chocolate that a factory makes passes through all of its stations, one after the other: melting, filling, cooling and so on. Station `i` has one machine, which handles `speed[i]` chocolates per hour.

You may buy more machines. Another machine for station `i` costs `price[i]` and is exactly like the one already there, so a station with `m` machines handles `m * speed[i]` chocolates per hour. You can buy any number of machines for any station, as long as all of them together cost at most `budget`.

The factory as a whole is only as fast as its slowest station. Return the largest number of chocolates per hour that it can reach.

**Example**

```
speed  = [4, 7, 3]
price  = [6, 9, 2]
budget = 20
answer = 8
```

Buy one machine for station 0, one for station 1 and two for station 2. They cost `6 + 9 + 2 * 2 = 19`, and the stations now handle 8, 14 and 9 chocolates per hour. To get past 8, station 0 would need a third machine, and then the machines would cost 25.

**Constraints**

- `1 <= speed.length == price.length <= 3 * 10^4`
- `1 <= speed[i] <= 10^7`
- `1 <= price[i] <= 200`
- `0 <= budget <= 10^9`
