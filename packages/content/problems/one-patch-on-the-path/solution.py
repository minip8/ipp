class Solution:
    def longestRide(self, path: str, k: int) -> int:
        n = len(path)
        ends_before = [0] * (n + 1)  # smooth run ending at i - 1
        starts_at = [0] * (n + 1)  # smooth run starting at i
        for i in range(n):
            if path[i] == "1":
                ends_before[i + 1] = ends_before[i] + 1
        for i in range(n - 1, -1, -1):
            if path[i] == "1":
                starts_at[i] = starts_at[i + 1] + 1
        return max(ends_before[i] + k + starts_at[i + k] for i in range(n - k + 1))
