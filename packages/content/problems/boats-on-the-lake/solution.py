from collections import Counter


class Solution:
    def exactly(self, trips: list[list[int]], x: int) -> list[list[int]]:
        change = Counter(out for out, _ in trips)
        change.subtract(Counter(back for _, back in trips))
        periods = []
        boats = opened = 0
        for time in sorted(change):
            before, boats = boats, boats + change[time]
            if before != x and boats == x:
                opened = time
            elif before == x and boats != x:
                periods.append([opened, time])
        return periods
