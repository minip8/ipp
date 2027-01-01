class Solution:
    def leastMinutes(self, minutes: list[list[int]]) -> int:
        switch = sorted(pack - pick for pick, pack in minutes)
        return sum(pick for pick, _ in minutes) + sum(switch[: len(minutes) // 2])
