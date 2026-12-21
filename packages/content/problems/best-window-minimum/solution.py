from collections import deque


class Solution:
    def bestWindowMinimum(self, nums: list[int], k: int) -> int:
        window: deque[int] = deque()  # indices; their values increase from front to back
        best = -1
        for i, x in enumerate(nums):
            while window and nums[window[-1]] >= x:
                window.pop()
            window.append(i)
            if window[0] <= i - k:
                window.popleft()
            if i >= k - 1:
                best = max(best, nums[window[0]])
        return best
