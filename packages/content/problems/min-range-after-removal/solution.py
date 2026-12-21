class Solution:
    def minRangeAfterRemoval(self, nums: list[int], k: int) -> int:
        n = len(nums)
        INF = float("inf")
        pre_min = [INF] * (n + 1)
        pre_max = [-INF] * (n + 1)
        for i, x in enumerate(nums):
            pre_min[i + 1] = min(pre_min[i], x)
            pre_max[i + 1] = max(pre_max[i], x)
        suf_min = [INF] * (n + 1)
        suf_max = [-INF] * (n + 1)
        for i in range(n - 1, -1, -1):
            suf_min[i] = min(suf_min[i + 1], nums[i])
            suf_max[i] = max(suf_max[i + 1], nums[i])
        best = INF
        for i in range(n - k + 1):
            hi = max(pre_max[i], suf_max[i + k])
            lo = min(pre_min[i], suf_min[i + k])
            best = min(best, hi - lo)
        return int(best)
