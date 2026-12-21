from bisect import bisect_left


class Solution:
    def longestUnderCap(self, nums: list[int], k: int) -> int:
        # prefix maxima of the prefix sums, P[0] = 0 included: non-decreasing, so searchable
        maxima = [0]
        best = 0
        running = 0
        for j, x in enumerate(nums, start=1):
            running += x
            i = bisect_left(maxima, running - k)  # first i with max(P[0..i]) >= P[j] - k
            if i < j:
                best = max(best, j - i)
            maxima.append(max(maxima[-1], running))
        return best
