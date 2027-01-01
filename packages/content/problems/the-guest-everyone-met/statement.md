A small island has one guesthouse. Last summer guest `i` stayed there from day `arrive[i]` to day `leave[i]`, and was on the island on both of these days as well. Two guests **have met** if there was at least one day on which both were on the island.

The owner wants to invite some of the guests to a reunion dinner. So that the evening does not start in silence, at least one person at the table must have met **everybody else** at the table during the summer. The others do not need to have met each other.

Return the largest number of guests that can be invited.

**Example**

```
arrive = [1, 3, 9, 6, 11]
leave  = [4, 9, 12, 7, 15]
answer = 4
```

Guest 1 was there from day 3 to day 9 and met guest 0 (on days 3 and 4), guest 2 (on day 9) and guest 3 (on days 6 and 7). These four can be invited. All five cannot, because nobody met all the others: guest 4 only met guest 2.

**Constraints**

- `1 <= arrive.length == leave.length <= 10^5`
- `1 <= arrive[i] <= leave[i] <= 10^9`
