class Solution:
    def countPaths(self, slabs: list[int], length: int) -> int:
        ways = [1] + [0] * length  # ways[t]: paths of length t
        for t in range(1, length + 1):
            ways[t] = sum([ways[t - s] for s in slabs if s <= t]) % 1_000_000_007
        return ways[length]
