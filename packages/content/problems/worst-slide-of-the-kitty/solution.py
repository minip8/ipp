class Solution:
    def worstSlide(self, balance: list[int]) -> list[int]:
        best = [0, -1, -1]
        high = 0  # first day with the highest balance so far
        for day, cents in enumerate(balance):
            if cents > balance[high]:
                high = day
            elif balance[high] - cents > best[0]:
                best = [balance[high] - cents, high, day]
        return best
