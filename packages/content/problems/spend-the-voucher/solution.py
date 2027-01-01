class Solution:
    def mostSpent(self, prices: list[int], voucher: int) -> int:
        def sums(items):
            out = [0]  # always sorted
            for price in items:
                out = sorted(out + [s + price for s in out if s + price <= voucher])
            return out

        half = len(prices) // 2
        left, right = sums(prices[:half]), sums(prices[half:])
        best, j = 0, len(right) - 1
        for s in left:
            while s + right[j] > voucher:
                j -= 1
            if s + right[j] > best:
                best = s + right[j]
        return best
