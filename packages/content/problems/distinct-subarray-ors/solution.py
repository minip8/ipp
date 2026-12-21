class Solution:
    def countDistinctOrs(self, nums: list[int]) -> int:
        seen: set[int] = set()
        cur: set[int] = set()  # ORs of the subarrays ending at the current index
        for x in nums:
            cur = {x} | {v | x for v in cur}
            seen |= cur
        return len(seen)
