from bisect import bisect_left, bisect_right


class Solution:
    def largestTable(self, arrive: list[int], leave: list[int]) -> int:
        n = len(arrive)
        arrivals, departures = sorted(arrive), sorted(leave)
        best = 0
        for first, last in zip(arrive, leave):
            gone_before = bisect_left(departures, first)
            came_after = n - bisect_right(arrivals, last)
            best = max(best, n - gone_before - came_after)
        return best
