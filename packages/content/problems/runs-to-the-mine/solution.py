class Solution:
    def endOfRuns(self, toMine: list[int], toCamp: list[int], runs: int) -> int:
        now = i = j = 0
        for _ in range(runs):
            while i < len(toMine) and toMine[i] < now:
                i += 1
            if i == len(toMine):
                return -1
            now = toMine[i]
            i += 1
            while j < len(toCamp) and toCamp[j] < now:
                j += 1
            if j == len(toCamp):
                return -1
            now = toCamp[j]
            j += 1
        return now
