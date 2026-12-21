class Solution:
    def kthPermutation(self, n: int, k: int) -> list[int]:
        fact = [1] * (n + 1)
        for i in range(1, n + 1):
            fact[i] = fact[i - 1] * i
        remaining = list(range(1, n + 1))
        k -= 1  # 0-based
        out = []
        for i in range(n, 0, -1):
            block = fact[i - 1]
            out.append(remaining.pop(k // block))
            k %= block
        return out
