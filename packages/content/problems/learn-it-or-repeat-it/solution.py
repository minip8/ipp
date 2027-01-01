class Solution:
    def leastSeconds(self, learn: list[int], dance: list[int], total: int) -> int:
        best = None
        first = 0  # every dance learned so far, danced once
        quickest = dance[0]
        for i in range(min(len(learn), total)):
            first += learn[i] + dance[i]
            quickest = min(quickest, dance[i])
            cost = first + (total - i - 1) * quickest
            if best is None or cost < best:
                best = cost
        return best
