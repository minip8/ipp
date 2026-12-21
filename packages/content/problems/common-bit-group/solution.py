class Solution:
    def largestGroup(self, nums: list[int]) -> int:
        return max(sum((x >> b) & 1 for x in nums) for b in range(31))
