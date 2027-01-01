class Solution:
    def average(self, heights: list[int]) -> int:
        n = len(heights)
        q = r = 0  # the sum so far is q * n + r, with 0 <= r < n
        for x in heights:
            step = x // n
            r += x % n
            if r >= n:
                r -= n
                step += 1  # before it is added: q + step without the carry may not fit
            q += step
        return q
