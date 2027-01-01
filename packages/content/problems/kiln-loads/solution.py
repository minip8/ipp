class Solution:
    def planLoads(self, ready: list[int], fee: int, capacity: int) -> list[int]:
        n = len(ready)
        best = [0] * (n + 1)  # cost of firing pots i to the end
        size = [0] * n
        for i in range(n - 1, -1, -1):
            waiting, before = 0, ready[i]
            low = None
            for j in range(i, min(n, i + capacity)):
                waiting += (j - i) * (ready[j] - before)
                before = ready[j]
                cost = waiting + best[j + 1]
                if low is None or cost <= low:
                    low = cost
                    size[i] = j - i + 1
            best[i] = fee + low
        loads, i = [], 0
        while i < n:
            loads.append(size[i])
            i += size[i]
        return loads
