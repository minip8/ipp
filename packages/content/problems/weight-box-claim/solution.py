class Solution:
    def firstMissing(self, weights: list[int]) -> int:
        reach = 0  # every total from 1 to reach can be made
        for w in sorted(weights):
            if w > reach + 1:
                return reach + 1
            reach += w
        return -1
