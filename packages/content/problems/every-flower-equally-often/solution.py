from collections import Counter


class Solution:
    def fewestChanges(self, bunch: str) -> int:
        counts = Counter(bunch).values()
        # A kind either goes completely or is brought to the target.
        return min(sum(min(c, abs(c - target)) for c in counts) for target in counts)
