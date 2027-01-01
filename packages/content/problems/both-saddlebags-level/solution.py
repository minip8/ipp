class Solution:
    def lightestLevelLoad(self, left: list[int], right: list[int]) -> int:
        left_empty, right_empty = left.count(0), right.count(0)
        left_min = sum(left) + left_empty  # one gram in every empty pocket
        right_min = sum(right) + right_empty
        if left_min < right_min and not left_empty:
            return -1
        if right_min < left_min and not right_empty:
            return -1
        return max(left_min, right_min)
