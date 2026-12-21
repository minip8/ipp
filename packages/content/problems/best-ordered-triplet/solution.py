class Solution:
    def bestTripletValue(self, nums: list[int]) -> int:
        best = max_i = max_diff = 0
        for x in nums:
            best = max(best, max_diff * x)    # x as k
            max_diff = max(max_diff, max_i - x)  # x as j
            max_i = max(max_i, x)              # x as i
        return best
