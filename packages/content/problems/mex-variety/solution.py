class Solution:
    def countOrders(self, n: int, k: int) -> int:
        if n == 1:
            return int(k == 1)
        if k < 3:
            return 0
        mod = 10**9 + 7
        most = k - 2
        ways = [1]  # ways[j]: orders of 0..m-1 in which j of the mex values 1..m-1 occur
        for m in range(1, n):
            inside = m - 1
            ways = [(a * inside + 2 * b) % mod for a, b in zip(ways + [0], [0] + ways)]
            if len(ways) > most + 1:
                ways.pop()
        return ways[most]
